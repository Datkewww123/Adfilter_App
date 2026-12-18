import {
  FREE_CUSTOM_RULES_LIMIT,
  type PlanTier,
  type ProFeatureKey,
  getProductBySku,
  isFeatureIncludedInTier,
} from './subscriptionCatalog';

export type BillingStorePlatform = 'google_play' | 'app_store' | 'sandbox';
export type PurchaseState =
  | 'active'
  | 'grace_period'
  | 'expired'
  | 'cancelled'
  | 'revoked'
  | 'pending';

export interface PurchaseReceiptRecord {
  transactionId: string;
  productId: string;
  platform: BillingStorePlatform;
  state: PurchaseState;
  purchasedAt: string;
  expiresAt: string | null;
  isSandbox: boolean;
  autoRenewing: boolean;
}

export interface EntitlementSnapshot {
  tier: PlanTier;
  activeProductId: string | null;
  status: PurchaseState | 'none';
  expiresAt: string | null;
  autoRenewing: boolean;
  isSandbox: boolean;
  platform: BillingStorePlatform | null;
  lastSyncedAt: string | null;
}

/**
 * Kiểm tra định dạng cơ bản của biên lai từ Google Play Billing / App Store StoreKit 2.
 */
export function verifyReceiptFormat(receipt: PurchaseReceiptRecord): {
  valid: boolean;
  reason?: string;
} {
  if (!receipt.transactionId || receipt.transactionId.trim().length < 3) {
    return { valid: false, reason: 'Thieu transactionId hop le trong bien lai.' };
  }

  const product = getProductBySku(receipt.productId);
  if (!product) {
    return { valid: false, reason: `SKU khong ton tai: ${receipt.productId}` };
  }

  const purchasedMs = Date.parse(receipt.purchasedAt);
  if (Number.isNaN(purchasedMs)) {
    return { valid: false, reason: 'Ngay mua purchasedAt khong hop le.' };
  }

  if (product.period !== 'lifetime') {
    if (!receipt.expiresAt || Number.isNaN(Date.parse(receipt.expiresAt))) {
      return { valid: false, reason: 'Goi dinh ky bat buoc co expiresAt hop le.' };
    }
  }

  return { valid: true };
}

/**
 * Kiểm tra hạn mức luật tùy chỉnh ABP / Hosts:
 * - Gói Pro: không giới hạn (`limit: null`).
 * - Gói Free: tối đa `FREE_CUSTOM_RULES_LIMIT` (20 dòng).
 */
export function canAddCustomRulesCount(
  currentTier: PlanTier,
  totalRuleCount: number,
): { allowed: boolean; limit: number | null; reasonVi?: string } {
  if (currentTier === 'pro') {
    return { allowed: true, limit: null };
  }

  if (totalRuleCount <= FREE_CUSTOM_RULES_LIMIT) {
    return { allowed: true, limit: FREE_CUSTOM_RULES_LIMIT };
  }

  return {
    allowed: false,
    limit: FREE_CUSTOM_RULES_LIMIT,
    reasonVi: `Goi Free gioi han toi da ${FREE_CUSTOM_RULES_LIMIT} dong luat tuy chinh. Nang cap AdFilter Pro de dung khong gioi han.`,
  };
}

function isReceiptCurrentlyEntitled(
  receipt: PurchaseReceiptRecord,
  nowMs: number,
): boolean {
  const product = getProductBySku(receipt.productId);
  if (!product) return false;
  if (receipt.state === 'revoked' || receipt.state === 'expired' || receipt.state === 'pending') {
    return false;
  }
  if (product.period === 'lifetime') {
    return receipt.state === 'active';
  }
  if (!receipt.expiresAt) return false;
  const expiresMs = Date.parse(receipt.expiresAt);
  return !Number.isNaN(expiresMs) && expiresMs > nowMs;
}

function receiptPriorityScore(receipt: PurchaseReceiptRecord, nowMs: number): number {
  const product = getProductBySku(receipt.productId);
  if (!product) return 0;
  const activeBonus = isReceiptCurrentlyEntitled(receipt, nowMs) ? 100 : 0;
  const periodScore =
    product.period === 'lifetime' ? 30 : product.period === 'yearly' ? 20 : 10;
  return activeBonus + periodScore;
}

function createFreeSnapshot(nowMs?: number): EntitlementSnapshot {
  return {
    tier: 'free',
    activeProductId: null,
    status: 'none',
    expiresAt: null,
    autoRenewing: false,
    isSandbox: false,
    platform: null,
    lastSyncedAt: typeof nowMs === 'number' ? new Date(nowMs).toISOString() : null,
  };
}

/**
 * Bộ quản lý trạng thái quyền lợi Free / Pro (kích hoạt, khôi phục mua, hủy gia hạn, hết hạn/thu hồi).
 */
export class EntitlementManager {
  private snapshot: EntitlementSnapshot = createFreeSnapshot();

  applyVerifiedReceipt(
    receipt: PurchaseReceiptRecord,
    nowMs: number = Date.now(),
  ): EntitlementSnapshot {
    const check = verifyReceiptFormat(receipt);
    if (!check.valid) {
      return this.getSnapshot(nowMs);
    }

    const product = getProductBySku(receipt.productId)!;
    const entitled = isReceiptCurrentlyEntitled(receipt, nowMs);

    this.snapshot = {
      tier: entitled ? 'pro' : 'free',
      activeProductId: product.sku,
      status: entitled ? receipt.state : receipt.state === 'revoked' ? 'revoked' : 'expired',
      expiresAt: product.period === 'lifetime' ? null : receipt.expiresAt,
      autoRenewing: entitled && product.period !== 'lifetime' ? receipt.autoRenewing : false,
      isSandbox: receipt.isSandbox,
      platform: receipt.platform,
      lastSyncedAt: new Date(nowMs).toISOString(),
    };

    return this.getSnapshot(nowMs);
  }

