import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import {
  AUDIO_AD_WATCHDOG_MS,
  AudioMuteStateMachine,
  PROTECTED_DOMAINS,
  buildAdFilterDeepLink,
  buildAndroidBlocklist,
  detectAudioAdvertisement,
  evaluateDohBypassProtection,
  extractSharedTargetUrl,
  isDomainInList,
  isKnownDohBypassHost,
  isKnownDohBypassIp,
  parseAdFilterDeepLink,
  parseFilterLines,
} from '../src/index';

const currentDir = dirname(fileURLToPath(import.meta.url));
const sdkPackPath = join(currentDir, '..', 'filters', 'mobile-inapp-sdks.txt');

describe('Phase 20.5 Cross-App Ad Blocking Core', () => {
  test('mobile-inapp-sdks.txt blocks major Ad SDKs & Spotify ad trackers without breaking playback or PROTECTED_DOMAINS', () => {
    const lines = readFileSync(sdkPackPath, 'utf8').split(/\r?\n/);
    const parsed = parseFilterLines(lines);
    const blocked = buildAndroidBlocklist(parsed.network);

    const mustBlock = [
      'googleadservices.com',
      'adservice.google.com',
      'applovin.com',
      'unityads.unity3d.com',
      'ironsrc.com',
      'vungle.com',
      'pangleglobal.com',
      'mintegral.com',
      'chartboost.com',
      'inmobi.com',
      'an.facebook.com',
      'adeventtracker.spotify.com',
      'ads-fa.spotify.com',
      'audio-ads.scdn.co',
    ];
    for (const domain of mustBlock) {
      expect(isDomainInList(domain, blocked)).toBe(true);
    }

    const mustAllow = [
      ...PROTECTED_DOMAINS,
      'spclient.wg.spotify.com',
      'apresolve.spotify.com',
      'audio-ak.spotifycdn.com',
      'm.youtube.com',
    ];
    for (const domain of mustAllow) {
      expect(isDomainInList(domain, blocked)).toBe(false);
    }
  });

  test('dohBypassGuard blocks known DoH bypass hosts/IPs when enabled and respects allowlist & toggle', () => {
    expect(isKnownDohBypassHost('chrome.cloudflare-dns.com')).toBe(true);
    expect(isKnownDohBypassHost('sub.dns.google')).toBe(true);
    expect(isKnownDohBypassHost('vnexpress.net')).toBe(false);
    expect(isKnownDohBypassIp('1.1.1.1')).toBe(true);
    expect(isKnownDohBypassIp('192.168.1.1')).toBe(false);

    expect(evaluateDohBypassProtection('dns.google', true)).toMatchObject({
      isDohBypassTarget: true,
      shouldBlock: true,
      reason: 'DOH_BYPASS_HOST',
    });
    expect(evaluateDohBypassProtection('8.8.8.8', true)).toMatchObject({
      isDohBypassTarget: true,
      shouldBlock: true,
      reason: 'DOH_BYPASS_IP',
    });
    expect(evaluateDohBypassProtection('dns.google', false)).toMatchObject({
      isDohBypassTarget: true,
      shouldBlock: false,
      reason: 'GUARD_DISABLED',
    });
    expect(evaluateDohBypassProtection('dns.google', true, ['dns.google'])).toMatchObject({
      shouldBlock: false,
      reason: 'USER_ALLOWLIST',
    });
    expect(evaluateDohBypassProtection('vietcombank.com.vn', true)).toMatchObject({
      shouldBlock: false,
      reason: 'PROTECTED_DOMAIN',
    });
  });

  test('sharedUrlParser extracts & normalizes YouTube URLs, handles deep links, and rejects unsafe schemes', () => {
    const sharedText = 'Xem video hay lắm nè https://youtu.be/dQw4w9WgXcQ?si=tracking123&t=42!';
    const parsed = extractSharedTargetUrl(sharedText);
    expect(parsed.isSupported).toBe(true);
    expect(parsed.isYouTube).toBe(true);
    expect(parsed.host).toBe('m.youtube.com');
    expect(parsed.targetUrl).toBe('https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=42');

    const wwwYt = extractSharedTargetUrl('https://www.youtube.com/watch?v=abc123XYZ&si=dropme');
    expect(wwwYt.isSupported).toBe(true);
    expect(wwwYt.targetUrl).toBe('https://m.youtube.com/watch?v=abc123XYZ');

    const deepLink = buildAdFilterDeepLink('https://vnexpress.net/tin-tuc');
    expect(deepLink).toBe('adfilter://open?url=https%3A%2F%2Fvnexpress.net%2Ftin-tuc');
    const roundTrip = parseAdFilterDeepLink(deepLink ?? '');
    expect(roundTrip.isSupported).toBe(true);
    expect(roundTrip.targetUrl).toBe('https://vnexpress.net/tin-tuc');

    expect(extractSharedTargetUrl('javascript:alert(1)').isSupported).toBe(false);
    expect(extractSharedTargetUrl('file:///etc/passwd').isSupported).toBe(false);
    expect(extractSharedTargetUrl('Không có đường dẫn nào').isSupported).toBe(false);
  });

  test('audioAdDetector detects multi-signal audio ads and exempts long podcasts', () => {
    const flagAd = detectAudioAdvertisement({
      packageName: 'com.spotify.music',
      title: 'Ưu đãi cuối tuần',
      artist: 'Brand X',
      isAdvertisementFlag: true,
      durationMs: 25_000,
    });
    expect(flagAd.isAdvertisement).toBe(true);
    expect(flagAd.confidence).toBe('high');
    expect(flagAd.signals).toContain('METADATA_KEY_ADVERTISEMENT');

    const uriAd = detectAudioAdvertisement({
      packageName: 'com.spotify.music',
      title: 'Promo',
      mediaUri: 'spotify:ad:xyz123',
    });
    expect(uriAd.isAdvertisement).toBe(true);
    expect(uriAd.signals).toContain('SPOTIFY_AD_URI');

    const viTitleAd = detectAudioAdvertisement({
      packageName: 'com.spotify.music',
      title: 'Quảng cáo',
      artist: 'Spotify',
      durationMs: 30_000,
    });
    expect(viTitleAd.isAdvertisement).toBe(true);
    expect(viTitleAd.confidence).toBe('medium');

    const podcast = detectAudioAdvertisement({
      packageName: 'com.spotify.music',
      title: 'Quảng cáo và tiếp thị số - Tập 12',
      artist: 'Spotify Studios',
      durationMs: 1_500_000,
    });
    expect(podcast.isAdvertisement).toBe(false);
    expect(podcast.exemptReason).toBe('PODCAST_DURATION_EXEMPT');

    const otherApp = detectAudioAdvertisement({
      packageName: 'com.example.phone',
      title: 'Advertisement',
    });
    expect(otherApp.isAdvertisement).toBe(false);
    expect(otherApp.exemptReason).toBe('PACKAGE_NOT_MONITORED');
  });

  test('AudioMuteStateMachine mutes ads, restores on next song, respects manual unmute, and triggers 45s watchdog', () => {
    const sm = new AudioMuteStateMachine();

    const adAction = sm.evaluate(
      {
        packageName: 'com.spotify.music',
        title: 'Advertisement',
        artist: 'Spotify',
        durationMs: 25_000,
      },
      11,
      1_000,
    );
    expect(adAction.action).toBe('MUTE');
    expect(adAction.targetVolume).toBe(0);
    expect(sm.getSnapshot().adsMutedCount).toBe(1);

    const songAction = sm.evaluate(
      {
        packageName: 'com.spotify.music',
        title: 'Nơi Này Có Anh',
        artist: 'Sơn Tùng M-TP',
        durationMs: 260_000,
      },
      0,
      26_000,
    );
    expect(songAction.action).toBe('RESTORE');
    expect(songAction.targetVolume).toBe(11);

    // Watchdog 45 giây
    sm.evaluate(
      { packageName: 'com.spotify.music', title: 'Promo', mediaId: 'spotify:ad:1' },
      9,
      50_000,
    );
    expect(sm.checkWatchdog(50_000 + AUDIO_AD_WATCHDOG_MS - 1).action).toBe('NONE');
    const watchdogRestore = sm.checkWatchdog(50_000 + AUDIO_AD_WATCHDOG_MS);
    expect(watchdogRestore.action).toBe('RESTORE');
    expect(watchdogRestore.targetVolume).toBe(9);
    expect(watchdogRestore.reason).toBe('WATCHDOG_TIMEOUT_45S');

    // Người dùng tự tăng âm lượng -> tôn trọng, không ép mute lại
    sm.evaluate(
      { packageName: 'com.spotify.music', title: 'Promo', mediaId: 'spotify:ad:2' },
      8,
      120_000,
    );
    expect(sm.notifyUserVolumeChanged(6).reason).toBe('USER_MANUAL_UNMUTE');
    const repeatEval = sm.evaluate(
      { packageName: 'com.spotify.music', title: 'Promo', mediaId: 'spotify:ad:2' },
      6,
      121_000,
    );
    expect(repeatEval.action).toBe('NONE');
    expect(repeatEval.reason).toBe('USER_VOLUME_OVERRIDE_RESPECTED');
  });
});
