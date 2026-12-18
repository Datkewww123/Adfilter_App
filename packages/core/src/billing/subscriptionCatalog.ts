export type PlanTier = 'free' | 'pro';
export type BillingPeriod = 'monthly' | 'yearly' | 'lifetime';

export type ProFeatureKey =
  | 'dns_shield_basic'
  | 'browser_cosmetic_basic'
  | 'protection_mode_strict'
  | 'custom_abp_rules_unlimited'
  | 'safari_4_blocker_packs'
  | 'home_screen_widgets'
  | 'priority_ota_rules'
  | 'smart_tv_cast_clean'
  | 'smart_dns_family';

export const FREE_CUSTOM_RULES_LIMIT = 20;

export interface SubscriptionProductSku {
  sku: string;
  tier: 'pro';
  period: BillingPeriod;
  displayNameVi: string;
  displayNameEn: string;
  priceVnd: number;
  priceUsd: number;
  formattedPriceVi: string;
  formattedPriceEn: string;
  playStoreProductId: string;
  appStoreProductId: string;
  freeTrialDays: number;
  badgeVi?: string;
  badgeEn?: string;
}

/**
 * Danh mục 3 gói cước chính thức của AdFilter Mobile Pro (Google Play Billing & StoreKit 2).
 */
export const SUBSCRIPTION_PRODUCTS: readonly SubscriptionProductSku[] = [
  {
    sku: 'adfilter_pro_monthly',
    tier: 'pro',
    period: 'monthly',
    displayNameVi: 'AdFilter Pro Hàng Tháng',
    displayNameEn: 'AdFilter Pro Monthly',
    priceVnd: 49_000,
    priceUsd: 2.99,
    formattedPriceVi: '49.000₫ / tháng',
    formattedPriceEn: '$2.99 / month',
    playStoreProductId: 'adfilter_pro_monthly',
    appStoreProductId: 'com.adfilter.mobile.pro.monthly',
    freeTrialDays: 7,
  },
  {
    sku: 'adfilter_pro_yearly',
    tier: 'pro',
    period: 'yearly',
    displayNameVi: 'AdFilter Pro Hàng Năm',
    displayNameEn: 'AdFilter Pro Yearly',
    priceVnd: 399_000,
    priceUsd: 19.99,
    formattedPriceVi: '399.000₫ / năm',
    formattedPriceEn: '$19.99 / year',
    playStoreProductId: 'adfilter_pro_yearly',
    appStoreProductId: 'com.adfilter.mobile.pro.yearly',
    freeTrialDays: 14,
    badgeVi: 'Tiết kiệm 32%',
    badgeEn: 'Save 32%',
  },
  {
    sku: 'adfilter_pro_lifetime',
    tier: 'pro',
    period: 'lifetime',
    displayNameVi: 'AdFilter Pro Trọn Đời',
    displayNameEn: 'AdFilter Pro Lifetime',
    priceVnd: 999_000,
    priceUsd: 49.99,
    formattedPriceVi: '999.000₫ (1 lần)',
    formattedPriceEn: '$49.99 (one-time)',
    playStoreProductId: 'adfilter_pro_lifetime',
    appStoreProductId: 'com.adfilter.mobile.pro.lifetime',
    freeTrialDays: 0,
    badgeVi: 'Không gia hạn',
    badgeEn: 'No renewal',
  },
];

export interface FeatureComparisonRow {
  key: ProFeatureKey;
  labelVi: string;
  labelEn: string;
  includedInFree: boolean;
  includedInPro: boolean;
  freeNoteVi?: string;
  freeNoteEn?: string;
}

/**
 * Ma trận so sánh tính năng giữa gói Free và gói Pro (Phase 15 T2).
 */
export const PRO_FEATURE_MATRIX: readonly FeatureComparisonRow[] = [
  {
    key: 'dns_shield_basic',
    labelVi: 'Khiên VPN DNS Cục bộ & Safari cơ bản',
    labelEn: 'Local DNS VPN Shield & Basic Safari Blocker',
    includedInFree: true,
    includedInPro: true,
  },
  {
    key: 'browser_cosmetic_basic',
    labelVi: 'Trình duyệt tích hợp & YouTube Mobile Defuser',
    labelEn: 'Protected In-App Browser & YouTube Defuser',
    includedInFree: true,
    includedInPro: true,
  },
  {
    key: 'protection_mode_strict',
    labelVi: 'Chế độ bảo vệ Nghiêm ngặt (Trackers / Malware / Phishing)',
    labelEn: 'Strict Threat Protection (Trackers / Malware / Phishing)',
    includedInFree: false,
    includedInPro: true,
  },
  {
    key: 'custom_abp_rules_unlimited',
    labelVi: 'Luật tùy chỉnh ABP / Hosts không giới hạn',
    labelEn: 'Unlimited Custom ABP / Hosts Rules',
    includedInFree: false,
    includedInPro: true,
    freeNoteVi: `Tối đa ${FREE_CUSTOM_RULES_LIMIT} dòng ở gói Free`,
    freeNoteEn: `Up to ${FREE_CUSTOM_RULES_LIMIT} lines on Free`,
  },
  {
    key: 'safari_4_blocker_packs',
    labelVi: 'Đầy đủ 4 gói Safari Content Blocker chuyên biệt iOS',
    labelEn: 'All 4 Specialized iOS Safari Content Blocker Packs',
    includedInFree: false,
    includedInPro: true,
  },
  {
    key: 'home_screen_widgets',
    labelVi: 'Widget trạng thái Khiên trên Màn hình chính',
    labelEn: 'Android & iOS Home Screen Shield Widgets',
    includedInFree: false,
    includedInPro: true,
  },
  {
    key: 'priority_ota_rules',
    labelVi: 'Cập nhật luật AI Sentinel ký số Ed25519 ưu tiên',
    labelEn: 'Priority Ed25519-Signed AI Sentinel OTA Rules',
    includedInFree: false,
    includedInPro: true,
  },
  {
    key: 'smart_tv_cast_clean',
    labelVi: 'Truyền phát video sạch QC lên Smart TV (Cast / AirPlay / DLNA)',
    labelEn: 'Ad-Free Video Casting to Smart TV (Cast / AirPlay / DLNA)',
    includedInFree: false,
    includedInPro: true,
  },
  {
    key: 'smart_dns_family',
    labelVi: 'AdFilter Smart DNS gia đình cho Tizen / webOS / Router',
    labelEn: 'AdFilter Smart DNS for Tizen / webOS / Home Router',
    includedInFree: false,
    includedInPro: true,
  },
];

export function getProductBySku(sku: string): SubscriptionProductSku | undefined {
  const clean = sku.trim();
  return SUBSCRIPTION_PRODUCTS.find(
    (p) =>
      p.sku === clean ||
      p.playStoreProductId === clean ||
      p.appStoreProductId === clean,
  );
}

export function isFeatureIncludedInTier(
  feature: ProFeatureKey,
  tier: PlanTier,
): boolean {
  const row = PRO_FEATURE_MATRIX.find((r) => r.key === feature);
  if (!row) return false;
  return tier === 'pro' ? row.includedInPro : row.includedInFree;
}
