import { describe, expect, it } from 'vitest';
import {
  analyzeBrowserReleaseNote,
  diffDomAndJsonStructure,
  type DomAndJsonSnapshot,
} from '../src/index';

describe('Browser Release & DOM/JSON Structure Change Detector', () => {
  it('classifies Chrome/WebView/Safari release notes by risk keywords', () => {
    const highSignal = analyzeBrowserReleaseNote(
      'android_webview_beta',
      '132.0.6834.12',
      '2026-12-08T02:00:00Z',
      'Updated Android WebView documentStart timing affecting ytInitialPlayerResponse and declarativeNetRequest filters.',
    );
    expect(highSignal.impactLevel).toBe('high');
    expect(highSignal.riskKeywordsMatched).toContain('WebView');
    expect(highSignal.riskKeywordsMatched).toContain('ytInitialPlayerResponse');
    expect(highSignal.riskKeywordsMatched).toContain('declarativeNetRequest');

    const safariSignal = analyzeBrowserReleaseNote(
      'ios_safari_beta',
      '18.3',
      '2026-12-08T02:00:00Z',
      'Refined ContentBlocker compiler limits for WKContentRuleList.',
    );
    expect(safariSignal.impactLevel).toBe('high');
    expect(safariSignal.riskKeywordsMatched).toContain('ContentBlocker');

    const lowSignal = analyzeBrowserReleaseNote(
      'chrome_beta',
      '132.1',
      '2026-12-08T02:00:00Z',
      'Updated default CSP reporting header behavior.',
    );
    expect(lowSignal.impactLevel).toBe('low');
    expect(lowSignal.riskKeywordsMatched).toEqual(['CSP']);

    const noneSignal = analyzeBrowserReleaseNote(
      'chrome_canary',
      '134.0',
      '2026-12-08T02:00:00Z',
      'Minor DevTools color contrast UI tweak.',
    );
    expect(noneSignal.impactLevel).toBe('none');
    expect(noneSignal.riskKeywordsMatched).toEqual([]);
  });

  it('detects none, warning, and critical DOM/ytInitialPlayerResponse structure diffs', () => {
    const baseline: DomAndJsonSnapshot = {
      host: 'm.youtube.com',
      capturedAt: '2026-12-07T00:00:00Z',
      adClasses: [
        '.ytp-ad-overlay-container',
        'ytm-promoted-sparkles-web-renderer',
        '#masthead-ad',
        'ytd-ad-slot-renderer',
      ],
      playerResponseKeys: ['adPlacements', 'playerAds', 'videoDetails'],
      ytcfgKeys: ['INNERTUBE_API_KEY', 'EXPERIMENT_FLAGS'],
    };

    const unchanged = diffDomAndJsonStructure(baseline, {
      ...baseline,
      capturedAt: '2026-12-08T00:00:00Z',
    });
    expect(unchanged.severity).toBe('none');

    const mildWarning = diffDomAndJsonStructure(baseline, {
      ...baseline,
      capturedAt: '2026-12-08T00:00:00Z',
      ytcfgKeys: ['INNERTUBE_API_KEY', 'EXPERIMENT_FLAGS', 'NEW_MINOR_FLAG'],
    });
    expect(mildWarning.severity).toBe('warning');
    expect(mildWarning.addedYtcfgKeys).toEqual(['NEW_MINOR_FLAG']);

    const criticalRename = diffDomAndJsonStructure(baseline, {
      host: 'm.youtube.com',
      capturedAt: '2026-12-08T01:00:00Z',
      adClasses: ['#masthead-ad', 'ytd-ad-slot-renderer', '.ytp-promo-v2'],
      playerResponseKeys: ['adSlotsV2', 'playerAds', 'videoDetails'],
      ytcfgKeys: ['INNERTUBE_API_KEY', 'EXPERIMENT_FLAGS'],
    });
    expect(criticalRename.severity).toBe('critical');
    expect(criticalRename.removedAdClasses).toContain('.ytp-ad-overlay-container');
    expect(criticalRename.removedAdClasses).toContain('ytm-promoted-sparkles-web-renderer');
    expect(criticalRename.removedPlayerKeys).toContain('adPlacements');
    expect(criticalRename.addedPlayerKeys).toContain('adSlotsV2');
  });
});
