import React, { useEffect, useState } from 'react';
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
  DEFAULT_SHIELD_PREFERENCES,
  type ProtectionLevel,
  type ShieldPreferences,
  UPSTREAM_DNS_SERVERS,
  type UpstreamDnsProvider,
  addAppToWhitelist,
  addDomainToWhitelist,
  checkAndVerifyOtaRulePack,
  exportUserCustomRules,
  getShieldPreferences,
  importUserCustomRules,
  removeAppFromWhitelist,
  removeDomainFromWhitelist,
  updateAppLanguage,
  updateFilterToggles,
  updateProtectionMode,
  updateTelemetryOptIn,
  updateUpstreamDns,
  updateYoutubeMediaPreferences,
} from '../vpn/vpnBridge';
import { getEntitlementSnapshot } from '../billing/billingBridge';

const PROVIDERS: UpstreamDnsProvider[] = ['cloudflare', 'google', 'quad9'];

export interface SettingsScreenProps {
  language?: AppLanguage;
  onChangeLanguage?: (lang: AppLanguage) => void;
  onReplayOnboarding?: () => void;
  onOpenIosBlocker?: () => void;
  onOpenSubscription?: () => void;
  onOpenAppProtection?: () => void;
  onOpenTvMode?: () => void;
  onOpenCastRemote?: () => void;
  onOpenSmartDns?: () => void;
}

