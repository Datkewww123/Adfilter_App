import dgram from 'node:dgram';
import { existsSync, readFileSync } from 'node:fs';
import {
  DNS_QTYPE,
  DNS_RCODE,
  DomainSet,
  LinkedIpRegistry,
  SMART_TV_CORE_SAFE_DOMAINS,
  SmartDnsMetricsTracker,
  SmartDnsPairingManager,
  SubnetRateLimiter,
  buildAndroidBlocklist,
  buildDnsBlockedResponse,
  buildDnsErrorResponse,
  isProtectedHost,
  parseDnsWireQuery,
  parseFilterLines,
} from '@adfilter/core';

export type UpstreamForwarder = (queryPacket: Uint8Array) => Promise<Uint8Array>;

export interface SmartDnsEngineOptions {
  blockedDomains?: readonly string[];
  blocklistPath?: string;
  tvFilterPath?: string;
  upstreamHost?: string;
  upstreamPort?: number;
  upstreamTimeoutMs?: number;
  rateLimitQps?: number;
  hmacKey?: string;
  linkedIpTtlMs?: number;
  alwaysAllowedIps?: readonly string[];
  upstreamForwarder?: UpstreamForwarder;
  cacheMaxEntries?: number;
  cacheTtlMs?: number;
}

interface CacheEntry {
  response: Uint8Array;
  expiresAtMs: number;
}

const DEFAULT_CACHE_MAX = 10_000;
const DEFAULT_CACHE_TTL_MS = 60_000;

function loadDomainsFromFiles(blocklistPath?: string, tvFilterPath?: string): string[] {
  const combined = new Set<string>();

  if (blocklistPath && existsSync(blocklistPath)) {
    const lines = readFileSync(blocklistPath, 'utf8').split(/\r?\n/);
    for (const raw of lines) {
      const domain = raw.trim().toLowerCase();
      if (!domain || domain.startsWith('#')) continue;
      if (!isProtectedHost(domain)) {
        combined.add(domain);
      }
    }
  }

  if (tvFilterPath && existsSync(tvFilterPath)) {
    const lines = readFileSync(tvFilterPath, 'utf8').split(/\r?\n/);
    const parsed = parseFilterLines(lines);
    for (const domain of buildAndroidBlocklist(parsed.network)) {
      if (!isProtectedHost(domain)) {
        combined.add(domain);
      }
    }
  }

  return [...combined];
}

function defaultUdpForwarder(
  queryPacket: Uint8Array,
  upstreamHost: string,
  upstreamPort: number,
  timeoutMs: number,
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket('udp4');
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      socket.close();
      reject(new Error('UPSTREAM_DNS_TIMEOUT'));
    }, timeoutMs);

    socket.once('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.close();
      reject(err);
    });

    socket.once('message', (msg) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.close();
      resolve(new Uint8Array(msg));
    });

    socket.send(queryPacket, upstreamPort, upstreamHost, (err) => {
      if (err && !settled) {
        settled = true;
        clearTimeout(timer);
        socket.close();
        reject(err);
      }
    });
  });
}

function replaceTransactionId(packet: Uint8Array, txId: number): Uint8Array {
  const copy = packet.slice();
  if (copy.length >= 2) {
    copy[0] = (txId >>> 8) & 0xff;
    copy[1] = txId & 0xff;
  }
  return copy;
}

/**
 * Động cơ xử lý AdFilter Smart DNS:
 * - Anti-open-resolver (`LinkedIpRegistry`)
 * - Anti-amplification (`refuse_any`)
 * - Giới hạn tốc độ theo subnet `/24` & `/56` (`SubnetRateLimiter`)
 * - Bảo toàn cứng `PROTECTED_DOMAINS` + `SMART_TV_CORE_SAFE_DOMAINS` + whitelist từng hồ sơ
 * - Bộ nhớ đệm giới hạn 10.000 mục, **0 lưu nhật ký truy vấn theo người dùng**
 */
export class SmartDnsEngine {
  readonly blockedSet = new DomainSet();
  readonly safeCoreSet = new DomainSet();
  readonly registry: LinkedIpRegistry;
  readonly pairing: SmartDnsPairingManager;
  readonly rateLimiter: SubnetRateLimiter;
  readonly metrics = new SmartDnsMetricsTracker();
  readonly loadedRuleCount: number;

  private readonly forwarder: UpstreamForwarder;
  private readonly cache = new Map<string, CacheEntry>();
  private readonly cacheMaxEntries: number;
  private readonly cacheTtlMs: number;

