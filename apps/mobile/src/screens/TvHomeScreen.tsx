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
  type TvDirectionalMove,
  type TvEnvironmentInfo,
  type TvFocusNode,
  evaluateTvMemoryPressure,
  getTvEnvironment,
  resolveNextTvFocus,
  trimTvWebViewCache,
} from '../tv/tvBridge';
import { getVpnSnapshot, startVpnShield, stopVpnShield } from '../vpn/vpnBridge';

export interface TvHomeScreenProps {
  language?: AppLanguage;
  onOpenTvBrowser: () => void;
  onOpenAppProtection: () => void;
  onOpenSmartDns?: () => void;
  onExitTvMode: () => void;
}

const TV_HOME_NODES: readonly TvFocusNode[] = [
  { id: 'shield-toggle', row: 0, col: 0 },
  { id: 'open-browser', row: 0, col: 1 },
  { id: 'trim-cache', row: 1, col: 0 },
  { id: 'app-protection', row: 1, col: 1 },
  { id: 'exit-tv', row: 2, col: 0 },
];

export function TvHomeScreen({
  language = 'vi',
  onOpenTvBrowser,
  onOpenAppProtection,
  onOpenSmartDns,
  onExitTvMode,
}: TvHomeScreenProps): React.JSX.Element {
  const isEn = language === 'en';
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 20) : 32;
  const [focusedId, setFocusedId] = useState<string>('shield-toggle');
  const [vpnConnected, setVpnConnected] = useState(false);
  const [blockedCount, setBlockedCount] = useState(0);
  const [env, setEnv] = useState<TvEnvironmentInfo | null>(null);
  const [memoryNote, setMemoryNote] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getVpnSnapshot().then((snap) => {
      if (!active) return;
      setVpnConnected(snap.status === 'CONNECTED');
      setBlockedCount(snap.blockedCount);
    });
    void getTvEnvironment().then((info) => {
      if (active) setEnv(info);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleToggleShield = async (): Promise<void> => {
    const next = vpnConnected ? await stopVpnShield() : await startVpnShield();
    setVpnConnected(next.status === 'CONNECTED');
    setBlockedCount(next.blockedCount);
  };

  const handleTrimCache = async (): Promise<void> => {
    const res = await trimTvWebViewCache();
    setEnv((prev) =>
      prev ? { ...prev, webViewCacheMb: res.remainingCacheMb } : prev,
    );
    setMemoryNote(
      isEn
        ? `Trimmed ${Math.round(res.freedKb / 1024)} MB WebView cache (Remaining: ${res.remainingCacheMb} MB)`
        : `Đã giải phóng ${Math.round(res.freedKb / 1024)} MB cache WebView (Còn: ${res.remainingCacheMb} MB)`,
    );
  };

  const triggerNode = (id: string): void => {
    setFocusedId(id);
    switch (id) {
      case 'shield-toggle':
        void handleToggleShield();
        break;
      case 'open-browser':
        onOpenTvBrowser();
        break;
      case 'trim-cache':
        void handleTrimCache();
        break;
      case 'app-protection':
        onOpenAppProtection();
        break;
      case 'exit-tv':
        onExitTvMode();
        break;
    }
  };

  const moveFocus = (direction: TvDirectionalMove): void => {
    setFocusedId((prev) => resolveNextTvFocus(TV_HOME_NODES, prev, direction));
  };

  const cacheMb = env?.webViewCacheMb ?? 38;
  const totalRamMb = env?.totalRamMb ?? 1536;
  const pressure = evaluateTvMemoryPressure({
    totalRamMb,
    usedRamMb: Math.round(totalRamMb * 0.7),
    webViewCacheMb: cacheMb,
    trackedDomainsCount: 120,
  });

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topInset + 16, paddingBottom: 32 },
      ]}>
      <View style={styles.headerRow}>
        <View style={styles.headerTextWrap}>
          <Text testID="tv-home-title" accessibilityRole="header" style={styles.title}>
            {isEn ? 'AdFilter TV — 10-Foot Shield' : 'AdFilter TV — Khiên 10-Foot'}
          </Text>
          <Text style={styles.subtitle}>
            {isEn
              ? 'Android TV / Google TV / Fire TV · Full D-Pad Remote Control'
              : 'Android TV / Google TV / Fire TV · Điều khiển 100% bằng Remote D-Pad'}
          </Text>
        </View>
        <View style={styles.envBadge}>
          <Text style={styles.envBadgeText}>
            {env?.isFireTv ? 'FIRE TV' : 'ANDROID TV'} · {totalRamMb} MB RAM
          </Text>
        </View>
      </View>

      <View style={styles.gridRow}>
        <Pressable
          testID="tv-shield-toggle-tile"
          accessible
          focusable
          hasTVPreferredFocus={focusedId === 'shield-toggle'}
          accessibilityRole="button"
          accessibilityState={{ selected: vpnConnected }}
          onFocus={() => setFocusedId('shield-toggle')}
          onPress={() => triggerNode('shield-toggle')}
          style={[
            styles.tile,
            vpnConnected ? styles.tileActive : styles.tileIdle,
            focusedId === 'shield-toggle' && styles.tileFocused,
          ]}>
          <Text style={styles.tileKicker}>
            {vpnConnected
              ? isEn
                ? 'DNS SHIELD: ON'
                : 'KHIÊN DNS: ĐANG BẬT'
              : isEn
                ? 'DNS SHIELD: OFF'
                : 'KHIÊN DNS: ĐANG TẮT'}
          </Text>
          <Text testID="tv-shield-status-label" style={styles.tileTitle}>
            {vpnConnected
              ? isEn
                ? 'Tap OK to Pause'
                : 'Nhấn OK để Tắt'
              : isEn
                ? 'Start TV Shield'
                : 'Bật Khiên TV'}
          </Text>
          <Text style={styles.tileMeta}>
            {isEn ? `Blocked: ${blockedCount}` : `Đã chặn: ${blockedCount} truy vấn QC`}
          </Text>
        </Pressable>

        <Pressable
          testID="tv-open-browser-tile"
          accessible
          focusable
          accessibilityRole="button"
          onFocus={() => setFocusedId('open-browser')}
          onPress={() => triggerNode('open-browser')}
          style={[
            styles.tile,
            styles.tileBlue,
            focusedId === 'open-browser' && styles.tileFocused,
          ]}>
          <Text style={styles.tileKicker}>YOUTUBE TV / WEB</Text>
          <Text style={styles.tileTitle}>
            {isEn ? 'Open TV Browser' : 'Mở Trình duyệt TV'}
          </Text>
          <Text style={styles.tileMeta}>
            {isEn
              ? 'Virtual Cursor + Auto KeepAwake'
              : 'Con trỏ ảo + Giữ sáng màn hình'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.gridRow}>
        <Pressable
          testID="tv-trim-cache-tile"
          accessible
          focusable
          accessibilityRole="button"
          onFocus={() => setFocusedId('trim-cache')}
          onPress={() => triggerNode('trim-cache')}
          style={[
            styles.tile,
            styles.tileIdle,
            focusedId === 'trim-cache' && styles.tileFocused,
          ]}>
          <Text style={styles.tileKicker}>
            {isEn ? 'LOW-RAM CARE (1.5–2GB)' : 'TỐI ƯU TV RAM THẤP (1.5–2GB)'}
          </Text>
          <Text style={styles.tileTitle}>
            {isEn ? 'Trim WebView Cache' : 'Dọn Cache WebView'}
          </Text>
          <Text testID="tv-memory-status" style={styles.tileMeta}>
            {memoryNote ??
              (isEn
                ? `Cache: ${cacheMb} MB · Pressure: ${pressure.level.toUpperCase()}`
                : `Cache: ${cacheMb} MB · Mức tải: ${pressure.level.toUpperCase()}`)}
          </Text>
        </Pressable>

        <Pressable
          testID="tv-cross-app-tile"
          accessible
          focusable
          accessibilityRole="button"
          onFocus={() => setFocusedId('app-protection')}
          onPress={() => triggerNode('app-protection')}
          style={[
            styles.tile,
            styles.tileIdle,
            focusedId === 'app-protection' && styles.tileFocused,
          ]}>
          <Text style={styles.tileKicker}>IN-APP AD SDKs</Text>
          <Text style={styles.tileTitle}>
            {isEn ? 'Cross-App & DoH' : 'Bảo vệ Xuyên App'}
          </Text>
          <Text style={styles.tileMeta}>
            {isEn ? 'Chrome DoH & SDK Shield' : 'Chặn DoH & Ad SDK trên TV'}
          </Text>
        </Pressable>
      </View>

      <Pressable
        testID="tv-exit-mode-tile"
        accessible
        focusable
        accessibilityRole="button"
        onFocus={() => setFocusedId('exit-tv')}
        onPress={() => triggerNode('exit-tv')}
        style={[
          styles.exitBtn,
          focusedId === 'exit-tv' && styles.tileFocused,
        ]}>
        <Text style={styles.exitBtnText}>
          {isEn ? '← Switch to Phone Layout' : '← Quay về Giao diện Điện thoại'}
        </Text>
      </Pressable>

      {onOpenSmartDns ? (
        <Pressable
          testID="tv-open-smart-dns-tile"
          accessible
          focusable
          accessibilityRole="button"
          onPress={onOpenSmartDns}
          style={styles.exitBtn}>
          <Text style={styles.exitBtnText}>
            {isEn
              ? 'AdFilter Smart DNS (QR & Router Guides)'
              : 'AdFilter Smart DNS (Liên kết QR & Hướng dẫn Router)'}
          </Text>
        </Pressable>
      ) : null}

      <View style={styles.dpadBar}>
        <Text testID="tv-focused-node-label" style={styles.dpadLabel}>
          {isEn ? `Remote Focus: ${focusedId}` : `Con trỏ Remote: ${focusedId}`}
        </Text>
        <View style={styles.dpadButtonsRow}>
          <Pressable testID="tv-dpad-up" onPress={() => moveFocus('UP')} style={styles.dpadBtn}>
            <Text style={styles.dpadBtnText}>▲</Text>
          </Pressable>
          <Pressable testID="tv-dpad-down" onPress={() => moveFocus('DOWN')} style={styles.dpadBtn}>
            <Text style={styles.dpadBtnText}>▼</Text>
          </Pressable>
          <Pressable testID="tv-dpad-left" onPress={() => moveFocus('LEFT')} style={styles.dpadBtn}>
            <Text style={styles.dpadBtnText}>◀</Text>
          </Pressable>
          <Pressable testID="tv-dpad-right" onPress={() => moveFocus('RIGHT')} style={styles.dpadBtn}>
            <Text style={styles.dpadBtnText}>▶</Text>
          </Pressable>
          <Pressable
            testID="tv-dpad-select"
            onPress={() => triggerNode(focusedId)}
            style={[styles.dpadBtn, styles.dpadOkBtn]}>
            <Text style={styles.dpadBtnText}>OK</Text>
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 18,
  },
  headerTextWrap: {
    flex: 1,
    minWidth: 200,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  subtitle: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 4,
  },
  envBadge: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  envBadgeText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '800',
  },
  gridRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 14,
  },
  tile: {
    flex: 1,
    borderRadius: 18,
    padding: 18,
    borderWidth: 3,
    borderColor: '#334155',
    minHeight: 132,
    justifyContent: 'space-between',
  },
  tileIdle: {
    backgroundColor: '#1E293B',
  },
  tileActive: {
    backgroundColor: '#064E3B',
  },
  tileBlue: {
    backgroundColor: '#1E3A8A',
  },
  tileFocused: {
    borderColor: '#38BDF8',
  },
  tileKicker: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  tileTitle: {
    color: '#F8FAFC',
    fontSize: 19,
    fontWeight: '800',
    marginVertical: 6,
  },
  tileMeta: {
    color: '#CBD5E1',
    fontSize: 12,
  },
  exitBtn: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    borderWidth: 3,
    borderColor: '#334155',
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 14,
  },
  exitBtnText: {
    color: '#38BDF8',
    fontSize: 14,
    fontWeight: '700',
  },
  dpadBar: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    padding: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  dpadLabel: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
  },
  dpadButtonsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dpadBtn: {
    backgroundColor: '#1E293B',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  dpadOkBtn: {
    backgroundColor: '#2563EB',
    borderColor: '#38BDF8',
  },
  dpadBtnText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '800',
  },
});
