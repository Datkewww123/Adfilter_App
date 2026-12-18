import { describe, expect, it } from 'vitest';
import {
  EntitlementManager,
  FREE_CUSTOM_RULES_LIMIT,
  PRO_FEATURE_MATRIX,
  SUBSCRIPTION_PRODUCTS,
  canAddCustomRulesCount,
  getProductBySku,
  isFeatureIncludedInTier,
  runBillingSandboxSmokeTest,
} from '../src/index';

describe('Subscription Catalog, EntitlementManager & Sandbox Billing (Phase 15 Day 1 & 2)', () => {
  it('defines 3 valid SKUs, 9-feature matrix and Free 20-rule custom quota', () => {
    expect(SUBSCRIPTION_PRODUCTS).toHaveLength(3);
    expect(getProductBySku('adfilter_pro_monthly')?.priceVnd).toBe(49_000);
    expect(getProductBySku('adfilter_pro_yearly')?.badgeVi).toBe('Tiết kiệm 32%');
    expect(getProductBySku('com.adfilter.mobile.pro.lifetime')?.period).toBe('lifetime');
    expect(FREE_CUSTOM_RULES_LIMIT).toBe(20);

    expect(PRO_FEATURE_MATRIX).toHaveLength(9);
    expect(isFeatureIncludedInTier('dns_shield_basic', 'free')).toBe(true);
    expect(isFeatureIncludedInTier('smart_tv_cast_clean', 'free')).toBe(false);
    expect(isFeatureIncludedInTier('smart_tv_cast_clean', 'pro')).toBe(true);

    expect(canAddCustomRulesCount('free', 20).allowed).toBe(true);
    expect(canAddCustomRulesCount('free', 21).allowed).toBe(false);
    expect(canAddCustomRulesCount('pro', 500).allowed).toBe(true);
  });

  it('handles purchase activation, restore purchases, auto-renew cancel, expiry/revoke and 2-platform sandbox smoke', () => {
    const manager = new EntitlementManager();
    const now = Date.UTC(2026, 11, 17, 10, 0, 0);

    expect(manager.getSnapshot(now).tier).toBe('free');
    expect(manager.hasFeature('protection_mode_strict', now)).toBe(false);

    const yearlySnap = manager.applyVerifiedReceipt(
      {
        transactionId: 'tx-yearly-1',
        productId: 'adfilter_pro_yearly',
        platform: 'google_play',
        state: 'active',
        purchasedAt: new Date(now).toISOString(),
        expiresAt: new Date(now + 365 * 86_400_000).toISOString(),
        isSandbox: true,
        autoRenewing: true,
      },
      now,
    );
    expect(yearlySnap.tier).toBe('pro');
    expect(manager.hasFeature('protection_mode_strict', now)).toBe(true);

    const cancelled = manager.cancelAutoRenew(now + 1000);
    expect(cancelled.tier).toBe('pro');
    expect(cancelled.autoRenewing).toBe(false);

    const expired = manager.getSnapshot(now + 366 * 86_400_000);
    expect(expired.tier).toBe('free');
    expect(expired.status).toBe('expired');

    const smoke = runBillingSandboxSmokeTest();
    expect(smoke.passed).toBe(true);
    expect(smoke.scenariosChecked).toBe(2);
  });
});
