import React, { useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { type AppLanguage } from '../i18n';
import {
  type AppProtectionStatus,
  IN_APP_SDK_FAMILIES,
  extractSharedTargetUrl,
  getAppProtectionStatus,
  openNotificationAccessSettings,
  setAudioMuteEnabled,
  setBlockDohBypassEnabled,
  simulateAudioTrackEvent,
} from '../media/appProtectionBridge';

export interface AppProtectionScreenProps {
  language?: AppLanguage;
  onBack: () => void;
  onOpenSharedUrl: (url: string) => void;
}

const SAMPLE_YOUTUBE_SHARE = 'https://youtu.be/dQw4w9WgXcQ';

export function AppProtectionScreen({
  language = 'vi',
  onBack,
  onOpenSharedUrl,
}: AppProtectionScreenProps): React.JSX.Element {
  const isEn = language === 'en';
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 44;
  const [status, setStatus] = useState<AppProtectionStatus | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getAppProtectionStatus().then((loaded) => {
      if (active) setStatus(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleToggleDohGuard = async (next: boolean): Promise<void> => {
    const updated = await setBlockDohBypassEnabled(next);
    setStatus(updated);
  };

  const handleToggleAudioMute = async (next: boolean): Promise<void> => {
    const updated = await setAudioMuteEnabled(next);
    setStatus(updated);
  };

  const handleTestShareYouTube = (): void => {
    const parsed = extractSharedTargetUrl(SAMPLE_YOUTUBE_SHARE);
    if (parsed.isSupported && parsed.targetUrl) {
      setShareFeedback(
        isEn
          ? `Prepared clean link: ${parsed.targetUrl}`
          : `Đã chuẩn hóa link sạch: ${parsed.targetUrl}`,
      );
      onOpenSharedUrl(parsed.targetUrl);
    }
  };

  const handleSimulateAd = (): void => {
    const res = simulateAudioTrackEvent({
      packageName: 'com.spotify.music',
      title: 'Quảng cáo',
      artist: 'Spotify',
      mediaUri: 'spotify:ad:demo25s',
      durationMs: 25_000,
      isAdvertisementFlag: true,
    });
    setStatus(res.status);
  };

  const handleSimulateSong = (): void => {
    const res = simulateAudioTrackEvent({
      packageName: 'com.spotify.music',
      title: 'Nơi Này Có Anh',
      artist: 'Sơn Tùng M-TP',
      durationMs: 260_000,
    });
    setStatus(res.status);
  };

  const handleSimulatePodcast = (): void => {
    const res = simulateAudioTrackEvent({
      packageName: 'com.spotify.music',
      title: 'Quảng cáo & Tiếp thị - Tập 12',
      artist: 'Spotify Studios',
      durationMs: 1_500_000,
    });
    setStatus(res.status);
  };

  const handleOpenNotifSettings = async (): Promise<void> => {
    const opened = await openNotificationAccessSettings();
    setNotifFeedback(
      opened
        ? isEn
          ? 'Opened Android Notification Access settings.'
          : 'Đã mở Cài đặt Quyền thông báo Android.'
        : isEn
          ? 'Available on Android devices with NotificationListenerService.'
          : 'Chỉ khả dụng trực tiếp trên thiết bị Android thật/emulator.',
    );
  };

  const blockDohBypass = status?.blockDohBypass ?? true;
  const audioMuteEnabled = status?.audioMuteEnabled ?? false;
  const isMuted = status?.isAudioCurrentlyMuted ?? false;
  const currentVol = status?.currentVolume ?? 10;
  const adsMutedCount = status?.adsMutedCount ?? 0;
  const lastReason = status?.lastAudioReason ?? 'READY';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topInset + 16, paddingBottom: 40 },
      ]}>
      <Pressable
        testID="app-protection-back-button"
        accessibilityRole="button"
        accessibilityLabel={isEn ? 'Back to settings' : 'Quay lại Cài đặt'}
        onPress={onBack}
        style={styles.backBtn}>
        <Text style={styles.backBtnText}>
          {isEn ? '← Back to Settings' : '← Quay lại Cài đặt'}
        </Text>
      </Pressable>

      <Text testID="app-protection-title" accessibilityRole="header" style={styles.title}>
        {isEn
          ? 'Cross-App Protection (Android & iOS)'
          : 'Bảo vệ Xuyên Ứng dụng (Android & iOS)'}
      </Text>
      <Text style={styles.subtitle}>
        {isEn
          ? '100% on-device DNS & local helpers. No MITM, no third-party app mods, no tracking.'
          : '100% xử lý cục bộ trên thiết bị. Không MITM, không mod app bên thứ 3, không thu thập dữ liệu.'}
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          {isEn
            ? '1. Local DNS Tunnel & Mobile In-App Ad SDKs'
            : '1. Đường hầm DNS Cục bộ & Mobile In-App Ad SDKs'}
        </Text>
        <Text style={styles.badgeText}>
          {status?.localDnsTunnelName ??
            (Platform.OS === 'ios'
              ? 'iOS NEPacketTunnelProvider (Local DNS)'
              : 'Android VpnService (Local DNS)')}
        </Text>
        <Text style={styles.bodyText}>
          {isEn
            ? `Blocking ${IN_APP_SDK_FAMILIES.length} major ad SDK families across games, news & utility apps while preserving PROTECTED_DOMAINS (banking, OTP, SSO).`
            : `Đang chặn ${IN_APP_SDK_FAMILIES.length} nhóm SDK quảng cáo phổ biến trong game/app tin tức/tiện ích, đồng thời giữ cứng PROTECTED_DOMAINS (ngân hàng, OTP, SSO).`}
        </Text>
        <View style={styles.chipWrap}>
          {IN_APP_SDK_FAMILIES.map((sdk) => (
            <View key={sdk} style={styles.chip}>
              <Text style={styles.chipText}>{sdk}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          {isEn
            ? '2. Chrome Secure DNS (DoH) Bypass Guard'
            : '2. Chặn lách DoH trên Chrome (Android & iOS)'}
        </Text>
        <View style={styles.switchRow}>
          <View style={styles.switchTextBox}>
            <Text style={styles.switchLabel}>
              {isEn ? 'Block known DoH bypass endpoints' : 'Chặn điểm cuối DoH lách VPN'}
            </Text>
            <Text style={styles.hintText}>
              dns.google, cloudflare-dns.com, chrome.cloudflare-dns.com...
            </Text>
          </View>
          <Switch
            testID="doh-bypass-guard-switch"
            accessibilityLabel={
              isEn ? 'Block DoH bypass endpoints' : 'Chặn điểm cuối DoH lách VPN'
            }
            value={blockDohBypass}
            onValueChange={(val) => {
              void handleToggleDohGuard(val);
            }}
          />
        </View>
        <Text style={styles.guideBox}>
          {isEn
            ? '1-step tip: Open Chrome -> Settings -> Privacy and security -> turn OFF "Use secure DNS" so 100% of Chrome traffic uses AdFilter Shield.'
            : 'Mẹo 1 bước: Mở Chrome -> Cài đặt -> Quyền riêng tư và bảo mật -> TẮT "Sử dụng DNS bảo mật" để 100% lưu lượng Chrome đi qua Khiên AdFilter.'}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          {isEn
            ? '3. Share-to-AdFilter (YouTube & Chrome)'
            : '3. Share-to-AdFilter cho YouTube & Chrome'}
        </Text>
        <Text style={styles.bodyText}>
          {isEn
            ? 'Tap Share -> AdFilter from YouTube or Chrome (Android ACTION_SEND / iOS Share Extension -> adfilter://open?url=...) to watch/read cleanly inside AdFilter Browser.'
            : 'Bấm Chia sẻ -> AdFilter từ YouTube hoặc Chrome (Android ACTION_SEND / iOS Share Extension -> adfilter://open?url=...) để mở ngay bản sạch trong Trình duyệt AdFilter.'}
        </Text>
        <Pressable
          testID="test-share-youtube-button"
          accessibilityRole="button"
          accessibilityLabel={
            isEn ? 'Test share YouTube link to AdFilter' : 'Thử chia sẻ link YouTube sang AdFilter'
          }
          onPress={handleTestShareYouTube}
          style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>
            {isEn
              ? 'Test Share-to-AdFilter (YouTube)'
              : 'Thử Share-to-AdFilter (Mở YouTube sạch)'}
          </Text>
        </Pressable>
        {shareFeedback ? <Text style={styles.statusText}>{shareFeedback}</Text> : null}
      </View>

      {Platform.OS === 'android' ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            {isEn
              ? '4. Smart Audio Ad Muter (Android Opt-in)'
              : '4. Tự động tắt tiếng QC Audio (Spotify / SoundCloud)'}
          </Text>
          <View style={styles.switchRow}>
            <View style={styles.switchTextBox}>
              <Text style={styles.switchLabel}>
                {isEn ? 'Enable Audio Ad Muter (Opt-in)' : 'Bật tắt tiếng QC tự động (Opt-in)'}
              </Text>
              <Text style={styles.hintText}>
                {isEn
                  ? 'RAM-only metadata, 45s safety watchdog, Podcast (>5 min) exempt. OFF by default.'
                  : '100% xử lý RAM cục bộ, không lưu thông báo, tự mở tiếng sau 45s, miễn trừ Podcast > 5 phút.'}
              </Text>
            </View>
            <Switch
              testID="audio-ad-muter-switch"
              accessibilityLabel={
                isEn ? 'Enable Audio Ad Muter' : 'Bật tắt tiếng QC tự động'
              }
              value={audioMuteEnabled}
              onValueChange={(val) => {
                void handleToggleAudioMute(val);
              }}
            />
          </View>

          <Pressable
            testID="open-notification-access-button"
            accessibilityRole="button"
            accessibilityLabel={
              isEn ? 'Open Android notification access settings' : 'Mở Quyền Thông báo Android'
            }
            onPress={() => {
              void handleOpenNotifSettings();
            }}
            style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>
              {isEn
                ? 'Open Android Notification Access Settings'
                : 'Mở Cài đặt Quyền Thông báo Android'}
            </Text>
          </Pressable>
          {notifFeedback ? <Text style={styles.hintText}>{notifFeedback}</Text> : null}

          <View style={styles.simRow}>
            <Pressable
              testID="simulate-spotify-ad-button"
              accessibilityRole="button"
              onPress={handleSimulateAd}
              style={[styles.simBtn, styles.simBtnWarn]}>
              <Text style={styles.simBtnText}>
                {isEn ? 'Sim Ad (25s)' : 'Mô phỏng QC 25s'}
              </Text>
            </Pressable>
            <Pressable
              testID="simulate-spotify-song-button"
              accessibilityRole="button"
              onPress={handleSimulateSong}
              style={[styles.simBtn, styles.simBtnOk]}>
              <Text style={styles.simBtnText}>
                {isEn ? 'Next Song' : 'Bài nhạc tiếp'}
              </Text>
            </Pressable>
            <Pressable
              testID="simulate-spotify-podcast-button"
              accessibilityRole="button"
              onPress={handleSimulatePodcast}
              style={[styles.simBtn, styles.simBtnInfo]}>
              <Text style={styles.simBtnText}>
                {isEn ? 'Podcast (25m)' : 'Podcast 25p'}
              </Text>
            </Pressable>
          </View>

          <Text testID="audio-muter-status-text" style={styles.statusBox}>
            {isEn
              ? `State: ${isMuted ? 'MUTED (Ad)' : 'ACTIVE'} | Volume: ${currentVol} | Ads muted: ${adsMutedCount} | Reason: ${lastReason}`
              : `Trạng thái: ${isMuted ? 'ĐANG TẮT TIẾNG (QC)' : 'BÌNH THƯỜNG'} | Volume: ${currentVol} | Đã tắt tiếng: ${adsMutedCount} | Lý do: ${lastReason}`}
          </Text>
        </View>
      ) : null}

      {Platform.OS === 'android' ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            {isEn
              ? '5. Top Apps Calling Ad SDKs (API 29+)'
              : '5. Top Ứng dụng gọi Ad SDK (Android API 29+)'}
          </Text>
          {(status?.topBlockedApps ?? []).map((item) => (
            <View key={item.packageName} style={styles.topAppRow}>
              <Text style={styles.topAppPkg}>{item.packageName}</Text>
              <Text style={styles.topAppCount}>
                {item.blockedCount} {isEn ? 'blocked' : 'đã chặn'}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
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
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#1E293B',
    borderRadius: 8,
    marginBottom: 12,
  },
  backBtnText: {
    color: '#38BDF8',
    fontWeight: '700',
    fontSize: 13,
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
    marginBottom: 14,
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
    marginBottom: 8,
  },
  badgeText: {
    alignSelf: 'flex-start',
    backgroundColor: '#064E3B',
    color: '#34D399',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 8,
  },
  bodyText: {
    color: '#CBD5E1',
    fontSize: 12,
    lineHeight: 18,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  chip: {
    backgroundColor: '#0F172A',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  chipText: {
    color: '#93C5FD',
    fontSize: 10,
    fontWeight: '600',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  switchTextBox: {
    flex: 1,
  },
  switchLabel: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
  },
  hintText: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 3,
  },
  guideBox: {
    marginTop: 10,
    backgroundColor: '#0F172A',
    color: '#CBD5E1',
    fontSize: 11,
    lineHeight: 16,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  primaryBtn: {
    marginTop: 12,
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  secondaryBtn: {
    marginTop: 10,
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  secondaryBtnText: {
    color: '#38BDF8',
    fontWeight: '700',
    fontSize: 12,
  },
  simRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
  },
  simBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  simBtnWarn: {
    backgroundColor: '#B45309',
  },
  simBtnOk: {
    backgroundColor: '#047857',
  },
  simBtnInfo: {
    backgroundColor: '#1D4ED8',
  },
  simBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  statusText: {
    color: '#34D399',
    fontSize: 11,
    marginTop: 8,
  },
  statusBox: {
    marginTop: 10,
    backgroundColor: '#0F172A',
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '600',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  topAppRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  topAppPkg: {
    color: '#E2E8F0',
    fontSize: 12,
  },
  topAppCount: {
    color: '#34D399',
    fontSize: 12,
    fontWeight: '700',
  },
});
