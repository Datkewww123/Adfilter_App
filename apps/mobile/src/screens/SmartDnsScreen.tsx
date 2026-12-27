import React, { useMemo, useState } from 'react';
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
import {
  getEntitlementSnapshot,
  hasProFeature,
  purchaseSubscriptionSku,
} from '../billing/billingBridge';
import { type AppLanguage } from '../i18n';
import {
  SMART_DNS_ENDPOINTS,
  type SmartDnsStateSnapshot,
  activateAndLinkHouseholdIp,
  createTvQrPairing,
  disconnectSmartDnsLink,
  getSmartDnsGuidesByCategory,
  getSmartDnsState,
  syncWhitelistFromPhone,
} from '../smartDns/smartDnsBridge';
import { syncSmartDnsWithICloud } from '../tv/tvOsSyncBridge';

export interface SmartDnsScreenProps {
  language?: AppLanguage;
  onBack: () => void;
  onOpenSubscription?: () => void;
}

const QR_MATRIX_ROWS = [
  '111110101011111',
  '100010010010001',
  '101010111010101',
  '100010100010001',
  '111110101011111',
  '000000110000000',
  '101101101101101',
  '010010010010010',
  '101011101110101',
  '000000100000000',
  '111110111010110',
  '100010001001011',
  '101010110011001',
  '100010101000101',
  '111110100111011',
] as const;

