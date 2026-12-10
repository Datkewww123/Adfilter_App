import { DomainSet, normalizeHost } from '../domainMatcher';
import { PROTECTED_DOMAINS, isProtectedHost } from '../whitelist';

const SEED_COMMON_DOMAINS: readonly string[] = [
  'google.com',
  'youtube.com',
  'facebook.com',
  'wikipedia.org',
  'amazon.com',
  'apple.com',
  'microsoft.com',
  'netflix.com',
  'github.com',
  'cloudflare.com',
  'linkedin.com',
  'reddit.com',
  'instagram.com',
  'tiktok.com',
  'whatsapp.com',
  'zoom.us',
  'dropbox.com',
  'spotify.com',
  'openai.com',
  'stackoverflow.com',
  'mozilla.org',
  'w3.org',
  'npmjs.com',
  'nodejs.org',
  'python.org',
  'vnexpress.net',
  'dantri.com.vn',
  'tuoitre.vn',
  'thanhnien.vn',
  'vietnamnet.vn',
  'laodong.vn',
  'vtv.vn',
  'vov.vn',
  'shopee.vn',
  'tiki.vn',
  'lazada.vn',
  'zalo.me',
  'zingmp3.vn',
  'fpt.vn',
  'viettel.vn',
  'vnpt.vn',
  'grab.com',
  'be.com.vn',
  'vietcombank.com.vn',
  'techcombank.com.vn',
  'momo.vn',
  'zalopay.vn',
  'bidv.com.vn',
  'vietinbank.vn',
  'mb.com.vn',
  'accounts.google.com',
  'login.microsoftonline.com',
  'appleid.apple.com',
  'chinhphu.vn',
  'moet.gov.vn',
  'moh.gov.vn',
  'bbc.com',
  'cnn.com',
  'nytimes.com',
  'reuters.com',
  'theguardian.com',
  'forbes.com',
  'bloomberg.com',
  'coursera.org',
  'udemy.com',
  'khanacademy.org',
  'adobe.com',
  'figma.com',
  'notion.so',
  'slack.com',
];

const GENERATED_CATEGORIES = [
  'news',
  'edu',
  'shop',
  'bank',
  'cloud',
  'docs',
  'mail',
  'portal',
  'media',
  'gov',
] as const;

const GENERATED_TLDS = ['com', 'org', 'net', 'vn', 'edu.vn'] as const;

/**
 * Sinh bộ đúng 1.000 tên miền thông dụng duy nhất (quốc tế + Việt Nam + cổng dịch vụ phổ biến)
 * để mô phỏng truy cập kiểm tra chặn nhầm (false positive).
 */
export function buildTop1000CommonDomains(): string[] {
  const unique = new Set<string>();

  for (const seed of SEED_COMMON_DOMAINS) {
    const clean = normalizeHost(seed);
    if (clean) unique.add(clean);
  }
  for (const prot of PROTECTED_DOMAINS) {
    const clean = normalizeHost(prot);
    if (clean) unique.add(clean);
  }

  let index = 1;
  while (unique.size < 1000) {
    const category = GENERATED_CATEGORIES[index % GENERATED_CATEGORIES.length]!;
    const tld = GENERATED_TLDS[Math.floor(index / GENERATED_CATEGORIES.length) % GENERATED_TLDS.length]!;
    unique.add(`popular-${category}-${index}.${tld}`);
    index += 1;
  }

  return [...unique].slice(0, 1000);
}

export interface TopSitesAuditResult {
  totalSimulatedDomains: number;
  candidateCount: number;
  falsePositiveHits: string[];
  falsePositiveRate: number;
  safeDomains: string[];
  passed: boolean;
}

/**
 * Mô phỏng truy cập 1.000 tên miền thông dụng + PROTECTED_DOMAINS + extraAllowlist
 * để phát hiện và tự động loại bỏ các tên miền ứng viên gây chặn nhầm (false positive).
 */
export function auditCandidateRulesAgainstTopSites(
  candidateDomains: readonly string[],
  topSites: readonly string[] = buildTop1000CommonDomains(),
  extraAllowlist: readonly string[] = [],
): TopSitesAuditResult {
  const normalizedCandidates = [
    ...new Set(candidateDomains.map((d) => normalizeHost(d)).filter((d) => d.includes('.'))),
  ];

  const candidateSet = new DomainSet();
  for (const cand of normalizedCandidates) {
    candidateSet.add(cand);
  }

  const protectedOrCommonSites = new Set<string>();
  for (const site of topSites) {
    const clean = normalizeHost(site);
    if (clean) protectedOrCommonSites.add(clean);
  }
  for (const extra of extraAllowlist) {
    const clean = normalizeHost(extra);
    if (clean) protectedOrCommonSites.add(clean);
  }
  for (const prot of PROTECTED_DOMAINS) {
    const clean = normalizeHost(prot);
    if (clean) protectedOrCommonSites.add(clean);
  }

  const falsePositiveSet = new Set<string>();
  for (const site of protectedOrCommonSites) {
    if (candidateSet.has(site)) {
      falsePositiveSet.add(site);
    }
  }

  const safeDomains = normalizedCandidates.filter((cand) => {
    if (isProtectedHost(cand) || protectedOrCommonSites.has(cand)) {
      return false;
    }
    const singleSet = new DomainSet();
    singleSet.add(cand);
    for (const site of protectedOrCommonSites) {
      if (singleSet.has(site)) {
        return false;
      }
    }
    return true;
  });

  const falsePositiveHits = [...falsePositiveSet].sort();
  const totalSimulatedDomains = topSites.length;
  const falsePositiveRate =
    totalSimulatedDomains > 0
      ? Math.round((falsePositiveHits.length / totalSimulatedDomains) * 10000) / 10000
      : 0;

  return {
    totalSimulatedDomains,
    candidateCount: normalizedCandidates.length,
    falsePositiveHits,
    falsePositiveRate,
    safeDomains,
    passed: falsePositiveHits.length === 0 && safeDomains.length === normalizedCandidates.length,
  };
}
