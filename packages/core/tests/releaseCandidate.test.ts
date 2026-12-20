import { describe, expect, test } from 'vitest';
import {
  auditReleaseCandidateAssets,
  isValidAppleMarketingVersion,
  isValidReleaseCandidateVersion,
  validateStoreListingCopy,
} from '../src/index';

describe('Phase 19 Release Candidate: Store Copy & Asset Compliance Gate', () => {
  test('validateStoreListingCopy accepts compliant copy and rejects length/policy violations', () => {
    const valid = validateStoreListingCopy({
      playTitleVi: 'AdFilter — Khiên DNS Riêng tư',
      playShortDescVi: 'Khiên DNS cục bộ & trình duyệt bảo mật. Không giải mã HTTPS, bảo vệ ngân hàng.',
      playTitleEn: 'AdFilter — Private DNS Shield',
      playShortDescEn: 'Local DNS shield & privacy browser. Zero HTTPS decryption, keeps banking safe.',
      appleNameEn: 'AdFilter — Private DNS Shield',
      appleSubtitleEn: 'DNS Shield & Privacy Browser',
      appleKeywordsEn:
        'adblock,dns shield,privacy browser,tracker blocker,safari extension,doh,private dns,filter',
      fullDescriptions: [
        'Local DNS Shield with Zero HTTPS decryption (No MITM) and PROTECTED_DOMAINS.',
      ],
    });
    expect(valid.passed).toBe(true);
    expect(valid.violations).toHaveLength(0);

    const invalid = validateStoreListingCopy({
      playTitleVi: 'Tieu de dai vuot qua gioi han ba muoi ky tu cua Google Play',
      playShortDescVi: 'a'.repeat(85),
      playTitleEn: 'Valid Title',
      playShortDescEn: 'Valid short description',
      appleNameEn: 'Valid Apple Name',
      appleSubtitleEn: 'Valid Subtitle',
      appleKeywordsEn: 'k,'.repeat(60),
      fullDescriptions: ['We bypass YouTube Premium and decrypt HTTPS traffic.'],
    });
    expect(invalid.passed).toBe(false);
    expect(invalid.violations.length).toBeGreaterThanOrEqual(4);
  });

  test('auditReleaseCandidateAssets enforces zero-tracker landing page and numeric iOS MARKETING_VERSION', () => {
    expect(isValidReleaseCandidateVersion('1.0.0-rc.1')).toBe(true);
    expect(isValidAppleMarketingVersion('1.0.0')).toBe(true);
    expect(isValidAppleMarketingVersion('1.0.0-rc.1')).toBe(false);

    const validReport = auditReleaseCandidateAssets({
      googlePlayListingMd: 'vi-VN en-US Không MITM',
      appStoreListingMd: 'en-US vi No MITM',
      screenshotsVideoMd: '01 06',
      landingHtml: '<html><head><title>AdFilter</title></head></html>',
      faqSupportMd: 'PROTECTED_DOMAINS',
      appReviewDossierMd: 'VpnService StoreKit 2 PROTECTED_DOMAINS',
      packageVersion: '1.0.0-rc.1',
      iosMarketingVersion: '1.0.0',
    });
    expect(validReport.passed).toBe(true);
    expect(validReport.passedCount).toBe(validReport.total);

    const badReport = auditReleaseCandidateAssets({
      googlePlayListingMd: 'vi-VN en-US',
      appStoreListingMd: 'en-US vi',
      screenshotsVideoMd: '01 06',
      landingHtml: '<title>Bad</title><script src="https://googletagmanager.com/g.js"></script>',
      faqSupportMd: 'PROTECTED_DOMAINS',
      appReviewDossierMd: 'VpnService StoreKit 2 PROTECTED_DOMAINS',
      packageVersion: '1.0.0-rc.1',
      iosMarketingVersion: '1.0.0-rc.1',
    });
    expect(badReport.passed).toBe(false);
    expect(badReport.checks.find((c) => c.id === 'rc-landing-page-clean')?.passed).toBe(false);
    expect(badReport.checks.find((c) => c.id === 'rc-ios-marketing-numeric')?.passed).toBe(false);
  });
});
