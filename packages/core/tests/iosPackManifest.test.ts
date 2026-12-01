import { describe, expect, it } from 'vitest';
import {
  IOS_APP_GROUP_ID,
  IOS_MAX_RULES_PER_BLOCKER,
  IOS_PROJECT_TARGETS,
  buildIosPackSummary,
} from '../src/iosPackManifest';

describe('iosPackManifest 4-target architecture & Apple 150k limit', () => {
  it('defines all required iOS targets sharing group.com.adfilter App Group', () => {
    const kinds = new Set(IOS_PROJECT_TARGETS.map((t) => t.kind));
    expect(kinds.has('main_app')).toBe(true);
    expect(kinds.has('content_blocker')).toBe(true);
    expect(kinds.has('safari_web_extension')).toBe(true);
    expect(kinds.has('dns_settings')).toBe(true);
    expect(IOS_PROJECT_TARGETS.every((t) => t.appGroupId === IOS_APP_GROUP_ID)).toBe(true);
  });

  it('validates blocker partition counts against Apple 150,000 rules limit', () => {
    const okSummary = buildIosPackSummary({
      general: 42_000,
      adnetworks: 35_000,
      trackers: 28_000,
      vietnam: 8_500,
    });
    expect(okSummary.allWithinLimit).toBe(true);
    expect(okSummary.totalRules).toBe(113_500);
    expect(okSummary.partitions).toHaveLength(4);

    const overflowSummary = buildIosPackSummary({
      general: IOS_MAX_RULES_PER_BLOCKER + 1,
      adnetworks: 10_000,
      trackers: 5_000,
      vietnam: 2_000,
    });
    expect(overflowSummary.allWithinLimit).toBe(false);
    expect(overflowSummary.partitions[0]?.withinAppleLimit).toBe(false);
  });
});
