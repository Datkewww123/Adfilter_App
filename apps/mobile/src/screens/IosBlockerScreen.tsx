import React, { useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { AppLanguage } from '../i18n';
import {
  IOS_APP_GROUP_ID,
  IOS_MAX_RULES_PER_BLOCKER,
  type IosContentBlockerStatus,
  type IosReloadReport,
  getIosContentBlockerStates,
  reloadIosContentBlockers,
  scheduleIosBackgroundRuleRefresh,
} from '../ios/iosBlockerBridge';
import {
  IOS_DNS_PROFILES,
  type IosDnsProviderId,
  type IosDnsStatus,
  applyIosDohProvider,
  disableIosDnsProfile,
  getIosDnsStatus,
} from '../ios/iosDnsAndSafariBridge';

const DOH_PROVIDERS: IosDnsProviderId[] = [
  'adguard_doh',
  'cloudflare_doh',
  'quad9_doh',
  'google_doh',
];

export interface IosBlockerScreenProps {
  language?: AppLanguage;
  onBack?: () => void;
}

export function IosBlockerScreen({
  language = 'vi',
  onBack,
}: IosBlockerScreenProps): React.JSX.Element {
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 44;
  const [blockers, setBlockers] = useState<IosContentBlockerStatus[]>([]);
  const [reloadReport, setReloadReport] = useState<IosReloadReport | null>(null);
  const [bgScheduled, setBgScheduled] = useState(false);
  const [dnsStatus, setDnsStatus] = useState<IosDnsStatus>({
    enabled: false,
    providerId: null,
    serverUrl: '',
    localizedDescription: 'AdFilter Encrypted DNS',
  });

  const isEn = language === 'en';

  useEffect(() => {
    let active = true;
    void Promise.all([getIosContentBlockerStates(), getIosDnsStatus()]).then(
      ([states, dns]) => {
        if (!active) return;
        setBlockers(states);
        setDnsStatus(dns);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const handleReloadAll = async (): Promise<void> => {
    const report = await reloadIosContentBlockers();
    setReloadReport(report);
    const states = await getIosContentBlockerStates();
    setBlockers(states);
  };

  const handleScheduleBg = async (): Promise<void> => {
    const res = await scheduleIosBackgroundRuleRefresh();
    setBgScheduled(res.scheduled);
  };

  const handleApplyDoh = async (providerId: IosDnsProviderId): Promise<void> => {
    const next = await applyIosDohProvider(providerId);
    setDnsStatus(next);
  };

  const handleDisableDoh = async (): Promise<void> => {
    const next = await disableIosDnsProfile();
    setDnsStatus(next);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topInset + 16, paddingBottom: 36 },
      ]}>
      {onBack ? (
        <Pressable testID="ios-blocker-back" onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backText}>
            {isEn ? '← Back to Settings' : '← Quay lại Cài đặt'}
          </Text>
        </Pressable>
      ) : null}

      <Text testID="ios-blocker-title" style={styles.title}>
        {isEn
          ? 'iOS Safari & Encrypted DNS Shield'
          : 'Trung tâm Chặn QC iOS (Safari & DNS DoH)'}
      </Text>
      <Text style={styles.subtitle}>
        App Group: {IOS_APP_GROUP_ID} • {isEn ? 'Max' : 'Tối đa'}{' '}
        {IOS_MAX_RULES_PER_BLOCKER.toLocaleString()} rules / blocker
      </Text>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          {isEn
            ? 'System-wide DNS-over-HTTPS (NEDNSSettingsManager)'
            : 'Chặn QC ngoài Safari bằng DNS-over-HTTPS (NEDNSSettingsManager)'}
        </Text>
        <Text testID="ios-dns-status-text" style={styles.stepText}>
          {dnsStatus.enabled
            ? isEn
              ? `Active: ${dnsStatus.localizedDescription} (${dnsStatus.serverUrl})`
              : `Đang bật: ${dnsStatus.localizedDescription} (${dnsStatus.serverUrl})`
            : isEn
              ? 'Not enabled — pick a DoH server below to protect all iOS apps.'
              : 'Chưa bật — chọn máy chủ DoH bên dưới để chặn tên miền QC cho mọi ứng dụng iOS.'}
        </Text>

        {DOH_PROVIDERS.map((id) => {
          const profile = IOS_DNS_PROFILES[id];
          const selected = dnsStatus.enabled && dnsStatus.providerId === id;
          return (
            <Pressable
              key={id}
              testID={`ios-doh-${id}`}
              onPress={() => {
                void handleApplyDoh(id);
              }}
              style={[styles.dohRow, selected && styles.dohRowSelected]}>
              <View style={styles.blockerInfo}>
                <Text style={styles.blockerName}>{profile.label}</Text>
                <Text style={styles.blockerMeta}>{profile.dohServerUrl}</Text>
              </View>
              <Text style={[styles.badgeText, selected && styles.selectedText]}>
                {selected ? (isEn ? 'ACTIVE' : 'ĐANG DÙNG') : isEn ? 'USE' : 'BẬT'}
              </Text>
            </Pressable>
          );
        })}

        {dnsStatus.enabled ? (
          <Pressable
            testID="ios-doh-disable-button"
            onPress={() => {
              void handleDisableDoh();
            }}
            style={styles.secondaryBtn}>
            <Text style={styles.dangerText}>
              {isEn ? 'Disable iOS Encrypted DNS' : 'Tắt cấu hình DNS mã hóa iOS'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          {isEn
            ? 'Safari Web Extension (MV3) & WKWebView'
            : 'Safari Web Extension (MV3) & Trình duyệt WKWebView'}
        </Text>
        <Text style={styles.stepText}>
          {isEn
            ? '• Injects Cosmetic CSS & YouTube Mobile Ad Defuser at document_start in Safari iOS.'
            : '• Tiêm Cosmetic CSS & YouTube Mobile Ad Defuser ngay ở document_start trên Safari iOS.'}
        </Text>
        <Text style={styles.stepText}>
          {isEn
            ? '• Automatically skips Banking, Payment & SSO domains (Zero MITM).'
            : '• Tự động bỏ qua 100% trang Ngân hàng, Ví điện tử và cổng đăng nhập SSO.'}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          {isEn ? 'Active Blocker Extensions' : 'Trạng thái 4 Safari Content Blocker'} (
          {blockers.length})
        </Text>
        {blockers.map((item) => (
          <View
            key={item.bundleId}
            testID={`ios-blocker-row-${item.category}`}
            style={styles.blockerRow}>
            <View style={styles.blockerInfo}>
              <Text style={styles.blockerName}>{item.name}</Text>
              <Text style={styles.blockerMeta}>
                {item.bundleId} • {item.ruleCount} rules
              </Text>
            </View>
            <View style={[styles.badge, item.enabled ? styles.badgeOn : styles.badgeOff]}>
              <Text style={styles.badgeText}>
                {item.enabled ? (isEn ? 'ENABLED' : 'ĐÃ BẬT') : isEn ? 'OFF' : 'CHƯA BẬT'}
              </Text>
            </View>
          </View>
        ))}

        <Pressable
          testID="ios-reload-blockers-button"
          onPress={() => {
            void handleReloadAll();
          }}
          style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>
            {isEn ? 'Reload All 4 Safari Blockers' : 'Nạp lại cả 4 Safari Content Blocker'}
          </Text>
        </Pressable>

        {reloadReport ? (
          <Text testID="ios-reload-report-text" style={styles.reportText}>
            {isEn
              ? `Reloaded ${reloadReport.reloadedCount}/${reloadReport.totalBlockers} blockers in ${reloadReport.loadTimeMs} ms`
              : `Đã nạp thành công ${reloadReport.reloadedCount}/${reloadReport.totalBlockers} bộ chặn trong ${reloadReport.loadTimeMs} ms`}
          </Text>
        ) : null}

        <Pressable
          testID="ios-bg-refresh-button"
          onPress={() => {
            void handleScheduleBg();
          }}
          style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>
            {bgScheduled
              ? isEn
                ? '✓ Background Refresh Scheduled (24h)'
                : '✓ Đã lên lịch tự cập nhật nền (BGAppRefreshTask 24h)'
              : isEn
                ? 'Enable Background Rule Refresh (24h)'
                : 'Bật tự động làm mới luật nền (BGAppRefreshTask)'}
          </Text>
        </Pressable>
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
    paddingHorizontal: 20,
  },
  backBtn: {
    marginBottom: 12,
  },
  backText: {
    color: '#38BDF8',
    fontSize: 13,
    fontWeight: '700',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  subtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 4,
    marginBottom: 16,
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
    marginBottom: 10,
  },
  stepText: {
    color: '#CBD5E1',
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 8,
  },
  dohRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 8,
  },
  dohRowSelected: {
    borderColor: '#10B981',
    backgroundColor: '#064E3B',
  },
  selectedText: {
    color: '#34D399',
  },
  dangerText: {
    color: '#F87171',
    fontSize: 12,
    fontWeight: '700',
  },
  blockerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  blockerInfo: {
    flex: 1,
    paddingRight: 10,
  },
  blockerName: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  blockerMeta: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeOn: {
    backgroundColor: '#064E3B',
  },
  badgeOff: {
    backgroundColor: '#7F1D1D',
  },
  badgeText: {
    color: '#F8FAFC',
    fontSize: 10,
    fontWeight: '800',
  },
  primaryBtn: {
    marginTop: 14,
    backgroundColor: '#10B981',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#06281E',
    fontWeight: '800',
    fontSize: 13,
  },
  reportText: {
    color: '#34D399',
    fontSize: 12,
    marginTop: 8,
    textAlign: 'center',
  },
  secondaryBtn: {
    marginTop: 10,
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  secondaryBtnText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
  },
});
