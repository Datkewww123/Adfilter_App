import React, { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { type AppLanguage, getStrings } from '../i18n';
import {
  type BrowserPageProtectionPlan,
  addCustomCosmeticRule,
  getShieldPreferences,
  inspectBrowserPageProtection,
  recordBrowserSelectorTelemetry,
  removeCustomCosmeticRule,
  submitFeedbackReport,
} from '../vpn/vpnBridge';

const SAMPLE_SUB_REQUESTS: Record<string, string[]> = {
  'm.youtube.com': [
    'https://m.youtube.com/youtubei/v1/player/ad_break?key=ai1',
    'https://googleads.g.doubleclick.net/pagead/id',
    'https://rr2---sn-8pxuuxa.googlevideo.com/videoplayback?id=main',
  ],
  'vnexpress.net': [
    'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js',
    'https://ads.admicro.vn/banner.js',
    'https://s1.vnecdn.net/vnexpress/restruct/i/v950/logo.svg',
  ],
  'vcbdigibank.vietcombank.com.vn': [
    'https://vcbdigibank.vietcombank.com.vn/api/auth/session',
  ],
};

const QUICK_BOOKMARKS = [
  { label: 'YouTube Mobile', url: 'https://m.youtube.com' },
  { label: 'VnExpress', url: 'https://vnexpress.net' },
  { label: 'Vietcombank (Safe)', url: 'https://vcbdigibank.vietcombank.com.vn' },
] as const;

export interface BrowserScreenProps {
  language?: AppLanguage;
  initialUrl?: string;
  onCastCurrentPage?: (url: string, title: string) => void;
}

export function BrowserScreen({
  language = 'vi',
  initialUrl,
  onCastCurrentPage,
}: BrowserScreenProps): React.JSX.Element {
  const strings = getStrings(language).browser;
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 44;
  const startUrl = initialUrl?.trim() ? initialUrl.trim() : 'https://m.youtube.com';
  const [urlInput, setUrlInput] = useState(startUrl);
  const [activeUrl, setActiveUrl] = useState(startUrl);
  const [pickerEnabled, setPickerEnabled] = useState(false);
  const [customSelectorInput, setCustomSelectorInput] = useState('');
  const [customRules, setCustomRules] = useState<string[]>([]);
  const [reportConsent, setReportConsent] = useState(false);
  const [reportStatus, setReportStatus] = useState<string | null>(null);
  const [plan, setPlan] = useState<BrowserPageProtectionPlan>(() =>
    inspectBrowserPageProtection(
      startUrl,
      SAMPLE_SUB_REQUESTS['m.youtube.com'],
      false,
    ),
  );

  useEffect(() => {
    const cleaned = initialUrl?.trim();
    if (!cleaned) return;
    setUrlInput(cleaned);
    setActiveUrl(cleaned);
  }, [initialUrl]);

  const refreshPlan = useCallback(
    (targetUrl: string, picker: boolean) => {
      const cleaned = targetUrl.trim().replace(/^https?:\/\//i, '').split('/')[0] ?? '';
      const subReqs = SAMPLE_SUB_REQUESTS[cleaned.toLowerCase()] ?? [
        'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js',
      ];
      const nextPlan = inspectBrowserPageProtection(targetUrl, subReqs, picker);
      setPlan(nextPlan);
      if (!nextPlan.isProtectedBankingOrSso && nextPlan.activeCosmeticSelectors.length > 0) {
        recordBrowserSelectorTelemetry(
          nextPlan.host,
          nextPlan.activeCosmeticSelectors[0]!,
          true,
          12,
        );
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;
    void getShieldPreferences().then((prefs) => {
      if (!active) return;
      setCustomRules(prefs.customCosmeticSelectors ?? []);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    refreshPlan(activeUrl, pickerEnabled);
  }, [activeUrl, pickerEnabled, refreshPlan]);

  const handleNavigate = (): void => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (trimmed === activeUrl) {
      refreshPlan(trimmed, pickerEnabled);
    } else {
      setActiveUrl(trimmed);
    }
  };

  const handleSelectBookmark = (bookmarkUrl: string): void => {
    setUrlInput(bookmarkUrl);
    if (bookmarkUrl === activeUrl) {
      refreshPlan(bookmarkUrl, pickerEnabled);
    } else {
      setActiveUrl(bookmarkUrl);
    }
  };

  const handleAddCustomSelector = async (): Promise<void> => {
    if (!customSelectorInput.trim()) return;
    const nextPrefs = await addCustomCosmeticRule(customSelectorInput);
    setCustomRules(nextPrefs.customCosmeticSelectors ?? []);
    setCustomSelectorInput('');
    refreshPlan(activeUrl, pickerEnabled);
  };

  const handleRemoveCustomSelector = async (selector: string): Promise<void> => {
    const nextPrefs = await removeCustomCosmeticRule(selector);
    setCustomRules(nextPrefs.customCosmeticSelectors ?? []);
    refreshPlan(activeUrl, pickerEnabled);
  };

  const handleSendFeedback = (kind: 'missed_ad' | 'broken_page'): void => {
    const res = submitFeedbackReport(kind, activeUrl, reportConsent);
    if (res.accepted && res.entry) {
      setReportStatus(
        `${strings.feedbackAcceptedPrefix} (${res.entry.sanitizedUrl}) ${strings.feedbackAcceptedSuffix}`,
      );
    } else if (res.reason === 'CONSENT_REQUIRED') {
      setReportStatus(strings.feedbackConsentRequired);
    } else if (res.reason === 'DUPLICATE_PENDING') {
      setReportStatus(strings.feedbackDuplicate);
    } else {
      setReportStatus(strings.feedbackInvalidUrl);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topInset + 16, paddingBottom: 36 },
      ]}
      keyboardShouldPersistTaps="handled">
      <Text testID="browser-screen-title" accessibilityRole="header" style={styles.title}>
        {strings.title}
      </Text>
      <Text style={styles.subtitle}>{strings.subtitle}</Text>

      <View style={styles.addressBarRow}>
        <TextInput
          testID="browser-url-input"
          accessibilityLabel={strings.urlPlaceholder}
          value={urlInput}
          onChangeText={setUrlInput}
          placeholder={strings.urlPlaceholder}
          placeholderTextColor="#64748B"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.urlInput}
        />
        <Pressable
          testID="browser-go-button"
          accessibilityRole="button"
          accessibilityLabel={strings.goButton}
          onPress={handleNavigate}
          style={styles.goButton}>
          <Text style={styles.goButtonText}>{strings.goButton}</Text>
        </Pressable>
      </View>

      <View style={styles.bookmarksRow}>
        {QUICK_BOOKMARKS.map((bm) => (
          <Pressable
            key={bm.url}
            testID={`bookmark-${bm.label}`}
            accessibilityRole="button"
            accessibilityLabel={bm.label}
            onPress={() => handleSelectBookmark(bm.url)}
            style={styles.bookmarkChip}>
            <Text style={styles.bookmarkText}>{bm.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.viewportCard}>
        <View style={styles.viewportHeader}>
          <Text style={styles.viewportHost}>{plan.host}</Text>
          <View
            style={[
              styles.shieldBadge,
              plan.isProtectedBankingOrSso
                ? styles.badgeSafe
                : plan.isYouTube
                  ? styles.badgeYouTube
                  : styles.badgeActive,
            ]}>
            <Text testID="browser-protection-badge" style={styles.shieldBadgeText}>
              {plan.isProtectedBankingOrSso
                ? strings.badgeProtected
                : plan.isYouTube
                  ? strings.badgeYoutube
                  : strings.badgeCosmetic}
            </Text>
          </View>
        </View>

        <View style={styles.metricsRow}>
          <View style={styles.metricBox}>
            <Text style={styles.metricValue}>
              {plan.activeCosmeticSelectors.length}
            </Text>
            <Text style={styles.metricLabel}>{strings.metricSelectors}</Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricValue}>{plan.blockedSubRequestsCount}</Text>
            <Text style={styles.metricLabel}>{strings.metricSubRequests}</Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricValue}>
              {plan.isYouTube ? strings.stateOn : strings.stateOff}
            </Text>
            <Text style={styles.metricLabel}>{strings.metricJsonDefuser}</Text>
          </View>
        </View>

        <View style={styles.pickerSwitchRow}>
          <View style={styles.pickerTextBox}>
            <Text style={styles.pickerLabel}>{strings.pickerLabel}</Text>
            <Text style={styles.pickerHint}>{strings.pickerHint}</Text>
          </View>
          <Switch
            testID="browser-element-picker-switch"
            accessibilityLabel={strings.pickerLabel}
            value={pickerEnabled}
            onValueChange={setPickerEnabled}
          />
        </View>

        {!plan.isProtectedBankingOrSso && onCastCurrentPage ? (
          <Pressable
            testID="browser-cast-button"
            accessibilityRole="button"
            accessibilityLabel={
              language === 'en'
                ? 'Cast clean video to TV (0s ads)'
                : 'Cast lên TV (0s quảng cáo)'
            }
            onPress={() => onCastCurrentPage(activeUrl, plan.host)}
            style={[styles.goButton, { marginTop: 12, paddingVertical: 10, alignItems: 'center' }]}>
            <Text style={styles.goButtonText}>
              {language === 'en'
                ? 'Cast to Smart TV (Cast / AirPlay 2 / DLNA)'
                : 'Cast lên Smart TV (0s QC — Cast / AirPlay 2 / DLNA)'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          {strings.customSectionTitle} ({customRules.length})
        </Text>
        <Text style={styles.ruleHint}>{strings.customRuleHint}</Text>
        <View style={styles.inputRow}>
          <TextInput
            testID="custom-cosmetic-input"
            accessibilityLabel={strings.customPlaceholder}
            style={styles.input}
            value={customSelectorInput}
            onChangeText={setCustomSelectorInput}
            placeholder={strings.customPlaceholder}
            placeholderTextColor="#64748B"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Pressable
            testID="custom-cosmetic-add"
            accessibilityRole="button"
            accessibilityLabel={strings.saveRuleButton}
            onPress={() => {
              void handleAddCustomSelector();
            }}
            style={styles.addBtn}>
            <Text style={styles.addBtnText}>{strings.saveRuleButton}</Text>
          </Pressable>
        </View>

        {customRules.length === 0 ? (
          <Text style={styles.emptyText}>{strings.customEmpty}</Text>
        ) : (
          customRules.map((sel) => (
            <View key={sel} style={styles.itemRow}>
              <Text style={styles.itemText}>{sel}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${strings.removeButton} ${sel}`}
                onPress={() => {
                  void handleRemoveCustomSelector(sel);
                }}>
                <Text style={styles.removeText}>{strings.removeButton}</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      <View style={[styles.card, { marginTop: 14 }]}>
        <Text style={styles.sectionTitle}>{strings.feedbackTitle}</Text>
        <View style={[styles.pickerSwitchRow, { borderTopWidth: 0, paddingTop: 4 }]}>
          <View style={styles.pickerTextBox}>
            <Text style={styles.pickerLabel}>{strings.feedbackConsentLabel}</Text>
            <Text style={styles.pickerHint}>{strings.feedbackConsentHint}</Text>
          </View>
          <Switch
            testID="report-consent-switch"
            accessibilityLabel={strings.feedbackConsentLabel}
            value={reportConsent}
            onValueChange={setReportConsent}
          />
        </View>
        <View style={[styles.inputRow, { marginTop: 10, marginBottom: 4 }]}>
          <Pressable
            testID="report-missed-ad-button"
            accessibilityRole="button"
            accessibilityLabel={strings.reportMissedAdButton}
            onPress={() => handleSendFeedback('missed_ad')}
            style={[styles.goButton, { flex: 1, paddingVertical: 10, alignItems: 'center' }]}>
            <Text style={styles.goButtonText}>{strings.reportMissedAdButton}</Text>
          </Pressable>
          <Pressable
            testID="report-broken-page-button"
            accessibilityRole="button"
            accessibilityLabel={strings.reportBrokenPageButton}
            onPress={() => handleSendFeedback('broken_page')}
            style={[styles.addBtn, { flex: 1, paddingVertical: 10, alignItems: 'center' }]}>
            <Text style={styles.addBtnText}>{strings.reportBrokenPageButton}</Text>
          </Pressable>
        </View>
        {reportStatus ? (
          <Text testID="report-feedback-status" style={styles.ruleHint}>
            {reportStatus}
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
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  subtitle: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 4,
    marginBottom: 14,
  },
  addressBarRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  urlInput: {
    flex: 1,
    backgroundColor: '#1E293B',
    color: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#334155',
  },
  goButton: {
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  goButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  bookmarksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  bookmarkChip: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#334155',
  },
  bookmarkText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '700',
  },
  viewportCard: {
    backgroundColor: '#111827',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1F2937',
    marginBottom: 14,
  },
  viewportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  viewportHost: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '800',
  },
  shieldBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeActive: {
    backgroundColor: '#064E3B',
  },
  badgeYouTube: {
    backgroundColor: '#1E3A8A',
  },
  badgeSafe: {
    backgroundColor: '#374151',
  },
  shieldBadgeText: {
    color: '#F8FAFC',
    fontSize: 10,
    fontWeight: '800',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  metricBox: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  metricValue: {
    color: '#38BDF8',
    fontSize: 16,
    fontWeight: '800',
  },
  metricLabel: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  pickerSwitchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#1F2937',
  },
  pickerTextBox: {
    flex: 1,
    paddingRight: 10,
  },
  pickerLabel: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
  },
  pickerHint: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  ruleHint: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
    marginBottom: 10,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  input: {
    flex: 1,
    backgroundColor: '#0F172A',
    color: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#334155',
  },
  addBtn: {
    backgroundColor: '#10B981',
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  addBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  emptyText: {
    color: '#64748B',
    fontSize: 12,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  itemText: {
    color: '#E2E8F0',
    fontSize: 13,
  },
  removeText: {
    color: '#F87171',
    fontSize: 12,
    fontWeight: '700',
  },
});
