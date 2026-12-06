import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { BrowserScreen } from '../src/screens/BrowserScreen';
import { SettingsScreen } from '../src/screens/SettingsScreen';
import {
  getShieldPreferences,
  resetFallbackVpnForTests,
} from '../src/vpn/vpnBridge';

describe('AdFilterMobile UI Regression Flows (Phase 8 Day 4)', () => {
  beforeEach(() => {
    resetFallbackVpnForTests();
  });

  test('SettingsScreen handles Quad9 DNS, domain/app whitelists add+remove, and keeps telemetry OFF by default', async () => {
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(<SettingsScreen language="vi" />);
    });

    // 1. Telemetry Opt-in mặc định luôn TẮT (false)
    const telemetrySwitch = tree.root.findByProps({ testID: 'switch-telemetry-optin' });
    expect(telemetrySwitch.props.value).toBe(false);

    // 2. Chuyển Upstream DNS sang Quad9
    const quad9Btn = tree.root.findByProps({ testID: 'dns-provider-quad9' });
    await ReactTestRenderer.act(async () => {
      quad9Btn.props.onPress();
    });
    expect((await getShieldPreferences()).upstreamDns).toBe('quad9');

    // 3. Thêm & gỡ Whitelist tên miền
    const domainInput = tree.root.findByProps({ testID: 'whitelist-domain-input' });
    await ReactTestRenderer.act(async () => {
      domainInput.props.onChangeText('promo.example.com');
    });
    const addDomainBtn = tree.root.findByProps({ testID: 'whitelist-domain-add' });
    await ReactTestRenderer.act(async () => {
      addDomainBtn.props.onPress();
    });
    expect((await getShieldPreferences()).whitelistedDomains).toContain('promo.example.com');

    // 4. Thêm & gỡ Whitelist ứng dụng (com.zing.zalo)
    const appInput = tree.root.findByProps({ testID: 'whitelist-app-input' });
    await ReactTestRenderer.act(async () => {
      appInput.props.onChangeText('com.zing.zalo');
    });
    const addAppBtn = tree.root.findByProps({ testID: 'whitelist-app-add' });
    await ReactTestRenderer.act(async () => {
      addAppBtn.props.onPress();
    });
    expect((await getShieldPreferences()).whitelistedApps).toContain('com.zing.zalo');

    // Gỡ cả 2 mục whitelist vừa thêm qua nút "Gỡ" trên UI
    const goNodes = tree.root.findAll(
      (node) => node.props?.children === 'Gỡ' && node.parent !== null,
    );
    const pressables = new Set<ReactTestRenderer.ReactTestInstance>();
    for (const node of goNodes) {
      let cur: ReactTestRenderer.ReactTestInstance | null = node.parent;
      while (cur) {
        if (typeof cur.props?.onPress === 'function') {
          pressables.add(cur);
          break;
        }
        cur = cur.parent;
      }
    }
    expect(pressables.size).toBe(2);

    for (const btn of pressables) {
      await ReactTestRenderer.act(async () => {
        btn.props.onPress();
      });
    }

    const prefsAfterRemove = await getShieldPreferences();
    expect(prefsAfterRemove.whitelistedDomains).toEqual([]);
    expect(prefsAfterRemove.whitelistedApps).toEqual([]);

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  }, 15000);

  test('BrowserScreen enforces banking protection, toggles Element Picker, and guards forbidden cosmetic selectors', async () => {
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(<BrowserScreen />);
    });

    // 1. Chuyển sang bookmark Vietcombank (Safe)
    const bankBookmark = tree.root.findByProps({ testID: 'bookmark-Vietcombank (Safe)' });
    await ReactTestRenderer.act(async () => {
      bankBookmark.props.onPress();
    });
    expect(
      tree.root.findByProps({ testID: 'browser-protection-badge' }).props.children,
    ).toBe('NGÂN HÀNG / SSO (0 CAN THIỆP)');

    // 2. Bật công tắc Element Picker cảm ứng
    const pickerSwitch = tree.root.findByProps({ testID: 'browser-element-picker-switch' });
    expect(pickerSwitch.props.value).toBe(false);
    await ReactTestRenderer.act(async () => {
      pickerSwitch.props.onValueChange(true);
    });
    expect(
      tree.root.findByProps({ testID: 'browser-element-picker-switch' }).props.value,
    ).toBe(true);

    // 3. Thử lưu selector cấm #movie_player -> phải bị từ chối
    const selectorInput = tree.root.findByProps({ testID: 'custom-cosmetic-input' });
    const addSelectorBtn = tree.root.findByProps({ testID: 'custom-cosmetic-add' });

    await ReactTestRenderer.act(async () => {
      selectorInput.props.onChangeText('#movie_player');
    });
    await ReactTestRenderer.act(async () => {
      addSelectorBtn.props.onPress();
    });
    expect((await getShieldPreferences()).customCosmeticSelectors ?? []).not.toContain(
      '#movie_player',
    );

    // 4. Lưu selector hợp lệ .promo-sticky-ad -> thành công
    await ReactTestRenderer.act(async () => {
      tree.root
        .findByProps({ testID: 'custom-cosmetic-input' })
        .props.onChangeText('.promo-sticky-ad');
    });
    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'custom-cosmetic-add' }).props.onPress();
    });
    expect((await getShieldPreferences()).customCosmeticSelectors ?? []).toContain(
      '.promo-sticky-ad',
    );

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  }, 15000);
});
