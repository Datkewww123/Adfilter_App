import React, { useEffect, useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  type EntitlementSnapshot,
  PRO_FEATURE_MATRIX,
  type SubscriptionProductSku,
  cancelSubscriptionAutoRenew,
  getBillingProducts,
  getEntitlementSnapshot,
  getManageSubscriptionUrl,
  purchaseSubscriptionSku,
  restoreSubscriptionPurchases,
  subscribeEntitlement,
} from '../billing/billingBridge';
import { type AppLanguage } from '../i18n';

export interface SubscriptionScreenProps {
  language?: AppLanguage;
  onBack?: () => void;
}

export function SubscriptionScreen({
  language = 'vi',
  onBack,
}: SubscriptionScreenProps): React.JSX.Element {
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 44;
  const isEn = language === 'en';
  const [products, setProducts] = useState<SubscriptionProductSku[]>([]);
  const [snapshot, setSnapshot] = useState<EntitlementSnapshot>(() => getEntitlementSnapshot());
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busySku, setBusySku] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getBillingProducts().then((list) => {
      if (active) setProducts(list);
    });
    const unsubscribe = subscribeEntitlement((next) => {
      if (active) setSnapshot(next);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const handlePurchase = async (sku: string): Promise<void> => {
    setBusySku(sku);
    try {
      const res = await purchaseSubscriptionSku(sku);
      setSnapshot(res.snapshot);
      setStatusMessage(isEn ? res.messageEn : res.messageVi);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setBusySku(null);
    }
  };

  const handleRestore = async (): Promise<void> => {
    const res = await restoreSubscriptionPurchases();
    setSnapshot(res.snapshot);
    setStatusMessage(isEn ? res.messageEn : res.messageVi);
  };

  const handleCancelAutoRenew = (): void => {
    const next = cancelSubscriptionAutoRenew();
    setSnapshot(next);
    setStatusMessage(
      isEn
        ? 'Auto-renewal disabled (Sandbox). Pro remains active until expiry.'
        : 'Đã hủy tự động gia hạn (Sandbox). Quyền Pro vẫn còn đến hết kỳ hiện tại.',
    );
  };

  const handleOpenStoreManage = (): void => {
    const url = getManageSubscriptionUrl();
    setStatusMessage(
      isEn ? `Subscription portal: ${url}` : `Mở trang quản lý Store: ${url}`,
    );
    void Linking.openURL(url).catch(() => {
      // Bỏ qua trong môi trường headless / test không có trình duyệt hệ thống
    });
  };

  const tierBadge =
    snapshot.tier === 'pro'
      ? snapshot.isSandbox
        ? 'PRO (SANDBOX)'
        : 'PRO'
      : 'FREE';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingTop: topInset + 16 }]}>
      <View style={styles.headerRow}>
        {onBack ? (
          <Pressable
            testID="subscription-back-button"
            onPress={onBack}
            style={styles.backBtn}>
            <Text style={styles.backBtnText}>{isEn ? '← Back' : '← Quay lại'}</Text>
          </Pressable>
        ) : null}
        <Text style={styles.title}>
          {isEn ? 'AdFilter Pro & Subscriptions' : 'Gói AdFilter Pro & Thanh toán'}
        </Text>
      </View>

      <View style={styles.card}>
        <View style={styles.statusHeader}>
          <Text style={styles.sectionTitle}>
            {isEn ? 'Current Plan' : 'Trạng thái gói hiện tại'}
          </Text>
          <View
            style={[
              styles.badge,
              snapshot.tier === 'pro' ? styles.badgePro : styles.badgeFree,
            ]}>
            <Text
              testID="subscription-tier-badge"
              style={styles.badgeText}>
              {tierBadge}
            </Text>
          </View>
        </View>

        <Text style={styles.metaText}>
          {snapshot.activeProductId
            ? `${isEn ? 'Active SKU:' : 'Gói đang dùng:'} ${snapshot.activeProductId}`
            : isEn
              ? 'Using Free tier (up to 20 custom ABP/Hosts rules).'
              : 'Đang dùng gói Miễn phí (tối đa 20 dòng luật tùy chỉnh).'}
        </Text>
        {snapshot.expiresAt ? (
          <Text style={styles.metaText}>
            {isEn ? 'Expires:' : 'Hết hạn:'} {snapshot.expiresAt.slice(0, 10)} •{' '}
            {snapshot.autoRenewing
              ? isEn
                ? 'Auto-renew ON'
                : 'Tự gia hạn: BẬT'
              : isEn
                ? 'Auto-renew OFF'
                : 'Tự gia hạn: TẮT'}
          </Text>
        ) : null}

        {snapshot.tier === 'pro' && snapshot.autoRenewing ? (
          <Pressable
            testID="cancel-autorenew-button"
            onPress={handleCancelAutoRenew}
            style={styles.warnBtn}>
            <Text style={styles.warnBtnText}>
              {isEn ? 'Cancel Auto-Renewal (Sandbox)' : 'Hủy tự động gia hạn (Sandbox)'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          {isEn ? 'Choose Your Plan' : 'Chọn gói nâng cấp Pro'}
        </Text>
        {products.map((product) => {
          const badge = isEn ? product.badgeEn : product.badgeVi;
          const isSelected = snapshot.activeProductId === product.sku && snapshot.tier === 'pro';
          return (
            <Pressable
              key={product.sku}
              testID={`purchase-sku-${product.sku}`}
              disabled={busySku !== null}
              onPress={() => {
                void handlePurchase(product.sku);
              }}
              style={[styles.skuCard, isSelected && styles.skuCardActive]}>
              <View style={styles.skuTopRow}>
                <Text style={styles.skuName}>
                  {isEn ? product.displayNameEn : product.displayNameVi}
                </Text>
                {badge ? (
                  <View style={styles.skuBadge}>
                    <Text style={styles.skuBadgeText}>{badge}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.skuPrice}>
                {isEn ? product.formattedPriceEn : product.formattedPriceVi}
              </Text>
              {product.freeTrialDays > 0 ? (
                <Text style={styles.skuHint}>
                  {isEn
                    ? `${product.freeTrialDays}-day free trial in Store`
                    : `Miễn phí dùng thử ${product.freeTrialDays} ngày đầu`}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          {isEn ? 'Free vs Pro Features' : 'So sánh quyền lợi Free & Pro'}
        </Text>
        {PRO_FEATURE_MATRIX.map((row) => (
          <View key={row.key} style={styles.matrixRow}>
            <Text style={styles.matrixLabel}>{isEn ? row.labelEn : row.labelVi}</Text>
            <Text style={styles.matrixStatus}>
              {row.includedInFree
                ? isEn
                  ? 'Free + Pro'
                  : 'Free + Pro'
                : isEn
                  ? row.freeNoteEn
                    ? `Pro (${row.freeNoteEn})`
                    : 'Pro only'
                  : row.freeNoteVi
                    ? `Pro (${row.freeNoteVi})`
                    : 'Chỉ Pro'}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Pressable
          testID="restore-purchases-button"
          onPress={() => {
            void handleRestore();
          }}
          style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>
            {isEn ? 'Restore Purchases' : 'Khôi phục giao dịch đã mua'}
          </Text>
        </Pressable>

        <Pressable
          testID="manage-subscription-button"
          onPress={handleOpenStoreManage}
          style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>
            {isEn ? 'Manage Store Subscription' : 'Quản lý đăng ký trên Store'}
          </Text>
        </Pressable>

        {statusMessage ? (
          <Text testID="subscription-status-message" style={styles.statusMsg}>
            {statusMessage}
          </Text>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B1220',
  },
  content: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  headerRow: {
    gap: 8,
  },
  backBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#1E293B',
    borderRadius: 8,
  },
  backBtnText: {
    color: '#38BDF8',
    fontWeight: '700',
    fontSize: 13,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 22,
    fontWeight: '800',
  },
  card: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    color: '#F1F5F9',
    fontSize: 15,
    fontWeight: '700',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeFree: {
    backgroundColor: '#334155',
  },
  badgePro: {
    backgroundColor: '#0284C7',
  },
  badgeText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '800',
  },
  metaText: {
    color: '#94A3B8',
    fontSize: 13,
  },
  skuCard: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  skuCardActive: {
    borderColor: '#38BDF8',
    backgroundColor: '#0C4A6E',
  },
  skuTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  skuName: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
  },
  skuBadge: {
    backgroundColor: '#0EA5E9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  skuBadgeText: {
    color: '#082F49',
    fontSize: 11,
    fontWeight: '800',
  },
  skuPrice: {
    color: '#38BDF8',
    fontSize: 16,
    fontWeight: '800',
  },
  skuHint: {
    color: '#CBD5E1',
    fontSize: 12,
  },
  matrixRow: {
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    paddingTop: 8,
    gap: 2,
  },
  matrixLabel: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
  },
  matrixStatus: {
    color: '#38BDF8',
    fontSize: 12,
  },
  secondaryBtn: {
    backgroundColor: '#1E293B',
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: '#38BDF8',
    fontWeight: '700',
    fontSize: 13,
  },
  warnBtn: {
    backgroundColor: '#7F1D1D',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  warnBtnText: {
    color: '#FEE2E2',
    fontWeight: '700',
    fontSize: 13,
  },
  statusMsg: {
    color: '#4ADE80',
    fontSize: 13,
    fontWeight: '600',
  },
});
