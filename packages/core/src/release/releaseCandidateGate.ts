export const STORE_METADATA_LIMITS = {
  playTitleMax: 30,
  playShortDescMax: 80,
  playFullDescMax: 4000,
  appleNameMax: 30,
  appleSubtitleMax: 30,
  appleKeywordsMax: 100,
} as const;

export const FORBIDDEN_MARKETING_PATTERNS: readonly {
  id: string;
  description: string;
  regex: RegExp;
}[] = [
  {
    id: 'overpromise-block-all',
    description: 'Khong duoc quang ba chan 100% moi quang cao',
    regex: /100%\s*(?:block|chặn|chan)\s*(?:every|all|mọi|moi)\s*(?:ad|quảng cáo|quang cao)/i,
  },
  {
    id: 'bypass-youtube-premium',
    description: 'Vi pham chinh sach cua hang (bypass YouTube Premium)',
    regex: /bypass\s+youtube\s+premium/i,
  },
  {
    id: 'decrypt-https',
    description: 'Khong duoc goi y giai ma HTTPS',
    regex: /decrypt\s+https/i,
  },
];

export interface StoreListingCopyInput {
  playTitleVi: string;
  playShortDescVi: string;
  playTitleEn: string;
  playShortDescEn: string;
  appleNameEn: string;
  appleSubtitleEn: string;
  appleKeywordsEn: string;
  fullDescriptions: readonly string[];
}

export interface StoreListingCopyValidationResult {
  passed: boolean;
  violations: string[];
}

export interface ReleaseCandidateAuditInput {
  googlePlayListingMd: string;
  appStoreListingMd: string;
  screenshotsVideoMd: string;
  landingHtml: string;
  faqSupportMd: string;
  appReviewDossierMd: string;
  packageVersion: string;
  iosMarketingVersion: string;
}

export interface ReleaseCandidateCheckItem {
  id: string;
  title: string;
  passed: boolean;
  detail: string;
}

export interface ReleaseCandidateAuditReport {
  passed: boolean;
  passedCount: number;
  total: number;
  checks: ReleaseCandidateCheckItem[];
}

function findForbiddenMarketingClaims(text: string): string[] {
  const hits: string[] = [];
  for (const rule of FORBIDDEN_MARKETING_PATTERNS) {
    if (rule.regex.test(text)) {
      hits.push(rule.id);
    }
  }

  for (const line of text.split(/\r?\n/)) {
    if (/\bmitm\b/i.test(line)) {
      const negated = /(?:không|khong|no|zero|without|never|chống|chong)/i.test(line);
      if (!negated) {
        hits.push('unnegated-mitm-claim');
        break;
      }
    }
  }

  return hits;
}

export function isValidReleaseCandidateVersion(version: string): boolean {
  return /^\d+\.\d+\.\d+(-rc\.\d+)?$/.test(version.trim());
}

export function isValidAppleMarketingVersion(version: string): boolean {
  return /^\d+\.\d+\.\d+$/.test(version.trim());
}

/**
 * Kiểm tra độ dài ký tự metadata Google Play / Apple App Store và phát hiện tuyên bố quảng bá vi phạm.
 */
export function validateStoreListingCopy(
  input: StoreListingCopyInput,
): StoreListingCopyValidationResult {
  const violations: string[] = [];

  if (!input.playTitleVi.trim() || input.playTitleVi.length > STORE_METADATA_LIMITS.playTitleMax) {
    violations.push(`playTitleVi vuot gioi han ${STORE_METADATA_LIMITS.playTitleMax} ky tu (${input.playTitleVi.length})`);
  }
  if (!input.playShortDescVi.trim() || input.playShortDescVi.length > STORE_METADATA_LIMITS.playShortDescMax) {
    violations.push(`playShortDescVi vuot gioi han ${STORE_METADATA_LIMITS.playShortDescMax} ky tu (${input.playShortDescVi.length})`);
  }
  if (!input.playTitleEn.trim() || input.playTitleEn.length > STORE_METADATA_LIMITS.playTitleMax) {
    violations.push(`playTitleEn vuot gioi han ${STORE_METADATA_LIMITS.playTitleMax} ky tu (${input.playTitleEn.length})`);
  }
  if (!input.playShortDescEn.trim() || input.playShortDescEn.length > STORE_METADATA_LIMITS.playShortDescMax) {
    violations.push(`playShortDescEn vuot gioi han ${STORE_METADATA_LIMITS.playShortDescMax} ky tu (${input.playShortDescEn.length})`);
  }
  if (!input.appleNameEn.trim() || input.appleNameEn.length > STORE_METADATA_LIMITS.appleNameMax) {
    violations.push(`appleNameEn vuot gioi han ${STORE_METADATA_LIMITS.appleNameMax} ky tu (${input.appleNameEn.length})`);
  }
  if (!input.appleSubtitleEn.trim() || input.appleSubtitleEn.length > STORE_METADATA_LIMITS.appleSubtitleMax) {
    violations.push(`appleSubtitleEn vuot gioi han ${STORE_METADATA_LIMITS.appleSubtitleMax} ky tu (${input.appleSubtitleEn.length})`);
  }
  if (!input.appleKeywordsEn.trim() || input.appleKeywordsEn.length > STORE_METADATA_LIMITS.appleKeywordsMax) {
    violations.push(`appleKeywordsEn vuot gioi han ${STORE_METADATA_LIMITS.appleKeywordsMax} ky tu (${input.appleKeywordsEn.length})`);
  }

  for (const desc of input.fullDescriptions) {
    if (desc.length > STORE_METADATA_LIMITS.playFullDescMax) {
      violations.push(`fullDescription vuot gioi han ${STORE_METADATA_LIMITS.playFullDescMax} ky tu`);
    }
    const claims = findForbiddenMarketingClaims(desc);
    for (const c of claims) {
      violations.push(`Phat hien tuyen bo vi pham chinh sach: ${c}`);
    }
  }

  return {
    passed: violations.length === 0,
    violations,
  };
}

