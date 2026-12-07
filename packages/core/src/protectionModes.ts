import { DomainSet, normalizeHost } from './domainMatcher';
import { isProtectedHost, isUserWhitelisted } from './whitelist';

export type ProtectionLevel = 'basic' | 'strict' | 'custom';
export type ThreatCategory = 'ads' | 'trackers' | 'malware' | 'phishing';

export const TRACKER_DOMAINS: readonly string[] = [
  'google-analytics.com',
  'mixpanel.com',
  'amplitude.com',
  'hotjar.com',
  'segment.io',
  'appsflyer.com',
];

export const MALWARE_DOMAINS: readonly string[] = [
  'malware-distribution.test',
  'cryptominer-pool.test',
  'trojan-dropper.test',
];

export const PHISHING_DOMAINS: readonly string[] = [
  'fake-bank-login.test',
  'phishing-verify-otp.test',
  'login-stealer.test',
];

export const PROTECTION_MODE_PRESETS: Record<
  Exclude<ProtectionLevel, 'custom'>,
  readonly ThreatCategory[]
> = {
  basic: ['ads'],
  strict: ['ads', 'trackers', 'malware', 'phishing'],
};

const trackerSet = new DomainSet();
for (const d of TRACKER_DOMAINS) trackerSet.add(d);

const malwareSet = new DomainSet();
for (const d of MALWARE_DOMAINS) malwareSet.add(d);

const phishingSet = new DomainSet();
for (const d of PHISHING_DOMAINS) phishingSet.add(d);

/**
 * Xác định danh sách nhóm mối đe dọa đang kích hoạt theo chế độ Cơ bản / Mạnh / Tùy chỉnh.
 */
export function resolveActiveCategories(
  level: ProtectionLevel,
  customCategories: readonly ThreatCategory[] = ['ads', 'trackers'],
): ThreatCategory[] {
  if (level === 'basic') return [...PROTECTION_MODE_PRESETS.basic];
  if (level === 'strict') return [...PROTECTION_MODE_PRESETS.strict];
  const unique = new Set<ThreatCategory>(customCategories);
  return [...unique];
}

export interface ThreatEvaluationResult {
  host: string;
  blocked: boolean;
  category: ThreatCategory | 'protected_safe' | 'whitelisted' | 'clean';
}

/**
 * Đánh giá một tên miền theo nhóm Tracker / Malware / Phishing.
 * Luôn ưu tiên PROTECTED_DOMAINS (Ngân hàng/Thanh toán/SSO) và User Whitelist trước tiên.
 */
export function evaluateThreatHost(
  rawHost: string,
  level: ProtectionLevel = 'basic',
  customCategories: readonly ThreatCategory[] = ['ads', 'trackers'],
  userWhitelist: readonly string[] = [],
): ThreatEvaluationResult {
  const host = normalizeHost(rawHost);
  if (!host) {
    return { host: '', blocked: false, category: 'clean' };
  }

  if (isProtectedHost(host)) {
    return { host, blocked: false, category: 'protected_safe' };
  }

  if (isUserWhitelisted(host, userWhitelist)) {
    return { host, blocked: false, category: 'whitelisted' };
  }

  const active = new Set(resolveActiveCategories(level, customCategories));

  if (active.has('phishing') && phishingSet.has(host)) {
    return { host, blocked: true, category: 'phishing' };
  }
  if (active.has('malware') && malwareSet.has(host)) {
    return { host, blocked: true, category: 'malware' };
  }
  if (active.has('trackers') && trackerSet.has(host)) {
    return { host, blocked: true, category: 'trackers' };
  }

  return { host, blocked: false, category: 'clean' };
}
