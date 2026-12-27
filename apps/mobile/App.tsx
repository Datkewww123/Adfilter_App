import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { type AppLanguage, getStrings } from './src/i18n';
import {
  consumePendingSharedUrl,
  extractSharedTargetUrl,
} from './src/media/appProtectionBridge';
import { AppProtectionScreen } from './src/screens/AppProtectionScreen';
import { BrowserScreen } from './src/screens/BrowserScreen';
import { CastRemoteScreen } from './src/screens/CastRemoteScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { IosBlockerScreen } from './src/screens/IosBlockerScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { SmartDnsScreen } from './src/screens/SmartDnsScreen';
import { StatsScreen } from './src/screens/StatsScreen';
import { SubscriptionScreen } from './src/screens/SubscriptionScreen';
import { TvBrowserScreen } from './src/screens/TvBrowserScreen';
import { TvHomeScreen } from './src/screens/TvHomeScreen';
import { isRunningOnTvHardware } from './src/tv/tvBridge';
import {
  type ProtectionLevel,
  getShieldPreferences,
  getVpnSnapshot,
  markOnboardingCompleted,
  startVpnShield,
  updateAppLanguage,
  updateProtectionMode,
  updateTelemetryOptIn,
} from './src/vpn/vpnBridge';

type TabKey = 'shield' | 'browser' | 'stats' | 'settings';

export interface AppProps {
  initialShowOnboarding?: boolean;
}

