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
import { type AppLanguage } from '../i18n';
import {
  TV_YOUTUBE_URL,
  type TvDirectionalMove,
  type TvVirtualCursorState,
  createTvVirtualCursor,
  isTvVideoPlaybackUrl,
  moveTvVirtualCursor,
  setTvKeepAwake,
  trimTvWebViewCache,
} from '../tv/tvBridge';
import {
  type BrowserPageProtectionPlan,
  inspectBrowserPageProtection,
} from '../vpn/vpnBridge';

export interface TvBrowserScreenProps {
  language?: AppLanguage;
  onBack: () => void;
}

const TV_BOOKMARKS = [
  {
    testID: 'tv-bookmark-youtube',
    labelVi: 'YouTube TV (Sạch QC)',
    labelEn: 'YouTube TV (Clean)',
    url: TV_YOUTUBE_URL,
    subReqs: [
      'https://www.youtube.com/youtubei/v1/player/ad_break?key=tv',
      'https://googleads.g.doubleclick.net/pagead/id',
    ],
  },
  {
    testID: 'tv-bookmark-vnexpress',
    labelVi: 'VnExpress Tin tức',
    labelEn: 'VnExpress News',
    url: 'https://vnexpress.net',
    subReqs: [
      'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js',
      'https://ads.admicro.vn/banner.js',
    ],
  },
  {
    testID: 'tv-bookmark-vcb',
    labelVi: 'Vietcombank (Safe)',
    labelEn: 'Vietcombank (Safe)',
    url: 'https://vcbdigibank.vietcombank.com.vn',
    subReqs: ['https://vcbdigibank.vietcombank.com.vn/api/auth/session'],
  },
] as const;

