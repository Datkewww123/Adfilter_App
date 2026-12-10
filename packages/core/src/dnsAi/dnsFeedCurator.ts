import { DomainSet, isYouTubeHost, normalizeHost } from '../domainMatcher';
import { isProtectedHost } from '../whitelist';

export type PublicFeedSource =
  | 'easylist'
  | 'adguard_dns'
  | 'vietnam_abpvn'
  | 'community_hosts';

export interface RawDnsFeedInput {
  source: PublicFeedSource;
  content: string;
}

export type CuratedDomainCategory =
  | 'ads'
  | 'tracker'
  | 'malware'
  | 'phishing'
  | 'vietnam_ads';

export interface CuratedDomainEntry {
  domain: string;
  category: CuratedDomainCategory;
  sources: PublicFeedSource[];
  confidence: number;
}

export type FeedRejectReason =
  | 'INVALID'
  | 'PROTECTED_DOMAIN'
  | 'YOUTUBE_EXCLUDED'
  | 'INFRA_ALLOWLIST'
  | 'SUBDOMAIN_REDUNDANT';

export interface RejectedFeedDomain {
  raw: string;
  domain: string;
  reason: FeedRejectReason;
}

export interface DnsFeedCurationResult {
  accepted: CuratedDomainEntry[];
  rejected: RejectedFeedDomain[];
  duplicatesRemoved: number;
  categoryCounts: Record<CuratedDomainCategory, number>;
  abpFilterLines: string[];
}

export const CORE_INFRA_ALLOWLIST: readonly string[] = [
  'google.com',
  'googleapis.com',
  'gstatic.com',
  'apple.com',
  'icloud.com',
  'microsoft.com',
  'windowsupdate.com',
  'cloudflare.com',
  'github.com',
  'githubusercontent.com',
  'amazonaws.com',
  'akamaihd.net',
  'fastly.net',
  'zalo.me',
  'vnexpress.net',
];