function App({ initialShowOnboarding = false }: AppProps): React.JSX.Element {
  const [activeTab, setActiveTab] = useState<TabKey>('shield');
  const [language, setLanguage] = useState<AppLanguage>('vi');
  const [telemetryOptIn, setTelemetryOptIn] = useState<boolean>(false);
  const [protectionLevel, setProtectionLevel] = useState<ProtectionLevel>('basic');
  const [showOnboarding, setShowOnboarding] = useState<boolean>(initialShowOnboarding);
  const [showIosBlocker, setShowIosBlocker] = useState<boolean>(false);
  const [showSubscription, setShowSubscription] = useState<boolean>(false);
  const [showAppProtection, setShowAppProtection] = useState<boolean>(false);
  const [showTvMode, setShowTvMode] = useState<boolean>(() => isRunningOnTvHardware());
  const [showTvBrowser, setShowTvBrowser] = useState<boolean>(false);
  const [showCastRemote, setShowCastRemote] = useState<boolean>(false);
  const [showSmartDns, setShowSmartDns] = useState<boolean>(false);
  const [showYoutubeFullScreen, setShowYoutubeFullScreen] = useState<boolean>(
    !initialShowOnboarding && !isRunningOnTvHardware(),
  );
  const [castTarget, setCastTarget] = useState<{ url: string; title: string } | null>(null);
  const [sharedBrowserUrl, setSharedBrowserUrl] = useState<string | undefined>(undefined);

  const openSharedUrlInBrowser = useCallback((rawUrl: string): void => {
    const parsed = extractSharedTargetUrl(rawUrl);
    if (!parsed.isSupported || !parsed.targetUrl) return;
    setSharedBrowserUrl(parsed.targetUrl);
    setShowAppProtection(false);
    setShowIosBlocker(false);
    setShowSubscription(false);
    setShowOnboarding(false);
    setActiveTab('browser');
  }, []);

  useEffect(() => {
    let active = true;
    void consumePendingSharedUrl().then((url) => {
      if (active && url) {
        openSharedUrlInBrowser(url);
      }
    });
    if (typeof Linking?.getInitialURL === 'function') {
      void Linking.getInitialURL()
        .then((initialUrl) => {
          if (active && initialUrl) {
            openSharedUrlInBrowser(initialUrl);
          }
        })
        .catch(() => {});
    }
    const sub =
      typeof Linking?.addEventListener === 'function'
        ? Linking.addEventListener('url', (event: { url?: string }) => {
            if (event?.url) {
              openSharedUrlInBrowser(event.url);
            }
          })
        : null;
    return () => {
      active = false;
      sub?.remove?.();
    };
  }, [openSharedUrlInBrowser]);

  useEffect(() => {
    let active = true;
    void getShieldPreferences().then((prefs) => {
      if (!active) return;
      if (prefs.language === 'en' || prefs.language === 'vi') {
        setLanguage(prefs.language);
      }
      setTelemetryOptIn(Boolean(prefs.telemetryOptIn));
      if (prefs.protectionLevel) {
        setProtectionLevel(prefs.protectionLevel);
      }
      if (prefs.onboardingCompleted) {
        setShowOnboarding(false);
      }
      if (prefs.launchIntoYoutubeMode === false) {
        setShowYoutubeFullScreen(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (initialShowOnboarding) return;
    let active = true;
    void getVpnSnapshot()
      .then((snap) => {
        if (active && snap.status === 'DISCONNECTED') {
          return startVpnShield();
        }
        return undefined;
      })
      .catch(() => {
        // Bỏ qua an toàn nếu người dùng chưa cấp quyền VPN hệ thống
      });
    return () => {
      active = false;
    };
  }, [initialShowOnboarding]);

  const handleLanguageChange = (nextLang: AppLanguage): void => {
    setLanguage(nextLang);
    void updateAppLanguage(nextLang);
  };

  const handleTelemetryChange = (enabled: boolean): void => {
    setTelemetryOptIn(enabled);
    void updateTelemetryOptIn(enabled);
  };

  const handleCompleteOnboarding = (): void => {
    setShowOnboarding(false);
    void markOnboardingCompleted(true);
  };

  const tabStrings = getStrings(language).tabs;

  if (showOnboarding) {
    return (
      <View style={styles.root}>
        <StatusBar barStyle="light-content" />
        <OnboardingScreen
          language={language}
          telemetryOptIn={telemetryOptIn}
          initialProtectionLevel={protectionLevel}
          onChangeLanguage={handleLanguageChange}
          onToggleTelemetry={handleTelemetryChange}
          onSelectProtectionLevel={(level) => {
            setProtectionLevel(level);
            void updateProtectionMode(level);
          }}
          onComplete={handleCompleteOnboarding}
        />
      </View>
    );
  }

  if (showIosBlocker) {
    return (
      <View style={styles.root}>
        <StatusBar barStyle="light-content" />
        <IosBlockerScreen
          language={language}
          onBack={() => setShowIosBlocker(false)}
        />
      </View>
    );
  }

  if (showSubscription) {
    return (
      <View style={styles.root}>
        <StatusBar barStyle="light-content" />
        <SubscriptionScreen
          language={language}
          onBack={() => setShowSubscription(false)}
        />
      </View>
    );
  }

  if (showAppProtection) {
    return (
      <View style={styles.root}>
        <StatusBar barStyle="light-content" />
        <AppProtectionScreen
          language={language}
          onBack={() => setShowAppProtection(false)}
          onOpenSharedUrl={openSharedUrlInBrowser}
        />
      </View>
    );
  }

  if (showTvBrowser) {
    return (
      <View style={styles.root}>
        <StatusBar barStyle="light-content" />
        <TvBrowserScreen
          language={language}
          onBack={() => setShowTvBrowser(false)}
        />
      </View>
    );
  }

  if (showTvMode) {
    return (
      <View style={styles.root}>
        <StatusBar barStyle="light-content" />
        <TvHomeScreen
          language={language}
          onOpenTvBrowser={() => setShowTvBrowser(true)}
          onOpenAppProtection={() => setShowAppProtection(true)}
          onOpenSmartDns={() => {
            setShowTvMode(false);
            setShowSmartDns(true);
          }}
          onExitTvMode={() => setShowTvMode(false)}
        />
      </View>
    );
  }

  if (showCastRemote) {
    return (
      <View style={styles.root}>
        <StatusBar barStyle="light-content" />
        <CastRemoteScreen
          language={language}
          initialPageUrl={castTarget?.url}
          initialPageTitle={castTarget?.title}
          onBack={() => setShowCastRemote(false)}
          onOpenSubscription={() => {
            setShowCastRemote(false);
            setShowSubscription(true);
          }}
        />
      </View>
    );
  }

  if (showSmartDns) {
    return (
      <View style={styles.root}>
        <StatusBar barStyle="light-content" />
        <SmartDnsScreen
          language={language}
          onBack={() => setShowSmartDns(false)}
          onOpenSubscription={() => {
            setShowSmartDns(false);
            setShowSubscription(true);
          }}
        />
      </View>
    );
  }

  if (showYoutubeFullScreen) {
    return (
      <View style={styles.root}>
        <StatusBar barStyle="light-content" />
        <BrowserScreen
          language={language}
          fullScreenMode
          initialUrl={sharedBrowserUrl ?? 'https://m.youtube.com'}
          onToggleFullScreen={(next) => {
            setShowYoutubeFullScreen(next);
            if (!next) {
              setActiveTab('browser');
            }
          }}
          onReturnHome={() => {
            setShowYoutubeFullScreen(false);
            setActiveTab('shield');
          }}
          onOpenAppProtection={() => {
            setShowYoutubeFullScreen(false);
            setShowAppProtection(true);
          }}
          onCastCurrentPage={(url, title) => {
            setShowYoutubeFullScreen(false);
            setCastTarget({ url, title });
            setShowCastRemote(true);
          }}
        />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />

      <View style={styles.screenArea}>
        {activeTab === 'shield' && (
          <HomeScreen
            language={language}
            onOpenYoutubeFullScreen={() => setShowYoutubeFullScreen(true)}
            onOpenAppProtection={() => setShowAppProtection(true)}
          />
        )}
        {activeTab === 'browser' && (
          <BrowserScreen
            language={language}
            initialUrl={sharedBrowserUrl}
            onToggleFullScreen={(next) => setShowYoutubeFullScreen(next)}
            onReturnHome={() => setActiveTab('shield')}
            onOpenAppProtection={() => setShowAppProtection(true)}
            onCastCurrentPage={(url, title) => {
              setCastTarget({ url, title });
              setShowCastRemote(true);
            }}
          />
        )}
        {activeTab === 'stats' && <StatsScreen language={language} />}
        {activeTab === 'settings' && (
          <SettingsScreen
            language={language}
            onChangeLanguage={handleLanguageChange}
            onReplayOnboarding={() => setShowOnboarding(true)}
            onOpenIosBlocker={() => setShowIosBlocker(true)}
            onOpenSubscription={() => setShowSubscription(true)}
            onOpenAppProtection={() => setShowAppProtection(true)}
            onOpenTvMode={() => setShowTvMode(true)}
            onOpenCastRemote={() => setShowCastRemote(true)}
            onOpenSmartDns={() => setShowSmartDns(true)}
          />
        )}
      </View>

      <View style={styles.tabBar}>
        <Pressable
          testID="tab-shield"
          accessibilityRole="tab"
          accessibilityLabel={tabStrings.shield}
          accessibilityState={{ selected: activeTab === 'shield' }}
          onPress={() => setActiveTab('shield')}
          style={[styles.tabItem, activeTab === 'shield' && styles.tabItemActive]}>
          <Text style={[styles.tabText, activeTab === 'shield' && styles.tabTextActive]}>
            {tabStrings.shield}
          </Text>
        </Pressable>

        <Pressable
          testID="tab-browser"
          accessibilityRole="tab"
          accessibilityLabel={tabStrings.browser}
          accessibilityState={{ selected: activeTab === 'browser' }}
          onPress={() => setActiveTab('browser')}
          style={[styles.tabItem, activeTab === 'browser' && styles.tabItemActive]}>
          <Text style={[styles.tabText, activeTab === 'browser' && styles.tabTextActive]}>
            {tabStrings.browser}
          </Text>
        </Pressable>

        <Pressable
          testID="tab-stats"
          accessibilityRole="tab"
          accessibilityLabel={tabStrings.stats}
          accessibilityState={{ selected: activeTab === 'stats' }}
          onPress={() => setActiveTab('stats')}
          style={[styles.tabItem, activeTab === 'stats' && styles.tabItemActive]}>
          <Text style={[styles.tabText, activeTab === 'stats' && styles.tabTextActive]}>
            {tabStrings.stats}
          </Text>
        </Pressable>

        <Pressable
          testID="tab-settings"
          accessibilityRole="tab"
          accessibilityLabel={tabStrings.settings}
          accessibilityState={{ selected: activeTab === 'settings' }}
          onPress={() => setActiveTab('settings')}
          style={[styles.tabItem, activeTab === 'settings' && styles.tabItemActive]}>
          <Text
            style={[styles.tabText, activeTab === 'settings' && styles.tabTextActive]}>
            {tabStrings.settings}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0B1220',
  },
  screenArea: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 6,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabItemActive: {
    backgroundColor: '#1E293B',
  },
  tabText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#38BDF8',
  },
});

export default App;
