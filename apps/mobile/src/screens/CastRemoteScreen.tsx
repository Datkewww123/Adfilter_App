import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  getEntitlementSnapshot,
  hasProFeature,
  purchaseSubscriptionSku,
} from '../billing/billingBridge';
import {
  type CastDevice,
  type CastSessionSnapshot,
  SAMPLE_CAST_DEVICES,
  buildDemoCleanQueue,
  castDisconnect,
  castNextEpisode,
  castPreviousEpisode,
  castSeekBy,
  castSelectSubtitle,
  castSetVolume,
  castSimulateEpisodeEnd,
  castToggleMute,
  castTogglePlayPause,
  discoverCastDevices,
  getCastSnapshot,
  openIosAirPlayPicker,
  startCleanCastSession,
} from '../cast/castBridge';
import { type AppLanguage } from '../i18n';

export interface CastRemoteScreenProps {
  language?: AppLanguage;
  initialPageUrl?: string;
  initialPageTitle?: string;
  onBack: () => void;
  onOpenSubscription?: () => void;
}

export function CastRemoteScreen({
  language = 'vi',
  initialPageUrl,
  initialPageTitle,
  onBack,
  onOpenSubscription,
}: CastRemoteScreenProps): React.JSX.Element {
  const isEn = language === 'en';
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 44;
  const demoQueue = useMemo(
    () =>
      buildDemoCleanQueue(
        initialPageUrl ?? 'https://m.youtube.com/watch?v=clean101',
        initialPageTitle ?? (isEn ? 'Clean Video Stream' : 'Video Sạch Quảng Cáo'),
      ),
    [initialPageUrl, initialPageTitle, isEn],
  );
  const [devices, setDevices] = useState<CastDevice[]>([...SAMPLE_CAST_DEVICES]);
  const [snapshot, setSnapshot] = useState<CastSessionSnapshot>(() => getCastSnapshot());
  const [isPro, setIsPro] = useState<boolean>(() => hasProFeature('smart_tv_cast_clean'));
  const [feedback, setFeedback] = useState<string | null>(null);
  const [compatWarning, setCompatWarning] = useState<string | null>(null);

  const handleDiscover = async (): Promise<void> => {
    const list = await discoverCastDevices();
    setDevices(list);
    setFeedback(
      isEn
        ? `Found ${list.length} safe LAN TV device(s).`
        : `Đã tìm thấy ${list.length} thiết bị TV an toàn cùng Wi-Fi.`,
    );
  };

  const handleUnlockSandboxPro = async (): Promise<void> => {
    await purchaseSubscriptionSku('adfilter_pro_monthly');
    const ent = getEntitlementSnapshot();
    setIsPro(ent.tier === 'pro');
    setFeedback(
      isEn
        ? 'Unlocked Sandbox Pro for Cast testing!'
        : 'Đã mở khóa Pro (Sandbox) để thử nghiệm Cast sạch QC!',
    );
  };

  const handleConnect = async (device: CastDevice): Promise<void> => {
    const res = await startCleanCastSession(device, demoQueue);
    setSnapshot(res.snapshot);
    setCompatWarning(res.warning ?? null);
    if (!res.ok) {
      setFeedback(
        res.reason === 'PRO_REQUIRED'
          ? isEn
            ? 'Clean TV Casting requires AdFilter Pro. Tap "Try Sandbox Pro" or Upgrade.'
            : 'Truyền phát sạch QC lên TV yêu cầu gói AdFilter Pro. Hãy bấm "Thử Sandbox Pro" hoặc Nâng cấp.'
          : isEn
            ? `Connection rejected: ${res.reason}`
            : `Từ chối kết nối: ${res.reason}`,
      );
      return;
    }
    setFeedback(
      isEn
        ? `Streaming clean video to ${device.name}`
        : `Đang phát luồng sạch 0s QC lên ${device.name}`,
    );
  };

  const handleAirPlayPicker = async (): Promise<void> => {
    const opened = await openIosAirPlayPicker();
    setFeedback(
      opened
        ? isEn
          ? 'Opened system AirPlay 2 picker.'
          : 'Đã mở bộ chọn Apple AirPlay 2 hệ thống.'
        : isEn
          ? 'AirPlay 2 picker runs on physical iOS devices.'
          : 'Bộ chọn AirPlay 2 gốc hoạt động trên thiết bị iOS thật.',
    );
  };

  const currentItem = snapshot.queue[snapshot.currentIndex] ?? demoQueue[0];
  const totalStripped =
    snapshot.adSegmentsPrevented ||
    demoQueue.reduce((sum, item) => sum + item.stream.adSegmentsStripped, 0);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topInset + 16, paddingBottom: 40 },
      ]}>
      <View style={styles.headerRow}>
        <Pressable
          testID="cast-remote-back-button"
          accessibilityRole="button"
          onPress={onBack}
          style={styles.backBtn}>
          <Text style={styles.backBtnText}>
            {isEn ? '← Back' : '← Quay lại'}
          </Text>
        </Pressable>
        <Text style={isPro ? styles.proBadge : styles.freeBadge}>
          {isPro ? 'ADFILTER PRO' : 'FREE'}
        </Text>
      </View>

      <Text testID="cast-remote-title" accessibilityRole="header" style={styles.title}>
        {isEn
          ? 'Clean TV Cast (Google Cast / AirPlay 2 / DLNA)'
          : 'Truyền phát sạch QC (Cast / AirPlay 2 / DLNA)'}
      </Text>
      <Text style={styles.subtitle}>
        {isEn
          ? 'Stream clean HLS/MP4 directly to Samsung, LG, Apple TV & Chromecast. RFC1918 LAN-only DLNA anti-SSRF.'
          : 'Bắn luồng HLS/MP4 đã lọc QC lên Samsung, LG, Apple TV & Chromecast. DLNA khóa IP LAN RFC1918 chống SSRF.'}
      </Text>

      {!isPro ? (
        <View style={styles.proBanner}>
          <Text style={styles.proBannerText}>
            {isEn
              ? 'Clean Smart TV Casting is an AdFilter Pro feature.'
              : 'Tính năng Cast sạch QC lên TV thuộc gói AdFilter Pro.'}
          </Text>
          <View style={styles.rowBtns}>
            <Pressable
              testID="cast-unlock-demo-pro"
              accessibilityRole="button"
              onPress={() => {
                void handleUnlockSandboxPro();
              }}
              style={[styles.primaryBtn, { flex: 1 }]}>
              <Text style={styles.primaryBtnText}>
                {isEn ? 'Try Sandbox Pro' : 'Thử Sandbox Pro'}
              </Text>
            </Pressable>
            {onOpenSubscription ? (
              <Pressable
                testID="cast-open-pro-button"
                accessibilityRole="button"
                onPress={onOpenSubscription}
                style={[styles.secondaryBtn, { flex: 1 }]}>
                <Text style={styles.secondaryBtnText}>
                  {isEn ? 'View Plans' : 'Xem Gói Pro'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          {isEn
            ? `1. Clean Stream Ready (${demoQueue.length} items)`
            : `1. Luồng Video sạch đã dò (${demoQueue.length} tập)`}
        </Text>
        <Text style={styles.metaText}>
          {isEn
            ? `Ad segments stripped (SCTE-35 / DoubleClick): ${totalStripped}`
            : `Đoạn QC đã lọc sạch (SCTE-35 / DoubleClick): ${totalStripped}`}
        </Text>
        <Pressable
          testID="cast-discover-button"
          accessibilityRole="button"
          onPress={() => {
            void handleDiscover();
          }}
          style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>
            {isEn ? 'Scan Wi-Fi for Smart TVs' : 'Quét thiết bị TV cùng Wi-Fi'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          {isEn ? '2. Select Target TV' : '2. Chọn thiết bị TV'}
        </Text>
        {devices.map((dev) => {
          const active = snapshot.connectedDevice?.id === dev.id;
          return (
            <Pressable
              key={dev.id}
              testID={`cast-device-${dev.id}`}
              accessibilityRole="button"
              onPress={() => {
                void handleConnect(dev);
              }}
              style={[styles.deviceRow, active && styles.deviceRowActive]}>
              <View style={styles.deviceInfo}>
                <Text style={styles.deviceName}>{dev.name}</Text>
                <Text style={styles.deviceMeta}>
                  {`${dev.protocol.toUpperCase()} · ${dev.host} · ${dev.supportsHls ? 'HLS/MP4' : 'MP4 only'}`}
                </Text>
              </View>
              <Text style={active ? styles.connectedText : styles.connectText}>
                {active ? (isEn ? 'CONNECTED' : 'ĐANG KẾT NỐI') : isEn ? 'CAST' : 'KẾT NỐI'}
              </Text>
            </Pressable>
          );
        })}

        {Platform.OS === 'ios' ? (
          <Pressable
            testID="cast-airplay-picker-button"
            accessibilityRole="button"
            onPress={() => {
              void handleAirPlayPicker();
            }}
            style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>
              {isEn ? 'Open Apple AirPlay 2 Picker' : 'Mở bộ chọn Apple AirPlay 2'}
            </Text>
          </Pressable>
        ) : null}

        {compatWarning ? (
          <Text testID="cast-compat-warning" style={styles.warnText}>
            {compatWarning}
          </Text>
        ) : null}
        {feedback ? (
          <Text testID="cast-feedback-text" style={styles.feedbackText}>
            {feedback}
          </Text>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          {isEn ? '3. Remote Control & Playlist' : '3. Điều khiển từ xa & Danh sách phát'}
        </Text>
        <Text testID="cast-current-track" style={styles.trackTitle}>
          {currentItem?.stream.title ?? '—'}
        </Text>
        <Text testID="cast-playback-status" style={styles.metaText}>
          {`${snapshot.playbackState} · ${snapshot.connectedDevice ? snapshot.connectedDevice.name : isEn ? 'No TV connected' : 'Chưa kết nối TV'}`}
        </Text>
        <Text testID="cast-position-text" style={styles.posText}>
          {`${snapshot.positionSec}s / ${currentItem?.durationSec ?? 0}s`}
        </Text>

        <View style={styles.rowBtns}>
          <Pressable
            testID="cast-seek-back"
            onPress={() => setSnapshot(castSeekBy(-15))}
            style={styles.ctrlBtn}>
            <Text style={styles.ctrlBtnText}>-15s</Text>
          </Pressable>
          <Pressable
            testID="cast-play-pause"
            onPress={() => setSnapshot(castTogglePlayPause())}
            style={[styles.ctrlBtn, styles.ctrlBtnPrimary]}>
            <Text style={styles.ctrlBtnText}>
              {snapshot.playbackState === 'PLAYING'
                ? isEn
                  ? 'Pause'
                  : 'Tạm dừng'
                : isEn
                  ? 'Play'
                  : 'Phát'}
            </Text>
          </Pressable>
          <Pressable
            testID="cast-seek-forward"
            onPress={() => setSnapshot(castSeekBy(15))}
            style={styles.ctrlBtn}>
            <Text style={styles.ctrlBtnText}>+15s</Text>
          </Pressable>
        </View>

        <View style={[styles.rowBtns, { marginTop: 8 }]}>
          <Pressable
            testID="cast-prev-track"
            onPress={() => setSnapshot(castPreviousEpisode())}
            style={styles.ctrlBtn}>
            <Text style={styles.ctrlBtnText}>{isEn ? 'Prev Ep' : 'Tập trước'}</Text>
          </Pressable>
          <Pressable
            testID="cast-next-track"
            onPress={() => setSnapshot(castNextEpisode())}
            style={styles.ctrlBtn}>
            <Text style={styles.ctrlBtnText}>{isEn ? 'Next Ep' : 'Tập sau'}</Text>
          </Pressable>
          <Pressable
            testID="cast-simulate-end"
            onPress={() => setSnapshot(castSimulateEpisodeEnd())}
            style={styles.ctrlBtn}>
            <Text style={styles.ctrlBtnText}>{isEn ? 'Auto Next' : 'Hết tập'}</Text>
          </Pressable>
        </View>

        <Text testID="cast-volume-text" style={[styles.metaText, { marginTop: 12 }]}>
          {isEn
            ? `Volume: ${snapshot.volumePercent}% (${snapshot.muted ? 'MUTED' : 'ON'})`
            : `Âm lượng: ${snapshot.volumePercent}% (${snapshot.muted ? 'TẮT TIẾNG' : 'BẬT'})`}
        </Text>
        <View style={styles.rowBtns}>
          <Pressable
            testID="cast-vol-down"
            onPress={() => setSnapshot(castSetVolume(snapshot.volumePercent - 10))}
            style={styles.ctrlBtn}>
            <Text style={styles.ctrlBtnText}>-10%</Text>
          </Pressable>
          <Pressable
            testID="cast-mute-toggle"
            onPress={() => setSnapshot(castToggleMute())}
            style={styles.ctrlBtn}>
            <Text style={styles.ctrlBtnText}>
              {snapshot.muted ? (isEn ? 'Unmute' : 'Mở tiếng') : isEn ? 'Mute' : 'Tắt tiếng'}
            </Text>
          </Pressable>
          <Pressable
            testID="cast-vol-up"
            onPress={() => setSnapshot(castSetVolume(snapshot.volumePercent + 10))}
            style={styles.ctrlBtn}>
            <Text style={styles.ctrlBtnText}>+10%</Text>
          </Pressable>
        </View>

        <Text testID="cast-subtitle-status" style={[styles.metaText, { marginTop: 12 }]}>
          {isEn
            ? `Subtitle: ${snapshot.activeSubtitleId ?? 'OFF'}`
            : `Phụ đề: ${snapshot.activeSubtitleId ?? 'TẮT'}`}
        </Text>
        <View style={styles.rowBtns}>
          <Pressable
            testID="cast-sub-off"
            onPress={() => setSnapshot(castSelectSubtitle(null))}
            style={[
              styles.ctrlBtn,
              snapshot.activeSubtitleId === null && styles.ctrlBtnSelected,
            ]}>
            <Text style={styles.ctrlBtnText}>{isEn ? 'Off' : 'Tắt'}</Text>
          </Pressable>
          <Pressable
            testID="cast-sub-vi"
            onPress={() => setSnapshot(castSelectSubtitle('vi'))}
            style={[
              styles.ctrlBtn,
              snapshot.activeSubtitleId === 'vi' && styles.ctrlBtnSelected,
            ]}>
            <Text style={styles.ctrlBtnText}>Tiếng Việt</Text>
          </Pressable>
          <Pressable
            testID="cast-sub-en"
            onPress={() => setSnapshot(castSelectSubtitle('en'))}
            style={[
              styles.ctrlBtn,
              snapshot.activeSubtitleId === 'en' && styles.ctrlBtnSelected,
            ]}>
            <Text style={styles.ctrlBtnText}>English</Text>
          </Pressable>
        </View>

        <Pressable
          testID="cast-disconnect-button"
          accessibilityRole="button"
          onPress={() => setSnapshot(castDisconnect())}
          style={styles.disconnectBtn}>
          <Text style={styles.disconnectBtnText}>
            {isEn ? 'Disconnect TV' : 'Ngắt kết nối TV'}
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  backBtn: {
    backgroundColor: '#1E293B',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  backBtnText: {
    color: '#38BDF8',
    fontWeight: '700',
    fontSize: 13,
  },
  proBadge: {
    backgroundColor: '#064E3B',
    color: '#34D399',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  freeBadge: {
    backgroundColor: '#334155',
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 20,
    fontWeight: '800',
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 4,
    marginBottom: 14,
  },
  proBanner: {
    backgroundColor: '#1E3A8A',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  proBannerText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 10,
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
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 8,
  },
  metaText: {
    color: '#94A3B8',
    fontSize: 12,
    marginBottom: 8,
  },
  posText: {
    color: '#38BDF8',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 10,
  },
  trackTitle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 4,
  },
  rowBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  primaryBtn: {
    backgroundColor: '#10B981',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  secondaryBtn: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  secondaryBtnText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
  },
  deviceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 8,
  },
  deviceRowActive: {
    borderColor: '#10B981',
    backgroundColor: '#064E3B',
  },
  deviceInfo: {
    flex: 1,
    paddingRight: 8,
  },
  deviceName: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  deviceMeta: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  connectText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '800',
  },
  connectedText: {
    color: '#34D399',
    fontSize: 11,
    fontWeight: '800',
  },
  warnText: {
    color: '#FBBF24',
    fontSize: 11,
    marginTop: 6,
  },
  feedbackText: {
    color: '#34D399',
    fontSize: 12,
    marginTop: 6,
  },
  ctrlBtn: {
    flex: 1,
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  ctrlBtnPrimary: {
    backgroundColor: '#2563EB',
    borderColor: '#38BDF8',
  },
  ctrlBtnSelected: {
    backgroundColor: '#064E3B',
    borderColor: '#10B981',
  },
  ctrlBtnText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
  },
  disconnectBtn: {
    marginTop: 12,
    backgroundColor: '#7F1D1D',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  disconnectBtnText: {
    color: '#FECACA',
    fontSize: 12,
    fontWeight: '800',
  },
});
