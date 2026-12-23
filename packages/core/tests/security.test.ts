import { describe, expect, test } from 'vitest';
import {
  auditStoreCompliance,
  runApiOtaPentestSuite,
  scanFilesForSecrets,
  scanTextForSecrets,
  type StoreComplianceInput,
} from '../src/index';

describe('Phase 16 Security: Secret Scanner & API/OTA Pentest', () => {
  test('scanFilesForSecrets detects synthetic secrets and ignores EXAMPLE/REPLACE_WITH placeholders', () => {
    const syntheticAws = ['AKIA', '1234567890ABCDEF'].join('');
    const syntheticGh = ['ghp', 'a'.repeat(36)].join('_');
    const syntheticPem = ['-----BEGIN ', 'RSA PRIVATE KEY-----'].join('');
    const placeholderAws = ['AKIA', 'IOSFODNN7EXAMPLE'].join('');

    const cleanPlaceholderScan = scanTextForSecrets(
      `AWS_KEY=${placeholderAws}\nPIN=REPLACE_WITH_PRIMARY_SPKI_SHA256_PIN_BEFORE_RELEASE=`,
      'deploy/.env.example',
    );
    expect(cleanPlaceholderScan).toHaveLength(0);

    const leakedResult = scanFilesForSecrets([
      {
        path: 'src/leaked.ts',
        content: `const a = "${syntheticAws}";\nconst b = "${syntheticGh}";\nconst c = "${syntheticPem}";`,
      },
      {
        path: 'src/clean.ts',
        content: 'export const ok = true;',
      },
    ]);

    expect(leakedResult.passed).toBe(false);
    expect(leakedResult.scannedFiles).toBe(2);
    expect(leakedResult.findings).toHaveLength(3);
    expect(leakedResult.findings.map((f) => f.ruleId)).toEqual([
      'aws-access-key',
      'github-pat-classic',
      'pem-private-key',
    ]);
  });

  test('runApiOtaPentestSuite passes all 12 API/OTA security vectors', () => {
    const report = runApiOtaPentestSuite('2026-12-18T00:00:00.000Z');
    expect(report.total).toBe(12);
    expect(report.passedCount).toBe(12);
    expect(report.passed).toBe(true);
  });

  test('auditStoreCompliance passes valid store config and flags missing/unsafe settings', () => {
    const validInput: StoreComplianceInput = {
      privacyMd:
        'VpnService PROTECTED_DOMAINS Data Safety Google Play Billing StoreKit 2 PrivacyInfo.xcprivacy',
      termsMd: 'Goi Free va AdFilter Pro, ho tro huy gia han va hoan tien qua cua hang.',
      androidManifestXml:
        '<manifest><uses-permission android:name="android.permission.BIND_VPN_SERVICE" /><application android:allowBackup="false" android:networkSecurityConfig="@xml/network_security_config"><service android:name=".vpn.AdVpnService" android:exported="false" /></application></manifest>',
      androidBuildGradle:
        'def enableProguardInReleaseBuilds = true\nshrinkResources enableProguardInReleaseBuilds',
      networkSecurityConfigXml:
        '<network-security-config><base-config cleartextTrafficPermitted="false"/><domain-config><pin-set><pin/></pin-set></domain-config></network-security-config>',
      iosInfoPlist:
        '<dict><key>NSAllowsArbitraryLoads</key><false/></dict>',
      iosPrivacyManifestXml:
        '<dict><key>NSPrivacyTracking</key><false/><string>NSPrivacyAccessedAPICategoryUserDefaults</string><string>CA92.1</string></dict>',
    };

    const okReport = auditStoreCompliance(validInput);
    expect(okReport.total).toBe(13);
    expect(okReport.passedCount).toBe(13);
    expect(okReport.passed).toBe(true);

    const unprotectedNotifReport = auditStoreCompliance({
      ...validInput,
      androidManifestXml: validInput.androidManifestXml.replace(
        '</application>',
        '<service android:name=".media.AdAudioMuteService" android:exported="true" /></application>',
      ),
    });
    expect(unprotectedNotifReport.passed).toBe(false);
    expect(
      unprotectedNotifReport.checks.find((c) => c.id === 'android-notification-listener-protected')
        ?.passed,
    ).toBe(false);

    const protectedNotifReport = auditStoreCompliance({
      ...validInput,
      androidManifestXml: validInput.androidManifestXml.replace(
        '</application>',
        '<service android:name=".media.AdAudioMuteService" android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE" android:exported="true" /></application>',
      ),
    });
    expect(protectedNotifReport.passed).toBe(true);

    const brokenReport = auditStoreCompliance({
      ...validInput,
      androidManifestXml: validInput.androidManifestXml.replace('allowBackup="false"', 'allowBackup="true"'),
      iosInfoPlist:
        '<dict><key>NSAllowsArbitraryLoads</key><false/><key>NSLocationWhenInUseUsageDescription</key><string></string></dict>',
    });
    expect(brokenReport.passed).toBe(false);
    expect(brokenReport.checks.find((c) => c.id === 'android-allow-backup-false')?.passed).toBe(
      false,
    );
    expect(brokenReport.checks.find((c) => c.id === 'ios-no-blank-location-purpose')?.passed).toBe(
      false,
    );
  });
});
