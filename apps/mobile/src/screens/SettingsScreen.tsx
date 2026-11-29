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
import {
  DEFAULT_SHIELD_PREFERENCES,
  type ShieldPreferences,
  UPSTREAM_DNS_SERVERS,
  type UpstreamDnsProvider,
  addAppToWhitelist,
  addDomainToWhitelist,
  getShieldPreferences,
  removeAppFromWhitelist,
  removeDomainFromWhitelist,
  updateFilterToggles,
  updateUpstreamDns,
} from '../vpn/vpnBridge';

const PROVIDERS: UpstreamDnsProvider[] = ['cloudflare', 'google', 'quad9'];

export function SettingsScreen(): React.JSX.Element {
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 44;
  const [prefs, setPrefs] = useState<ShieldPreferences>(DEFAULT_SHIELD_PREFERENCES);
  const [domainInput, setDomainInput] = useState('');
  const [appInput, setAppInput] = useState('');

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
        Cài đặt & Whitelist
      </Text>
      <Text style={styles.subtitle}>
        Tùy chỉnh máy chủ DNS, bộ lọc vùng miền và danh sách ngoại lệ
      </Text>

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
