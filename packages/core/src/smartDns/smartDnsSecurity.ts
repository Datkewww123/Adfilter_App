/**
 * Danh sách bất biến các tên miền cốt lõi của Smart TV & dịch vụ phát trực tuyến
 * tuyệt đối không bao giờ được đưa vào bộ lọc chặn (NTP, cập nhật firmware, streaming).
 */
export const SMART_TV_CORE_SAFE_DOMAINS: readonly string[] = [
  'time.samsungcloudsolution.com',
  'otn.samsungcloudcdn.com',
  'snu.lge.com',
  'netflix.com',
  'youtube.com',
  'googlevideo.com',
  'fptplay.vn',
  'vieon.vn',
  'disneyplus.com',
  'spotify.com',
] as const;

const IPV4_REGEX = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

/**
 * Chuẩn hóa địa chỉ IP client (IPv4, IPv4-mapped IPv6 `::ffff:x.x.x.x`, hoặc IPv6).
 * Trả về `null` nếu định dạng không hợp lệ.
 */
export function normalizeClientIp(rawIp: string): string | null {
  const trimmed = rawIp.trim().toLowerCase();
  if (!trimmed) {
    return null;
  }

  const unmapped = trimmed.startsWith('::ffff:') ? trimmed.slice(7) : trimmed;
  const v4Match = IPV4_REGEX.exec(unmapped);
  if (v4Match) {
    const octets = [
      Number(v4Match[1]),
      Number(v4Match[2]),
      Number(v4Match[3]),
      Number(v4Match[4]),
    ];
    if (octets.some((o) => !Number.isInteger(o) || o < 0 || o > 255)) {
      return null;
    }
    return octets.join('.');
  }

  // IPv6 cơ bản: chỉ chấp nhận hex, dấu `:` và độ dài hợp lý
  if (unmapped.includes(':') && /^[0-9a-f:]+$/.test(unmapped) && unmapped.length <= 39) {
    const parts = unmapped.split('::');
    if (parts.length > 2) {
      return null;
    }
    return unmapped;
  }

  return null;
}

function expandIpv6Hextets(ip: string): number[] | null {
  const halves = ip.split('::');
  if (halves.length > 2) {
    return null;
  }
  const left = halves[0] ? halves[0].split(':').filter(Boolean) : [];
  const right = halves[1] ? halves[1].split(':').filter(Boolean) : [];
  const missing = 8 - (left.length + right.length);
  if (halves.length === 1 && left.length !== 8) {
    return null;
  }
  if (halves.length === 2 && missing < 0) {
    return null;
  }
  const full =
    halves.length === 2
      ? [...left, ...Array<string>(missing).fill('0'), ...right]
      : left;
  if (full.length !== 8) {
    return null;
  }
  const nums: number[] = [];
  for (const h of full) {
    const val = Number.parseInt(h, 16);
    if (!Number.isFinite(val) || val < 0 || val > 0xffff) {
      return null;
    }
    nums.push(val);
  }
  return nums;
}

/**
 * Gom nhóm địa chỉ IP theo subnet prefix để giới hạn tốc độ giống kiến trúc AdGuardHome:
 * mặc định `/24` cho IPv4 và `/56` cho IPv6.
 */
export function getSubnetBucketKey(
  rawIp: string,
  ipv4Prefix: number = 24,
  ipv6Prefix: number = 56,
): string {
  const ip = normalizeClientIp(rawIp);
  if (!ip) {
    return 'invalid';
  }

  if (ip.includes('.')) {
    const prefix = Math.min(32, Math.max(0, ipv4Prefix));
    const octets = ip.split('.').map(Number);
    const fullIp =
      (((octets[0] ?? 0) << 24) >>> 0) +
      ((octets[1] ?? 0) << 16) +
      ((octets[2] ?? 0) << 8) +
      (octets[3] ?? 0);
    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    const net = (fullIp & mask) >>> 0;
    return `${(net >>> 24) & 0xff}.${(net >>> 16) & 0xff}.${(net >>> 8) & 0xff}.${net & 0xff}/${prefix}`;
  }

  const prefix = Math.min(128, Math.max(0, ipv6Prefix));
  const hextets = expandIpv6Hextets(ip);
  if (!hextets) {
    return `${ip}/${prefix}`;
  }
  const masked: string[] = [];
  for (let i = 0; i < 8; i += 1) {
    const bitsRemaining = prefix - i * 16;
    const value = hextets[i] ?? 0;
    if (bitsRemaining >= 16) {
      masked.push(value.toString(16));
    } else if (bitsRemaining > 0) {
      const mask = (0xffff << (16 - bitsRemaining)) & 0xffff;
      masked.push((value & mask).toString(16));
    } else {
      masked.push('0');
    }
  }
  return `${masked.join(':')}/${prefix}`;
}

export interface LinkedIpEntry {
  ip: string;
  profileId: string;
  linkedAtMs: number;
  expiresAtMs: number;
}

export interface LinkedIpRegistryOptions {
  defaultTtlMs?: number;
  alwaysAllowedIps?: readonly string[];
}