export function SettingsScreen({
  language = 'vi',
  onChangeLanguage,
  onReplayOnboarding,
  onOpenIosBlocker,
  onOpenSubscription,
  onOpenAppProtection,
  onOpenTvMode,
  onOpenCastRemote,
  onOpenSmartDns,
}: SettingsScreenProps): React.JSX.Element {
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 44;
  const t = getStrings(language).settings;
  const [prefs, setPrefs] = useState<ShieldPreferences>(DEFAULT_SHIELD_PREFERENCES);
  const [domainInput, setDomainInput] = useState('');
  const [appInput, setAppInput] = useState('');
  const [customRulesInput, setCustomRulesInput] = useState('');
  const [customRulesStatus, setCustomRulesStatus] = useState<string | null>(null);
  const [otaStatus, setOtaStatus] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getShieldPreferences().then(loadedPrefs => {
      if (!active) return;
      setPrefs(loadedPrefs);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectDns = async (provider: UpstreamDnsProvider): Promise<void> => {
    const next = await updateUpstreamDns(provider);
    setPrefs(next);
  };

  const handleToggleFilters = async (
    globalFilterEnabled: boolean,
    vietnamFilterEnabled: boolean,
    autoStartOnBoot: boolean,
  ): Promise<void> => {
    const next = await updateFilterToggles(
      globalFilterEnabled,
      vietnamFilterEnabled,
      autoStartOnBoot,
    );
    setPrefs(next);
  };

  const handleLanguageSwitch = async (nextLang: AppLanguage): Promise<void> => {
    const next = await updateAppLanguage(nextLang);
    setPrefs(next);
    onChangeLanguage?.(nextLang);
  };

  const handleToggleTelemetry = async (enabled: boolean): Promise<void> => {
    const next = await updateTelemetryOptIn(enabled);
    setPrefs(next);
  };

  const handleCheckOta = async (): Promise<void> => {
    const result = await checkAndVerifyOtaRulePack();
    const updatedPrefs = await getShieldPreferences();
    setPrefs(updatedPrefs);
    setOtaStatus(result.applied ? t.otaUpdated : t.otaUpToDate);
  };

  const handleSelectProtectionMode = async (level: ProtectionLevel): Promise<void> => {
    const next = await updateProtectionMode(level);
    setPrefs(next);
  };

  const handleImportCustomRules = async (): Promise<void> => {
    if (!customRulesInput.trim()) return;
    const res = await importUserCustomRules(customRulesInput);
    const updatedPrefs = await getShieldPreferences();
    setPrefs(updatedPrefs);
    setCustomRulesStatus(
      `Đã nhập ${res.acceptedCount} luật hợp lệ (từ chối ${res.rejectedCount} dòng không an toàn). Tổng: ${res.rules.length} luật.`,
    );
    setCustomRulesInput('');
  };

  const handleExportCustomRules = (): void => {
    const exported = exportUserCustomRules();
    setCustomRulesInput(exported);
    setCustomRulesStatus('Đã xuất danh sách luật tùy chỉnh ra khung bên trên để sao chép.');
  };

  const handleAddDomain = async (): Promise<void> => {
    if (!domainInput.trim()) return;
    const next = await addDomainToWhitelist(domainInput);
    setPrefs(next);
    setDomainInput('');
  };

  const handleRemoveDomain = async (domain: string): Promise<void> => {
    const next = await removeDomainFromWhitelist(domain);
    setPrefs(next);
  };

  const handleAddApp = async (): Promise<void> => {
    if (!appInput.trim()) return;
    const next = await addAppToWhitelist(appInput);
    setPrefs(next);
    setAppInput('');
  };

  const handleRemoveApp = async (pkg: string): Promise<void> => {
    const next = await removeAppFromWhitelist(pkg);
    setPrefs(next);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topInset + 16, paddingBottom: 36 },
      ]}
      keyboardShouldPersistTaps="handled">
      <Text testID="settings-screen-title" style={styles.title}>
        {t.title}
      </Text>
      <Text style={styles.subtitle}>{t.subtitle}</Text>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{t.languageSection}</Text>
        <View style={styles.langRow}>
          <Pressable
            testID="settings-lang-vi"
            onPress={() => {
              void handleLanguageSwitch('vi');
            }}
            style={[styles.langBtn, language === 'vi' && styles.langBtnActive]}>
            <Text style={[styles.langText, language === 'vi' && styles.langTextActive]}>
              Tiếng Việt
            </Text>
          </Pressable>
          <Pressable
            testID="settings-lang-en"
            onPress={() => {
              void handleLanguageSwitch('en');
            }}
            style={[styles.langBtn, language === 'en' && styles.langBtnActive]}>
            <Text style={[styles.langText, language === 'en' && styles.langTextActive]}>
              English
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Chế độ Bảo vệ (Cơ bản / Mạnh / Tùy chỉnh)</Text>
        <View style={styles.langRow}>
          {(['basic', 'strict', 'custom'] as const).map(level => {
            const active = (prefs.protectionLevel ?? 'basic') === level;
            const label =
              level === 'basic' ? 'Cơ bản' : level === 'strict' ? 'Mạnh (All)' : 'Tùy chỉnh';
            return (
              <Pressable
                key={level}
                testID={`protection-mode-${level}`}
                onPress={() => {
                  void handleSelectProtectionMode(level);
                }}
                style={[styles.langBtn, active && styles.langBtnActive]}>
                <Text style={[styles.langText, active && styles.langTextActive]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Luật tùy chỉnh ABP / Hosts ({(prefs.customFilterLines ?? []).length})
        </Text>
        <TextInput
          testID="custom-rules-input"
          style={styles.input}
          multiline
          value={customRulesInput}
          onChangeText={setCustomRulesInput}
          placeholder="Nhập dòng ABP (||ad.org^) hoặc Hosts (0.0.0.0 ad.org)"
          placeholderTextColor="#64748B"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <View style={[styles.langRow, { marginTop: 10 }]}>
          <Pressable
            testID="custom-rules-import-button"
            onPress={() => {
              void handleImportCustomRules();
            }}
            style={[styles.otaBtn, { flex: 1 }]}>
            <Text style={styles.otaBtnText}>Nhập luật (Import)</Text>
          </Pressable>
          <Pressable
            testID="custom-rules-export-button"
            onPress={handleExportCustomRules}
            style={[styles.secondaryBtn, { flex: 1, marginTop: 0 }]}>
            <Text style={styles.secondaryBtnText}>Xuất luật (Export)</Text>
          </Pressable>
        </View>
        {customRulesStatus ? (
          <Text testID="custom-rules-status" style={styles.otaStatusText}>
            {customRulesStatus}
          </Text>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{t.otaSection}</Text>
        <Text testID="ota-rules-version" style={styles.otaVersionText}>
          {t.otaCurrentVersion} {prefs.rulesVersion ?? '2026.12.01-1'}
        </Text>
        <Pressable
          testID="ota-check-button"
          onPress={() => {
            void handleCheckOta();
          }}
          style={styles.otaBtn}>
          <Text style={styles.otaBtnText}>{t.otaCheckButton}</Text>
        </Pressable>
        {otaStatus ? (
          <Text testID="ota-status-text" style={styles.otaStatusText}>
            {otaStatus}
          </Text>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Máy chủ Upstream DNS</Text>
        {PROVIDERS.map(id => {
          const info = UPSTREAM_DNS_SERVERS[id];
          const selected = prefs.upstreamDns === id;
          return (
            <Pressable
              key={id}
              testID={`dns-provider-${id}`}
              onPress={() => {
                void handleSelectDns(id);
              }}
              style={[styles.providerRow, selected && styles.providerRowSelected]}>
              <View style={styles.providerTextBox}>
                <Text style={styles.providerLabel}>{info.label}</Text>
                <Text style={styles.providerIp}>{info.description}</Text>
              </View>
              <Text style={[styles.radioBadge, selected && styles.radioBadgeSelected]}>
                {selected ? 'ĐANG DÙNG' : 'CHỌN'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Bộ lọc & Khởi động</Text>

        <View style={styles.switchRow}>
          <View style={styles.switchTextBox}>
            <Text style={styles.switchLabel}>Bộ lọc Quốc tế (EasyList / AdGuard)</Text>
            <Text style={styles.switchHint}>Chặn mạng quảng cáo & tracker toàn cầu</Text>
          </View>
          <Switch
            testID="switch-global-filter"
            value={prefs.globalFilterEnabled}
            onValueChange={val => {
              void handleToggleFilters(
                val,
                prefs.vietnamFilterEnabled,
                prefs.autoStartOnBoot,
              );
            }}
          />
        </View>

        <View style={styles.switchRow}>
          <View style={styles.switchTextBox}>
            <Text style={styles.switchLabel}>Bộ lọc Việt Nam (ABPVN)</Text>
            <Text style={styles.switchHint}>Tối ưu cho báo chí và trang web Việt Nam</Text>
          </View>
          <Switch
            testID="switch-vn-filter"
            value={prefs.vietnamFilterEnabled}
            onValueChange={val => {
              void handleToggleFilters(
                prefs.globalFilterEnabled,
                val,
                prefs.autoStartOnBoot,
              );
            }}
          />
        </View>

        <View style={styles.switchRow}>
          <View style={styles.switchTextBox}>
            <Text style={styles.switchLabel}>Tự động bật Khiên khi khởi động máy</Text>
            <Text style={styles.switchHint}>
              Khôi phục VPN ngay sau khi Android reboot
            </Text>
          </View>
          <Switch
            testID="switch-auto-start"
            value={prefs.autoStartOnBoot}
            onValueChange={val => {
              void handleToggleFilters(
                prefs.globalFilterEnabled,
                prefs.vietnamFilterEnabled,
                val,
              );
            }}
          />
        </View>

        <View style={styles.switchRow}>
          <View style={styles.switchTextBox}>
            <Text style={styles.switchLabel}>
              {language === 'en'
                ? 'Launch directly into Clean YouTube'
                : 'Mở thẳng YouTube Sạch Full-Screen khi khởi động'}
            </Text>
            <Text style={styles.switchHint}>
              {language === 'en'
                ? 'Tap the floating 🛡️ shield anytime to toggle DNS for Chrome/reading.'
                : 'Chạm nút Khiên 🛡️ ở góc để bật/tắt VPN cho Chrome đọc truyện bất cứ lúc nào.'}
            </Text>
          </View>
          <Switch
            testID="switch-launch-youtube-mode"
            value={Boolean(prefs.launchIntoYoutubeMode)}
            onValueChange={val => {
              void updateYoutubeMediaPreferences({ launchIntoYoutubeMode: val }).then(setPrefs);
            }}
          />
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{t.privacySection}</Text>
        <View style={styles.switchRow}>
          <View style={styles.switchTextBox}>
            <Text style={styles.switchLabel}>{t.telemetryLabel}</Text>
            <Text style={styles.switchHint}>{t.telemetryHint}</Text>
          </View>
          <Switch
            testID="switch-telemetry-optin"
            value={Boolean(prefs.telemetryOptIn)}
            onValueChange={val => {
              void handleToggleTelemetry(val);
            }}
          />
        </View>
        {onReplayOnboarding ? (
          <Pressable
            testID="replay-onboarding-button"
            onPress={onReplayOnboarding}
            style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>{t.replayOnboarding}</Text>
          </Pressable>
        ) : null}
        {onOpenIosBlocker ? (
          <Pressable
            testID="open-ios-blocker-button"
            onPress={onOpenIosBlocker}
            style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>
              {language === 'en'
                ? 'Safari Content Blockers (iOS — 4 Extensions)'
                : 'Quản lý Safari Content Blocker (iOS — 4 gói chặn)'}
            </Text>
          </Pressable>
        ) : null}

        {onOpenSubscription ? (
          <Pressable
            testID="open-subscription-button"
            onPress={onOpenSubscription}
            style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>
              {(() => {
                const isPro = getEntitlementSnapshot().tier === 'pro';
                return language === 'en'
                  ? `AdFilter Plan: ${isPro ? 'PRO' : 'FREE'} (Upgrade / Restore)`
                  : `Gói AdFilter: ${isPro ? 'PRO' : 'FREE'} (Nâng cấp / Khôi phục)`;
              })()}
            </Text>
          </Pressable>
        ) : null}

        {onOpenAppProtection ? (
          <Pressable
            testID="open-app-protection-button"
            onPress={onOpenAppProtection}
            style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>
              {language === 'en'
                ? 'Cross-App Protection (Chrome DoH, YouTube Share, Audio Muter)'
                : 'Bảo vệ Xuyên App (Chrome DoH, YouTube Share, Spotify Muter)'}
            </Text>
          </Pressable>
        ) : null}

        {onOpenTvMode ? (
          <Pressable
            testID="open-tv-mode-button"
            onPress={onOpenTvMode}
            style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>
              {language === 'en'
                ? 'Android TV / Fire TV Mode (10-foot D-Pad)'
                : 'Giao diện Android TV / Fire TV (10-foot D-Pad)'}
            </Text>
          </Pressable>
        ) : null}

        {onOpenCastRemote ? (
          <Pressable
            testID="open-cast-remote-button"
            onPress={onOpenCastRemote}
            style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>
              {language === 'en'
                ? 'Clean TV Casting (Google Cast / AirPlay 2 / DLNA)'
                : 'Truyền phát sạch QC lên TV (Google Cast / AirPlay 2 / DLNA)'}
            </Text>
          </Pressable>
        ) : null}

        {onOpenSmartDns ? (
          <Pressable
            testID="open-smart-dns-button"
            onPress={onOpenSmartDns}
            style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>
              {language === 'en'
                ? 'AdFilter Smart DNS for Smart TV & Router (QR)'
                : 'AdFilter Smart DNS cho Smart TV & Router (QR)'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Whitelist Tên miền ({prefs.whitelistedDomains.length})
        </Text>
        <View style={styles.inputRow}>
          <TextInput
            testID="whitelist-domain-input"
            style={styles.input}
            value={domainInput}
            onChangeText={setDomainInput}
            placeholder="Nhập domain cho phép (vd: promo.example.com)"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Pressable
            testID="whitelist-domain-add"
            onPress={() => {
              void handleAddDomain();
            }}
            style={styles.addBtn}>
            <Text style={styles.addBtnText}>Thêm</Text>
          </Pressable>
        </View>
        {prefs.whitelistedDomains.length === 0 ? (
          <Text style={styles.emptyText}>Chưa có tên miền ngoại lệ do người dùng thêm.</Text>
        ) : (
          prefs.whitelistedDomains.map(d => (
            <View key={d} style={styles.itemRow}>
              <Text style={styles.itemText}>{d}</Text>
              <Pressable
                onPress={() => {
                  void handleRemoveDomain(d);
                }}>
                <Text style={styles.removeText}>Gỡ</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Whitelist Ứng dụng đi thẳng qua VPN ({prefs.whitelistedApps.length})
        </Text>
        <View style={styles.inputRow}>
          <TextInput
            testID="whitelist-app-input"
            style={styles.input}
            value={appInput}
            onChangeText={setAppInput}
            placeholder="Nhập package name (vd: com.zing.zalo)"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Pressable
            testID="whitelist-app-add"
            onPress={() => {
              void handleAddApp();
            }}
            style={styles.addBtn}>
            <Text style={styles.addBtnText}>Thêm</Text>
          </Pressable>
        </View>
        {prefs.whitelistedApps.length === 0 ? (
          <Text style={styles.emptyText}>
            Tất cả ứng dụng đang được bảo vệ qua đường hầm DNS.
          </Text>
        ) : (
          prefs.whitelistedApps.map(pkg => (
            <View key={pkg} style={styles.itemRow}>
              <Text style={styles.itemText}>{pkg}</Text>
              <Pressable
                onPress={() => {
                  void handleRemoveApp(pkg);
                }}>
                <Text style={styles.removeText}>Gỡ</Text>
              </Pressable>
            </View>
          ))
        )}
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
    marginBottom: 12,
  },
  langRow: {
    flexDirection: 'row',
    gap: 10,
  },
  langBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
  },
  langBtnActive: {
    backgroundColor: '#064E3B',
    borderColor: '#10B981',
  },
  langText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '700',
  },
  langTextActive: {
    color: '#34D399',
  },
  otaVersionText: {
    color: '#CBD5E1',
    fontSize: 13,
    marginBottom: 10,
  },
  otaBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  otaBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  otaStatusText: {
    color: '#34D399',
    fontSize: 12,
    marginTop: 8,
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
    fontWeight: '700',
    fontSize: 12,
  },
  providerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 8,
  },
  providerRowSelected: {
    borderColor: '#10B981',
    backgroundColor: '#064E3B',
  },
  providerTextBox: {
    flex: 1,
    paddingRight: 8,
  },
  providerLabel: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
  },
  providerIp: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  radioBadge: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
  },
  radioBadgeSelected: {
    color: '#34D399',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  switchTextBox: {
    flex: 1,
    paddingRight: 12,
  },
  switchLabel: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
  },
  switchHint: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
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
    backgroundColor: '#2563EB',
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
