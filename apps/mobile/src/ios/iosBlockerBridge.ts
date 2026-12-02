import {
  IOS_APP_GROUP_ID,
  IOS_MAX_RULES_PER_BLOCKER,
  IOS_PROJECT_TARGETS,
  type IosBlockerCategory,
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