/**
 * Kiểm định toàn bộ tài sản Release Candidate (`store-assets/`, `website/`, `FAQ`, `App Review Dossier`, version).
 */
export function auditReleaseCandidateAssets(
  input: ReleaseCandidateAuditInput,
): ReleaseCandidateAuditReport {
  const combinedStoreText = [
    input.googlePlayListingMd,
    input.appStoreListingMd,
    input.screenshotsVideoMd,
  ].join('\n');

  const hasThirdPartyTracker =
    /(google-analytics|googletagmanager|fbevents|doubleclick\.net)/i.test(
      input.landingHtml,
    );

  const checks: ReleaseCandidateCheckItem[] = [
    {
      id: 'rc-store-listings-bilingual',
      title: 'Store listings Google Play & App Store song ngu vi/en',
      passed:
        input.googlePlayListingMd.includes('vi-VN') &&
        input.googlePlayListingMd.includes('en-US') &&
        input.appStoreListingMd.includes('en-US') &&
        input.appStoreListingMd.includes('vi') &&
        input.screenshotsVideoMd.includes('01') &&
        input.screenshotsVideoMd.includes('06'),
      detail: 'Du 2 ngon ngu va kich ban 6 screenshot + video 30s',
    },
    {
      id: 'rc-no-forbidden-claims',
      title: 'Khong chua tuyen bo quang ba qua muc / vi pham chinh sach',
      passed: findForbiddenMarketingClaims(combinedStoreText).length === 0,
      detail: 'Tuan thu Quy tac 8 (DNS Shield & Privacy Browser)',
    },
    {
      id: 'rc-landing-page-clean',
      title: 'Landing page co <title> va 0 ma theo doi ben thu 3',
      passed:
        /<title>[\s\S]+?<\/title>/i.test(input.landingHtml) &&
        !hasThirdPartyTracker,
      detail: 'Khong nhung GA/GTM/Pixel/DoubleClick vao website/',
    },
    {
      id: 'rc-faq-and-dossier-complete',
      title: 'FAQ & App Review Dossier khai bao VpnService, StoreKit 2, PROTECTED_DOMAINS',
      passed:
        input.faqSupportMd.includes('PROTECTED_DOMAINS') &&
        input.appReviewDossierMd.includes('VpnService') &&
        input.appReviewDossierMd.includes('StoreKit 2') &&
        input.appReviewDossierMd.includes('PROTECTED_DOMAINS'),
      detail: 'Ho so review day du cho ca Google Play & Apple App Store',
    },
    {
      id: 'rc-version-format-valid',
      title: 'Version semver hop le (ho tro -rc.N)',
      passed: isValidReleaseCandidateVersion(input.packageVersion),
      detail: `packageVersion=${input.packageVersion}`,
    },
    {
      id: 'rc-ios-marketing-numeric',
      title: 'Apple MARKETING_VERSION dung dinh dang so X.Y.Z (khong co -rc)',
      passed: isValidAppleMarketingVersion(input.iosMarketingVersion),
      detail: `iosMarketingVersion=${input.iosMarketingVersion}`,
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passed: passedCount === checks.length,
    passedCount,
    total: checks.length,
    checks,
  };
}
