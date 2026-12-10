import {
  type Ed25519VerifyFn,
  INITIAL_RULES_VERSION,
  IOS_APP_GROUP_ID,
  IOS_MAX_RULES_PER_BLOCKER,
  IOS_PROJECT_TARGETS,
  type IosBlockerCategory,
  type RulePackApplyResult,
  RulePackRollbackManager,
  type SignedRulePackEnvelope,
} from '@adfilter/core';
import { NativeModules, Platform } from 'react-native';

export { IOS_APP_GROUP_ID, IOS_MAX_RULES_PER_BLOCKER };

export interface IosContentBlockerStatus {
  category: IosBlockerCategory;
  name: string;
  bundleId: string;
  enabled: boolean;
  ruleCount: number;
  error?: string;
}

export interface IosReloadReport {
  reloadedCount: number;
  totalBlockers: number;
  loadTimeMs: number;
  errors: string[];
}

interface NativeAdIosBlockerSpec {
  getBlockerStates(): Promise<
    Array<{
      category: IosBlockerCategory;
      bundleId: string;
      enabled: boolean;
      ruleCount: number;
      error?: string;
    }>
  >;
  reloadAllBlockers(): Promise<IosReloadReport>;
  scheduleBackgroundRuleRefresh(): Promise<{ scheduled: boolean; taskId: string }>;
}

const nativeIosBlocker = (NativeModules as { AdIosBlockerModule?: NativeAdIosBlockerSpec })
  .AdIosBlockerModule;

const CATEGORY_META: Record<IosBlockerCategory, { label: string; defaultRules: number }> = {
  general: { label: 'General Ads (EasyList)', defaultRules: 33 },
  adnetworks: { label: 'Ad Networks (DoubleClick/Taboola)', defaultRules: 22 },
  trackers: { label: 'Trackers & Analytics', defaultRules: 0 },
  vietnam: { label: 'Vietnam Filters (ABPVN)', defaultRules: 2 },
};

let fallbackStates: IosContentBlockerStatus[] = createDefaultFallbackStates();
let iosPackRollbackManager = new RulePackRollbackManager(INITIAL_RULES_VERSION);

function createDefaultFallbackStates(): IosContentBlockerStatus[] {
  return IOS_PROJECT_TARGETS.filter((t) => t.kind === 'content_blocker' && t.category).map(
    (target) => {
      const cat = target.category as IosBlockerCategory;
      return {
        category: cat,
        name: CATEGORY_META[cat].label,
        bundleId: target.bundleId,
        enabled: true,
        ruleCount: CATEGORY_META[cat].defaultRules,
      };
    },
  );
}

export function resetFallbackIosBlockerForTests(): void {
  fallbackStates = createDefaultFallbackStates();
  iosPackRollbackManager = new RulePackRollbackManager(INITIAL_RULES_VERSION);
}

export function getIosActiveRulesVersion(): string {
  return iosPackRollbackManager.getState().activeVersion;
}

/**
 * Xác minh chữ ký Ed25519 + giới hạn <= 150.000 luật cho cả 4 gói Safari Content Blocker iOS.
 * Tự động quay lui về các gói trước đó nếu phát hiện sai chữ ký, hash hoặc vượt ngưỡng Apple.
 */
export async function applySignedIosRulePack(
  envelope: SignedRulePackEnvelope,
  canonicalPayload: string,
  publicKeyPem: string,
  verifier: Ed25519VerifyFn,
  nowMs?: number,
): Promise<RulePackApplyResult> {
  const result = iosPackRollbackManager.applySignedPack(
    envelope,
    canonicalPayload,
    publicKeyPem,
    verifier,
    nowMs,
  );
  if (result.applied) {
    fallbackStates = fallbackStates.map((item) => ({
      ...item,
      ruleCount: envelope.iosPackCounts[item.category] ?? item.ruleCount,
    }));
  }
  return result;
}

export async function getIosContentBlockerStates(): Promise<IosContentBlockerStatus[]> {
  if (Platform.OS === 'ios' && nativeIosBlocker) {
    const raw = await nativeIosBlocker.getBlockerStates();
    return raw.map((item) => ({
      category: item.category,
      name: CATEGORY_META[item.category]?.label ?? item.category,
      bundleId: item.bundleId,
      enabled: Boolean(item.enabled),
      ruleCount: item.ruleCount,
      error: item.error,
    }));
  }
  return fallbackStates.map((s) => ({ ...s }));
}

export async function reloadIosContentBlockers(): Promise<IosReloadReport> {
  if (Platform.OS === 'ios' && nativeIosBlocker) {
    return nativeIosBlocker.reloadAllBlockers();
  }
  return {
    reloadedCount: fallbackStates.length,
    totalBlockers: fallbackStates.length,
    loadTimeMs: 42,
    errors: [],
  };
}

export async function scheduleIosBackgroundRuleRefresh(): Promise<{
  scheduled: boolean;
  taskId: string;
}> {
  if (Platform.OS === 'ios' && nativeIosBlocker) {
    return nativeIosBlocker.scheduleBackgroundRuleRefresh();
  }
  return {
    scheduled: true,
    taskId: 'com.adfilter.mobile.rules-refresh',
  };
}