export function SmartDnsScreen({
  language = 'vi',
  onBack,
  onOpenSubscription,
}: SmartDnsScreenProps): React.JSX.Element {
  const isEn = language === 'en';
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 44;

  const [isPro, setIsPro] = useState<boolean>(() => hasProFeature('smart_dns_family'));
  const [dnsState, setDnsState] = useState<SmartDnsStateSnapshot>(() => getSmartDnsState());
  const [householdIp, setHouseholdIp] = useState<string>(
    () => getSmartDnsState().linkedIp ?? '113.161.42.88',
  );
  const [guideCategory, setGuideCategory] = useState<'tv' | 'router'>('tv');
  const [selectedGuideId, setSelectedGuideId] = useState<string>('samsung-tizen');
  const [feedback, setFeedback] = useState<string | null>(null);

  const visibleGuides = useMemo(
    () => getSmartDnsGuidesByCategory(guideCategory),
    [guideCategory],
  );
  const selectedGuide = useMemo(
    () =>
      visibleGuides.find((g) => g.id === selectedGuideId) ?? visibleGuides[0] ?? null,
    [visibleGuides, selectedGuideId],
  );

  const handleUnlockSandboxPro = async (): Promise<void> => {
    await purchaseSubscriptionSku('adfilter_pro_monthly');
    const ent = getEntitlementSnapshot();
    setIsPro(ent.tier === 'pro');
    setFeedback(
      isEn
        ? 'Unlocked Sandbox Pro for Smart DNS family testing!'
        : 'Đã mở khóa Sandbox Pro để thử nghiệm Smart DNS cho TV & Router!',
    );
  };

  const handleGenerateQr = (): void => {
    const res = createTvQrPairing('family-home');
    setDnsState(res.state);
    if (!res.ok) {
      setFeedback(
        isEn
          ? 'Smart DNS QR Pairing requires AdFilter Pro.'
          : 'Liên kết Smart TV bằng mã QR yêu cầu gói AdFilter Pro. Hãy bấm "Thử Sandbox Pro" hoặc Nâng cấp.',
      );
      return;
    }
    setFeedback(
      isEn
        ? `Generated pairing code ${res.state.activePairing?.code ?? ''}.`
        : `Đã tạo mã ghép nối TV: ${res.state.activePairing?.code ?? ''} (hiệu lực 10 phút).`,
    );
  };

  const handleLinkHouseholdIp = (): void => {
    const res = activateAndLinkHouseholdIp(householdIp);
    setDnsState(res.state);
    if (!res.ok) {
      setFeedback(
        res.reason === 'PRO_REQUIRED'
          ? isEn
            ? 'Smart DNS Linked IP requires AdFilter Pro.'
            : 'Kích hoạt Linked IP yêu cầu gói AdFilter Pro. Hãy bấm "Thử Sandbox Pro" hoặc Nâng cấp.'
          : isEn
            ? 'Please enter a valid IPv4/IPv6 household address.'
            : 'Địa chỉ IP mạng nhà không hợp lệ (hỗ trợ IPv4/IPv6).',
      );
      return;
    }
    setFeedback(
      isEn
        ? `Linked household IP ${res.state.linkedIp} (Anti-Open-Resolver ON).`
        : `Đã liên kết IP mạng nhà ${res.state.linkedIp} (bật chống Open-Resolver, TTL 24h).`,
    );
  };

  const handleSyncWhitelist = async (): Promise<void> => {
    const res = await syncWhitelistFromPhone();
    setDnsState(res.state);
    if (!res.ok) {
      setFeedback(
        isEn
          ? 'Syncing whitelist to Smart DNS requires AdFilter Pro.'
          : 'Đồng bộ Whitelist lên Smart DNS yêu cầu gói AdFilter Pro.',
      );
      return;
    }
    setFeedback(
      isEn
        ? `Synced ${res.state.syncedWhitelist.length} domain(s) to Smart DNS (PROTECTED_DOMAINS safe).`
        : `Đã đồng bộ ${res.state.syncedWhitelist.length} tên miền ngoại lệ lên Smart DNS (bảo toàn 100% PROTECTED_DOMAINS).`,
    );
  };

  const handleDisconnect = (): void => {
    const next = disconnectSmartDnsLink();
    setDnsState(next);
    setFeedback(
      isEn
        ? 'Unlinked household IP from Smart DNS.'
        : 'Đã gỡ liên kết IP mạng nhà khỏi Smart DNS.',
    );
  };

  const handleSyncICloudTvOs = async (): Promise<void> => {
    const synced = await syncSmartDnsWithICloud();
    setFeedback(
      isEn
        ? `Synced Smart DNS config (${synced.pairingCode}) to Apple TV via iCloud KVS.`
        : `Đã đồng bộ cấu hình Smart DNS (${synced.pairingCode}) sang Apple TV qua iCloud KVS (0 lịch sử truy vấn).`,
    );
  };

  const handleSwitchCategory = (cat: 'tv' | 'router'): void => {
    setGuideCategory(cat);
    const list = getSmartDnsGuidesByCategory(cat);
    if (list[0]) {
      setSelectedGuideId(list[0].id);
    }
  };

  const isLinked = Boolean(dnsState.linkedIp);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topInset + 14, paddingBottom: 38 },
      ]}
      keyboardShouldPersistTaps="handled">
      <Pressable
        testID="smart-dns-back-button"
        accessibilityRole="button"
        onPress={onBack}
        style={styles.backBtn}>
        <Text style={styles.backBtnText}>
          {isEn ? '← Back' : '← Quay lại'}
        </Text>
      </Pressable>

      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text testID="smart-dns-title" style={styles.title}>
            {isEn
              ? 'AdFilter Smart DNS (TV & Router)'
              : 'AdFilter Smart DNS (TV & Router)'}
          </Text>
          <Text style={styles.subtitle}>
            {isEn
              ? 'Block Samsung/LG/Roku/Hisense home ads & ACR telemetry (< 15ms, 0 query logs).'
              : 'Chặn QC màn hình chính & ACR trên mọi Smart TV (< 15ms, 0 lưu lịch sử truy vấn).'}
          </Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            isLinked ? styles.statusBadgeOn : styles.statusBadgeOff,
          ]}>
          <Text testID="smart-dns-status-badge" style={styles.statusBadgeText}>
            {isLinked
              ? isEn
                ? 'LINKED'
                : 'ĐÃ LIÊN KẾT'
              : isEn
                ? 'UNLINKED'
                : 'CHƯA LIÊN KẾT'}
          </Text>
        </View>
      </View>

      {!isPro ? (
        <View style={styles.proCard}>
          <Text style={styles.proTitle}>
            {isEn
              ? 'Family Smart DNS requires AdFilter Pro'
              : 'Smart DNS Gia đình thuộc gói AdFilter Pro'}
          </Text>
          <Text style={styles.proDesc}>
            {isEn
              ? 'All 9 TV & Router setup guides are free to browse. Unlock Pro to link your household IP and sync whitelists.'
              : 'Bạn có thể xem miễn phí cả 9 hướng dẫn TV/Router bên dưới. Nâng cấp Pro để liên kết IP mạng nhà & đồng bộ Whitelist.'}
          </Text>
          <View style={styles.rowBtns}>
            <Pressable
              testID="smart-dns-unlock-sandbox-pro"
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
                testID="smart-dns-upgrade-button"
                onPress={onOpenSubscription}
                style={[styles.secondaryBtn, { flex: 1, marginTop: 0 }]}>
                <Text style={styles.secondaryBtnText}>
                  {isEn ? 'View Pro Plans' : 'Xem gói Pro'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      {feedback ? (
        <View style={styles.feedbackBox}>
          <Text testID="smart-dns-feedback" style={styles.feedbackText}>
            {feedback}
          </Text>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          {isEn
            ? '1. Link Smart TV via QR & Household IP'
            : '1. Liên kết Smart TV bằng mã QR & IP mạng nhà'}
        </Text>

        <View style={styles.endpointBox}>
          <Text style={styles.endpointLine}>
            DNS 1: <Text style={styles.endpointVal}>{SMART_DNS_ENDPOINTS.primaryIpv4}</Text>
            {'  ·  '}
            DNS 2: <Text style={styles.endpointVal}>{SMART_DNS_ENDPOINTS.secondaryIpv4}</Text>
          </Text>
          <Text style={styles.endpointLine}>
            DoH: <Text style={styles.endpointVal}>{SMART_DNS_ENDPOINTS.dohUrl}</Text>
          </Text>
          <Text style={styles.endpointLine}>
            DoT: <Text style={styles.endpointVal}>{SMART_DNS_ENDPOINTS.dotHost}:{SMART_DNS_ENDPOINTS.dotPort}</Text>
          </Text>
          <Text style={styles.endpointHint}>
            {isEn
              ? 'Anti-Open-Resolver: Only linked household IPs are served; ANY queries refused; 120 qps/subnet.'
              : 'Chống Open-Resolver: Chỉ phục vụ IP đã liên kết; từ chối truy vấn ANY; giới hạn 120 qps/subnet.'}
          </Text>
        </View>

        <View style={styles.qrRow}>
          <View style={styles.qrBox} accessibilityLabel="Smart DNS QR Matrix">
            {QR_MATRIX_ROWS.map((row, rIdx) => (
              <View key={rIdx} style={styles.qrMatrixRow}>
                {row.split('').map((bit, cIdx) => (
                  <View
                    key={cIdx}
                    style={[
                      styles.qrCell,
                      bit === '1' ? styles.qrCellDark : styles.qrCellLight,
                    ]}
                  />
                ))}
              </View>
            ))}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.metaLabel}>
              {isEn ? 'TV Pairing Code' : 'Mã ghép nối TV (6 ký tự)'}
            </Text>
            <Text testID="smart-dns-pairing-code" style={styles.codeText}>
              {dnsState.activePairing?.code ?? 'ADF-000-000'}
            </Text>
            <Pressable
              testID="smart-dns-generate-qr"
              onPress={handleGenerateQr}
              style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>
                {isEn ? 'Generate New QR' : 'Tạo mã QR mới'}
              </Text>
            </Pressable>
          </View>
        </View>

        <Text style={[styles.metaLabel, { marginTop: 12 }]}>
          {isEn ? 'Household Public IP (Wi-Fi)' : 'IP mạng nhà (đang dùng chung Wi-Fi với TV)'}
        </Text>
        <View style={styles.inputRow}>
          <TextInput
            testID="smart-dns-ip-input"
            value={householdIp}
            onChangeText={setHouseholdIp}
            placeholder="113.161.42.88"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
        </View>
        <View style={styles.rowBtns}>
          <Pressable
            testID="smart-dns-link-ip-button"
            onPress={handleLinkHouseholdIp}
            style={[styles.primaryBtn, { flex: 1 }]}>
            <Text style={styles.primaryBtnText}>
              {isEn ? '1-Tap Link Household IP' : 'Liên kết 1 chạm IP mạng nhà'}
            </Text>
          </Pressable>
          {isLinked ? (
            <Pressable
              testID="smart-dns-unlink-button"
              onPress={handleDisconnect}
              style={styles.dangerBtn}>
              <Text style={styles.dangerBtnText}>
                {isEn ? 'Unlink' : 'Gỡ IP'}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          {isEn
            ? '2. Sync Phone Whitelist to TV'
            : '2. Đồng bộ Whitelist từ điện thoại lên TV'}
        </Text>
        <Text style={styles.cardHint}>
          {isEn
            ? `Synced domains: ${dnsState.syncedWhitelist.length}. Banking/SSO PROTECTED_DOMAINS and core TV updates/NTP are always safe.`
            : `Đã đồng bộ: ${dnsState.syncedWhitelist.length} tên miền. Các trang Ngân hàng/SSO (PROTECTED_DOMAINS), cập nhật firmware & NTP của TV luôn được bảo toàn.`}
        </Text>
        <Pressable
          testID="smart-dns-sync-whitelist-button"
          onPress={() => {
            void handleSyncWhitelist();
          }}
          style={[styles.secondaryBtn, { marginTop: 10 }]}>
          <Text style={styles.secondaryBtnText}>
            {isEn
              ? 'Sync Whitelist to Smart DNS'
              : 'Đồng bộ Whitelist lên Smart DNS'}
          </Text>
        </Pressable>
        <Pressable
          testID="smart-dns-icloud-sync-button"
          onPress={() => {
            void handleSyncICloudTvOs();
          }}
          style={[styles.secondaryBtn, { marginTop: 8 }]}>
          <Text style={styles.secondaryBtnText}>
            {isEn
              ? 'Sync to Apple TV (iCloud KVS)'
              : 'Đồng bộ sang Apple TV (iCloud KVS)'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          {isEn
            ? '3. Step-by-Step Setup Guides (9 Devices)'
            : '3. Hướng dẫn nhập DNS từng bước (9 thiết bị)'}
        </Text>

        <View style={styles.tabRow}>
          <Pressable
            testID="smart-dns-tab-tv"
            onPress={() => handleSwitchCategory('tv')}
            style={[
              styles.catTab,
              guideCategory === 'tv' && styles.catTabActive,
            ]}>
            <Text
              style={[
                styles.catTabText,
                guideCategory === 'tv' && styles.catTabTextActive,
              ]}>
              {isEn ? 'Smart TV (4)' : 'Smart TV (4)'}
            </Text>
          </Pressable>
          <Pressable
            testID="smart-dns-tab-router"
            onPress={() => handleSwitchCategory('router')}
            style={[
              styles.catTab,
              guideCategory === 'router' && styles.catTabActive,
            ]}>
            <Text
              style={[
                styles.catTabText,
                guideCategory === 'router' && styles.catTabTextActive,
              ]}>
              {isEn ? 'Wi-Fi Router (5)' : 'Router Wi-Fi (5)'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.chipWrap}>
          {visibleGuides.map((guide) => {
            const active = selectedGuide?.id === guide.id;
            return (
              <Pressable
                key={guide.id}
                testID={`smart-dns-guide-${guide.id}`}
                onPress={() => setSelectedGuideId(guide.id)}
                style={[styles.chip, active && styles.chipActive]}>
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {guide.brand}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {selectedGuide ? (
          <View style={styles.guideBox}>
            <Text testID="smart-dns-selected-guide-title" style={styles.guideTitle}>
              {isEn ? selectedGuide.titleEn : selectedGuide.titleVi}
            </Text>
            <Text style={styles.guideMenuPath}>
              {isEn ? selectedGuide.menuPathEn : selectedGuide.menuPathVi}
            </Text>
            {(isEn ? selectedGuide.stepsEn : selectedGuide.stepsVi).map(
              (step, idx) => (
                <Text key={idx} style={styles.guideStep}>
                  {idx + 1}. {step}
                </Text>
              ),
            )}
            <View style={styles.tipBox}>
              <Text style={styles.tipText}>
                💡 {isEn ? selectedGuide.antiBypassTipEn : selectedGuide.antiBypassTipVi}
              </Text>
            </View>
          </View>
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
    paddingHorizontal: 18,
  },
  backBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#1E293B',
    marginBottom: 12,
  },
  backBtnText: {
    color: '#38BDF8',
    fontSize: 13,
    fontWeight: '700',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 14,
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
    lineHeight: 18,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusBadgeOn: {
    backgroundColor: '#064E3B',
    borderColor: '#10B981',
  },
  statusBadgeOff: {
    backgroundColor: '#1E293B',
    borderColor: '#475569',
  },
  statusBadgeText: {
    color: '#F8FAFC',
    fontSize: 10,
    fontWeight: '800',
  },
  proCard: {
    backgroundColor: '#172554',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#3B82F6',
    marginBottom: 12,
  },
  proTitle: {
    color: '#DBEAFE',
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 4,
  },
  proDesc: {
    color: '#BFDBFE',
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 10,
  },
  feedbackBox: {
    backgroundColor: '#064E3B',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#10B981',
    marginBottom: 12,
  },
  feedbackText: {
    color: '#D1FAE5',
    fontSize: 12,
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 14,
  },
  sectionTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 10,
  },
  cardHint: {
    color: '#CBD5E1',
    fontSize: 12,
    lineHeight: 18,
  },
  endpointBox: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 12,
  },
  endpointLine: {
    color: '#94A3B8',
    fontSize: 11,
    marginBottom: 2,
  },
  endpointVal: {
    color: '#38BDF8',
    fontWeight: '700',
  },
  endpointHint: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 4,
  },
  qrRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  qrBox: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
  },
  qrMatrixRow: {
    flexDirection: 'row',
  },
  qrCell: {
    width: 5,
    height: 5,
  },
  qrCellDark: {
    backgroundColor: '#0F172A',
  },
  qrCellLight: {
    backgroundColor: '#F8FAFC',
  },
  metaLabel: {
    color: '#94A3B8',
    fontSize: 11,
    marginBottom: 4,
  },
  codeText: {
    color: '#34D399',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 1,
  },
  inputRow: {
    marginBottom: 10,
  },
  input: {
    backgroundColor: '#0F172A',
    color: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#334155',
  },
  rowBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  primaryBtn: {
    backgroundColor: '#10B981',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#052E16',
    fontSize: 13,
    fontWeight: '800',
  },
  secondaryBtn: {
    marginTop: 8,
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  secondaryBtnText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
  },
  dangerBtn: {
    backgroundColor: '#450A0A',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  dangerBtnText: {
    color: '#FCA5A5',
    fontSize: 12,
    fontWeight: '700',
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  catTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
  },
  catTabActive: {
    backgroundColor: '#064E3B',
    borderColor: '#10B981',
  },
  catTabText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
  },
  catTabTextActive: {
    color: '#34D399',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
  },
  chipActive: {
    backgroundColor: '#1E3A8A',
    borderColor: '#38BDF8',
  },
  chipText: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#F8FAFC',
    fontWeight: '800',
  },
  guideBox: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  guideTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 4,
  },
  guideMenuPath: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 8,
  },
  guideStep: {
    color: '#E2E8F0',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 4,
  },
  tipBox: {
    marginTop: 8,
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#1E293B',
    borderLeftWidth: 3,
    borderLeftColor: '#F59E0B',
  },
  tipText: {
    color: '#FDE68A',
    fontSize: 11,
    lineHeight: 16,
  },
});
