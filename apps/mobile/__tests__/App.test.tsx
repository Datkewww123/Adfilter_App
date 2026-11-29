import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';
import {
  addDomainToWhitelist,
  evaluateDomainDecision,
  resetFallbackVpnForTests,
} from '../src/vpn/vpnBridge';

describe('AdFilterMobile 3-Tab App & VPN Bridge', () => {
  beforeEach(() => {
    resetFallbackVpnForTests();
  });

  test('renders shield screen, toggles VPN state, and navigates across 3 tabs', async () => {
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

  test('evaluates ad domains, user whitelisted domains, protected banking domains, and YouTube hosts', async () => {
    expect(evaluateDomainDecision('https://ads.taboola.com/script.js').verdict).toBe(
      'BLOCKED_AD',
    );

    await addDomainToWhitelist('taboola.com');
    expect(evaluateDomainDecision('https://ads.taboola.com/script.js').verdict).toBe(
      'USER_WHITELISTED',
    );

    expect(evaluateDomainDecision('vcbdigibank.vietcombank.com.vn').verdict).toBe(
      'PROTECTED_SAFE',
    );
    expect(evaluateDomainDecision('m.youtube.com').verdict).toBe('YOUTUBE_EXCLUDED');
    expect(evaluateDomainDecision('vnexpress.net').verdict).toBe('ALLOWED');
  });
});
