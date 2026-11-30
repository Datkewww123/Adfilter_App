import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';
import {
  addCustomCosmeticRule,
  addDomainToWhitelist,
  evaluateDomainDecision,
  inspectBrowserPageProtection,
  resetFallbackVpnForTests,
} from '../src/vpn/vpnBridge';

describe('AdFilterMobile 4-Tab App, Browser Engine & VPN Bridge', () => {
  beforeEach(() => {
    resetFallbackVpnForTests();
  });

  test('renders shield screen, toggles VPN state, and navigates across all 4 tabs', async () => {
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(<App />);
    });

    const statusBefore = tree.root.findByProps({ testID: 'vpn-status-text' });
    expect(statusBefore.props.children).toBe('ĐANG TẮT KHIÊN BẢO VỆ');

    const toggleButton = tree.root.findByProps({ testID: 'vpn-toggle-button' });
    await ReactTestRenderer.act(async () => {
      await toggleButton.props.onPress();
    });

    const statusAfterOn = tree.root.findByProps({ testID: 'vpn-status-text' });
    expect(statusAfterOn.props.children).toBe('ĐANG BẢO VỆ TOÀN HỆ THỐNG');

    // Chuyển sang tab Trình Duyệt (Phase 4)
    const browserTab = tree.root.findByProps({ testID: 'tab-browser' });
    await ReactTestRenderer.act(async () => {
      browserTab.props.onPress();
    });
    const browserProtectionBadge = tree.root.findByProps({
      testID: 'browser-protection-badge',
    });
    expect(browserProtectionBadge.props.children).toBe('YOUTUBE DEFUSER + COSMETIC');

    // Chuyển sang tab Nhật ký DNS
    const statsTab = tree.root.findByProps({ testID: 'tab-stats' });
    await ReactTestRenderer.act(async () => {
      statsTab.props.onPress();
    });
    const clearStatsBtn = tree.root.findByProps({ testID: 'clear-stats-button' });
    expect(clearStatsBtn).toBeDefined();

    // Chuyển sang tab Cài đặt
    const settingsTab = tree.root.findByProps({ testID: 'tab-settings' });
    await ReactTestRenderer.act(async () => {
      settingsTab.props.onPress();
    });
    const quad9Provider = tree.root.findByProps({ testID: 'dns-provider-quad9' });
    expect(quad9Provider).toBeDefined();

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  }, 20000);

  test('evaluates ad domains, custom cosmetic rules, protected banking domains, and YouTube hosts', async () => {
    expect(evaluateDomainDecision('https://ads.taboola.com/script.js').verdict).toBe(
      'BLOCKED_AD',
    );

    await addDomainToWhitelist('taboola.com');
    expect(evaluateDomainDecision('https://ads.taboola.com/script.js').verdict).toBe(
      'USER_WHITELISTED',
    );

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
