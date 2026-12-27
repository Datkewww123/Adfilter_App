import { normalizeHost } from '../domainMatcher';
import { isProtectedHost } from '../whitelist';
import {
  DEFAULT_LINKED_IP_TTL_MS,
  LinkedIpRegistry,
  normalizeClientIp,
} from './smartDnsSecurity';

export interface SmartDnsPairingSession {
  code: string;
  profileId: string;
  createdAtMs: number;
  expiresAtMs: number;
  signature: string;
  qrUri: string;
}

export interface SmartDnsPairingVerifyResult {
  valid: boolean;
  reason: 'OK' | 'INVALID_URI' | 'INVALID_SIGNATURE' | 'EXPIRED';
  code?: string;
  profileId?: string;
  expiresAtMs?: number;
}

export interface SmartDnsRedeemResult {
  ok: boolean;
  reason: 'OK' | 'INVALID_CODE_OR_URI' | 'INVALID_SIGNATURE' | 'EXPIRED' | 'INVALID_IP';
  profileId?: string;
  linkedIp?: string;
  expiresAtMs?: number;
}

export interface SmartDnsPairingManagerOptions {
  hmacKey?: string;
  pairingTtlMs?: number;
  linkedIpTtlMs?: number;
  registry?: LinkedIpRegistry;
}

const DEFAULT_PAIRING_TTL_MS = 10 * 60 * 1000;
const MAX_WHITELIST_PER_PROFILE = 500;
const PAIRING_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Thuật toán băm FNV-1a 64-bit thuần JS (chạy được cả trên React Native Hermes và Node.js)
 * kết hợp HMAC-style double mixing để ký mã ghép nối QR Smart TV mà không phụ thuộc `node:crypto`.
 */