  constructor(options: SmartDnsEngineOptions = {}) {
    const domains = options.blockedDomains
      ? [...options.blockedDomains]
      : loadDomainsFromFiles(options.blocklistPath, options.tvFilterPath);

    for (const safe of SMART_TV_CORE_SAFE_DOMAINS) {
      this.safeCoreSet.add(safe);
    }

    let count = 0;
    for (const domain of domains) {
      const clean = domain.trim().toLowerCase();
      if (!clean || isProtectedHost(clean) || this.safeCoreSet.has(clean)) continue;
      this.blockedSet.add(clean);
      count += 1;
    }
    this.loadedRuleCount = count;

    this.registry = new LinkedIpRegistry({
      defaultTtlMs: options.linkedIpTtlMs,
      alwaysAllowedIps: options.alwaysAllowedIps,
    });
    this.pairing = new SmartDnsPairingManager({
      hmacKey: options.hmacKey,
      linkedIpTtlMs: options.linkedIpTtlMs,
      registry: this.registry,
    });
    this.rateLimiter = new SubnetRateLimiter({
      maxQueriesPerSecond: options.rateLimitQps ?? 120,
      ipv4Prefix: 24,
      ipv6Prefix: 56,
    });

    const upstreamHost = options.upstreamHost ?? '1.1.1.1';
    const upstreamPort = options.upstreamPort ?? 53;
    const timeoutMs = options.upstreamTimeoutMs ?? 1500;
    this.forwarder =
      options.upstreamForwarder ??
      ((pkt) => defaultUdpForwarder(pkt, upstreamHost, upstreamPort, timeoutMs));

    this.cacheMaxEntries = options.cacheMaxEntries ?? DEFAULT_CACHE_MAX;
    this.cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
  }

  private getCached(key: string, nowMs: number): Uint8Array | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (entry.expiresAtMs <= nowMs) {
      this.cache.delete(key);
      return null;
    }
    return entry.response;
  }

  private setCached(key: string, response: Uint8Array, nowMs: number): void {
    if (!this.cache.has(key) && this.cache.size >= this.cacheMaxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }
    this.cache.set(key, {
      response: response.slice(),
      expiresAtMs: nowMs + this.cacheTtlMs,
    });
  }

  async handleQuery(
    queryPacket: Uint8Array,
    clientIp: string,
    nowMs: number = Date.now(),
  ): Promise<Uint8Array> {
    const started = performance.now();
    this.metrics.totalQueries += 1;

    try {
      // 1. Chống open-resolver: chỉ phục vụ IP gia đình đã liên kết
      if (!this.registry.isAuthorized(clientIp, nowMs)) {
        this.metrics.refusedOpenResolver += 1;
        return buildDnsErrorResponse(queryPacket, DNS_RCODE.REFUSED);
      }

      // 2. Giới hạn tốc độ theo subnet (/24 IPv4, /56 IPv6)
      if (!this.rateLimiter.allow(clientIp, nowMs)) {
        this.metrics.rateLimited += 1;
        return buildDnsErrorResponse(queryPacket, DNS_RCODE.REFUSED);
      }

      // 3. Parse gói tin DNS wire-format an toàn
      const parsed = parseDnsWireQuery(queryPacket);
      if (!parsed) {
        return buildDnsErrorResponse(queryPacket, DNS_RCODE.FORMERR);
      }

      // 4. Chống tấn công khuếch đại DNS (`refuse_any`)
      if (parsed.qtype === DNS_QTYPE.ANY) {
        this.metrics.refusedAny += 1;
        return buildDnsErrorResponse(queryPacket, DNS_RCODE.REFUSED);
      }

      const profileId = this.registry.getProfileForIp(clientIp, nowMs) ?? 'default';
      const isProtected =
        isProtectedHost(parsed.domain) ||
        this.safeCoreSet.has(parsed.domain) ||
        this.pairing.isDomainWhitelistedForProfile(profileId, parsed.domain);

      if (!isProtected && this.blockedSet.has(parsed.domain)) {
        this.metrics.blockedQueries += 1;
        return buildDnsBlockedResponse(queryPacket, parsed);
      }

      // 5. Trả lời từ cache bộ nhớ nếu còn hạn
      const cacheKey = `${parsed.domain}:${parsed.qtype}`;
      const cached = this.getCached(cacheKey, nowMs);
      if (cached) {
        this.metrics.cacheHits += 1;
        this.metrics.allowedQueries += 1;
        return replaceTransactionId(cached, parsed.id);
      }

      // 6. Chuyển tiếp upstream DNS cho miền sạch
      try {
        const upstreamResp = await this.forwarder(queryPacket);
        this.setCached(cacheKey, upstreamResp, nowMs);
        this.metrics.allowedQueries += 1;
        return upstreamResp;
      } catch {
        this.metrics.upstreamErrors += 1;
        return buildDnsErrorResponse(queryPacket, DNS_RCODE.SERVFAIL);
      }
    } finally {
      this.metrics.recordLatency(performance.now() - started);
    }
  }
}
