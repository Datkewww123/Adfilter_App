import {
  EntitlementManager,
  type EntitlementSnapshot,
  PRO_FEATURE_MATRIX,
  type ProFeatureKey,
  type PurchaseReceiptRecord,
  SUBSCRIPTION_PRODUCTS,
  type SubscriptionProductSku,
  getProductBySku,
} from '@adfilter/core';
import { NativeModules, Platform } from 'react-native';

export {
  PRO_FEATURE_MATRIX,
  SUBSCRIPTION_PRODUCTS,
  type EntitlementSnapshot,
  type ProFeatureKey,
  type PurchaseReceiptRecord,
  type SubscriptionProductSku,
};

interface NativeBillingSpec {
  queryProducts(): Promise<unknown[]>;
  purchaseProduct(sku: string): Promise<PurchaseReceiptRecord>;
  restorePurchases(): Promise<PurchaseReceiptRecord[]>;
  getManageSubscriptionUrl(): Promise<string>;
}

const nativeAndroidBilling = (
  NativeModules as { AdBillingModule?: NativeBillingSpec }
).AdBillingModule;

const nativeIosStoreKit = (
  NativeModules as { AdStoreKitModule?: NativeBillingSpec }
).AdStoreKitModule;

const entitlementManager = new EntitlementManager();
const sandboxReceipts: PurchaseReceiptRecord[] = [];
const listeners = new Set<(snap: EntitlementSnapshot) => void>();

function notifyListeners(): void {
  const snap = entitlementManager.getSnapshot();
  for (const listener of listeners) {
    listener({ ...snap });
  }
}

export function resetFallbackBillingForTests(): void {
  entitlementManager.reset();
  sandboxReceipts.length = 0;
  listeners.clear();
}

export async function getBillingProducts(): Promise<SubscriptionProductSku[]> {
  return [...SUBSCRIPTION_PRODUCTS];
}

export function getEntitlementSnapshot(): EntitlementSnapshot {
  return entitlementManager.getSnapshot();
}

export function hasProFeature(feature: ProFeatureKey): boolean {
  return entitlementManager.hasFeature(feature);
}

export async function purchaseSubscriptionSku(sku: string): Promise<{
  ok: boolean;
  snapshot: EntitlementSnapshot;
  messageVi: string;
  messageEn: string;
}> {
  const product = getProductBySku(sku);
  if (!product) {
    return {
      ok: false,
      snapshot: entitlementManager.getSnapshot(),
      messageVi: `Không tìm thấy gói đăng ký: ${sku}`,
      messageEn: `Unknown subscription SKU: ${sku}`,
    };
  }

  let receipt: PurchaseReceiptRecord | null = null;

  if (Platform.OS === 'android' && nativeAndroidBilling) {
    receipt = await nativeAndroidBilling.purchaseProduct(product.playStoreProductId);
  } else if (Platform.OS === 'ios' && nativeIosStoreKit) {
    receipt = await nativeIosStoreKit.purchaseProduct(product.appStoreProductId);
  } else {
    const nowMs = Date.now();
    const durationDays =
      product.period === 'yearly' ? 365 : product.period === 'monthly' ? 30 : 0;
    receipt = {
      transactionId: `sandbox-${product.sku}-${nowMs}`,
      productId: product.sku,
      platform: 'sandbox',
      state: 'active',
      purchasedAt: new Date(nowMs).toISOString(),
      expiresAt:
        product.period === 'lifetime'
          ? null
          : new Date(nowMs + durationDays * 86_400_000).toISOString(),
      isSandbox: true,
      autoRenewing: product.period !== 'lifetime',
    };
  }

  if (receipt) {
    sandboxReceipts.push(receipt);
    entitlementManager.applyVerifiedReceipt(receipt);
    notifyListeners();
  }

  const snap = entitlementManager.getSnapshot();
  return {
    ok: snap.tier === 'pro',
    snapshot: snap,
    messageVi: `Đã kích hoạt thành công ${product.displayNameVi} (${snap.isSandbox ? 'Sandbox' : 'Store'}).`,
    messageEn: `Activated ${product.displayNameEn} (${snap.isSandbox ? 'Sandbox' : 'Store'}).`,
  };
}

export async function restoreSubscriptionPurchases(): Promise<{
  restoredCount: number;
  snapshot: EntitlementSnapshot;
  messageVi: string;
  messageEn: string;
}> {
  let receiptsToRestore: PurchaseReceiptRecord[] = [...sandboxReceipts];

  if (Platform.OS === 'android' && nativeAndroidBilling) {
    const nativeList = await nativeAndroidBilling.restorePurchases();
    if (nativeList.length > 0) {
      receiptsToRestore = nativeList;
    }
  } else if (Platform.OS === 'ios' && nativeIosStoreKit) {
    const nativeList = await nativeIosStoreKit.restorePurchases();
    if (nativeList.length > 0) {
      receiptsToRestore = nativeList;
    }
  }

  const result = entitlementManager.restorePurchases(receiptsToRestore);
  notifyListeners();

  if (result.restoredCount > 0) {
    return {
      ...result,
      messageVi: `Đã khôi phục ${result.restoredCount} giao dịch Pro thành công.`,
      messageEn: `Restored ${result.restoredCount} Pro purchase(s) successfully.`,
    };
  }

  return {
    ...result,
    messageVi: 'Không tìm thấy giao dịch Pro còn hiệu lực để khôi phục.',
    messageEn: 'No active Pro purchases found to restore.',
  };
}

export function cancelSubscriptionAutoRenew(): EntitlementSnapshot {
  const updated = entitlementManager.cancelAutoRenew();
  notifyListeners();
  return updated;
}

export function getManageSubscriptionUrl(): string {
  if (Platform.OS === 'ios') {
    return 'https://apps.apple.com/account/subscriptions';
  }
  return 'https://play.google.com/store/account/subscriptions?package=com.adfiltermobile';
}

export function subscribeEntitlement(
  listener: (snap: EntitlementSnapshot) => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
