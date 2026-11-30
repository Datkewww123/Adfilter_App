import { describe, expect, it } from 'vitest';
import {
  buildCosmeticStylesheet,
  isSafeCosmeticSelector,
  resolveCosmeticSelectorsForHost,
  sanitizeYouTubePayload,
} from '../src/cosmeticEngine';

describe('cosmeticEngine & YouTube payload defuser', () => {
  it('blocks forbidden and unsafe CSS selectors per Rule 7', () => {
    expect(isSafeCosmeticSelector('#movie_player')).toBe(false);
    expect(isSafeCosmeticSelector('VIDEO')).toBe(false);
    expect(isSafeCosmeticSelector('body')).toBe(false);
    expect(isSafeCosmeticSelector('html')).toBe(false);
    expect(isSafeCosmeticSelector('.ad-banner { background: red }')).toBe(false);
    expect(isSafeCosmeticSelector('.ad-banner')).toBe(true);
    expect(isSafeCosmeticSelector('[data-ad-slot]')).toBe(true);
  });

  it('returns zero selectors for protected banking domains and user whitelisted hosts', () => {
    expect(resolveCosmeticSelectorsForHost('vcbdigibank.vietcombank.com.vn')).toEqual([]);
    expect(resolveCosmeticSelectorsForHost('accounts.google.com')).toEqual([]);
    expect(
      resolveCosmeticSelectorsForHost('vnexpress.net', undefined, [], ['vnexpress.net']),
    ).toEqual([]);
  });

  it('resolves domain-specific and safe YouTube selectors and builds stylesheet', () => {
    const vnSelectors = resolveCosmeticSelectorsForHost('vnexpress.net');
    expect(vnSelectors).toContain('.ad-banner');
    expect(vnSelectors).toContain('.box-quang-cao');
    expect(vnSelectors).not.toContain('.dantri-ad-box');

    const ytSelectors = resolveCosmeticSelectorsForHost('m.youtube.com', undefined, [
      '#movie_player',
      '.custom-yt-promo',
    ]);
    expect(ytSelectors).toContain('ytm-promoted-sparkles-web-renderer');
    expect(ytSelectors).toContain('.custom-yt-promo');
    expect(ytSelectors).not.toContain('#movie_player');

    const css = buildCosmeticStylesheet(['.ad-banner', '#movie_player']);
    expect(css).toContain('.ad-banner');
    expect(css).toContain('display: none !important;');
    expect(css).not.toContain('#movie_player');
  });

  it('sanitizes YouTube initial player response ad fields while preserving videoDetails', () => {
    const rawPayload = {
      videoDetails: { videoId: 'abc123xyz', title: 'Test Video' },
      adPlacements: [{ id: 'preroll-1' }],
      playerAds: [{ type: 'instream' }],
      adSlots: [{ slotId: 'slot-1' }],
      streamingData: { hlsManifestUrl: 'https://manifest.googlevideo.com/api/manifest' },
    };

    const cleaned = sanitizeYouTubePayload(rawPayload);
    expect(cleaned.videoDetails).toEqual({ videoId: 'abc123xyz', title: 'Test Video' });
    expect(cleaned.streamingData).toBeDefined();
    expect('adPlacements' in cleaned).toBe(false);
    expect('playerAds' in cleaned).toBe(false);
    expect('adSlots' in cleaned).toBe(false);
  });
});
