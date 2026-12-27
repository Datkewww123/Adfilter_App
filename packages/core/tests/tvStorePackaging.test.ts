import { describe, expect, it } from 'vitest';
import { auditSmartTvStorePackages } from '../src/tv/smartTvStorePackagingAudit';

describe('Phase 24 Smart TV Store Packaging Audit (Tizen .wgt, webOS .ipk, Apple tvOS)', () => {
  const validInput = {
    expectedVersion: '2.0.0',
    tizenConfigXml:
      '<widget version="2.0.0"><content src="index.html"/><tizen:privilege name="http://tizen.org/privilege/tv.inputdevice"/><tizen:profile name="tv-samsung"/><tizen:setting hwkey-event="enable"/></widget>',
    webosAppInfoJson: JSON.stringify({
      id: 'com.adfilter.tv',
      version: '2.0.0',
      type: 'web',
      main: 'index.html',
      resolution: '1920x1080',
      disableBackHistoryAPI: true,
    }),
    tvOsInfoPlist:
      '<plist><dict><key>CFBundleShortVersionString</key><string>2.0.0</string><key>NSAllowsArbitraryLoads</key><false/></dict></plist>',
    tvOsEntitlementsPlist:
      '<plist><dict><key>com.apple.developer.ubiquity-kvstore-identifier</key><string>$(TeamIdentifierPrefix)com.adfilter.shared</string></dict></plist>',
    tvOsICloudSyncSwift: 'let store = NSUbiquitousKeyValueStore.default',
    tvOsReceiverSwift: 'let player = AVPlayer()',
    submissionDocMd:
      'Samsung Seller Office (cần đăng ký kinh doanh), LG Seller Lounge, App Store Connect (tvOS).',
  };

  it('passes when all 3 TV store packages and submission dossier meet requirements', () => {
    const report = auditSmartTvStorePackages(validInput);
    expect(report.passed).toBe(true);
    expect(report.passedCount).toBe(report.total);
  });

  it('fails when webOS disables back handling or tvOS version mismatches', () => {
    const bad = auditSmartTvStorePackages({
      ...validInput,
      webosAppInfoJson: JSON.stringify({ id: 'com.adfilter.tv', version: '2.0.0', type: 'web', main: 'index.html', disableBackHistoryAPI: false }),
      tvOsInfoPlist: '<plist><dict><string>1.9.0</string></dict></plist>',
    });
    expect(bad.passed).toBe(false);
    expect(bad.checks.some((c) => c.id === 'webos-magic-remote-ready' && !c.passed)).toBe(true);
    expect(bad.checks.some((c) => c.id === 'tvos-info-plist-secure' && !c.passed)).toBe(true);
  });
});
