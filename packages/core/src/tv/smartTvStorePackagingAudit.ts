export interface SmartTvStorePackagingInput {
  expectedVersion: string;
  tizenConfigXml: string;
  webosAppInfoJson: string;
  tvOsInfoPlist: string;
  tvOsEntitlementsPlist: string;
  tvOsICloudSyncSwift: string;
  tvOsReceiverSwift: string;
  submissionDocMd: string;
}

export interface SmartTvStoreCheckItem {
  id: string;
  platform: 'samsung-tizen' | 'lg-webos' | 'apple-tvos';
  passed: boolean;
  detail: string;
}

export interface SmartTvStoreAuditReport {
  passed: boolean;
  passedCount: number;
  total: number;
  checks: SmartTvStoreCheckItem[];
}

/**
 * Kiểm định cấu hình đóng gói chính thức của 3 chợ Smart TV (Phase 24 - v2.0.0):
 * Samsung Tizen Store (.wgt), LG Content Store (.ipk) & Apple App Store Connect (tvOS).
 */
export function auditSmartTvStorePackages(
  input: SmartTvStorePackagingInput,
): SmartTvStoreAuditReport {
  const checks: SmartTvStoreCheckItem[] = [];
  const ver = input.expectedVersion.trim();

  // 1. Samsung Tizen (.wgt)
  checks.push({
    id: 'tizen-profile-and-hwkey',
    platform: 'samsung-tizen',
    passed:
      input.tizenConfigXml.includes('tv-samsung') &&
      input.tizenConfigXml.includes('hwkey-event="enable"') &&
      input.tizenConfigXml.includes('http://tizen.org/privilege/tv.inputdevice'),
    detail: 'config.xml khai báo tv-samsung, hwkey-event="enable" & tv.inputdevice',
  });
  checks.push({
    id: 'tizen-version-and-entry',
    platform: 'samsung-tizen',
    passed:
      input.tizenConfigXml.includes(`version="${ver}"`) &&
      input.tizenConfigXml.includes('src="index.html"'),
    detail: `config.xml khớp version=${ver} & entry index.html`,
  });

  // 2. LG webOS (.ipk)
  let webosObj: Record<string, unknown> = {};
  let webosJsonValid = false;
  try {
    webosObj = JSON.parse(input.webosAppInfoJson) as Record<string, unknown>;
    webosJsonValid = true;
  } catch {
    webosJsonValid = false;
  }
  checks.push({
    id: 'webos-manifest-valid',
    platform: 'lg-webos',
    passed:
      webosJsonValid &&
      typeof webosObj.id === 'string' &&
      webosObj.version === ver &&
      webosObj.type === 'web' &&
      webosObj.main === 'index.html',
    detail: `appinfo.json hợp lệ (id, type=web, main=index.html, version=${ver})`,
  });
  checks.push({
    id: 'webos-magic-remote-ready',
    platform: 'lg-webos',
    passed:
      webosJsonValid &&
      webosObj.disableBackHistoryAPI === true &&
      webosObj.resolution === '1920x1080',
    detail: 'appinfo.json bật disableBackHistoryAPI=true & resolution 1920x1080',
  });

  // 3. Apple tvOS (App Store Connect)
  checks.push({
    id: 'tvos-info-plist-secure',
    platform: 'apple-tvos',
    passed:
      input.tvOsInfoPlist.includes(`<string>${ver}</string>`) &&
      !input.tvOsInfoPlist.includes('<key>NSAllowsArbitraryLoads</key>\n    <true/>') &&
      !input.tvOsInfoPlist.includes('<key>NSAllowsArbitraryLoads</key><true/>'),
    detail: `tvOS Info.plist khớp version=${ver} & không bật NSAllowsArbitraryLoads`,
  });
  checks.push({
    id: 'tvos-icloud-kvs-sync',
    platform: 'apple-tvos',
    passed:
      input.tvOsEntitlementsPlist.includes('com.apple.developer.ubiquity-kvstore-identifier') &&
      input.tvOsICloudSyncSwift.includes('NSUbiquitousKeyValueStore') &&
      input.tvOsReceiverSwift.includes('AVPlayer'),
    detail: 'Apple tvOS hỗ trợ iCloud KVS sync & AVPlayer / AirPlay 2 receiver',
  });

  // 4. Hồ sơ pháp lý nộp 3 chợ TV (bao gồm yêu cầu đăng ký kinh doanh của Samsung)
  checks.push({
    id: 'submission-docs-complete',
    platform: 'samsung-tizen',
    passed:
      input.submissionDocMd.includes('Samsung Seller Office') &&
      input.submissionDocMd.includes('LG Seller Lounge') &&
      input.submissionDocMd.includes('App Store Connect') &&
      /kinh doanh|doanh nghiệp|business/i.test(input.submissionDocMd),
    detail: 'Tài liệu nộp duyệt bao phủ đủ 3 chợ TV & lưu ý đăng ký kinh doanh Samsung',
  });

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passed: passedCount === checks.length,
    passedCount,
    total: checks.length,
    checks,
  };
}
