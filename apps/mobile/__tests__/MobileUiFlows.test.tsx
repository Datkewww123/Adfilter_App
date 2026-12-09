import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { BrowserScreen } from '../src/screens/BrowserScreen';
import { SettingsScreen } from '../src/screens/SettingsScreen';
import {
  evaluateDomainDecision,
  getAnonymousSelectorTelemetryPayload,
  getFeedbackQueueSnapshot,
  getShieldPreferences,
  isAllowedSentinelPath,
  previewSentinelSafetyCheck,
  recordBrowserSelectorTelemetry,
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

    // 5. Báo QC lọt: từ chối nếu chưa bật đồng ý, thành công khi bật report-consent-switch
    const reportBtn = tree.root.findByProps({ testID: 'report-missed-ad-button' });
    await ReactTestRenderer.act(async () => {
      reportBtn.props.onPress();
    });
    expect(
      tree.root.findByProps({ testID: 'report-feedback-status' }).props.children,
    ).toContain('Vui lòng bật đồng ý');
    expect(getFeedbackQueueSnapshot()).toHaveLength(0);

    const consentSwitch = tree.root.findByProps({ testID: 'report-consent-switch' });
    await ReactTestRenderer.act(async () => {
      consentSwitch.props.onValueChange(true);
    });
    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'report-missed-ad-button' }).props.onPress();
    });
    expect(getFeedbackQueueSnapshot()).toHaveLength(1);

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  }, 15000);

  test('SettingsScreen switches protection mode to strict and imports custom Hosts/ABP rules', async () => {
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(<SettingsScreen language="vi" />);
    });

    expect(evaluateDomainDecision('google-analytics.com').verdict).toBe('ALLOWED');

    const strictBtn = tree.root.findByProps({ testID: 'protection-mode-strict' });
    await ReactTestRenderer.act(async () => {
      strictBtn.props.onPress();
    });
    expect(evaluateDomainDecision('google-analytics.com').verdict).toBe('BLOCKED_AD');

    const customInput = tree.root.findByProps({ testID: 'custom-rules-input' });
    await ReactTestRenderer.act(async () => {
      customInput.props.onChangeText('0.0.0.0 custom-ad-host.org\n0.0.0.0 vietcombank.com.vn');
    });
    const importBtn = tree.root.findByProps({ testID: 'custom-rules-import-button' });
    await ReactTestRenderer.act(async () => {
      importBtn.props.onPress();
    });

    expect(evaluateDomainDecision('custom-ad-host.org').verdict).toBe('BLOCKED_AD');
    expect(evaluateDomainDecision('vietcombank.com.vn').verdict).toBe('PROTECTED_SAFE');

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  }, 15000);

  test('Opt-in selector telemetry stays disabled by default, strips URL paths/queries, and ignores PROTECTED_DOMAINS', async () => {
    expect(
      recordBrowserSelectorTelemetry('m.youtube.com', '.ytp-ad-overlay-container', true),
    ).toBe(false);
    expect(getAnonymousSelectorTelemetryPayload().metrics).toHaveLength(0);

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(<SettingsScreen language="vi" />);
    });

    const telemetrySwitch = tree.root.findByProps({ testID: 'switch-telemetry-optin' });
    await ReactTestRenderer.act(async () => {
      telemetrySwitch.props.onValueChange(true);
    });
    expect((await getShieldPreferences()).telemetryOptIn).toBe(true);

    expect(
      recordBrowserSelectorTelemetry(
        'https://m.youtube.com/watch?v=privateToken999',
        '.ytp-ad-overlay-container',
        false,
        24,
      ),
    ).toBe(true);

    expect(
      recordBrowserSelectorTelemetry('vcbdigibank.vietcombank.com.vn', '.ad-banner', true),
    ).toBe(false);

    const payload = getAnonymousSelectorTelemetryPayload();
    expect(payload.metrics).toHaveLength(1);
    expect(payload.metrics[0]?.host).toBe('m.youtube.com');
    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain('privateToken999');
    expect(serialized).not.toContain('/watch');

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  }, 15000);

  test('previewSentinelSafetyCheck validates safe YouTube proposals and rejects #movie_player or banking targets', () => {
    expect(isAllowedSentinelPath('packages/core/filters/global-ads.txt')).toBe(true);
    expect(isAllowedSentinelPath('apps/mobile/src/vpn/vpnBridge.ts')).toBe(false);

    const safeCheck = previewSentinelSafetyCheck({
      schemaVersion: 1,
      targetDomain: 'm.youtube.com',
      rootCauseVi: 'YouTube Mobile doi class overlay sang .ytp-promo-v2 tren trang watch.',
      changedDomOrApi: '.ytp-ad-overlay-container -> .ytp-promo-v2',
      cosmeticSelectors: ['m.youtube.com##.ytp-promo-v2'],
      networkRules: [],
      scriptletAdjustments: [],
      defuserFieldsToAdd: [],
      targetFiles: ['packages/core/filters/global-ads.txt'],
      testCases: [
        {
          description: 'An khung .ytp-promo-v2',
          sampleSelector: '.ytp-promo-v2',
          expectBlocked: true,
        },
      ],
      confidence: 0.92,
    });
    expect(safeCheck.passed).toBe(true);

    const forbiddenCheck = previewSentinelSafetyCheck({
      schemaVersion: 1,
      targetDomain: 'm.youtube.com',
      rootCauseVi: 'Thu nghiem cam selector #movie_player phai bi chan.',
      changedDomOrApi: '#movie_player',
      cosmeticSelectors: ['m.youtube.com###movie_player'],
      networkRules: [],
      scriptletAdjustments: [],
      defuserFieldsToAdd: [],
      targetFiles: ['packages/core/filters/global-ads.txt'],
      testCases: [
        { description: 'Cam #movie_player', sampleSelector: '#movie_player', expectBlocked: false },
      ],
      confidence: 0.5,
    });
    expect(forbiddenCheck.passed).toBe(false);

    const bankCheck = previewSentinelSafetyCheck({
      schemaVersion: 1,
      targetDomain: 'vcbdigibank.vietcombank.com.vn',
      rootCauseVi: 'Thu nghiem cam AI dong vao PROTECTED_DOMAINS ngan hang.',
      changedDomOrApi: '.ad-banner',
      cosmeticSelectors: ['vcbdigibank.vietcombank.com.vn##.ad-banner'],
      networkRules: [],
      scriptletAdjustments: [],
      defuserFieldsToAdd: [],
      targetFiles: ['packages/core/filters/vietnam-ads.txt'],
      testCases: [
        { description: 'Khong can thiep ngan hang', sampleSelector: '.ad-banner', expectBlocked: false },
      ],
      confidence: 0.5,
    });
    expect(bankCheck.passed).toBe(false);
  });
});
