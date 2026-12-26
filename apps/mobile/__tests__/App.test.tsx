import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';
import { resetFallbackIosDnsForTests } from '../src/ios/iosDnsAndSafariBridge';
import {
  addCustomCosmeticRule,
  addDomainToWhitelist,
  checkAndVerifyOtaRulePack,
  evaluateDomainDecision,
  inspectBrowserPageProtection,
  resetFallbackVpnForTests,
} from '../src/vpn/vpnBridge';

describe('AdFilterMobile Onboarding, i18n, 4-Tab App & OTA Bridge', () => {
  beforeEach(() => {
    resetFallbackVpnForTests();
    resetFallbackIosDnsForTests();
  });

  test('completes onboarding, switches language, toggles VPN, and navigates across all 4 tabs', async () => {
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(<App initialShowOnboarding />);
    });

    // Bước 1: Kiểm tra màn hình Onboarding & chuyển ngôn ngữ sang English rồi về Tiếng Việt
    const onboardingTitle = tree.root.findByProps({ testID: 'onboarding-title' });
    expect(onboardingTitle.props.children).toBe('Chào mừng đến với AdFilter Mobile');

    const enBtn = tree.root.findByProps({ testID: 'onboarding-lang-en' });
    await ReactTestRenderer.act(async () => {
      enBtn.props.onPress();
    });
    expect(
      tree.root.findByProps({ testID: 'onboarding-title' }).props.children,
    ).toBe('Welcome to AdFilter Mobile');

    const viBtn = tree.root.findByProps({ testID: 'onboarding-lang-vi' });
    await ReactTestRenderer.act(async () => {
      viBtn.props.onPress();
    });

    const completeBtn = tree.root.findByProps({ testID: 'onboarding-complete-button' });
    await ReactTestRenderer.act(async () => {
      completeBtn.props.onPress();
    });

    // Bước 2: Màn hình Khiên DNS
    const statusBefore = tree.root.findByProps({ testID: 'vpn-status-text' });
    expect(statusBefore.props.children).toBe('ĐANG TẮT KHIÊN BẢO VỆ');

    const toggleButton = tree.root.findByProps({ testID: 'vpn-toggle-button' });
    await ReactTestRenderer.act(async () => {
      await toggleButton.props.onPress();
    });

    const statusAfterOn = tree.root.findByProps({ testID: 'vpn-status-text' });
    expect(statusAfterOn.props.children).toBe('ĐANG BẢO VỆ TOÀN HỆ THỐNG');

    // Bước 3: Tab Trình Duyệt (Phase 4)
    const browserTab = tree.root.findByProps({ testID: 'tab-browser' });
    await ReactTestRenderer.act(async () => {
      browserTab.props.onPress();
    });
    expect(
      tree.root.findByProps({ testID: 'browser-protection-badge' }).props.children,
    ).toBe('YOUTUBE DEFUSER + COSMETIC');

    // Bước 4: Tab Nhật ký DNS
    const statsTab = tree.root.findByProps({ testID: 'tab-stats' });
    await ReactTestRenderer.act(async () => {
      statsTab.props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'clear-stats-button' })).toBeDefined();

    // Bước 5: Tab Cài đặt + OTA SHA-256 + Opt-in Telemetry
    const settingsTab = tree.root.findByProps({ testID: 'tab-settings' });
    await ReactTestRenderer.act(async () => {
      settingsTab.props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'ota-check-button' })).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'switch-telemetry-optin' }).props.value,
    ).toBe(false);

    // Bước 6: Mở màn hình Safari Content Blocker (Phase 6 iOS) & nạp lại cả 4 bộ chặn
    const openIosBtn = tree.root.findByProps({ testID: 'open-ios-blocker-button' });
    await ReactTestRenderer.act(async () => {
      openIosBtn.props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'ios-blocker-row-general' })).toBeDefined();
    expect(tree.root.findByProps({ testID: 'ios-blocker-row-vietnam' })).toBeDefined();

    const reloadIosBtn = tree.root.findByProps({ testID: 'ios-reload-blockers-button' });
    await ReactTestRenderer.act(async () => {
      await reloadIosBtn.props.onPress();
    });
    expect(
      tree.root.findByProps({ testID: 'ios-reload-report-text' }).props.children,
    ).toContain('4/4');

    // Bước 7: Kích hoạt DNS-over-HTTPS (Phase 7 iOS NEDNSSettingsManager)
    const adguardDohBtn = tree.root.findByProps({ testID: 'ios-doh-adguard_doh' });
    await ReactTestRenderer.act(async () => {
      await adguardDohBtn.props.onPress();
    });
    expect(
      tree.root.findByProps({ testID: 'ios-dns-status-text' }).props.children,
    ).toContain('https://dns.adguard-dns.com/dns-query');

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  }, 20000);

  test('evaluates ad domains, OTA SHA-256 update, custom cosmetic rules, and protected hosts', async () => {
    expect(evaluateDomainDecision('https://ads.taboola.com/script.js').verdict).toBe(
      'BLOCKED_AD',
    );

    await addDomainToWhitelist('taboola.com');
    expect(evaluateDomainDecision('https://ads.taboola.com/script.js').verdict).toBe(
      'USER_WHITELISTED',
    );

    const otaResult = await checkAndVerifyOtaRulePack();
    expect(otaResult.applied).toBe(true);
    expect(otaResult.rolledBack).toBe(false);

    await addCustomCosmeticRule('.custom-promo-floating');
    await addCustomCosmeticRule('#movie_player'); // Phải bị khóa an toàn từ chối

    const ytPlan = inspectBrowserPageProtection('https://m.youtube.com');
    expect(ytPlan.isYouTube).toBe(true);
    expect(ytPlan.activeCosmeticSelectors).toContain('.custom-promo-floating');
    expect(ytPlan.activeCosmeticSelectors).not.toContain('#movie_player');

    const bankPlan = inspectBrowserPageProtection(
      'https://vcbdigibank.vietcombank.com.vn',
    );
    expect(bankPlan.isProtectedBankingOrSso).toBe(true);
    expect(bankPlan.activeCosmeticSelectors).toHaveLength(0);
  });
});
