import { isDomainInList, normalizeHost } from '../domainMatcher';
import { isProtectedHost, isUserWhitelisted } from '../whitelist';

/**
 * Danh sách hostname DoH công cộng phổ biến mà trình duyệt (Chrome/Edge/Firefox) hoặc SDK có thể dùng
 * để lách qua DNS VPN cục bộ.
 */
export const KNOWN_DOH_BYPASS_HOSTS: readonly string[] = [
  'dns.google',
  'dns.google.com',
  'cloudflare-dns.com',
  'mozilla.cloudflare-dns.com',
  'chrome.cloudflare-dns.com',
  'doh.opendns.com',
  'dns.quad9.net',
  'dns.nextdns.io',
  'doh.cleanbrowsing.org',
];

/**
 * Địa chỉ IP DNS resolver công cộng thường được nhúng cứng để bypass DNS hệ thống.
 */
export const KNOWN_DOH_BYPASS_IPS: readonly string[] = [
  '8.8.8.8',
  '8.8.4.4',
  '1.1.1.1',
  '1.0.0.1',
  '9.9.9.9',
  '149.112.112.112',
];

export interface DohBypassCheckResult {
  target: string;
  isDohBypassTarget: boolean;
  shouldBlock: boolean;
  reason:
    | 'GUARD_DISABLED'
    | 'PROTECTED_DOMAIN'
    | 'USER_ALLOWLIST'
    | 'DOH_BYPASS_HOST'
    | 'DOH_BYPASS_IP'
    | 'NOT_DOH_TARGET';
}

export function isKnownDohBypassHost(host: string): boolean {
  const normalized = normalizeHost(host);
  if (!normalized) return false;
  return isDomainInList(normalized, KNOWN_DOH_BYPASS_HOSTS);
}

export function isKnownDohBypassIp(ip: string): boolean {
  const cleaned = ip.trim();
  if (!cleaned) return false;
  return KNOWN_DOH_BYPASS_IPS.includes(cleaned);
}

/**
 * Đánh giá xem một hostname hoặc IP đích có nên bị chặn nhằm ngăn trình duyệt/app lách DoH qua VPN cục bộ hay không.
 * Luôn tôn trọng allowlist cứng PROTECTED_DOMAINS và whitelist do người dùng thêm.
 */
export function evaluateDohBypassProtection(
  target: string,
  guardEnabled: boolean,
  userAllowlist: readonly string[] = [],
): DohBypassCheckResult {
  const trimmed = target.trim();
  const isIp = isKnownDohBypassIp(trimmed);
  const isHost = !isIp && isKnownDohBypassHost(trimmed);
  const isDohBypassTarget = isIp || isHost;

  if (!guardEnabled) {
    return { target: trimmed, isDohBypassTarget, shouldBlock: false, reason: 'GUARD_DISABLED' };
  }

  if (!isIp && isProtectedHost(trimmed)) {
    return {
      target: trimmed,
      isDohBypassTarget: false,
      shouldBlock: false,
      reason: 'PROTECTED_DOMAIN',
    };
  }

  if (!isIp && isUserWhitelisted(trimmed, userAllowlist)) {
    return {
      target: trimmed,
      isDohBypassTarget,
      shouldBlock: false,
      reason: 'USER_ALLOWLIST',
    };
  }

  if (isIp && userAllowlist.some((item) => item.trim() === trimmed)) {
    return {
      target: trimmed,
      isDohBypassTarget,
      shouldBlock: false,
      reason: 'USER_ALLOWLIST',
    };
  }

  if (isHost) {
    return {
      target: trimmed,
      isDohBypassTarget: true,
      shouldBlock: true,
      reason: 'DOH_BYPASS_HOST',
    };
  }

  if (isIp) {
    return {
      target: trimmed,
      isDohBypassTarget: true,
      shouldBlock: true,
      reason: 'DOH_BYPASS_IP',
    };
  }

  return {
    target: trimmed,
    isDohBypassTarget: false,
    shouldBlock: false,
    reason: 'NOT_DOH_TARGET',
  };
}