  restorePurchases(
    receipts: readonly PurchaseReceiptRecord[],
    nowMs: number = Date.now(),
  ): { restoredCount: number; snapshot: EntitlementSnapshot } {
    const validReceipts = receipts.filter((r) => verifyReceiptFormat(r).valid);
    const activeReceipts = validReceipts.filter((r) => isReceiptCurrentlyEntitled(r, nowMs));

    if (activeReceipts.length === 0) {
      const latestInactive = validReceipts[validReceipts.length - 1];
      if (latestInactive) {
        this.applyVerifiedReceipt(latestInactive, nowMs);
      }
      return { restoredCount: 0, snapshot: this.getSnapshot(nowMs) };
    }

    const best = [...activeReceipts].sort(
      (a, b) => receiptPriorityScore(b, nowMs) - receiptPriorityScore(a, nowMs),
    )[0]!;
    const updated = this.applyVerifiedReceipt(best, nowMs);

    return {
      restoredCount: activeReceipts.length,
      snapshot: updated,
    };
  }

  cancelAutoRenew(nowMs: number = Date.now()): EntitlementSnapshot {
    const current = this.getSnapshot(nowMs);
    this.snapshot = {
      ...current,
      autoRenewing: false,
      lastSyncedAt: new Date(nowMs).toISOString(),
    };
    return { ...this.snapshot };
  }

  getSnapshot(nowMs: number = Date.now()): EntitlementSnapshot {
    if (
      this.snapshot.tier === 'pro' &&
      this.snapshot.expiresAt !== null
    ) {
      const expiresMs = Date.parse(this.snapshot.expiresAt);
      if (Number.isNaN(expiresMs) || expiresMs <= nowMs) {
        this.snapshot = {
          ...this.snapshot,
          tier: 'free',
          status: 'expired',
          autoRenewing: false,
          lastSyncedAt: new Date(nowMs).toISOString(),
        };
      }
    }

    return { ...this.snapshot };
  }

  hasFeature(feature: ProFeatureKey, nowMs: number = Date.now()): boolean {
    const snap = this.getSnapshot(nowMs);
    return isFeatureIncludedInTier(feature, snap.tier);
  }

  reset(): void {
    this.snapshot = createFreeSnapshot();
  }
}

/**
 * Chạy kịch bản test Sandbox giả lập cả 2 nền tảng Google Play & App Store StoreKit 2 (Phase 15 T5).
 */
export function runBillingSandboxSmokeTest(): {
  passed: boolean;
  scenariosChecked: number;
} {
  const manager = new EntitlementManager();
  const baseNow = Date.UTC(2026, 11, 17, 8, 0, 0);
  const oneDay = 86_400_000;

  // 1. Google Play Sandbox: mua Monthly -> cancel auto-renew -> hết hạn hạ về Free
  const playMonthly: PurchaseReceiptRecord = {
    transactionId: 'GPA.sandbox-001',
    productId: 'adfilter_pro_monthly',
    platform: 'google_play',
    state: 'active',
    purchasedAt: new Date(baseNow).toISOString(),
    expiresAt: new Date(baseNow + 30 * oneDay).toISOString(),
    isSandbox: true,
    autoRenewing: true,
  };
  const s1 = manager.applyVerifiedReceipt(playMonthly, baseNow);
  const s1Cancel = manager.cancelAutoRenew(baseNow + oneDay);
  const s1Expired = manager.getSnapshot(baseNow + 31 * oneDay);

  const playOk =
    s1.tier === 'pro' &&
    s1Cancel.tier === 'pro' &&
    s1Cancel.autoRenewing === false &&
    s1Expired.tier === 'free' &&
    s1Expired.status === 'expired';

  // 2. Apple App Store StoreKit 2 Sandbox: restore Yearly + nâng cấp Lifetime + revoke
  manager.reset();
  const iosYearly: PurchaseReceiptRecord = {
    transactionId: '2000000999888111',
    productId: 'com.adfilter.mobile.pro.yearly',
    platform: 'app_store',
    state: 'active',
    purchasedAt: new Date(baseNow).toISOString(),
    expiresAt: new Date(baseNow + 365 * oneDay).toISOString(),
    isSandbox: true,
    autoRenewing: true,
  };
  const restored = manager.restorePurchases([iosYearly], baseNow);

  const iosLifetime: PurchaseReceiptRecord = {
    transactionId: '2000000999888222',
    productId: 'com.adfilter.mobile.pro.lifetime',
    platform: 'app_store',
    state: 'active',
    purchasedAt: new Date(baseNow + oneDay).toISOString(),
    expiresAt: null,
    isSandbox: true,
    autoRenewing: false,
  };
  const s2Life = manager.applyVerifiedReceipt(iosLifetime, baseNow + oneDay);
  const s2Future = manager.getSnapshot(baseNow + 5000 * oneDay);
  const s2Revoked = manager.applyVerifiedReceipt(
    { ...iosLifetime, state: 'revoked' },
    baseNow + 2 * oneDay,
  );

  const iosOk =
    restored.restoredCount === 1 &&
    restored.snapshot.tier === 'pro' &&
    s2Life.expiresAt === null &&
    s2Future.tier === 'pro' &&
    s2Revoked.tier === 'free' &&
    s2Revoked.status === 'revoked';

  return {
    passed: playOk && iosOk,
    scenariosChecked: 2,
  };
}