function pureHmacDigestHex(key: string, message: string): string {
  let h1 = 0xcbf29ce484222325n;
  let h2 = 0x9e3779b97f4a7c15n;
  const mask64 = 0xffffffffffffffffn;
  const prime = 0x100000001b3n;

  const combined = `${key}::${message}::${key.split('').reverse().join('')}`;
  for (let i = 0; i < combined.length; i += 1) {
    const code = BigInt(combined.charCodeAt(i));
    h1 ^= code;
    h1 = (h1 * prime) & mask64;
    h2 ^= code + BigInt(i * 31);
    h2 = (h2 * prime) & mask64;
  }

  return `${h1.toString(16).padStart(16, '0')}${h2.toString(16).padStart(16, '0')}`;
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function generateReadableCode(seed: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  let chars = '';
  for (let i = 0; i < 6; i += 1) {
    const idx = hash % PAIRING_ALPHABET.length;
    chars += PAIRING_ALPHABET.charAt(idx);
    hash = Math.imul(hash ^ (i + 17), 1103515245) >>> 0;
  }
  return `ADF-${chars.slice(0, 3)}-${chars.slice(3, 6)}`;
}

/**
 * Quản lý phiên ghép nối Smart TV bằng mã QR / mã 6 ký tự và đồng bộ whitelist từ điện thoại.
 * Không nhúng secret tĩnh cứng trong mã nguồn (nếu không truyền `hmacKey`, sẽ tạo khóa phiên tạm ngẫu nhiên).
 */
export class SmartDnsPairingManager {
  private readonly hmacKey: string;
  private readonly pairingTtlMs: number;
  private readonly linkedIpTtlMs: number;
  private readonly sessions = new Map<string, SmartDnsPairingSession>();
  private readonly profileWhitelists = new Map<string, Set<string>>();
  private nonceCounter = 0;
  readonly registry: LinkedIpRegistry;

  constructor(options: SmartDnsPairingManagerOptions = {}) {
    this.hmacKey =
      options.hmacKey && options.hmacKey.trim().length > 0
        ? options.hmacKey.trim()
        : `ephemeral-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    this.pairingTtlMs = options.pairingTtlMs ?? DEFAULT_PAIRING_TTL_MS;
    this.linkedIpTtlMs = options.linkedIpTtlMs ?? DEFAULT_LINKED_IP_TTL_MS;
    this.registry = options.registry ?? new LinkedIpRegistry({ defaultTtlMs: this.linkedIpTtlMs });
  }

  private signPayload(code: string, profileId: string, expiresAtMs: number): string {
    return pureHmacDigestHex(this.hmacKey, `${code}|${profileId}|${expiresAtMs}`);
  }

  createPairingSession(
    profileId: string,
    nowMs: number = Date.now(),
  ): SmartDnsPairingSession {
    const cleanProfile = profileId.trim() || 'family-default';
    this.nonceCounter += 1;
    const code = generateReadableCode(
      `${cleanProfile}-${nowMs}-${this.nonceCounter}-${Math.random()}`,
    );
    const expiresAtMs = nowMs + this.pairingTtlMs;
    const signature = this.signPayload(code, cleanProfile, expiresAtMs);
    const qrUri =
      `adfilter://smart-dns/link?code=${encodeURIComponent(code)}` +
      `&profile=${encodeURIComponent(cleanProfile)}` +
      `&exp=${expiresAtMs}` +
      `&sig=${signature}`;

    const session: SmartDnsPairingSession = {
      code,
      profileId: cleanProfile,
      createdAtMs: nowMs,
      expiresAtMs,
      signature,
      qrUri,
    };
    this.sessions.set(code, session);
    return session;
  }

  verifyPairingUri(uri: string, nowMs: number = Date.now()): SmartDnsPairingVerifyResult {
    const trimmed = uri.trim();
    if (!trimmed.startsWith('adfilter://smart-dns/link?')) {
      return { valid: false, reason: 'INVALID_URI' };
    }
    const queryString = trimmed.slice('adfilter://smart-dns/link?'.length);
    const params = new URLSearchParams(queryString);
    const code = params.get('code')?.trim().toUpperCase() ?? '';
    const profileId = params.get('profile')?.trim() ?? '';
    const expRaw = params.get('exp')?.trim() ?? '';
    const sig = params.get('sig')?.trim().toLowerCase() ?? '';
    const expiresAtMs = Number(expRaw);

    if (!code || !profileId || !Number.isFinite(expiresAtMs) || !sig) {
      return { valid: false, reason: 'INVALID_URI' };
    }

    const expectedSig = this.signPayload(code, profileId, expiresAtMs);
    if (!timingSafeHexEqual(sig, expectedSig)) {
      return { valid: false, reason: 'INVALID_SIGNATURE' };
    }

    if (expiresAtMs <= nowMs) {
      return { valid: false, reason: 'EXPIRED' };
    }

    return { valid: true, reason: 'OK', code, profileId, expiresAtMs };
  }

  redeemPairingAndLinkIp(
    codeOrUri: string,
    householdIp: string,
    nowMs: number = Date.now(),
  ): SmartDnsRedeemResult {
    const ip = normalizeClientIp(householdIp);
    if (!ip) {
      return { ok: false, reason: 'INVALID_IP' };
    }

    const trimmed = codeOrUri.trim();
    if (trimmed.startsWith('adfilter://smart-dns/link?')) {
      const check = this.verifyPairingUri(trimmed, nowMs);
      if (!check.valid || !check.profileId || !check.code) {
        return {
          ok: false,
          reason:
            check.reason === 'EXPIRED'
              ? 'EXPIRED'
              : check.reason === 'INVALID_SIGNATURE'
                ? 'INVALID_SIGNATURE'
                : 'INVALID_CODE_OR_URI',
        };
      }
      const linked = this.registry.linkIp(ip, check.profileId, nowMs, this.linkedIpTtlMs);
      this.sessions.delete(check.code);
      return linked
        ? {
            ok: true,
            reason: 'OK',
            profileId: linked.profileId,
            linkedIp: linked.ip,
            expiresAtMs: linked.expiresAtMs,
          }
        : { ok: false, reason: 'INVALID_IP' };
    }

    const code = trimmed.toUpperCase();
    const session = this.sessions.get(code);
    if (!session) {
      return { ok: false, reason: 'INVALID_CODE_OR_URI' };
    }
    if (session.expiresAtMs <= nowMs) {
      this.sessions.delete(code);
      return { ok: false, reason: 'EXPIRED' };
    }
    const linked = this.registry.linkIp(ip, session.profileId, nowMs, this.linkedIpTtlMs);
    this.sessions.delete(code);
    return linked
      ? {
          ok: true,
          reason: 'OK',
          profileId: linked.profileId,
          linkedIp: linked.ip,
          expiresAtMs: linked.expiresAtMs,
        }
      : { ok: false, reason: 'INVALID_IP' };
  }

  /**
   * Đồng bộ danh sách whitelist từ điện thoại lên hồ sơ Smart DNS.
   * Lọc chuẩn hóa tên miền, giới hạn 500 miền/hồ sơ và bảo toàn các miền `PROTECTED_DOMAINS`.
   */
  syncProfileWhitelist(profileId: string, rawDomains: readonly string[]): string[] {
    const cleanProfile = profileId.trim() || 'family-default';
    const nextSet = new Set<string>();
    for (const raw of rawDomains) {
      const stripped = raw
        .trim()
        .replace(/^[a-z]+:\/\//i, '')
        .split(/[/?#]/)[0]
        ?.replace(/:\d+$/, '') ?? '';
      const host = normalizeHost(stripped);
      if (!host || !host.includes('.') || isProtectedHost(host)) {
        continue;
      }
      nextSet.add(host);
      if (nextSet.size >= MAX_WHITELIST_PER_PROFILE) {
        break;
      }
    }
    this.profileWhitelists.set(cleanProfile, nextSet);
    return [...nextSet].sort();
  }

  getProfileWhitelist(profileId: string): string[] {
    const set = this.profileWhitelists.get(profileId.trim() || 'family-default');
    return set ? [...set].sort() : [];
  }

  isDomainWhitelistedForProfile(profileId: string, domain: string): boolean {
    const cleanDomain = normalizeHost(domain);
    if (!cleanDomain) {
      return false;
    }
    const set = this.profileWhitelists.get(profileId.trim() || 'family-default');
    if (!set || set.size === 0) {
      return false;
    }
    let current = cleanDomain;
    while (current) {
      if (set.has(current)) {
        return true;
      }
      const dotIdx = current.indexOf('.');
      if (dotIdx === -1) {
        break;
      }
      current = current.slice(dotIdx + 1);
    }
    return false;
  }
}