export const DEFAULT_LINKED_IP_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Sổ đăng ký Linked IP tạm thời (học từ kiến trúc NextDNS):
 * - Mặc định từ chối mọi IP lạ (chống open-resolver).
 * - Chỉ lưu ánh xạ `IP -> profileId` có thời hạn TTL, tuyệt đối KHÔNG lưu lịch sử truy vấn tên miền.
 */
export class LinkedIpRegistry {
  private readonly entries = new Map<string, LinkedIpEntry>();
  private readonly defaultTtlMs: number;
  private readonly alwaysAllowed = new Set<string>();

  constructor(options: LinkedIpRegistryOptions = {}) {
    this.defaultTtlMs = options.defaultTtlMs ?? DEFAULT_LINKED_IP_TTL_MS;
    for (const raw of options.alwaysAllowedIps ?? []) {
      const normalized = normalizeClientIp(raw);
      if (normalized) {
        this.alwaysAllowed.add(normalized);
      }
    }
  }

  linkIp(
    rawIp: string,
    profileId: string,
    nowMs: number = Date.now(),
    ttlMs: number = this.defaultTtlMs,
  ): LinkedIpEntry | null {
    const ip = normalizeClientIp(rawIp);
    const cleanProfile = profileId.trim();
    if (!ip || !cleanProfile) {
      return null;
    }
    const safeTtl = Math.max(1000, ttlMs);
    const entry: LinkedIpEntry = {
      ip,
      profileId: cleanProfile,
      linkedAtMs: nowMs,
      expiresAtMs: nowMs + safeTtl,
    };
    this.entries.set(ip, entry);
    return entry;
  }

  unlinkIp(rawIp: string): boolean {
    const ip = normalizeClientIp(rawIp);
    if (!ip) {
      return false;
    }
    return this.entries.delete(ip);
  }

  isAuthorized(rawIp: string, nowMs: number = Date.now()): boolean {
    const ip = normalizeClientIp(rawIp);
    if (!ip) {
      return false;
    }
    if (this.alwaysAllowed.has(ip)) {
      return true;
    }
    const entry = this.entries.get(ip);
    if (!entry) {
      return false;
    }
    if (entry.expiresAtMs <= nowMs) {
      this.entries.delete(ip);
      return false;
    }
    return true;
  }

  getProfileForIp(rawIp: string, nowMs: number = Date.now()): string | null {
    const ip = normalizeClientIp(rawIp);
    if (!ip) {
      return null;
    }
    const entry = this.entries.get(ip);
    if (entry && entry.expiresAtMs > nowMs) {
      return entry.profileId;
    }
    if (entry && entry.expiresAtMs <= nowMs) {
      this.entries.delete(ip);
    }
    return this.alwaysAllowed.has(ip) ? 'default' : null;
  }

  pruneExpired(nowMs: number = Date.now()): number {
    let removed = 0;
    for (const [ip, entry] of this.entries.entries()) {
      if (entry.expiresAtMs <= nowMs) {
        this.entries.delete(ip);
        removed += 1;
      }
    }
    return removed;
  }

  getActiveCount(nowMs: number = Date.now()): number {
    this.pruneExpired(nowMs);
    return this.entries.size;
  }
}

export interface SubnetRateLimiterOptions {
  maxQueriesPerSecond?: number;
  ipv4Prefix?: number;
  ipv6Prefix?: number;
  exemptIps?: readonly string[];
  maxTrackedBuckets?: number;
}

interface RateBucket {
  windowStartMs: number;
  count: number;
}

/**
 * Giới hạn tốc độ truy vấn theo subnet `/24` (IPv4) & `/56` (IPv6) để chống DDoS/flood.
 * Mặc định `120 qps / subnet` để không làm nghẽn mạng gia đình nhiều thiết bị dùng chung NAT.
 */
export class SubnetRateLimiter {
  private readonly maxQps: number;
  private readonly ipv4Prefix: number;
  private readonly ipv6Prefix: number;
  private readonly exemptIps = new Set<string>();
  private readonly maxTrackedBuckets: number;
  private readonly buckets = new Map<string, RateBucket>();

  constructor(options: SubnetRateLimiterOptions = {}) {
    this.maxQps = Math.max(1, options.maxQueriesPerSecond ?? 120);
    this.ipv4Prefix = options.ipv4Prefix ?? 24;
    this.ipv6Prefix = options.ipv6Prefix ?? 56;
    this.maxTrackedBuckets = options.maxTrackedBuckets ?? 10_000;
    for (const raw of options.exemptIps ?? []) {
      const normalized = normalizeClientIp(raw);
      if (normalized) {
        this.exemptIps.add(normalized);
      }
    }
  }

