import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import {
  buildMobileInjectScript,
  buildSponsorBlockPrivacyUrl,
  CLEAN_MOBILE_USER_AGENTS,
  computeSponsorBlockHashPrefix,
  DEFAULT_SHIELD_PREFERENCES,
  extractYouTubeVideoId,
  findActiveSponsorSegment,
  isProtectedHost,
  parseSponsorBlockResponse,
  PROTECTED_DOMAINS,
} from '../src/index';

const coreRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const monorepoRoot = join(coreRoot, '..', '..');

describe('Phase 22.5 YouTube 0s QC WebView Pro, SponsorBlock & Expanded DNS Blocklist', () => {
  test('Expanded Android blocklist has >= 300 domains and never blocks PROTECTED_DOMAINS or Spotify/YouTube core', () => {
    const blocklistPath = join(
      monorepoRoot,
      'apps',
      'mobile',
      'android',
      'app',
      'src',
      'main',
      'assets',
      'blocklist.txt',
    );
    expect(existsSync(blocklistPath)).toBe(true);
    const lines = readFileSync(blocklistPath, 'utf8')
      .split(/\r?\n/)
      .map((l) => l.trim().toLowerCase())
      .filter((l) => l && !l.startsWith('#'));

    expect(lines.length).toBeGreaterThanOrEqual(300);
    const blockSet = new Set(lines);

    for (const protectedDomain of PROTECTED_DOMAINS) {
      expect(blockSet.has(protectedDomain.toLowerCase())).toBe(false);
    }
    expect(lines.some((d) => isProtectedHost(d))).toBe(false);

    // Miền phát nhạc cốt lõi Spotify & YouTube tuyệt đối không bị chặn
    const mustAllowCoreDomains = [
      'apresolve.spotify.com',
      'spclient.wg.spotify.com',
      'audio-ak-spotify-com.akamaized.net',
      'scdn.co',
      'spotify.com',
      'youtube.com',
      'm.youtube.com',
      'googlevideo.com',
      'accounts.google.com',
    ];
    for (const coreHost of mustAllowCoreDomains) {
      expect(blockSet.has(coreHost)).toBe(false);
    }

    // Phải chặn được tracker phụ của Spotify & Ad SDK lớn
    expect(blockSet.has('adeventtracker.spotify.com')).toBe(true);
    expect(blockSet.has('audio-ads.scdn.co')).toBe(true);
    expect(blockSet.has('doubleclick.net')).toBe(true);
    expect(blockSet.has('admicro.vn')).toBe(true);
    expect(blockSet.has('applovin.com')).toBe(true);
  });

  test('SponsorBlock privacy-preserving hash-prefix extracts IDs, builds 4-hex URL, parses & matches segments', () => {
    expect(extractYouTubeVideoId('https://m.youtube.com/watch?v=dQw4w9WgXcQ&feature=share')).toBe(
      'dQw4w9WgXcQ',
    );
    expect(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://vietcombank.com.vn/watch?v=dQw4w9WgXcQ')).toBeNull();

    const prefix = computeSponsorBlockHashPrefix('dQw4w9WgXcQ');
    expect(prefix).toMatch(/^[0-9a-f]{4}$/);

    const url = buildSponsorBlockPrivacyUrl('dQw4w9WgXcQ');
    expect(url).toContain(`https://sponsor.ajay.app/api/skipSegments/${prefix}?categories=`);
    expect(url).not.toContain('dQw4w9WgXcQ');

    const segments = parseSponsorBlockResponse('dQw4w9WgXcQ', [
      {
        videoID: 'otherVideo1',
        segments: [{ UUID: 'ignore-me', category: 'sponsor', segment: [0, 30] }],
      },
      {
        videoID: 'dQw4w9WgXcQ',
        segments: [
          { UUID: 'seg-2', category: 'selfpromo', segment: [90, 110] },
          { UUID: 'seg-1', category: 'sponsor', segment: [15.5, 42] },
          { UUID: 'bad-seg', category: 'sponsor', segment: [50, 20] },
        ],
      },
    ]);
    expect(segments).toHaveLength(2);
    expect(segments[0]?.uuid).toBe('seg-1');
    expect(findActiveSponsorSegment(20, segments)?.uuid).toBe('seg-1');
    expect(findActiveSponsorSegment(50, segments)).toBeNull();
  });

  test('CLEAN_MOBILE_USER_AGENTS omit ; wv and inject script handles YouTube, BG play, SponsorBlock & protected bypass', () => {
    expect(CLEAN_MOBILE_USER_AGENTS.android).not.toContain('; wv');
    expect(CLEAN_MOBILE_USER_AGENTS.android).toContain('Chrome/');
    expect(CLEAN_MOBILE_USER_AGENTS.ios).toContain('Safari/');

    expect(DEFAULT_SHIELD_PREFERENCES.launchIntoYoutubeMode).toBe(false);
    expect(DEFAULT_SHIELD_PREFERENCES.sponsorBlockEnabled).toBe(false);
    expect(DEFAULT_SHIELD_PREFERENCES.backgroundPlayEnabled).toBe(true);

    const ytScript = buildMobileInjectScript({
      host: 'm.youtube.com',
      enableBackgroundPlayGuard: true,
      enableSponsorBlockBridge: true,
      hideYouTubeOpenAppBanner: true,
    });
    expect(ytScript).toContain('stripYtAdsDeep');
    expect(ytScript).toContain('window.fetch');
    expect(ytScript).toContain('ytInitialPlayerResponse');
    expect(ytScript).toContain('ytm-mealbar-promo-renderer');
    expect(ytScript).toContain('visibilityState');
    expect(ytScript).toContain('__ADFILTER_SET_SPONSOR_SEGMENTS__');

    // Bypass tuyệt đối cho Google Login & Ngân hàng
    expect(buildMobileInjectScript({ host: 'accounts.google.com' })).toContain(
      'injection bypassed',
    );
    expect(buildMobileInjectScript({ host: 'vcbdigibank.vietcombank.com.vn' })).toContain(
      'injection bypassed',
    );
  });
});
