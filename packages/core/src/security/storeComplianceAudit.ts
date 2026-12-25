export type StoreTarget = 'google_play' | 'app_store' | 'both';

export interface StoreComplianceInput {
  privacyMd: string;
  termsMd: string;
  androidManifestXml: string;
  androidBuildGradle: string;
  networkSecurityConfigXml: string;
  iosInfoPlist: string;
  iosPrivacyManifestXml: string;
}

export interface StoreComplianceCheckItem {
  id: string;
  store: StoreTarget;
  title: string;
  passed: boolean;
  detail: string;
}

export interface StoreComplianceReport {
  passed: boolean;
  passedCount: number;
  total: number;
  checks: StoreComplianceCheckItem[];
}

/**
 * Kiểm định tự động 13 yêu cầu tuân thủ Google Play Policy & Apple App Store Guidelines
 * dựa trên PRIVACY.md, TERMS.md, AndroidManifest, build.gradle, network_security_config, Info.plist và PrivacyInfo.xcprivacy.
 */
export function auditStoreCompliance(
  input: StoreComplianceInput,
): StoreComplianceReport {
  const blankLocationUsage =
    /<key>\s*NSLocationWhenInUseUsageDescription\s*<\/key>\s*<string>\s*<\/string>/i.test(
      input.iosInfoPlist,
    );
  const atsDisabledArbitrary =
    /<key>\s*NSAllowsArbitraryLoads\s*<\/key>\s*<false\s*\/>/i.test(
      input.iosInfoPlist,
    );

  const checks: StoreComplianceCheckItem[] = [
    {
      id: 'privacy-vpn-disclosure',
      store: 'google_play',
      title: 'PRIVACY.md khai bao ro VpnService local loopback',
      passed:
        input.privacyMd.includes('VpnService') &&
        input.privacyMd.includes('PROTECTED_DOMAINS'),
      detail: 'Bat buoc theo Google Play VpnService Policy & bao ve ngan hang',
    },
    {
      id: 'privacy-billing-and-safety',
      store: 'both',
      title: 'PRIVACY.md khai bao Data Safety, App Privacy Labels & Billing',
      passed:
        input.privacyMd.includes('Data Safety') &&
        input.privacyMd.includes('Google Play Billing') &&
        input.privacyMd.includes('StoreKit 2'),
      detail: 'Minh bach quyen rieng tu giao dich Free/Pro tren ca 2 store',
    },
    {
      id: 'terms-subscription-cancellation',
      store: 'both',
      title: 'TERMS.md neu ro Free/Pro, dung thu va huy/hoan tien',
      passed:
        input.termsMd.includes('Free') &&
        input.termsMd.includes('Pro') &&
        (input.termsMd.toLowerCase().includes('hủy') ||
          input.termsMd.toLowerCase().includes('huy')),
      detail: 'Tuan thu Apple Guideline 3.1.2 & Google Play Subscriptions',
    },
    {
      id: 'android-allow-backup-false',
      store: 'google_play',
      title: 'AndroidManifest.xml tat android:allowBackup="false"',
      passed: /android:allowBackup\s*=\s*"false"/.test(input.androidManifestXml),
      detail: 'Ngan sao luu ADB/cloud chua du lieu cau hinh cuc bo',
    },
    {
      id: 'android-network-security-config',
      store: 'google_play',
      title: 'AndroidManifest.xml gan android:networkSecurityConfig',
      passed: /android:networkSecurityConfig\s*=\s*"@xml\/network_security_config"/.test(
        input.androidManifestXml,
      ),
      detail: 'Bat buoc cau hinh HTTPS & pin-set tren Android',
    },
    {
      id: 'android-vpn-permission-non-exported',
      store: 'google_play',
      title: 'AdVpnService co BIND_VPN_SERVICE va android:exported="false"',
      passed:
        input.androidManifestXml.includes('android.permission.BIND_VPN_SERVICE') &&
        /\.vpn\.AdVpnService[\s\S]*?android:exported\s*=\s*"false"/.test(
          input.androidManifestXml,
        ),
      detail: 'Bao ve service VPN khoi bi ung dung ben ngoai goi trai phep',
    },
    {
      id: 'android-r8-shrink-enabled',
      store: 'google_play',
      title: 'build.gradle bat R8 obfuscation va shrinkResources cho release',
      passed:
        /enableProguardInReleaseBuilds\s*=\s*true/.test(input.androidBuildGradle) &&
        /shrinkResources\s+enableProguardInReleaseBuilds/.test(
          input.androidBuildGradle,
        ),
      detail: 'Giam kich thuoc APK/AAB va lam roi ma nguon release',
    },
    {
      id: 'android-cleartext-disabled-pin-set',
      store: 'google_play',
      title: 'network_security_config.xml tat cleartext va khai bao <pin-set>',
      passed:
        /<base-config[^>]*cleartextTrafficPermitted="false"/.test(
          input.networkSecurityConfigXml,
        ) && input.networkSecurityConfigXml.includes('<pin-set'),
      detail: 'Chong ha cap HTTP va tan cong MITM tren kenh OTA/API',
    },
    {
      id: 'ios-ats-strict',
      store: 'app_store',
      title: 'Info.plist giu NSAllowsArbitraryLoads = false (ATS)',
      passed: atsDisabledArbitrary,
      detail: 'Tuan thu App Transport Security cua Apple',
    },
    {
      id: 'ios-no-blank-location-purpose',
      store: 'app_store',
      title: 'Info.plist khong de trong NSLocationWhenInUseUsageDescription',
      passed: !blankLocationUsage,
      detail: 'Tranh loi bi Apple tu choi vi mo ta quyen bi bo trong (Guideline 5.1.1)',
    },
    {
      id: 'ios-privacy-manifest-no-tracking',
      store: 'app_store',
      title: 'PrivacyInfo.xcprivacy khai bao NSPrivacyTracking = false',
      passed: /<key>\s*NSPrivacyTracking\s*<\/key>\s*<false\s*\/>/.test(
        input.iosPrivacyManifestXml,
      ),
      detail: 'Xac nhan app khong theo doi cheo ung dung (Guideline 5.1.2)',
    },
    {
      id: 'ios-privacy-manifest-required-reason',
      store: 'app_store',
      title: 'PrivacyInfo.xcprivacy khai bao Required Reason API UserDefaults (CA92.1)',
      passed:
        input.iosPrivacyManifestXml.includes(
          'NSPrivacyAccessedAPICategoryUserDefaults',
        ) && input.iosPrivacyManifestXml.includes('CA92.1'),
      detail: 'Bat buoc khi nop build iOS len App Store Connect / TestFlight',
    },
    {
      id: 'android-notification-listener-protected',
      store: 'google_play',
      title: 'AdAudioMuteService (neu co) bat buoc gan BIND_NOTIFICATION_LISTENER_SERVICE',
      passed:
        !input.androidManifestXml.includes('AdAudioMuteService') ||
        /AdAudioMuteService[\s\S]*?android:permission\s*=\s*"android\.permission\.BIND_NOTIFICATION_LISTENER_SERVICE"/.test(
          input.androidManifestXml,
        ),
      detail: 'Bao ve dich vu NotificationListenerService tuy chon khoi bi ung dung khac truy cap trai phep',
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passed: passedCount === checks.length,
    passedCount,
    total: checks.length,
    checks,
  };
}
