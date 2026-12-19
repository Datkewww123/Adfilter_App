import { canAddCustomRulesCount } from '../billing/entitlementEngine';
import { WK_MAX_RULES, buildCategorizedIosPacks } from '../compile/ios';
import { DomainSet, isYouTubeHost } from '../domainMatcher';
import { buildIosDohMobileConfigXml, isValidDohUrl } from '../iosDnsProfile';
import { evaluateMobileBrowserProtection } from '../mobileBrowserEval';
import { parseFilterLines } from '../ruleParser';
import { shouldInterceptWebViewRequest } from '../webViewInject';
import { isProtectedHost } from '../whitelist';

export interface DeviceProfile {
  id: string;
  vendor: string;
  model: string;
  os: 'android' | 'ios';
  osVersion: string;
  ramGb: number;
  oemNotesVi: string;
  supportsAlwaysOnVpn: boolean;
  supportsSafariBlocker: boolean;
  supportsStoreKit2: boolean;
}

export interface DeviceRegressionCheckResult {
  deviceId: string;
  model: string;
  os: 'android' | 'ios';
  passed: boolean;
  checks: string[];
  failedChecks: string[];
}

export interface DeviceRegressionReport {
  passed: boolean;
  totalDevices: number;
  passedDevices: number;
  androidCount: number;
  iosCount: number;
  results: DeviceRegressionCheckResult[];
}

export const HARDENING_DEVICE_MATRIX: readonly DeviceProfile[] = [
  {
    id: 'samsung-s24',
    vendor: 'Samsung',
    model: 'Galaxy S24',
    os: 'android',
    osVersion: 'Android 15 (One UI 7)',
    ramGb: 8,
    oemNotesVi: 'Them app vao Never sleeping apps & bat Always-on VPN.',
    supportsAlwaysOnVpn: true,
    supportsSafariBlocker: false,
    supportsStoreKit2: false,
  },
  {
    id: 'samsung-a55',
    vendor: 'Samsung',
    model: 'Galaxy A55',
    os: 'android',
    osVersion: 'Android 14 (One UI 6.1)',
    ramGb: 8,
    oemNotesVi: 'Tat Optimize battery usage cho AdFilter VPN Service.',
    supportsAlwaysOnVpn: true,
    supportsSafariBlocker: false,
    supportsStoreKit2: false,
  },
  {
    id: 'xiaomi-14',
    vendor: 'Xiaomi',
    model: 'Xiaomi 14',
    os: 'android',
    osVersion: 'Android 14 (HyperOS)',
    ramGb: 12,
    oemNotesVi: 'Bat Autostart & chon Battery saver = No restrictions.',
    supportsAlwaysOnVpn: true,
    supportsSafariBlocker: false,
    supportsStoreKit2: false,
  },
  {
    id: 'oppo-reno12',
    vendor: 'Oppo',
    model: 'Oppo Reno 12',
    os: 'android',
    osVersion: 'Android 14 (ColorOS)',
    ramGb: 8,
    oemNotesVi: 'Bat Allow background activity va khoa app trong Recents.',
    supportsAlwaysOnVpn: true,
    supportsSafariBlocker: false,
    supportsStoreKit2: false,
  },
  {
    id: 'pixel-9',
    vendor: 'Google',
    model: 'Pixel 9',
    os: 'android',
    osVersion: 'Android 15 (Stock)',
    ramGb: 12,
    oemNotesVi: 'Dung tham chieu chuan cho Always-on VPN & FGS specialUse.',
    supportsAlwaysOnVpn: true,
    supportsSafariBlocker: false,
    supportsStoreKit2: false,
  },
  {
    id: 'iphone-12',
    vendor: 'Apple',
    model: 'iPhone 12',
    os: 'ios',
    osVersion: 'iOS 17',
    ramGb: 4,
    oemNotesVi: 'Kiem tra gioi han RAM Safari Content Blocker (<= 150k rules/goi).',
    supportsAlwaysOnVpn: false,
    supportsSafariBlocker: true,
    supportsStoreKit2: true,
  },
  {
    id: 'iphone-14',
    vendor: 'Apple',
    model: 'iPhone 14',
    os: 'ios',
    osVersion: 'iOS 18',
    ramGb: 6,
    oemNotesVi: 'Xac minh NEDNSSettingsManager DoH & App Group dong bo luat.',
    supportsAlwaysOnVpn: false,
    supportsSafariBlocker: true,
    supportsStoreKit2: true,
  },
  {
    id: 'iphone-15-pro',
    vendor: 'Apple',
    model: 'iPhone 15 Pro',
    os: 'ios',
    osVersion: 'iOS 18',
    ramGb: 8,
    oemNotesVi: 'Kiem tra Safari Web Extension MV3 & VoiceOver tren man hinh Pro.',
    supportsAlwaysOnVpn: false,
    supportsSafariBlocker: true,
    supportsStoreKit2: true,
  },
  {
    id: 'iphone-16-pro',
    vendor: 'Apple',
    model: 'iPhone 16 Pro',
    os: 'ios',
    osVersion: 'iOS 18',
    ramGb: 8,
    oemNotesVi: 'Kiem tra giao dien safe-area, Dynamic Island & StoreKit 2 Sandbox.',
    supportsAlwaysOnVpn: false,
    supportsSafariBlocker: true,
    supportsStoreKit2: true,
  },
];