export function TvBrowserScreen({
  language = 'vi',
  onBack,
}: TvBrowserScreenProps): React.JSX.Element {
  const isEn = language === 'en';
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 20) : 32;
  const [activeUrl, setActiveUrl] = useState<string>(TV_YOUTUBE_URL);
  const [keepAwake, setKeepAwake] = useState<boolean>(true);
  const [cursor, setCursor] = useState<TvVirtualCursorState>(() =>
    createTvVirtualCursor(1280, 720, 48),
  );
  const [trimMessage, setTrimMessage] = useState<string | null>(null);
  const [plan, setPlan] = useState<BrowserPageProtectionPlan>(() =>
    inspectBrowserPageProtection(
      TV_YOUTUBE_URL,
      [...TV_BOOKMARKS[0].subReqs],
      false,
    ),
  );

  useEffect(() => {
    const matched = TV_BOOKMARKS.find((b) => b.url === activeUrl);
    const nextPlan = inspectBrowserPageProtection(
      activeUrl,
      matched ? [...matched.subReqs] : [],
      false,
    );
    setPlan(nextPlan);

    const shouldKeepAwake = isTvVideoPlaybackUrl(activeUrl);
    setKeepAwake(shouldKeepAwake);
    void setTvKeepAwake(shouldKeepAwake);
  }, [activeUrl]);

  useEffect(() => {
    return () => {
      void setTvKeepAwake(false);
    };
  }, []);

  const handleToggleKeepAwake = (): void => {
    const next = !keepAwake;
    setKeepAwake(next);
    void setTvKeepAwake(next);
  };

  const handleToggleCursor = (): void => {
    setCursor((prev) => ({ ...prev, active: !prev.active }));
  };

  const handleMoveCursor = (direction: TvDirectionalMove): void => {
    setCursor((prev) => moveTvVirtualCursor({ ...prev, active: true }, direction));
  };

  const handleTrimCache = async (): Promise<void> => {
    const res = await trimTvWebViewCache();
    setTrimMessage(
      isEn
        ? `Cleared ${Math.round(res.freedKb / 1024)} MB cache`
        : `Đã dọn ${Math.round(res.freedKb / 1024)} MB cache WebView`,
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topInset + 16, paddingBottom: 32 },
      ]}>
      <View style={styles.topRow}>
        <Pressable
          testID="tv-browser-back-button"
          accessibilityRole="button"
          onPress={onBack}
          style={styles.backBtn}>
          <Text style={styles.backBtnText}>
            {isEn ? '← Back to TV Home' : '← Quay lại TV Home'}
          </Text>
        </Pressable>
        <Text testID="tv-keep-awake-status" style={styles.keepAwakeBadge}>
          {keepAwake
            ? isEn
              ? 'KeepAwake: ON'
              : 'Giữ sáng màn hình: BẬT'
            : isEn
              ? 'KeepAwake: OFF'
              : 'Giữ sáng màn hình: TẮT'}
        </Text>
      </View>

      <Text testID="tv-browser-title" accessibilityRole="header" style={styles.title}>
        {isEn ? 'TV AdFilter Browser (10-Foot)' : 'Trình duyệt TV Sạch QC (10-Foot)'}
      </Text>

      <View style={styles.bookmarkRow}>
        {TV_BOOKMARKS.map((bm) => {
          const active = activeUrl === bm.url;
          return (
            <Pressable
              key={bm.url}
              testID={bm.testID}
              accessible
              focusable
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setActiveUrl(bm.url)}
              style={[styles.bookmarkBtn, active && styles.bookmarkBtnActive]}>
              <Text style={styles.bookmarkText}>
                {isEn ? bm.labelEn : bm.labelVi}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.stageCard}>
        <View style={styles.stageHeader}>
          <Text style={styles.stageHost}>{plan.host}</Text>
          <Text
            testID="tv-browser-badge"
            style={[
              styles.shieldBadge,
              plan.isProtectedBankingOrSso
                ? styles.badgeSafe
                : plan.isYouTube
                  ? styles.badgeYt
                  : styles.badgeNews,
            ]}>
            {plan.isProtectedBankingOrSso
              ? 'NGÂN HÀNG / SSO (0 CAN THIỆP)'
              : plan.isYouTube
                ? 'YOUTUBE TV DEFUSER'
                : 'COSMETIC + INTERCEPTOR'}
          </Text>
        </View>

        <View style={styles.metricsRow}>
          <View style={styles.metricBox}>
            <Text style={styles.metricValue}>{plan.activeCosmeticSelectors.length}</Text>
            <Text style={styles.metricLabel}>
              {isEn ? 'CSS Selectors' : 'Selector ẩn QC'}
            </Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricValue}>{plan.blockedSubRequestsCount}</Text>
            <Text style={styles.metricLabel}>
              {isEn ? 'Blocked Calls' : 'Truy vấn đã chặn'}
            </Text>
          </View>
        </View>

        <View style={styles.controlsRow}>
          <Pressable
            testID="tv-keep-awake-toggle"
            accessibilityRole="button"
            onPress={handleToggleKeepAwake}
            style={styles.ctrlBtn}>
            <Text style={styles.ctrlBtnText}>
              {keepAwake
                ? isEn
                  ? 'Disable KeepAwake'
                  : 'Tắt KeepAwake'
                : isEn
                  ? 'Enable KeepAwake'
                  : 'Bật KeepAwake'}
            </Text>
          </Pressable>
          <Pressable
            testID="tv-cursor-toggle-button"
            accessibilityRole="button"
            onPress={handleToggleCursor}
            style={styles.ctrlBtn}>
            <Text style={styles.ctrlBtnText}>
              {cursor.active
                ? isEn
                  ? 'Hide Virtual Cursor'
                  : 'Ẩn Con trỏ ảo'
                : isEn
                  ? 'Show Virtual Cursor'
                  : 'Bật Con trỏ ảo'}
            </Text>
          </Pressable>
          <Pressable
            testID="tv-browser-trim-cache"
            accessibilityRole="button"
            onPress={() => {
              void handleTrimCache();
            }}
            style={styles.ctrlBtn}>
            <Text style={styles.ctrlBtnText}>
              {isEn ? 'Trim Cache' : 'Dọn Cache'}
            </Text>
          </Pressable>
        </View>

        {trimMessage ? <Text style={styles.trimNote}>{trimMessage}</Text> : null}
      </View>

      <View style={styles.cursorCard}>
        <View style={styles.cursorHeader}>
          <Text style={styles.cursorTitle}>
            {isEn ? 'Remote Virtual Cursor (D-Pad)' : 'Con trỏ ảo cho Remote D-Pad'}
          </Text>
          <Text testID="tv-cursor-coords" style={styles.cursorCoords}>
            {`x=${cursor.x}, y=${cursor.y} (${cursor.active ? 'ON' : 'OFF'})`}
          </Text>
        </View>
        <View style={styles.cursorPad}>
          <Pressable
            testID="tv-cursor-up"
            onPress={() => handleMoveCursor('UP')}
            style={styles.padBtn}>
            <Text style={styles.padText}>▲</Text>
          </Pressable>
          <Pressable
            testID="tv-cursor-down"
            onPress={() => handleMoveCursor('DOWN')}
            style={styles.padBtn}>
            <Text style={styles.padText}>▼</Text>
          </Pressable>
          <Pressable
            testID="tv-cursor-left"
            onPress={() => handleMoveCursor('LEFT')}
            style={styles.padBtn}>
            <Text style={styles.padText}>◀</Text>
          </Pressable>
          <Pressable
            testID="tv-cursor-right"
            onPress={() => handleMoveCursor('RIGHT')}
            style={styles.padBtn}>
            <Text style={styles.padText}>▶</Text>
          </Pressable>
        </View>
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
    paddingHorizontal: 24,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  backBtn: {
    backgroundColor: '#1E293B',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 2,
    borderColor: '#334155',
  },
  backBtnText: {
    color: '#38BDF8',
    fontWeight: '700',
    fontSize: 13,
  },
  keepAwakeBadge: {
    backgroundColor: '#064E3B',
    color: '#34D399',
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 14,
  },
  bookmarkRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  bookmarkBtn: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 3,
    borderColor: '#334155',
  },
  bookmarkBtnActive: {
    borderColor: '#38BDF8',
    backgroundColor: '#1E3A8A',
  },
  bookmarkText: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  stageCard: {
    backgroundColor: '#111827',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1F2937',
    marginBottom: 14,
  },
  stageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  stageHost: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '800',
  },
  shieldBadge: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  badgeYt: {
    backgroundColor: '#1E3A8A',
  },
  badgeNews: {
    backgroundColor: '#064E3B',
  },
  badgeSafe: {
    backgroundColor: '#374151',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  metricBox: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  metricValue: {
    color: '#38BDF8',
    fontSize: 22,
    fontWeight: '800',
  },
  metricLabel: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  controlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  ctrlBtn: {
    flex: 1,
    minWidth: 110,
    backgroundColor: '#1E293B',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#334155',
  },
  ctrlBtnText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
  },
  trimNote: {
    color: '#34D399',
    fontSize: 12,
    marginTop: 10,
  },
  cursorCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cursorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  cursorTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
  },
  cursorCoords: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
  },
  cursorPad: {
    flexDirection: 'row',
    gap: 10,
  },
  padBtn: {
    flex: 1,
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#334155',
  },
  padText: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '800',
  },
});
