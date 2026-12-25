import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  PanResponder,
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
import { WebView } from 'react-native-webview';
import { type AppLanguage, getStrings } from '../i18n';
import {
  type BrowserPageProtectionPlan,
  CLEAN_MOBILE_USER_AGENTS,
  addCustomCosmeticRule,
  buildSponsorBlockPrivacyUrl,
  extractYouTubeVideoId,
  getShieldPreferences,
  getVpnSnapshot,
  inspectBrowserPageProtection,
  parseSponsorBlockResponse,
  recordBrowserSelectorTelemetry,
  removeCustomCosmeticRule,
  shouldInterceptWebViewRequest,
  startVpnShield,
  stopVpnShield,
  submitFeedbackReport,
  subscribeVpnSnapshot,
  updateYoutubeMediaPreferences,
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

const PILL_SIZE = 46;
const EDGE_MARGIN = 10;
const BOTTOM_SAFE_OFFSET = 88;

const QUICK_BOOKMARKS = [
  { label: 'YouTube Mobile', url: 'https://m.youtube.com' },
  { label: 'VnExpress', url: 'https://vnexpress.net' },
  { label: 'Vietcombank (Safe)', url: 'https://vcbdigibank.vietcombank.com.vn' },
] as const;

export interface BrowserScreenProps {
  language?: AppLanguage;
  initialUrl?: string;
  fullScreenMode?: boolean;
  onCastCurrentPage?: (url: string, title: string) => void;
  onToggleFullScreen?: (next: boolean) => void;
  onReturnHome?: () => void;
  onOpenAppProtection?: () => void;
}

export function BrowserScreen({
  language = 'vi',
  initialUrl,
  fullScreenMode = false,
  onCastCurrentPage,
  onToggleFullScreen,
  onReturnHome,
  onOpenAppProtection,
}: BrowserScreenProps): React.JSX.Element {
  const strings = getStrings(language).browser;
  const isEn = language === 'en';
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 44;
  const startUrl = initialUrl?.trim() ? initialUrl.trim() : 'https://m.youtube.com';
  const webViewRef = useRef<WebView | null>(null);

  const [urlInput, setUrlInput] = useState(startUrl);
  const [activeUrl, setActiveUrl] = useState(startUrl);
  const [webViewSourceUri, setWebViewSourceUri] = useState(() =>
    /^https?:\/\//i.test(startUrl) ? startUrl : `https://${startUrl}`,
  );
  const currentNavUrlRef = useRef<string>(startUrl);
  const [sponsorVideoId, setSponsorVideoId] = useState<string | null>(() =>
    extractYouTubeVideoId(startUrl),
  );
  const [pickerEnabled, setPickerEnabled] = useState(false);
  const [customSelectorInput, setCustomSelectorInput] = useState('');
  const [customRules, setCustomRules] = useState<string[]>([]);
  const [whitelistedDomains, setWhitelistedDomains] = useState<string[]>([]);
  const [reportConsent, setReportConsent] = useState(false);
  const [reportStatus, setReportStatus] = useState<string | null>(null);
  const [bgPlayEnabled, setBgPlayEnabled] = useState(true);
  const [sponsorBlockEnabled, setSponsorBlockEnabled] = useState(false);
  const [sponsorSkippedCount, setSponsorSkippedCount] = useState(0);
  const [floatingMenuOpen, setFloatingMenuOpen] = useState(false);
  const [pillSide, setPillSide] = useState<'left' | 'right'>('right');
  const initialWindow = Dimensions.get('window');
  const defaultPillX = Math.max(EDGE_MARGIN, initialWindow.width - PILL_SIZE - EDGE_MARGIN);
  const defaultPillY = Math.max(
    topInset + 12,
    initialWindow.height - BOTTOM_SAFE_OFFSET - PILL_SIZE,
  );
  const pillCoordsRef = useRef<{ x: number; y: number }>({
    x: defaultPillX,
    y: defaultPillY,
  });
  const pillPos = useRef(new Animated.ValueXY({ x: defaultPillX, y: defaultPillY })).current;

  const snapPillToEdge = useCallback(
    (dx: number, dy: number) => {
      pillPos.flattenOffset();
      const win = Dimensions.get('window');
      const rawX = pillCoordsRef.current.x + dx;
      const rawY = pillCoordsRef.current.y + dy;
      const minY = topInset + 12;
      const maxY = Math.max(minY, win.height - BOTTOM_SAFE_OFFSET - PILL_SIZE);
      const clampedY = Math.min(Math.max(rawY, minY), maxY);
      const goLeft = rawX + PILL_SIZE / 2 < win.width / 2;
      const snapX = goLeft ? EDGE_MARGIN : Math.max(EDGE_MARGIN, win.width - PILL_SIZE - EDGE_MARGIN);

      setPillSide(goLeft ? 'left' : 'right');
      pillCoordsRef.current = { x: snapX, y: clampedY };
      Animated.spring(pillPos, {
        toValue: { x: snapX, y: clampedY },
        useNativeDriver: false,
        bounciness: 6,
        speed: 16,
      }).start();
    },
    [pillPos, topInset],
  );

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, g) => Math.hypot(g.dx, g.dy) > 6,
      onPanResponderGrant: () => {
        setFloatingMenuOpen(false);
        pillPos.setOffset({ x: pillCoordsRef.current.x, y: pillCoordsRef.current.y });
        pillPos.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: (_, g) => {
        pillPos.setValue({ x: g.dx, y: g.dy });
      },
      onPanResponderRelease: (_, g) => {
        snapPillToEdge(g.dx, g.dy);
      },
      onPanResponderTerminate: (_, g) => {
        snapPillToEdge(g.dx, g.dy);
      },
    }),
  ).current;
  const [isVpnConnected, setIsVpnConnected] = useState(false);

  const [plan, setPlan] = useState<BrowserPageProtectionPlan>(() =>
    inspectBrowserPageProtection(
      startUrl,
      SAMPLE_SUB_REQUESTS['m.youtube.com'],
      false,
      {
        enableBackgroundPlayGuard: true,
        enableSponsorBlockBridge: false,
      },
    ),
  );

  useEffect(() => {
    const cleaned = initialUrl?.trim();
    if (!cleaned) return;
    const normalized = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    currentNavUrlRef.current = normalized;
    setUrlInput(normalized);
    setActiveUrl(normalized);
    setWebViewSourceUri(normalized);
    setSponsorVideoId(extractYouTubeVideoId(normalized));
  }, [initialUrl]);

  const refreshPlan = useCallback(
    (
      targetUrl: string,
      picker: boolean,
      bgPlay: boolean = bgPlayEnabled,
      sponsorBlock: boolean = sponsorBlockEnabled,
    ) => {
      const cleaned = targetUrl.trim().replace(/^https?:\/\//i, '').split('/')[0] ?? '';
      const subReqs = SAMPLE_SUB_REQUESTS[cleaned.toLowerCase()] ?? [
        'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js',
      ];
      const nextPlan = inspectBrowserPageProtection(targetUrl, subReqs, picker, {
        enableBackgroundPlayGuard: bgPlay,
        enableSponsorBlockBridge: sponsorBlock,
      });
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
    [bgPlayEnabled, sponsorBlockEnabled],
  );

  useEffect(() => {
    let active = true;
    void getShieldPreferences().then((prefs) => {
      if (!active) return;
      setCustomRules(prefs.customCosmeticSelectors ?? []);
      setWhitelistedDomains(prefs.whitelistedDomains ?? []);
      setBgPlayEnabled(prefs.backgroundPlayEnabled ?? true);
      setSponsorBlockEnabled(Boolean(prefs.sponsorBlockEnabled));
    });
    void getVpnSnapshot()
      .then((snap) => {
        if (active) {
          const nextConnected = snap.status === 'CONNECTED';
          setIsVpnConnected((prev) => (prev === nextConnected ? prev : nextConnected));
        }
      })
      .catch(() => {});
    const unsub = subscribeVpnSnapshot((snap) => {
      if (active) {
        const nextConnected = snap.status === 'CONNECTED';
        setIsVpnConnected((prev) => (prev === nextConnected ? prev : nextConnected));
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    refreshPlan(activeUrl, pickerEnabled, bgPlayEnabled, sponsorBlockEnabled);
  }, [activeUrl, pickerEnabled, bgPlayEnabled, sponsorBlockEnabled, refreshPlan]);

  // SponsorBlock ẩn danh (chỉ gửi 4 ký tự đầu SHA-256) khi người dùng bật Opt-in
  useEffect(() => {
    if (!sponsorBlockEnabled || !sponsorVideoId) return;
    let cancelled = false;

    const loadSegments = async (): Promise<void> => {
      try {
        const res = await fetch(buildSponsorBlockPrivacyUrl(sponsorVideoId));
        if (!res.ok || cancelled) return;
        const payload: unknown = await res.json();
        const segments = parseSponsorBlockResponse(sponsorVideoId, payload);
        if (!cancelled && segments.length > 0) {
          webViewRef.current?.injectJavaScript(
            `window.__ADFILTER_SET_SPONSOR_SEGMENTS__ && window.__ADFILTER_SET_SPONSOR_SEGMENTS__(${JSON.stringify(segments)}); true;`,
          );
        }
      } catch {
        // Bỏ qua an toàn khi thiết bị offline hoặc API tạm thời không phản hồi
      }
    };

    void loadSegments();
    return () => {
      cancelled = true;
    };
  }, [sponsorVideoId, sponsorBlockEnabled]);

  const handleToggleVpnInline = async (): Promise<void> => {
    try {
      const next = isVpnConnected ? await stopVpnShield() : await startVpnShield();
      const nextConnected = next.status === 'CONNECTED';
      setIsVpnConnected((prev) => (prev === nextConnected ? prev : nextConnected));
    } catch {
      // Giữ nguyên trạng thái hiện tại nếu người dùng hủy cấp quyền VPN
    }
  };

  const handleToggleBgPlay = async (next: boolean): Promise<void> => {
    setBgPlayEnabled(next);
    await updateYoutubeMediaPreferences({ backgroundPlayEnabled: next });
  };

  const handleToggleSponsorBlock = async (next: boolean): Promise<void> => {
    setSponsorBlockEnabled(next);
    await updateYoutubeMediaPreferences({ sponsorBlockEnabled: next });
  };

  const handleWebViewMessage = (event: { nativeEvent: { data: string } }): void => {
    try {
      const msg = JSON.parse(event.nativeEvent.data) as { type?: string };
      if (msg.type === 'SPONSOR_SKIPPED') {
        setSponsorSkippedCount((prev) => prev + 1);
      }
    } catch {
      // Bỏ qua payload không phải JSON nội bộ
    }
  };

  const handleNavigate = (): void => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    currentNavUrlRef.current = normalized;
    setSponsorVideoId(extractYouTubeVideoId(normalized));
    setWebViewSourceUri(normalized);
    if (normalized === activeUrl) {
      refreshPlan(normalized, pickerEnabled);
    } else {
      setUrlInput(normalized);
      setActiveUrl(normalized);
    }
  };

  const handleSelectBookmark = (bookmarkUrl: string): void => {
    currentNavUrlRef.current = bookmarkUrl;
    setSponsorVideoId(extractYouTubeVideoId(bookmarkUrl));
    setWebViewSourceUri(bookmarkUrl);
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

  const cleanUserAgent =
    Platform.OS === 'ios' ? CLEAN_MOBILE_USER_AGENTS.ios : CLEAN_MOBILE_USER_AGENTS.android;
  const webViewSource = useMemo(() => ({ uri: webViewSourceUri }), [webViewSourceUri]);

  const handleShouldStartRequest = useCallback(
    (req: { url: string }) => {
      const decision = shouldInterceptWebViewRequest(
        req.url,
        plan.host,
        whitelistedDomains,
      );
      return !decision.shouldBlock;
    },
    [plan.host, whitelistedDomains],
  );

  const handleNavStateChange = useCallback((nav: { url?: string }) => {
    if (!nav.url) return;
    currentNavUrlRef.current = nav.url;
    const nextVideoId = extractYouTubeVideoId(nav.url);
    setSponsorVideoId((prev) => (prev === nextVideoId ? prev : nextVideoId));
  }, []);

  if (fullScreenMode) {
    return (
      <View testID="youtube-fullscreen-container" style={styles.fullScreenContainer}>
        <WebView
          ref={webViewRef}
          testID="youtube-fullscreen-webview"
          source={webViewSource}
          userAgent={cleanUserAgent}
          javaScriptEnabled
          domStorageEnabled
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          allowsInlineMediaPlayback
          allowsPictureInPictureMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          androidLayerType="hardware"
          cacheEnabled
          injectedJavaScriptBeforeContentLoaded={plan.injectedScript}
          onShouldStartLoadWithRequest={handleShouldStartRequest}
          onMessage={handleWebViewMessage}
          onNavigationStateChange={handleNavStateChange}
          style={[styles.fullScreenWebView, { marginTop: topInset }]}
        />

        <Animated.View
          {...panResponder.panHandlers}
          style={[
            styles.floatingPillWrap,
            {
              opacity: floatingMenuOpen ? 1 : 0.78,
              transform: pillPos.getTranslateTransform(),
            },
          ]}>
          <Pressable
            testID="floating-shield-pill"
            accessibilityRole="button"
            accessibilityLabel={
              isEn ? 'Open AdFilter quick shield menu' : 'Mở menu nhanh Khiên AdFilter'
            }
            onPress={() => setFloatingMenuOpen((prev) => !prev)}
            style={[
              styles.floatingPill,
              isVpnConnected ? styles.floatingPillOn : styles.floatingPillOff,
            ]}>
            <Text style={styles.floatingPillText}>🛡️</Text>
          </Pressable>
        </Animated.View>

        {floatingMenuOpen ? (
          <View
            testID="floating-shield-menu"
            style={[
              styles.floatingMenu,
              pillSide === 'left' ? { left: 12 } : { right: 12 },
            ]}>
            <Text style={styles.floatingMenuTitle}>
              {isEn ? 'AdFilter Quick Control' : 'Điều khiển nhanh AdFilter'}
            </Text>

            <Pressable
              testID="floating-vpn-toggle-button"
              accessibilityRole="button"
              onPress={() => {
                void handleToggleVpnInline();
              }}
              style={[
                styles.floatingActionBtn,
                isVpnConnected ? styles.floatingActionOn : styles.floatingActionOff,
              ]}>
              <Text style={styles.floatingActionText}>
                {isVpnConnected
                  ? isEn
                    ? 'DNS Shield: ON (Tap to pause)'
                    : 'Khiên DNS Chrome: ĐANG BẬT (Chạm tắt)'
                  : isEn
                    ? 'DNS Shield: OFF (Tap for Chrome/apps)'
                    : 'Khiên DNS Chrome: TẮT (Chạm bật đọc truyện)'}
              </Text>
            </Pressable>

            <View style={styles.floatingSwitchRow}>
              <Text style={styles.floatingSwitchLabel}>
                {isEn ? 'Background Play' : 'Phát nền tắt màn hình'}
              </Text>
              <Switch
                testID="floating-bg-play-switch"
                value={bgPlayEnabled}
                onValueChange={(val) => {
                  void handleToggleBgPlay(val);
                }}
              />
            </View>

            <View style={styles.floatingSwitchRow}>
              <Text style={styles.floatingSwitchLabel}>
                {isEn
                  ? `SponsorBlock (${sponsorSkippedCount})`
                  : `SponsorBlock ẩn danh (${sponsorSkippedCount})`}
              </Text>
              <Switch
                testID="floating-sponsorblock-switch"
                value={sponsorBlockEnabled}
                onValueChange={(val) => {
                  void handleToggleSponsorBlock(val);
                }}
              />
            </View>

            {onToggleFullScreen ? (
              <Pressable
                testID="floating-switch-browser-button"
                accessibilityRole="button"
                onPress={() => {
                  setFloatingMenuOpen(false);
                  onToggleFullScreen(false);
                }}
                style={styles.floatingSecondaryBtn}>
                <Text style={styles.floatingSecondaryText}>
                  {isEn
                    ? 'Open Browser Bar (Manga / News)'
                    : 'Mở thanh địa chỉ (Đọc truyện / Báo)'}
                </Text>
              </Pressable>
            ) : null}

            {!plan.isProtectedBankingOrSso && onCastCurrentPage ? (
              <Pressable
                testID="floating-cast-button"
                accessibilityRole="button"
                onPress={() => {
                  setFloatingMenuOpen(false);
                  onCastCurrentPage(currentNavUrlRef.current || activeUrl, plan.host);
                }}
                style={styles.floatingSecondaryBtn}>
                <Text style={styles.floatingSecondaryText}>
                  {isEn ? 'Cast clean video to TV' : 'Cast video sạch lên Smart TV'}
                </Text>
              </Pressable>
            ) : null}

            {onOpenAppProtection ? (
              <Pressable
                testID="floating-spotify-button"
                accessibilityRole="button"
                onPress={() => {
                  setFloatingMenuOpen(false);
                  onOpenAppProtection();
                }}
                style={styles.floatingSecondaryBtn}>
                <Text style={styles.floatingSecondaryText}>
                  {isEn ? 'Spotify & Cross-App Shield' : 'Bảo vệ Spotify & Xuyên App'}
                </Text>
              </Pressable>
            ) : null}

            {onReturnHome ? (
              <Pressable
                testID="floating-return-home-button"
                accessibilityRole="button"
                onPress={() => {
                  setFloatingMenuOpen(false);
                  onReturnHome();
                }}
                style={styles.floatingSecondaryBtn}>
                <Text style={styles.floatingSecondaryText}>
                  {isEn ? '← Back to AdFilter Dashboard' : '← Về bảng điều khiển AdFilter'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  }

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
        {onToggleFullScreen ? (
          <Pressable
            testID="browser-fullscreen-youtube-button"
            accessibilityRole="button"
            accessibilityLabel={
              isEn ? 'Open Clean YouTube Full-Screen' : 'Mở YouTube Sạch Full-Screen'
            }
            onPress={() => {
              handleSelectBookmark('https://m.youtube.com');
              onToggleFullScreen(true);
            }}
            style={styles.ytFullChip}>
            <Text style={styles.ytFullChipText}>
              {isEn ? '▶ Full-Screen YouTube' : '▶ YouTube Full-Screen'}
            </Text>
          </Pressable>
        ) : null}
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

        <View style={styles.embeddedWebViewBox}>
          <WebView
            ref={webViewRef}
            testID="browser-live-webview"
            source={webViewSource}
            userAgent={cleanUserAgent}
            javaScriptEnabled
            domStorageEnabled
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            allowsInlineMediaPlayback
            allowsPictureInPictureMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            androidLayerType="hardware"
            cacheEnabled
            nestedScrollEnabled
            injectedJavaScriptBeforeContentLoaded={plan.injectedScript}
            onShouldStartLoadWithRequest={handleShouldStartRequest}
            onMessage={handleWebViewMessage}
            style={styles.embeddedWebView}
          />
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
              isEn
                ? 'Cast clean video to TV (0s ads)'
                : 'Cast lên TV (0s quảng cáo)'
            }
            onPress={() => onCastCurrentPage(activeUrl, plan.host)}
            style={[styles.goButton, { marginTop: 12, paddingVertical: 10, alignItems: 'center' }]}>
            <Text style={styles.goButtonText}>
              {isEn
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
  fullScreenContainer: {
    flex: 1,
    backgroundColor: '#000000',
  },
  fullScreenWebView: {
    flex: 1,
    backgroundColor: '#000000',
  },
  floatingPillWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 20,
    elevation: 6,
  },
  floatingPill: {
    width: PILL_SIZE,
    height: PILL_SIZE,
    borderRadius: PILL_SIZE / 2,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
  },
  floatingPillOn: {
    backgroundColor: 'rgba(6, 78, 59, 0.92)',
    borderColor: '#10B981',
  },
  floatingPillOff: {
    backgroundColor: 'rgba(30, 41, 59, 0.92)',
    borderColor: '#64748B',
  },
  floatingPillText: {
    fontSize: 20,
  },
  floatingMenu: {
    position: 'absolute',
    bottom: 146,
    width: 280,
    zIndex: 25,
    backgroundColor: 'rgba(15, 23, 42, 0.96)',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#334155',
    elevation: 8,
    gap: 8,
  },
  floatingMenuTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 2,
  },
  floatingActionBtn: {
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  floatingActionOn: {
    backgroundColor: '#047857',
  },
  floatingActionOff: {
    backgroundColor: '#334155',
  },
  floatingActionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  floatingSwitchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  floatingSwitchLabel: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
  floatingSecondaryBtn: {
    backgroundColor: '#1E293B',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
  },
  floatingSecondaryText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
  },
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
  ytFullChip: {
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  ytFullChipText: {
    color: '#FFFFFF',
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
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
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
  embeddedWebViewBox: {
    height: 260,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 12,
    backgroundColor: '#000000',
  },
  embeddedWebView: {
    flex: 1,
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