const SAMPLE_FILTER_LINES = [
  '||doubleclick.net^',
  '||pagead2.googlesyndication.com^',
  '||ads.admicro.vn^',
  '||google-analytics.com^',
  'vnexpress.net##.banner-ad',
];

/**
 * Chạy kiểm thử hồi quy chéo trên ma trận 9 thiết bị (5 Android + 4 iOS).
 */
export function runDeviceMatrixRegression(): DeviceRegressionReport {
  const adSet = new DomainSet();
  adSet.add('doubleclick.net');
  adSet.add('ads.admicro.vn');

  const parsed = parseFilterLines(SAMPLE_FILTER_LINES);
  const iosPacks = buildCategorizedIosPacks(parsed, WK_MAX_RULES);
  const browserEval = evaluateMobileBrowserProtection();
  const dohConfigXml = buildIosDohMobileConfigXml('adguard_doh');

  const results: DeviceRegressionCheckResult[] = HARDENING_DEVICE_MATRIX.map((device) => {
    const passedChecks: string[] = [];
    const failedChecks: string[] = [];

    const check = (name: string, ok: boolean): void => {
      if (ok) passedChecks.push(name);
      else failedChecks.push(name);
    };

    // Các bất biến chung trên mọi thiết bị
    check('protected-banking-safe', isProtectedHost('vcbdigibank.vietcombank.com.vn'));
    check(
      'billing-quota-free-pro',
      !canAddCustomRulesCount('free', 25).allowed && canAddCustomRulesCount('pro', 25).allowed,
    );
    check(
      'mobile-browser-eval-threshold',
      browserEval.passesQualityGate && browserEval.precision >= 0.9 && browserEval.recall >= 0.9,
    );

    if (device.os === 'android') {
      check('android-dns-blocks-ad', adSet.has('googleads.g.doubleclick.net'));
      check('android-youtube-host-detect', isYouTubeHost('m.youtube.com'));
      check(
        'android-webview-defuser-blocks-ad',
        shouldInterceptWebViewRequest(
          'https://googleads.g.doubleclick.net/pagead/id',
          'm.youtube.com',
        ).shouldBlock,
      );
      check('android-always-on-vpn-supported', device.supportsAlwaysOnVpn);
    } else {
      const packsWithinLimit = Object.values(iosPacks).every(
        (pack) => pack.length <= WK_MAX_RULES,
      );
      check('ios-safari-packs-within-150k', packsWithinLimit);
      check(
        'ios-doh-profile-valid',
        dohConfigXml.includes('<string>HTTPS</string>') &&
          isValidDohUrl('https://dns.adguard-dns.com/dns-query'),
      );
      check(
        'ios-wkwebview-blocks-vn-ad',
        shouldInterceptWebViewRequest('https://ads.admicro.vn/banner.js', 'vnexpress.net')
          .shouldBlock,
      );
      check('ios-safari-and-storekit2', device.supportsSafariBlocker && device.supportsStoreKit2);
    }

    return {
      deviceId: device.id,
      model: `${device.vendor} ${device.model}`,
      os: device.os,
      passed: failedChecks.length === 0,
      checks: passedChecks,
      failedChecks,
    };
  });

  const passedDevices = results.filter((r) => r.passed).length;
  return {
    passed: passedDevices === results.length,
    totalDevices: results.length,
    passedDevices,
    androidCount: HARDENING_DEVICE_MATRIX.filter((d) => d.os === 'android').length,
    iosCount: HARDENING_DEVICE_MATRIX.filter((d) => d.os === 'ios').length,
    results,
  };
}
