/**
 * Định nghĩa cấu trúc 4 target & App Group cho nền tảng iOS (chuẩn bị cho Phase 6 & 7).
 * - Tuân thủ giới hạn cứng 150.000 luật / Content Blocker của Apple Safari (WKContentRuleList).
 * - Dùng chung dữ liệu rule pack giữa App chính và các Extension qua App Group `group.com.adfilter`.
 */

export const IOS_APP_GROUP_ID = 'group.com.adfilter';
export const IOS_MAX_RULES_PER_BLOCKER = 150_000;

export type IosTargetKind =
  | 'main_app'
  | 'content_blocker'
  | 'safari_web_extension'
  | 'dns_settings';

export type IosBlockerCategory = 'general' | 'adnetworks' | 'trackers' | 'vietnam';

export interface IosTargetDescriptor {
  kind: IosTargetKind;
  name: string;
  bundleId: string;
  appGroupId: string;
  category?: IosBlockerCategory;
}

export const IOS_PROJECT_TARGETS: readonly IosTargetDescriptor[] = [
  {
    kind: 'main_app',
    name: 'AdFilterMobile',
    bundleId: 'com.adfilter.mobile',
    appGroupId: IOS_APP_GROUP_ID,
  },
  {
    kind: 'content_blocker',
    name: 'AdFilterBlockerGeneral',
    bundleId: 'com.adfilter.mobile.blocker-general',
    appGroupId: IOS_APP_GROUP_ID,
    category: 'general',
  },
  {
    kind: 'content_blocker',
    name: 'AdFilterBlockerAdNetworks',
    bundleId: 'com.adfilter.mobile.blocker-adnetworks',
    appGroupId: IOS_APP_GROUP_ID,
    category: 'adnetworks',
  },
  {
    kind: 'content_blocker',
    name: 'AdFilterBlockerTrackers',
    bundleId: 'com.adfilter.mobile.blocker-trackers',
    appGroupId: IOS_APP_GROUP_ID,
    category: 'trackers',
  },
  {
    kind: 'content_blocker',
    name: 'AdFilterBlockerVietnam',
    bundleId: 'com.adfilter.mobile.blocker-vietnam',
    appGroupId: IOS_APP_GROUP_ID,
    category: 'vietnam',
  },
  {
    kind: 'safari_web_extension',
    name: 'AdFilterSafariExtension',
    bundleId: 'com.adfilter.mobile.safari-ext',
    appGroupId: IOS_APP_GROUP_ID,
  },
  {
    kind: 'dns_settings',
    name: 'AdFilterDnsProvider',
    bundleId: 'com.adfilter.mobile.dns-settings',
    appGroupId: IOS_APP_GROUP_ID,
  },
];

export interface IosBlockerPartition {
  category: IosBlockerCategory;
  bundleId: string;
  fileName: string;
  ruleCount: number;
  withinAppleLimit: boolean;
}

export interface IosPackBuildSummary {
  appGroupId: string;
  totalRules: number;
  allWithinLimit: boolean;
  partitions: IosBlockerPartition[];
}

/**
 * Kiểm tra phân bổ số lượng luật vào 4 Safari Content Blocker (General, AdNetworks, Trackers, Vietnam),
 * đảm bảo không blocker nào vượt quá giới hạn 150.000 luật của Apple.
 */
export function buildIosPackSummary(
  countsByCategory: Record<IosBlockerCategory, number>,
  maxRulesPerBlocker: number = IOS_MAX_RULES_PER_BLOCKER,
): IosPackBuildSummary {
  const categories: IosBlockerCategory[] = ['general', 'adnetworks', 'trackers', 'vietnam'];
  const partitions: IosBlockerPartition[] = categories.map((category) => {
    const target = IOS_PROJECT_TARGETS.find(
      (t) => t.kind === 'content_blocker' && t.category === category,
    );
    const ruleCount = Math.max(0, Math.floor(countsByCategory[category] ?? 0));
    return {
      category,
      bundleId: target?.bundleId ?? `com.adfilter.mobile.blocker-${category}`,
      fileName: `blocker-${category}.json`,
      ruleCount,
      withinAppleLimit: ruleCount <= maxRulesPerBlocker,
    };
  });

  const totalRules = partitions.reduce((sum, p) => sum + p.ruleCount, 0);
  const allWithinLimit = partitions.every((p) => p.withinAppleLimit);

  return {
    appGroupId: IOS_APP_GROUP_ID,
    totalRules,
    allWithinLimit,
    partitions,
  };
}
