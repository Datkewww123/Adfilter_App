import React, { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { type AppLanguage, getStrings } from '../i18n';
import {
  type VpnSnapshot,
  clearVpnStats,
  getVpnSnapshot,
  subscribeVpnSnapshot,
} from '../vpn/vpnBridge';

const EMPTY_SNAPSHOT: VpnSnapshot = {
  status: 'DISCONNECTED',
  blockedCount: 0,
  allowedCount: 0,
  loadedRulesCount: 0,
  lastBlockedDomain: null,
  errorMessage: null,
  recentLogs: [],
  topBlocked: [],
};

export interface StatsScreenProps {
  language?: AppLanguage;
}

export function StatsScreen({ language = 'vi' }: StatsScreenProps): React.JSX.Element {
  const strings = getStrings(language).stats;
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 44;
  const [snapshot, setSnapshot] = useState<VpnSnapshot>(EMPTY_SNAPSHOT);

  useEffect(() => {
    let mounted = true;
    getVpnSnapshot()
      .then((initial) => {
        if (mounted) {
          setSnapshot(initial);
        }
      })
      .catch(() => {});

    const unsubscribe = subscribeVpnSnapshot((next) => {
      if (mounted) {
        setSnapshot(next);
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const handleClear = useCallback(async () => {
    const cleared = await clearVpnStats();
    setSnapshot(cleared);
  }, []);

  const totalQueries = snapshot.blockedCount + snapshot.allowedCount;
  const blockRate =
    totalQueries > 0
      ? Math.round((snapshot.blockedCount / totalQueries) * 1000) / 10
      : 0;
  const topBlocked = snapshot.topBlocked ?? [];
  const recentLogs = snapshot.recentLogs ?? [];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topInset + 16, paddingBottom: 32 },
      ]}>
      <View style={styles.headerRow}>
        <Text
          testID="stats-screen-title"
          accessibilityRole="header"
          style={styles.title}>
          {strings.title}
        </Text>
        <Pressable
          testID="clear-stats-button"
          accessibilityRole="button"
          accessibilityLabel={strings.clearButton}
          onPress={handleClear}
          style={styles.clearButton}>
          <Text style={styles.clearButtonText}>{strings.clearButton}</Text>
        </Pressable>
      </View>

      <Text style={styles.privacyBanner}>{strings.privacyBanner}</Text>

      <View style={styles.summaryGrid}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryValue}>{totalQueries}</Text>
          <Text style={styles.summaryLabel}>{strings.summaryTotal}</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={[styles.summaryValue, styles.blockedText]}>
            {snapshot.blockedCount}
          </Text>
          <Text style={styles.summaryLabel}>{strings.summaryBlocked}</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={[styles.summaryValue, styles.rateText]}>{blockRate}%</Text>
          <Text style={styles.summaryLabel}>{strings.summaryRate}</Text>
        </View>
      </View>

      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>{strings.topBlockedTitle}</Text>
        {topBlocked.length === 0 ? (
          <Text style={styles.emptyText}>{strings.topBlockedEmpty}</Text>
        ) : (
          topBlocked.map((item) => (
            <View key={item.domain} style={styles.rowItem}>
              <Text style={styles.domainText}>{item.domain}</Text>
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>
                  {item.count} {strings.countUnit}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>

      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>{strings.recentLogsTitle}</Text>
        {recentLogs.length === 0 ? (
          <Text style={styles.emptyText}>{strings.recentLogsEmpty}</Text>
        ) : (
          recentLogs.map((log) => (
            <View key={String(log.id)} style={styles.rowItem}>
              <Text style={styles.domainText}>{log.domain}</Text>
              <View
                style={[
                  styles.statusBadge,
                  log.blocked ? styles.blockedBadge : styles.allowedBadge,
                ]}>
                <Text style={styles.statusBadgeText}>
                  {log.blocked ? strings.badgeBlocked : strings.badgeAllowed}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0B1220',
  },
  content: {
    paddingHorizontal: 20,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  clearButton: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  clearButtonText: {
    color: '#F87171',
    fontSize: 12,
    fontWeight: '700',
  },
  privacyBanner: {
    fontSize: 12,
    color: '#94A3B8',
    backgroundColor: '#111827',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1F2937',
    marginBottom: 18,
    lineHeight: 18,
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: '#111827',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#F8FAFC',
    marginBottom: 4,
  },
  blockedText: {
    color: '#F87171',
  },
  rateText: {
    color: '#38BDF8',
  },
  summaryLabel: {
    fontSize: 11,
    color: '#94A3B8',
  },
  sectionCard: {
    backgroundColor: '#111827',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1F2937',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#E2E8F0',
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 13,
    color: '#64748B',
    fontStyle: 'italic',
  },
  rowItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#1F2937',
  },
  domainText: {
    fontSize: 13,
    color: '#F1F5F9',
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  countBadge: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  countBadgeText: {
    fontSize: 11,
    color: '#F87171',
    fontWeight: '700',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  blockedBadge: {
    backgroundColor: '#7F1D1D',
  },
  allowedBadge: {
    backgroundColor: '#064E3B',
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#F8FAFC',
  },
});