  allow(rawIp: string, nowMs: number = Date.now()): boolean {
    const ip = normalizeClientIp(rawIp);
    if (!ip) {
      return false;
    }
    if (this.exemptIps.has(ip)) {
      return true;
    }

    const key = getSubnetBucketKey(ip, this.ipv4Prefix, this.ipv6Prefix);
    const existing = this.buckets.get(key);
    if (!existing || nowMs - existing.windowStartMs >= 1000) {
      if (!existing && this.buckets.size >= this.maxTrackedBuckets) {
        const oldestKey = this.buckets.keys().next().value;
        if (oldestKey !== undefined) {
          this.buckets.delete(oldestKey);
        }
      }
      this.buckets.set(key, { windowStartMs: nowMs, count: 1 });
      return true;
    }

    if (existing.count >= this.maxQps) {
      return false;
    }
    existing.count += 1;
    return true;
  }

  reset(): void {
    this.buckets.clear();
  }
}

export interface SmartDnsMetricsSnapshot {
  totalQueries: number;
  blockedQueries: number;
  allowedQueries: number;
  refusedOpenResolver: number;
  refusedAny: number;
  rateLimited: number;
  cacheHits: number;
  upstreamErrors: number;
  p95LatencyMs: number;
  avgLatencyMs: number;
}

const MAX_LATENCY_SAMPLES = 5000;

/**
 * Bộ đếm ẩn danh cho Smart DNS (không bao giờ lưu tên miền hay IP người dùng).
 */
export class SmartDnsMetricsTracker {
  totalQueries = 0;
  blockedQueries = 0;
  allowedQueries = 0;
  refusedOpenResolver = 0;
  refusedAny = 0;
  rateLimited = 0;
  cacheHits = 0;
  upstreamErrors = 0;
  private readonly latencySamples: number[] = [];

  recordLatency(latencyMs: number): void {
    const safeVal = Math.max(0, latencyMs);
    if (this.latencySamples.length >= MAX_LATENCY_SAMPLES) {
      this.latencySamples.shift();
    }
    this.latencySamples.push(safeVal);
  }

  getP95LatencyMs(): number {
    if (this.latencySamples.length === 0) {
      return 0;
    }
    const sorted = [...this.latencySamples].sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
    return Number((sorted[idx] ?? 0).toFixed(4));
  }

  getAvgLatencyMs(): number {
    if (this.latencySamples.length === 0) {
      return 0;
    }
    const sum = this.latencySamples.reduce((acc, v) => acc + v, 0);
    return Number((sum / this.latencySamples.length).toFixed(4));
  }

  snapshot(): SmartDnsMetricsSnapshot {
    return {
      totalQueries: this.totalQueries,
      blockedQueries: this.blockedQueries,
      allowedQueries: this.allowedQueries,
      refusedOpenResolver: this.refusedOpenResolver,
      refusedAny: this.refusedAny,
      rateLimited: this.rateLimited,
      cacheHits: this.cacheHits,
      upstreamErrors: this.upstreamErrors,
      p95LatencyMs: this.getP95LatencyMs(),
      avgLatencyMs: this.getAvgLatencyMs(),
    };
  }

  renderSmartDnsPrometheusMetrics(): string {
    const snap = this.snapshot();
    return [
      '# HELP adfilter_smart_dns_queries_total Total DNS queries handled',
      '# TYPE adfilter_smart_dns_queries_total counter',
      `adfilter_smart_dns_queries_total ${snap.totalQueries}`,
      '# HELP adfilter_smart_dns_blocked_total Blocked ad/tracker/ACR queries',
      '# TYPE adfilter_smart_dns_blocked_total counter',
      `adfilter_smart_dns_blocked_total ${snap.blockedQueries}`,
      '# HELP adfilter_smart_dns_allowed_total Allowed clean queries',
      '# TYPE adfilter_smart_dns_allowed_total counter',
      `adfilter_smart_dns_allowed_total ${snap.allowedQueries}`,
      '# HELP adfilter_smart_dns_refused_open_resolver_total Refused unlinked IPs',
      '# TYPE adfilter_smart_dns_refused_open_resolver_total counter',
      `adfilter_smart_dns_refused_open_resolver_total ${snap.refusedOpenResolver}`,
      '# HELP adfilter_smart_dns_refused_any_total Refused ANY queries',
      '# TYPE adfilter_smart_dns_refused_any_total counter',
      `adfilter_smart_dns_refused_any_total ${snap.refusedAny}`,
      '# HELP adfilter_smart_dns_rate_limited_total Rate-limited queries',
      '# TYPE adfilter_smart_dns_rate_limited_total counter',
      `adfilter_smart_dns_rate_limited_total ${snap.rateLimited}`,
      '# HELP adfilter_smart_dns_cache_hits_total Memory cache hits',
      '# TYPE adfilter_smart_dns_cache_hits_total counter',
      `adfilter_smart_dns_cache_hits_total ${snap.cacheHits}`,
      '# HELP adfilter_smart_dns_upstream_errors_total Upstream forwarding errors',
      '# TYPE adfilter_smart_dns_upstream_errors_total counter',
      `adfilter_smart_dns_upstream_errors_total ${snap.upstreamErrors}`,
      '# HELP adfilter_smart_dns_latency_p95_ms P95 processing latency in ms',
      '# TYPE adfilter_smart_dns_latency_p95_ms gauge',
      `adfilter_smart_dns_latency_p95_ms ${snap.p95LatencyMs}`,
    ].join('\n');
  }
}
