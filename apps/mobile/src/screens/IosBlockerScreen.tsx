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

  const isEn = language === 'en';

  useEffect(() => {
    let active = true;
    void getIosContentBlockerStates().then((states) => {
      if (!active) return;
      setBlockers(states);
    });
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

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topInset + 16, paddingBottom: 36 },
      ]}>
      {onBack ? (
        <Pressable testID="ios-blocker-back" onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backText}>{isEn ? '← Back to Settings' : '← Quay lại Cài đặt'}</Text>
        </Pressable>
      ) : null}

      <Text testID="ios-blocker-title" style={styles.title}>
        {isEn ? 'iOS Safari Content Blockers' : 'Trình chặn Safari Content Blocker (iOS)'}
      </Text>
      <Text style={styles.subtitle}>
        App Group: {IOS_APP_GROUP_ID} • {isEn ? 'Max' : 'Tối đa'}{' '}
        {IOS_MAX_RULES_PER_BLOCKER.toLocaleString()} rules / blocker
      </Text>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          {isEn ? 'How to enable in iOS Settings' : 'Hướng dẫn bật trên iPhone / iPad'}
        </Text>
        <Text style={styles.stepText}>
          {isEn
            ? '1. Open iOS Settings → Safari → Extensions.'
            : '1. Mở Cài đặt (Settings) trên iPhone → Safari → Phần mở rộng (Extensions).'}
        </Text>
        <Text style={styles.stepText}>
          {isEn
            ? '2. Enable all 4 AdFilter Content Blockers (General, AdNetworks, Trackers, Vietnam).'
            : '2. Bật công tắc cho cả 4 gói AdFilter Content Blocker (General, AdNetworks, Trackers, Vietnam).'}
        </Text>
        <Text style={styles.stepText}>
          {isEn
            ? '3. Tap Reload below to compile rules into Safari.'
            : '3. Nhấn nút Nạp lại bên dưới để Safari biên dịch danh sách chặn mới nhất.'}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          {isEn ? 'Active Blocker Extensions' : 'Trạng thái 4 Safari Content Blocker'} ({blockers.length})
        </Text>
        {blockers.map((item) => (
          <View key={item.bundleId} testID={`ios-blocker-row-${item.category}`} style={styles.blockerRow}>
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
    marginBottom: 6,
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
