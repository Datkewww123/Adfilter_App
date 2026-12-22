import { isFeatureIncludedInTier } from '../billing/subscriptionCatalog';
import { DomainSet, isYouTubeHost } from '../domainMatcher';
import { isProtectedHost } from '../whitelist';

export interface SmartTvPhasePlan {
  phase: 21 | 22 | 23 | 24;
  id: string;
  nameVi: string;
  targetPlatforms: readonly string[];
  targetVersion: string;
  coreModulesReused: readonly string[];
}

export const SMART_TV_ECOSYSTEM_TARGETS: readonly SmartTvPhasePlan[] = [
  {
    phase: 21,
    id: 'android-tv-fire-tv',
    nameVi: 'Android TV / Google TV & Amazon Fire TV (10-foot UI, D-Pad)',
    targetPlatforms: ['Sony', 'Xiaomi', 'TCL', 'Casper', 'Fire Stick'],
    targetVersion: 'v1.1.0',
    coreModulesReused: ['domainMatcher', 'whitelist', 'webViewInject', 'cosmeticEngine'],
  },
  {
    phase: 22,
    id: 'clean-cast-airplay-dlna',
    nameVi: 'Truyền phát Video sạch QC (Google Cast, AirPlay 2, DLNA)',
    targetPlatforms: ['Samsung TV', 'LG TV', 'Apple TV', 'Chromecast'],
    targetVersion: 'v1.2.0',
    coreModulesReused: ['adFields', 'classifier', 'billing/subscriptionCatalog'],
  },
  {
    phase: 23,
    id: 'smart-dns-qr-linking',
    nameVi: 'AdFilter Smart DNS & Liên kết TV bằng mã QR',
    targetPlatforms: ['Tizen', 'webOS', 'tvOS', 'Wi-Fi Router'],
    targetVersion: 'v1.3.0',
    coreModulesReused: ['domainMatcher', 'dnsStats', 'protectionModes', 'whitelist'],
  },
  {
    phase: 24,
    id: 'native-tv-store-apps',
    nameVi: 'Đóng gói App gốc Samsung Tizen (.wgt), LG webOS (.ipk) & Apple tvOS',
    targetPlatforms: ['Samsung Apps', 'LG Content Store', 'Apple TV App Store'],
    targetVersion: 'v2.0.0',
    coreModulesReused: ['domainMatcher', 'dnsStats', 'billing/entitlementEngine'],
  },
];

export interface SmartTvCompatibilityReport {
  ready: boolean;
  targetsCount: number;
  checksPassed: number;
  totalChecks: number;
}

/**
 * Kiểm chứng `@adfilter/core` sẵn sàng tái sử dụng trực tiếp cho Giai đoạn F (Smart TV Phase 21–24):
 * chặn miền quảng cáo/ACR trên TV, giữ nguyên `PROTECTED_DOMAINS`, nhận diện luồng YouTube TV/Cast
 * và khóa quyền `smart_tv_cast_clean` đúng gói `pro`.
 */
export function verifyCoreSmartTvCompatibility(): SmartTvCompatibilityReport {
  const tvAdSet = new DomainSet();
  tvAdSet.add('ads.samsungads.com');
  tvAdSet.add('ad.lgsmartad.com');

  const checks = [
    tvAdSet.has('metrics.ads.samsungads.com'),
    tvAdSet.has('ad.lgsmartad.com'),
    isProtectedHost('vcbdigibank.vietcombank.com.vn'),
    isYouTubeHost('www.youtube.com') && isYouTubeHost('m.youtube.com'),
    !isFeatureIncludedInTier('smart_tv_cast_clean', 'free') &&
      isFeatureIncludedInTier('smart_tv_cast_clean', 'pro'),
  ];

  const checksPassed = checks.filter(Boolean).length;
  return {
    ready:
      checksPassed === checks.length &&
      SMART_TV_ECOSYSTEM_TARGETS.length === 4,
    targetsCount: SMART_TV_ECOSYSTEM_TARGETS.length,
    checksPassed,
    totalChecks: checks.length,
  };
}
