export interface AndroidTvAuditCheckItem {
  id: string;
  title: string;
  passed: boolean;
  detail: string;
}

export interface AndroidTvAuditReport {
  passed: boolean;
  passedCount: number;
  total: number;
  checks: AndroidTvAuditCheckItem[];
}

const DISALLOWED_TV_PERMISSIONS = [
  'android.permission.ACCESS_FINE_LOCATION',
  'android.permission.READ_CONTACTS',
  'android.permission.SYSTEM_ALERT_WINDOW',
] as const;

/**
 * Kiểm định tự động 6 yêu cầu kỹ thuật của Google Play Android TV & Amazon Appstore (Fire TV).
 */
export function auditAndroidTvManifest(
  manifestXml: string,
  tvBannerXml: string,
): AndroidTvAuditReport {
  const hasLeanbackOptional =
    /<uses-feature[^>]*android:name\s*=\s*"android\.software\.leanback"[^>]*android:required\s*=\s*"false"/.test(
      manifestXml,
    );
  const hasTouchscreenOptional =
    /<uses-feature[^>]*android:name\s*=\s*"android\.hardware\.touchscreen"[^>]*android:required\s*=\s*"false"/.test(
      manifestXml,
    );
  const hasLeanbackLauncher = manifestXml.includes(
    'android.intent.category.LEANBACK_LAUNCHER',
  );
  const hasBannerAttr = /android:banner\s*=\s*"@drawable\/tv_banner"/.test(manifestXml);
  const hasBannerDimensions =
    /android:width\s*=\s*"320dp"/.test(tvBannerXml) &&
    /android:height\s*=\s*"180dp"/.test(tvBannerXml);
  const preservesVpnSecurity =
    /android:allowBackup\s*=\s*"false"/.test(manifestXml) &&
    manifestXml.includes('android.permission.BIND_VPN_SERVICE') &&
    /\.vpn\.AdVpnService[\s\S]*?android:exported\s*=\s*"false"/.test(manifestXml);
  const noDisallowedPermissions = DISALLOWED_TV_PERMISSIONS.every(
    (perm) => !manifestXml.includes(perm),
  );

  const checks: AndroidTvAuditCheckItem[] = [
    {
      id: 'tv-feature-leanback-optional',
      title: 'Khai bao android.software.leanback required="false"',
      passed: hasLeanbackOptional,
      detail: 'Cho phep 1 APK/AAB cai chung tren ca dien thoai va Android TV / Fire TV',
    },
    {
      id: 'tv-feature-touchscreen-optional',
      title: 'Khai bao android.hardware.touchscreen required="false"',
      passed: hasTouchscreenOptional,
      detail: 'Bat buoc tren Google Play TV va Amazon Fire TV (khong co man cam ung)',
    },
    {
      id: 'tv-leanback-launcher',
      title: 'MainActivity co category LEANBACK_LAUNCHER',
      passed: hasLeanbackLauncher,
      detail: 'Giup icon ung dung hien thi tren man hinh chinh Android TV / Google TV',
    },
    {
      id: 'tv-banner-320x180',
      title: 'Khai bao tv_banner chuan 320x180dp',
      passed: hasBannerAttr && hasBannerDimensions,
      detail: 'Chuan banner Leanback cho ca Android TV Launcher va Fire TV',
    },
    {
      id: 'tv-vpn-security-preserved',
      title: 'Giu nguyen allowBackup="false" & AdVpnService exported="false"',
      passed: preservesVpnSecurity,
      detail: 'Bao toan bao mat VPN cuc bo khi mo rong sang TV',
    },
    {
      id: 'tv-no-disallowed-permissions',
      title: 'Khong xin quyen nhay cam khong can thiet tren TV',
      passed: noDisallowedPermissions,
      detail: 'Khong su dung ACCESS_FINE_LOCATION, READ_CONTACTS, SYSTEM_ALERT_WINDOW',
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
