import { describe, expect, it } from 'vitest';
import {
  FREE_CUSTOM_RULES_LIMIT,
  PRO_FEATURE_MATRIX,
  SUBSCRIPTION_PRODUCTS,
  getProductBySku,
  isFeatureIncludedInTier,
} from '../src/index';

describe('Subscription Catalog & Free/Pro Feature Matrix (Phase 15 Day 1)', () => {
  it('defines 3 valid SKUs and full 9-feature comparison matrix', () => {
    expect(SUBSCRIPTION_PRODUCTS).toHaveLength(3);
    expect(getProductBySku('adfilter_pro_monthly')?.priceVnd).toBe(49_000);
    expect(getProductBySku('adfilter_pro_yearly')?.badgeVi).toBe('Tiết kiệm 32%');
    expect(getProductBySku('com.adfilter.mobile.pro.lifetime')?.period).toBe('lifetime');
    expect(FREE_CUSTOM_RULES_LIMIT).toBe(20);

    expect(PRO_FEATURE_MATRIX).toHaveLength(9);
    expect(isFeatureIncludedInTier('dns_shield_basic', 'free')).toBe(true);
    expect(isFeatureIncludedInTier('browser_cosmetic_basic', 'free')).toBe(true);
    expect(isFeatureIncludedInTier('protection_mode_strict', 'free')).toBe(false);
    expect(isFeatureIncludedInTier('smart_tv_cast_clean', 'free')).toBe(false);
    expect(isFeatureIncludedInTier('smart_tv_cast_clean', 'pro')).toBe(true);
    expect(isFeatureIncludedInTier('custom_abp_rules_unlimited', 'pro')).toBe(true);
  });
});
