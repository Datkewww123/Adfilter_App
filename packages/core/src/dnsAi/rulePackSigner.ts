import { buildAndroidBlocklist, serializeAndroidBlocklist } from '../compile/android';
import {
  type IosPackCategory,
  WK_MAX_RULES,
  type WkRule,
  buildCategorizedIosPacks,
} from '../compile/ios';
import { parseFilterLines } from '../ruleParser';
import {
  type RulePackApplyResult,
  type RulePackManifest,
  computeSha256Hex,
} from '../ruleUpdater';

export interface SignedRulePackEnvelope {
  manifest: RulePackManifest;
  keyId: string;
  algorithm: 'Ed25519';
  androidBlocklistText: string;
  iosPackCounts: Record<IosPackCategory, number>;
}

export type Ed25519VerifyFn = (
  canonicalMessage: string,
  signatureBase64: string,
  publicKeyPem: string,
) => boolean;

export interface CompiledMobileRulePackBundle {
  rulesVersion: string;
  androidDomains: string[];
  androidBlocklistText: string;
  iosPacks: Record<IosPackCategory, WkRule[]>;
  iosPackCounts: Record<IosPackCategory, number>;
  totalIosRules: number;
  withinIosLimit: boolean;
  canonicalPayload: string;
  sha256: string;
}

export function buildCanonicalPackPayload(
  androidBlocklistText: string,
  iosPackCounts: Record<IosPackCategory, number>,
): string {
  return [
    androidBlocklistText.trimEnd(),
    `ios.general=${iosPackCounts.general}`,
    `ios.adnetworks=${iosPackCounts.adnetworks}`,
    `ios.trackers=${iosPackCounts.trackers}`,
    `ios.vietnam=${iosPackCounts.vietnam}`,
  ].join('\n---\n');
}

export function buildManifestSigningMessage(manifest: RulePackManifest): string {
  return [
    'adfilter-rulepack-v1',
    manifest.rulesVersion,
    manifest.etag,
    manifest.publishedAt,
    manifest.expiresAt,
    manifest.sha256,
    String(manifest.androidDomainsCount),
    String(manifest.iosRulesCount),
  ].join('|');
}

/**
 * Biên dịch luật ABP đã kiểm duyệt sang blocklist Android + 4 gói iOS Safari Content Blocker,
 * kiểm tra giới hạn <= 150.000 luật/blocker và tính băm SHA-256 chuẩn hóa.
 */
export function compileCuratedMobileRulePacks(
  abpLines: readonly string[],
  rulesVersion: string,
): CompiledMobileRulePackBundle {
  const parsed = parseFilterLines(abpLines);
  const androidDomains = buildAndroidBlocklist(parsed.network);
  const androidBlocklistText = serializeAndroidBlocklist(androidDomains, rulesVersion);
  const iosPacks = buildCategorizedIosPacks(parsed, WK_MAX_RULES + 1);

  const iosPackCounts: Record<IosPackCategory, number> = {
    general: iosPacks.general.length,
    adnetworks: iosPacks.adnetworks.length,
    trackers: iosPacks.trackers.length,
    vietnam: iosPacks.vietnam.length,
  };

  const totalIosRules =
    iosPackCounts.general +
    iosPackCounts.adnetworks +
    iosPackCounts.trackers +
    iosPackCounts.vietnam;

  const withinIosLimit =
    iosPackCounts.general <= WK_MAX_RULES &&
    iosPackCounts.adnetworks <= WK_MAX_RULES &&
    iosPackCounts.trackers <= WK_MAX_RULES &&
    iosPackCounts.vietnam <= WK_MAX_RULES;

  const canonicalPayload = buildCanonicalPackPayload(androidBlocklistText, iosPackCounts);
  const sha256 = computeSha256Hex(canonicalPayload);

  return {
    rulesVersion,
    androidDomains,
    androidBlocklistText,
    iosPacks,
    iosPackCounts,
    totalIosRules,
    withinIosLimit,
    canonicalPayload,
    sha256,
  };
}

export interface SignedPackVerifyResult {
  valid: boolean;
  reason:
    | 'OK'
    | 'INVALID_MANIFEST'
    | 'EXPIRED_MANIFEST'
    | 'IOS_LIMIT_EXCEEDED'
    | 'HASH_MISMATCH'
    | 'INVALID_SIGNATURE';
}

