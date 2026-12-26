import React, { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { type AppLanguage, getStrings } from '../i18n';
import {
  CORE_ENGINE_VERSION,
  type DomainCheckResult,
  PROTECTED_DOMAINS_COUNT,
  type VpnSnapshot,
  evaluateDomainDecision,
  getVpnSnapshot,
  startVpnShield,
  stopVpnShield,
  subscribeVpnSnapshot,
} from '../vpn/vpnBridge';

const INITIAL_SNAPSHOT: VpnSnapshot = {
  status: 'DISCONNECTED',
  blockedCount: 0,
  allowedCount: 0,
  loadedRulesCount: 0,
  lastBlockedDomain: null,
  errorMessage: null,
};

export interface HomeScreenProps {
  language?: AppLanguage;
  onOpenYoutubeFullScreen?: () => void;
  onOpenAppProtection?: () => void;
}

export function HomeScreen({
  language = 'vi',
  onOpenYoutubeFullScreen,
  onOpenAppProtection,
}: HomeScreenProps): React.JSX.Element {
  const strings = getStrings(language).home;
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 44;
  const [snapshot, setSnapshot] = useState<VpnSnapshot>(INITIAL_SNAPSHOT);
  const [domainInput, setDomainInput] = useState<string>('ads.taboola.com');
  const [checkResult, setCheckResult] = useState<DomainCheckResult | null>(() =>
    evaluateDomainDecision('ads.taboola.com'),
  );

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

  const isConnected = snapshot.status === 'CONNECTED';
  const isBusy = snapshot.status === 'STARTING' || snapshot.status === 'STOPPING';

  const handleToggleVpn = useCallback(async () => {
    if (isBusy) {
      return;
    }
    try {
      const next = isConnected ? await stopVpnShield() : await startVpnShield();
      setSnapshot(next);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Không thể bật Khiên VPN';
      setSnapshot((prev) => ({
        ...prev,
        status: 'ERROR',
        errorMessage: message,
      }));
    }
  }, [isBusy, isConnected]);

  const handleCheckDomain = useCallback(() => {
    const trimmed = domainInput.trim();
    if (!trimmed) {
      setCheckResult({
        host: '-',
        verdict: 'ALLOWED',
        reason: strings.checkerEmptyWarning,
      });
      return;
    }
    setCheckResult(evaluateDomainDecision(trimmed));
  }, [domainInput, strings.checkerEmptyWarning]);

  const statusLabel = isConnected
    ? strings.statusProtected
    : snapshot.status === 'STARTING'
      ? strings.statusStarting
      : snapshot.status === 'ERROR'
        ? strings.statusError
        : strings.statusDisconnected;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topInset + 16, paddingBottom: 32 },
      ]}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.brandTitle}>
          {strings.brandTitle}
        </Text>
        <View style={styles.versionBadge}>
          <Text style={styles.versionText}>Core v{CORE_ENGINE_VERSION}</Text>
        </View>
      </View>

      <View style={styles.shieldSection}>
        <Pressable
          testID="vpn-toggle-button"
          accessibilityRole="button"
          accessibilityLabel={isConnected ? strings.vpnToggleA11yOn : strings.vpnToggleA11yOff}
          accessibilityHint={strings.vpnToggleA11yHint}
          accessibilityState={{ selected: isConnected, busy: isBusy }}
          disabled={isBusy}
          onPress={handleToggleVpn}
          style={[
            styles.shieldCircle,
            isConnected ? styles.shieldActive : styles.shieldInactive,
          ]}>
          <Text style={styles.shieldIcon}>{isConnected ? '🛡️' : '⚡'}</Text>
          <Text style={styles.shieldActionText}>
            {isConnected ? strings.actionTurnOff : strings.actionTurnOn}
          </Text>
        </Pressable>

        <Text
          testID="vpn-status-text"
          accessibilityLiveRegion="polite"
          style={[
            styles.statusTitle,
            isConnected ? styles.statusActiveText : styles.statusInactiveText,
          ]}>
          {statusLabel}
        </Text>

        <Text style={styles.statusSubtitle}>
          {isConnected ? strings.subtitleActive : strings.subtitleInactive}
        </Text>

        {snapshot.errorMessage ? (
          <Text style={styles.errorText}>{snapshot.errorMessage}</Text>
        ) : null}
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{snapshot.blockedCount}</Text>
          <Text style={styles.statLabel}>{strings.statBlocked}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{snapshot.loadedRulesCount}</Text>
          <Text style={styles.statLabel}>{strings.statLoadedRules}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{PROTECTED_DOMAINS_COUNT}</Text>
          <Text style={styles.statLabel}>{strings.statProtectedDomains}</Text>
        </View>
      </View>

      {onOpenYoutubeFullScreen || onOpenAppProtection ? (
        <View style={styles.quickActionsRow}>
          {onOpenYoutubeFullScreen ? (
            <Pressable
              testID="home-open-youtube-fullscreen"
              accessibilityRole="button"
              accessibilityLabel={
                language === 'en'
                  ? 'Open Clean YouTube Full-Screen'
                  : 'Mở YouTube Sạch Full-Screen'
              }
              onPress={onOpenYoutubeFullScreen}
              style={[styles.quickActionBtn, styles.quickActionYt]}>
              <Text style={styles.quickActionText}>
                {language === 'en' ? '▶ Clean YouTube (0s Ads)' : '▶ YouTube Sạch (0s QC)'}
              </Text>
            </Pressable>
          ) : null}
          {onOpenAppProtection ? (
            <Pressable
              testID="home-open-spotify-protection"
              accessibilityRole="button"
              accessibilityLabel={
                language === 'en'
                  ? 'Spotify and Cross-App Protection'
                  : 'Bảo vệ Spotify và Xuyên App'
              }
              onPress={onOpenAppProtection}
              style={[styles.quickActionBtn, styles.quickActionSpotify]}>
              <Text style={styles.quickActionText}>
                {language === 'en' ? '🎵 Spotify & Apps' : '🎵 Spotify & Xuyên App'}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <View style={styles.checkerCard}>
        <Text style={styles.checkerTitle}>{strings.checkerTitle}</Text>
        <View style={styles.checkerInputRow}>
          <TextInput
            testID="domain-check-input"
            accessibilityLabel={strings.checkerPlaceholder}
            value={domainInput}
            onChangeText={setDomainInput}
            placeholder={strings.checkerPlaceholder}
            placeholderTextColor="#64748B"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
          <Pressable
            testID="domain-check-button"
            accessibilityRole="button"
            accessibilityLabel={strings.checkerButton}
            onPress={handleCheckDomain}
            style={styles.checkButton}>
            <Text style={styles.checkButtonText}>{strings.checkerButton}</Text>
          </Pressable>
        </View>

        {checkResult ? (
          <View style={styles.resultBox}>
            <Text style={styles.resultHost}>{checkResult.host}</Text>
            <Text testID="domain-check-result" style={styles.resultReason}>
              {checkResult.reason}
            </Text>
          </View>
        ) : null}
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 28,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: 0.4,
  },
  versionBadge: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#334155',
  },
  versionText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#38BDF8',
  },
  shieldSection: {
    alignItems: 'center',
    marginBottom: 28,
  },
  shieldCircle: {
    width: 176,
    height: 176,
    borderRadius: 88,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    marginBottom: 18,
  },
  shieldActive: {
    backgroundColor: '#064E3B',
    borderColor: '#10B981',
  },
  shieldInactive: {
    backgroundColor: '#1E293B',
    borderColor: '#3B82F6',
  },
  shieldIcon: {
    fontSize: 44,
    marginBottom: 8,
  },
  shieldActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F8FAFC',
    letterSpacing: 0.6,
  },
  statusTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  statusActiveText: {
    color: '#34D399',
  },
  statusInactiveText: {
    color: '#94A3B8',
  },
  statusSubtitle: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 19,
    paddingHorizontal: 12,
  },
  errorText: {
    marginTop: 10,
    fontSize: 13,
    color: '#F87171',
    textAlign: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#111827',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#F8FAFC',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  quickActionBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  quickActionYt: {
    backgroundColor: '#1E3A8A',
    borderColor: '#3B82F6',
  },
  quickActionSpotify: {
    backgroundColor: '#064E3B',
    borderColor: '#10B981',
  },
  quickActionText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  checkerCard: {
    backgroundColor: '#111827',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  checkerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#E2E8F0',
    marginBottom: 12,
  },
  checkerInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: '#0B1220',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#F8FAFC',
    fontSize: 14,
  },
  checkButton: {
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  resultBox: {
    marginTop: 12,
    backgroundColor: '#0B1220',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  resultHost: {
    fontSize: 13,
    fontWeight: '700',
    color: '#38BDF8',
    marginBottom: 4,
  },
  resultReason: {
    fontSize: 13,
    color: '#CBD5E1',
    lineHeight: 18,
  },
});