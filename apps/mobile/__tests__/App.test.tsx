import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';
import {
  evaluateDomainDecision,
  resetFallbackVpnForTests,
} from '../src/vpn/vpnBridge';

describe('AdFilterMobile HomeScreen & VPN Bridge', () => {
  beforeEach(() => {
    resetFallbackVpnForTests();
  });

  test('renders shield screen and toggles VPN protection state', async () => {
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

    await ReactTestRenderer.act(async () => {
      await toggleButton.props.onPress();
    });

    const statusAfterOff = tree.root.findByProps({ testID: 'vpn-status-text' });
    expect(statusAfterOff.props.children).toBe('ĐANG TẮT KHIÊN BẢO VỆ');

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });

  test('evaluates ad domains, protected banking domains, and YouTube hosts', () => {
    expect(evaluateDomainDecision('https://ads.taboola.com/script.js').verdict).toBe(
      'BLOCKED_AD',
    );
    expect(evaluateDomainDecision('vcbdigibank.vietcombank.com.vn').verdict).toBe(
      'PROTECTED_SAFE',
    );
    expect(evaluateDomainDecision('m.youtube.com').verdict).toBe('YOUTUBE_EXCLUDED');
    expect(evaluateDomainDecision('vnexpress.net').verdict).toBe('ALLOWED');
  });
});