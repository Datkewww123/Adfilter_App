import { describe, expect, it } from 'vitest';
import {
  AD_PLAYER_FIELDS,
  GOLDEN_PAGES,
  SelectorTelemetryCollector,
  YOUTUBE_SAFE_COSMETIC_SELECTORS,
  analyzeBrowserReleaseNote,
  diffDomAndJsonStructure,
  evaluateGoldenHealth,
  evaluateWatcherAlert,
  type GoldenPageObservation,
} from '../src/index';

function buildAllHealthyObservations(): GoldenPageObservation[] {
  return GOLDEN_PAGES.map((page) => ({
    pageId: page.id,
    host: page.host,
    userAgent: 'androidChrome',
    totalAdsDetected: 10,
    adsLeaked: 0,
    matchedSelectorsCount: page.expectedAdSelectors.length,
    totalActiveSelectorsCount: page.expectedAdSelectors.length,
    skipLatencyMs: 120,
    protectedElementHidden: false,
  }));
}

describe('Watcher Alert Thresholds & Simulated YouTube Class Rename', () => {
  it('stays ok with shouldOpenIssue=false when all 33 golden pages and diffs are clean', () => {
    const healthSummary = evaluateGoldenHealth(buildAllHealthyObservations());
    const cleanDiff = diffDomAndJsonStructure(
      {
        host: 'm.youtube.com',
        capturedAt: '2026-12-07T00:00:00Z',
        adClasses: YOUTUBE_SAFE_COSMETIC_SELECTORS,
        playerResponseKeys: AD_PLAYER_FIELDS,
        ytcfgKeys: ['INNERTUBE_API_KEY'],
      },
      {
        host: 'm.youtube.com',
        capturedAt: '2026-12-08T00:00:00Z',
        adClasses: YOUTUBE_SAFE_COSMETIC_SELECTORS,
        playerResponseKeys: AD_PLAYER_FIELDS,
        ytcfgKeys: ['INNERTUBE_API_KEY'],
      },
    );

    const decision = evaluateWatcherAlert({
      healthSummary,
      structureDiffs: [cleanDiff],
      releaseSignals: [
        analyzeBrowserReleaseNote('chrome_beta', '132.0', '2026-12-08', 'Minor graphics fix.'),
      ],
      deadSelectors: [],
      detectedAt: '2026-12-08T02:00:00Z',
    });

    expect(decision.severity).toBe('ok');
    expect(decision.shouldOpenIssue).toBe(false);
    expect(decision.reasons).toEqual([]);
  });

  it('triggers critical alert and prepares Vietnamese Issue when simulating "YouTube đổi class"', () => {
    const observations = buildAllHealthyObservations();
    // Giả lập tụt selector hit-rate trên YouTube Mobile Watch xuống 0.40 + quảng cáo lọt + quá độ trễ
    observations[0] = {
      ...observations[0]!,
      totalAdsDetected: 10,
      adsLeaked: 5,
      matchedSelectorsCount: 4,
      totalActiveSelectorsCount: 10,
      skipLatencyMs: 650,
    };
    const healthSummary = evaluateGoldenHealth(observations);

    const ytDiff = diffDomAndJsonStructure(
      {
        host: 'm.youtube.com',
        capturedAt: '2026-12-07T00:00:00Z',
        adClasses: ['.ytp-ad-overlay-container', 'ytm-promoted-sparkles-web-renderer', '#masthead-ad'],
        playerResponseKeys: ['adPlacements', 'playerAds', 'videoDetails'],
        ytcfgKeys: ['INNERTUBE_API_KEY'],
      },
      {
        host: 'm.youtube.com',
        capturedAt: '2026-12-08T02:00:00Z',
        adClasses: ['#masthead-ad', '.ytp-promo-v2'],
        playerResponseKeys: ['adSlotsV2', 'playerAds', 'videoDetails'],
        ytcfgKeys: ['INNERTUBE_API_KEY'],
      },
    );

    const telemetry = new SelectorTelemetryCollector();
    for (let i = 0; i < 6; i++) {
      telemetry.record(
        {
          rawHostOrUrl: 'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
          selector: '.ytp-ad-overlay-container',
          hit: false,
          skipLatencyMs: 650,
          platform: 'android',
        },
        true,
      );
    }

    const decision = evaluateWatcherAlert({
      healthSummary,
      structureDiffs: [ytDiff],
      releaseSignals: [
        analyzeBrowserReleaseNote(
          'android_webview_beta',
          '132.0',
          '2026-12-08T02:00:00Z',
          'Android WebView Beta timing shift affecting ytInitialPlayerResponse.',
        ),
      ],
      deadSelectors: telemetry.findDeadSelectors(5, 0.2),
      detectedAt: '2026-12-08T02:00:00Z',
    });

    expect(decision.shouldOpenIssue).toBe(true);
    expect(decision.severity).toBe('critical');
    expect(decision.labels).toContain('watcher-alert');
    expect(decision.issueBodyMarkdown).toContain('.ytp-ad-overlay-container');
    expect(decision.issueBodyMarkdown).toContain('ytm-promoted-sparkles-web-renderer');
    expect(decision.issueBodyMarkdown).toContain('adPlacements');
    expect(decision.issueBodyMarkdown).toContain('adSlotsV2');
  });
});
