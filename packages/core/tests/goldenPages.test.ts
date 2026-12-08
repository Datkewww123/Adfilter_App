import { describe, expect, it } from 'vitest';
import {
  DEFAULT_WATCHER_HEALTH_THRESHOLDS,
  GOLDEN_PAGES,
  evaluateGoldenHealth,
  type GoldenPageObservation,
} from '../src/index';

function buildHealthyObservations(): GoldenPageObservation[] {
  return GOLDEN_PAGES.map((page) => ({
    pageId: page.id,
    host: page.host,
    userAgent: page.userAgents[0] ?? 'androidChrome',
    totalAdsDetected: 10,
    adsLeaked: 0,
    matchedSelectorsCount: page.expectedAdSelectors.length,
    totalActiveSelectorsCount: page.expectedAdSelectors.length,
    skipLatencyMs: 120,
    protectedElementHidden: false,
  }));
}

describe('Golden Pages dataset & watcher health evaluation', () => {
  it('contains 33 golden pages (3 YouTube + 15 VN + 15 global) with safe protectedSelectors', () => {
    expect(GOLDEN_PAGES).toHaveLength(33);

    const youtubePages = GOLDEN_PAGES.filter((p) => p.region === 'youtube');
    const vnPages = GOLDEN_PAGES.filter((p) => p.region === 'vn');
    const globalPages = GOLDEN_PAGES.filter((p) => p.region === 'global');

    expect(youtubePages).toHaveLength(3);
    expect(vnPages).toHaveLength(15);
    expect(globalPages).toHaveLength(15);

    const uniqueIds = new Set(GOLDEN_PAGES.map((p) => p.id));
    expect(uniqueIds.size).toBe(33);

    for (const yt of youtubePages) {
      expect(yt.protectedSelectors).toContain('#movie_player');
      expect(yt.protectedSelectors).toContain('video');
    }
  });

  it('evaluates healthy baseline as healthy=true and detects leaks, low hit-rate, high latency or hidden protected DOM', () => {
    const healthySummary = evaluateGoldenHealth(buildHealthyObservations());
    expect(healthySummary.totalPages).toBe(33);
    expect(healthySummary.adLeakRate).toBe(0);
    expect(healthySummary.selectorHitRate).toBe(1);
    expect(healthySummary.healthy).toBe(true);
    expect(healthySummary.brokenProtectedPages).toEqual([]);
    expect(healthySummary.degradedPageIds).toEqual([]);

    // 1. QC lọt + tụt selector hit-rate trên YouTube Watch
    const withLeak = buildHealthyObservations();
    withLeak[0] = {
      ...withLeak[0]!,
      totalAdsDetected: 10,
      adsLeaked: 6,
      matchedSelectorsCount: 2,
      totalActiveSelectorsCount: 9,
      skipLatencyMs: 650,
    };
    const leakSummary = evaluateGoldenHealth(withLeak, DEFAULT_WATCHER_HEALTH_THRESHOLDS);
    expect(leakSummary.healthy).toBe(false);
    expect(leakSummary.degradedPageIds).toContain('yt-mobile-watch');
    expect(leakSummary.maxSkipLatencyMs).toBe(650);

    // 2. Ẩn nhầm phần tử bảo vệ (#movie_player / video)
    const withBrokenPlayer = buildHealthyObservations();
    withBrokenPlayer[1] = {
      ...withBrokenPlayer[1]!,
      protectedElementHidden: true,
    };
    const brokenSummary = evaluateGoldenHealth(withBrokenPlayer);
    expect(brokenSummary.healthy).toBe(false);
    expect(brokenSummary.brokenProtectedPages).toContain('yt-mobile-shorts');
    expect(brokenSummary.degradedPageIds).toContain('yt-mobile-shorts');
  });
});