const VALID_DOMAIN_LABEL_PATTERN = /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/;
const HOSTS_LINE_PATTERN = /^(?:0\.0\.0\.0|127\.0\.0\.1)\s+([^\s#]+)/;
const ABP_DOMAIN_PATTERN = /^\|\|([a-z0-9.-]+)\^(?:\$.*)?$/i;

const VN_AD_PATTERN = /(admicro|adtima|eclick|novanet|abpvn|quangcao)/i;
const PHISHING_PATTERN =
  /(phish|login-verify|verify-account|banking-alert|wallet-sync|secure-login)/i;
const MALWARE_PATTERN =
  /(malware|ransom|trojan|c2-|botnet|cryptominer|coinhive|exploit)/i;
const TRACKER_PATTERN =
  /(analytics|telemetry|tracker|tracking|pixel|metrics|beacon|sentry|mixpanel|amplitude|scorecardresearch|moatads)/i;

function isValidCandidateDomain(domain: string): boolean {
  if (!domain || !domain.includes('.') || domain.length > 253) return false;
  if (domain.includes('..') || !VALID_DOMAIN_LABEL_PATTERN.test(domain)) return false;
  if (domain === 'localhost' || domain.endsWith('.local')) return false;
  return true;
}

/**
 * Trích xuất danh sách tên miền ứng viên từ nội dung nguồn ABP (`||domain^`), Hosts (`0.0.0.0 domain`)
 * hoặc danh sách tên miền thuần.
 */
export function extractCandidateDomainsFromFeed(content: string): string[] {
  const candidates: string[] = [];
  const lines = content.split(/\r?\n/);

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (
      !trimmed ||
      trimmed.startsWith('!') ||
      trimmed.startsWith('#') ||
      trimmed.startsWith('[') ||
      trimmed.startsWith('@@') ||
      trimmed.includes('##') ||
      trimmed.includes('#@#')
    ) {
      continue;
    }

    const abpMatch = ABP_DOMAIN_PATTERN.exec(trimmed);
    if (abpMatch?.[1]) {
      const host = normalizeHost(abpMatch[1]);
      if (host) candidates.push(host);
      continue;
    }

    const hostsMatch = HOSTS_LINE_PATTERN.exec(trimmed);
    if (hostsMatch?.[1]) {
      const host = normalizeHost(hostsMatch[1]);
      if (host && host !== '0.0.0.0' && host !== 'localhost') {
        candidates.push(host);
      }
      continue;
    }

    if (!trimmed.includes('/') && !trimmed.includes('*') && !trimmed.includes('$')) {
      const bare = normalizeHost(trimmed.split(/\s+#/)[0] ?? trimmed);
      if (bare) candidates.push(bare);
    }
  }

  return candidates;
}

/**
 * Phân loại heuristic/AI tên miền ứng viên theo mẫu tên miền & nguồn cấp.
 */
export function classifyCandidateDomain(
  domain: string,
  sources: readonly PublicFeedSource[],
): { category: CuratedDomainCategory; confidence: number } {
  if (PHISHING_PATTERN.test(domain)) {
    return { category: 'phishing', confidence: 0.94 };
  }
  if (MALWARE_PATTERN.test(domain)) {
    return { category: 'malware', confidence: 0.94 };
  }
  if (TRACKER_PATTERN.test(domain)) {
    return { category: 'tracker', confidence: 0.91 };
  }
  if (
    domain.endsWith('.vn') ||
    (sources.includes('vietnam_abpvn') && VN_AD_PATTERN.test(domain))
  ) {
    return { category: 'vietnam_ads', confidence: 0.95 };
  }

  return {
    category: 'ads',
    confidence: sources.length >= 2 ? 0.96 : 0.89,
  };
}

/**
 * Gom nguồn công khai (EasyList, AdGuard DNS, ABPVN, Hosts), phân loại, loại trùng subdomain dư thừa
 * và lọc bỏ false positive khỏi hạ tầng cốt lõi / YouTube / ngân hàng SSO.
 */
export function curatePublicDnsFeeds(
  feeds: readonly RawDnsFeedInput[],
  extraAllowlist: readonly string[] = [],
): DnsFeedCurationResult {
  const infraSet = new DomainSet();
  for (const domain of [...CORE_INFRA_ALLOWLIST, ...extraAllowlist]) {
    const clean = normalizeHost(domain);
    if (clean) infraSet.add(clean);
  }

  const domainSources = new Map<string, Set<PublicFeedSource>>();
  const rejected: RejectedFeedDomain[] = [];
  let duplicatesRemoved = 0;

  for (const feed of feeds) {
    const extracted = extractCandidateDomainsFromFeed(feed.content);
    for (const rawCandidate of extracted) {
      const domain = normalizeHost(rawCandidate);
      if (!isValidCandidateDomain(domain)) {
        rejected.push({ raw: rawCandidate, domain, reason: 'INVALID' });
        continue;
      }

      if (isProtectedHost(domain)) {
        rejected.push({ raw: rawCandidate, domain, reason: 'PROTECTED_DOMAIN' });
        continue;
      }

      if (isYouTubeHost(domain)) {
        rejected.push({ raw: rawCandidate, domain, reason: 'YOUTUBE_EXCLUDED' });
        continue;
      }

      if (infraSet.has(domain)) {
        rejected.push({ raw: rawCandidate, domain, reason: 'INFRA_ALLOWLIST' });
        continue;
      }

      let sourceSet = domainSources.get(domain);
      if (!sourceSet) {
        sourceSet = new Set<PublicFeedSource>();
        domainSources.set(domain, sourceSet);
      } else {
        duplicatesRemoved += 1;
      }
      sourceSet.add(feed.source);
    }
  }

  // Sắp xếp theo độ sâu domain tăng dần để giữ domain cha và loại bỏ subdomain dư thừa
  const sortedByDepth = [...domainSources.keys()].sort(
    (a, b) => a.split('.').length - b.split('.').length || a.localeCompare(b),
  );

  const covered = new DomainSet();
  const accepted: CuratedDomainEntry[] = [];
  const categoryCounts: Record<CuratedDomainCategory, number> = {
    ads: 0,
    tracker: 0,
    malware: 0,
    phishing: 0,
    vietnam_ads: 0,
  };

  for (const domain of sortedByDepth) {
    if (covered.has(domain)) {
      duplicatesRemoved += 1;
      rejected.push({ raw: domain, domain, reason: 'SUBDOMAIN_REDUNDANT' });
      continue;
    }

    covered.add(domain);
    const sources = [...(domainSources.get(domain) ?? [])].sort();
    const { category, confidence } = classifyCandidateDomain(domain, sources);
    categoryCounts[category] += 1;
    accepted.push({
      domain,
      category,
      sources,
      confidence,
    });
  }

  accepted.sort((a, b) => a.domain.localeCompare(b.domain));
  const abpFilterLines = accepted.map((entry) => `||${entry.domain}^$third-party`);

  return {
    accepted,
    rejected,
    duplicatesRemoved,
    categoryCounts,
    abpFilterLines,
  };
}
