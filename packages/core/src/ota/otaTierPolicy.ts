export type OtaUpdateTier =
  | 'tier1_rule_pack_json'
  | 'tier2_signed_webview_script'
  | 'tier3_native_store_only';

export interface OtaArtifactDescriptor {
  fileName: string;
  mimeType: string;
  tier?: OtaUpdateTier;
  signedEd25519: boolean;
  sandboxedWebViewOnly: boolean;
  targetPlatform: 'android' | 'ios' | 'both';
  containsDynamicEvalOrRemoteLoader?: boolean;
}

export interface OtaStoreComplianceResult {
  tier: OtaUpdateTier;
  allowedViaOta: boolean;
  requiredChannel: 'OTA' | 'APP_STORE_OR_PLAY_STORE';
  violations: string[];
  policyReferences: string[];
}

const NATIVE_STORE_ONLY_EXTENSIONS = [
  '.dex',
  '.so',
  '.apk',
  '.aab',
  '.jar',
  '.dylib',
  '.framework',
  '.swift',
  '.kt',
  '.kts',
  '.class',
  '.wasm',
  '.ipa',
  '.exe',
] as const;

const WEBVIEW_SCRIPT_EXTENSIONS = ['.js', '.mjs'] as const;
const RULE_DATA_EXTENSIONS = ['.json', '.txt'] as const;

const POLICY_REFS = [
  'Apple App Store Review Guideline 2.5.2 (No executable code download outside WKWebView/JavaScriptCore sandbox)',
  'Google Play Malicious Behavior / Device and Network Abuse Policy',
];

/**
 * Phân loại hiện vật cập nhật theo 3 tầng (Phase 13 T2):
 * - Tier 1: Dữ liệu luật lọc tĩnh (.json / .txt)
 * - Tier 2: Script inject chạy trong WebView / Safari Web Extension sandbox (.js / .mjs)
 * - Tier 3: Mã native / nhị phân / thực thi (.dex, .so, .apk, .dylib, .swift, .kt...) -> CHỈ qua Store
 */
export function classifyOtaArtifact(
  fileName: string,
  mimeType: string = '',
): OtaUpdateTier {
  const cleanName = fileName.trim().toLowerCase().split('?')[0] ?? '';
  const cleanMime = mimeType.trim().toLowerCase();

  if (NATIVE_STORE_ONLY_EXTENSIONS.some((ext) => cleanName.endsWith(ext))) {
    return 'tier3_native_store_only';
  }

  if (
    cleanMime.includes('java-archive') ||
    cleanMime.includes('android.package-archive') ||
    cleanMime.includes('octet-stream') ||
    cleanMime.includes('wasm') ||
    cleanMime.includes('mach-binary')
  ) {
    return 'tier3_native_store_only';
  }

  if (
    WEBVIEW_SCRIPT_EXTENSIONS.some((ext) => cleanName.endsWith(ext)) ||
    cleanMime.includes('javascript')
  ) {
    return 'tier2_signed_webview_script';
  }

  if (
    RULE_DATA_EXTENSIONS.some((ext) => cleanName.endsWith(ext)) ||
    cleanMime.includes('application/json') ||
    cleanMime.startsWith('text/plain')
  ) {
    return 'tier1_rule_pack_json';
  }

  return 'tier3_native_store_only';
}

/**
 * Kiểm định một gói/hiện vật cập nhật trước khi phát hành OTA để bảo đảm tuân thủ
 * chính sách Google Play & Apple App Store Guideline 2.5.2 (Quy tắc 8).
 */
export function validateOtaStoreCompliance(
  artifact: OtaArtifactDescriptor,
): OtaStoreComplianceResult {
  const classified = classifyOtaArtifact(artifact.fileName, artifact.mimeType);
  let effectiveTier: OtaUpdateTier = artifact.tier ?? classified;

  // Không cho phép hạ cấp từ tier3 hoặc gán nhầm tier1 cho file JavaScript thực thi
  if (classified === 'tier3_native_store_only') {
    effectiveTier = 'tier3_native_store_only';
  } else if (
    classified === 'tier2_signed_webview_script' &&
    effectiveTier === 'tier1_rule_pack_json'
  ) {
    effectiveTier = 'tier2_signed_webview_script';
  }

  const violations: string[] = [];

  if (effectiveTier === 'tier3_native_store_only') {
    violations.push(
      `Cam phat hanh "${artifact.fileName}" qua OTA vi thuoc Tier 3 (ma native/nhi phan) — bat buoc nop qua Google Play / App Store.`,
    );
    return {
      tier: effectiveTier,
      allowedViaOta: false,
      requiredChannel: 'APP_STORE_OR_PLAY_STORE',
      violations,
      policyReferences: [...POLICY_REFS],
    };
  }

  if (effectiveTier === 'tier2_signed_webview_script') {
    if (!artifact.signedEd25519) {
      violations.push(
        `Tier 2 script "${artifact.fileName}" bat buoc phai duoc ky so Ed25519 hop le.`,
      );
    }
    if (!artifact.sandboxedWebViewOnly) {
      violations.push(
        `Tier 2 script "${artifact.fileName}" chi duoc phep chay ben trong sandbox WebView/Safari (Apple 2.5.2).`,
      );
    }
    if (artifact.containsDynamicEvalOrRemoteLoader) {
      violations.push(
        `Tier 2 script "${artifact.fileName}" bi cam su dung dynamic eval() hoac tai them ma thuc thi tu xa.`,
      );
    }
  } else if (!artifact.signedEd25519) {
    violations.push(
      `Tier 1 rule pack "${artifact.fileName}" bat buoc co chu ky Ed25519 + SHA-256 truoc khi nap OTA.`,
    );
  }

  return {
    tier: effectiveTier,
    allowedViaOta: violations.length === 0,
    requiredChannel: violations.length === 0 ? 'OTA' : 'APP_STORE_OR_PLAY_STORE',
    violations,
    policyReferences: [...POLICY_REFS],
  };
}