/**
 * Xác minh toàn vẹn SHA-256, hạn dùng manifest, giới hạn 150.000 luật/blocker iOS
 * và chữ ký số Ed25519 trước khi nạp gói luật lên thiết bị.
 */
export function verifySignedRulePackEnvelope(
  envelope: SignedRulePackEnvelope,
  canonicalPayload: string,
  publicKeyPem: string,
  verifier: Ed25519VerifyFn,
  nowMs: number = Date.now(),
): SignedPackVerifyResult {
  const { manifest, iosPackCounts, algorithm } = envelope;

  if (
    algorithm !== 'Ed25519' ||
    !manifest.rulesVersion.trim() ||
    !/^[a-f0-9]{64}$/i.test(manifest.sha256) ||
    !manifest.signatureEd25519.trim() ||
    !publicKeyPem.trim()
  ) {
    return { valid: false, reason: 'INVALID_MANIFEST' };
  }

  const expiresMs = Date.parse(manifest.expiresAt);
  if (Number.isNaN(expiresMs) || expiresMs <= nowMs) {
    return { valid: false, reason: 'EXPIRED_MANIFEST' };
  }

  const counts = [
    iosPackCounts.general,
    iosPackCounts.adnetworks,
    iosPackCounts.trackers,
    iosPackCounts.vietnam,
  ];
  if (counts.some((count) => count > WK_MAX_RULES || count < 0)) {
    return { valid: false, reason: 'IOS_LIMIT_EXCEEDED' };
  }

  const actualSha = computeSha256Hex(canonicalPayload);
  if (actualSha.toLowerCase() !== manifest.sha256.toLowerCase()) {
    return { valid: false, reason: 'HASH_MISMATCH' };
  }

  const message = buildManifestSigningMessage(manifest);
  let signatureOk = false;
  try {
    signatureOk = verifier(message, manifest.signatureEd25519, publicKeyPem);
  } catch {
    signatureOk = false;
  }

  if (!signatureOk) {
    return { valid: false, reason: 'INVALID_SIGNATURE' };
  }

  return { valid: true, reason: 'OK' };
}

/**
 * Trình quản lý nạp & tự động quay lui (rollback) gói luật đã ký Ed25519 cho Android và iOS.
 */
export class RulePackRollbackManager {
  private activeVersion: string;
  private previousVersion: string;
  private activeEnvelope: SignedRulePackEnvelope | null = null;
  private previousEnvelope: SignedRulePackEnvelope | null = null;

  constructor(initialVersion: string) {
    this.activeVersion = initialVersion;
    this.previousVersion = initialVersion;
  }

  applySignedPack(
    envelope: SignedRulePackEnvelope,
    canonicalPayload: string,
    publicKeyPem: string,
    verifier: Ed25519VerifyFn,
    nowMs: number = Date.now(),
  ): RulePackApplyResult {
    const verifyResult = verifySignedRulePackEnvelope(
      envelope,
      canonicalPayload,
      publicKeyPem,
      verifier,
      nowMs,
    );

    if (!verifyResult.valid) {
      return {
        applied: false,
        activeVersion: this.activeVersion,
        rolledBack: true,
        error: `Tu choi goi luat (${verifyResult.reason}) — giu nguyen phien ban on dinh ${this.activeVersion}.`,
      };
    }

    this.previousEnvelope = this.activeEnvelope;
    this.previousVersion = this.activeVersion;
    this.activeEnvelope = envelope;
    this.activeVersion = envelope.manifest.rulesVersion;

    return {
      applied: true,
      activeVersion: this.activeVersion,
      rolledBack: false,
    };
  }

  forceRollback(): RulePackApplyResult {
    this.activeEnvelope = this.previousEnvelope;
    this.activeVersion = this.previousVersion;
    return {
      applied: false,
      activeVersion: this.activeVersion,
      rolledBack: true,
      error: `Da quay lui thu cong ve goi luat on dinh ${this.activeVersion}.`,
    };
  }

  getState(): {
    activeVersion: string;
    previousVersion: string;
    activeEnvelope: SignedRulePackEnvelope | null;
  } {
    return {
      activeVersion: this.activeVersion,
      previousVersion: this.previousVersion,
      activeEnvelope: this.activeEnvelope,
    };
  }
}
