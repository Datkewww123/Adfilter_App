import { describe, expect, test } from 'vitest';
import {
  TV_LOW_RAM_BUDGET,
  TV_YOUTUBE_URL,
  auditAndroidTvManifest,
  createTvVirtualCursor,
  evaluateTvMemoryPressure,
  isTvVideoPlaybackUrl,
  moveTvVirtualCursor,
  resolveNextTvFocus,
  runTvLowRamBenchmark,
  type TvFocusNode,
} from '../src/index';

describe('Phase 21 Android TV / Fire TV Core', () => {
  test('resolveNextTvFocus moves accurately across 10-foot grid and respects disabled/boundary nodes', () => {
    const nodes: TvFocusNode[] = [
      { id: 'shield', row: 0, col: 0 },
      { id: 'browser', row: 0, col: 1 },
      { id: 'trim', row: 1, col: 0 },
      { id: 'cross-app', row: 1, col: 1, disabled: true },
      { id: 'exit', row: 2, col: 0 },
    ];

    expect(resolveNextTvFocus(nodes, 'shield', 'RIGHT')).toBe('browser');
    expect(resolveNextTvFocus(nodes, 'shield', 'UP')).toBe('shield');
    expect(resolveNextTvFocus(nodes, 'shield', 'DOWN')).toBe('trim');
    expect(resolveNextTvFocus(nodes, 'trim', 'DOWN')).toBe('exit');
    expect(resolveNextTvFocus(nodes, 'trim', 'RIGHT')).toBe('browser');
    expect(resolveNextTvFocus(nodes, 'browser', 'DOWN')).toBe('trim');
    expect(resolveNextTvFocus(nodes, 'exit', 'LEFT')).toBe('exit');
  });

  test('virtual cursor clamps within viewport and detects TV video playback URLs', () => {
    let cursor = createTvVirtualCursor(200, 120, 60);
    expect(cursor).toMatchObject({ x: 100, y: 60, active: false });
    cursor = moveTvVirtualCursor(cursor, 'LEFT');
    cursor = moveTvVirtualCursor(cursor, 'LEFT');
    expect(cursor.x).toBe(0);
    cursor = moveTvVirtualCursor(cursor, 'RIGHT');
    cursor = moveTvVirtualCursor(cursor, 'DOWN');
    cursor = moveTvVirtualCursor(cursor, 'DOWN');
    expect(cursor.y).toBe(120);

    expect(isTvVideoPlaybackUrl(TV_YOUTUBE_URL)).toBe(true);
    expect(isTvVideoPlaybackUrl('https://m.youtube.com/watch?v=abc')).toBe(true);
    expect(isTvVideoPlaybackUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(true);
    expect(isTvVideoPlaybackUrl('https://vcbdigibank.vietcombank.com.vn')).toBe(false);
    expect(isTvVideoPlaybackUrl('javascript:alert(1)')).toBe(false);
  });

  test('evaluateTvMemoryPressure and runTvLowRamBenchmark protect 1.5GB-2GB TV boxes', () => {
    expect(
      evaluateTvMemoryPressure({
        totalRamMb: 1536,
        usedRamMb: 1180,
        webViewCacheMb: 40,
        trackedDomainsCount: TV_LOW_RAM_BUDGET.maxTrackedDomains + 10,
      }),
    ).toMatchObject({
      level: 'warning',
      shouldTrimWebViewCache: true,
    });

    expect(
      evaluateTvMemoryPressure({
        totalRamMb: 1536,
        usedRamMb: 1400,
        webViewCacheMb: 20,
        trackedDomainsCount: 150,
      }),
    ).toMatchObject({
      level: 'critical',
      shouldTrimWebViewCache: true,
      recommendedMaxTrackedDomains: 120,
    });

    const bench = runTvLowRamBenchmark();
    expect(bench.passed).toBe(true);
    expect(bench.blockedTvAds).toBe(true);
    expect(bench.protectedFalsePositives).toBe(0);
    expect(bench.p95LatencyMs).toBeLessThan(5);
    expect(bench.trackedDomainsWithinCap).toBe(true);
  });

  test('auditAndroidTvManifest passes compliant TV manifest and flags missing Leanback/banner/disallowed perms', () => {
    const validManifest = `
      <manifest>
        <uses-permission android:name="android.permission.BIND_VPN_SERVICE" />
        <uses-feature android:name="android.software.leanback" android:required="false" />
        <uses-feature android:name="android.hardware.touchscreen" android:required="false" />
        <application android:allowBackup="false" android:banner="@drawable/tv_banner">
          <activity android:name=".MainActivity">
            <intent-filter>
              <action android:name="android.intent.action.MAIN" />
              <category android:name="android.intent.category.LEANBACK_LAUNCHER" />
            </intent-filter>
          </activity>
          <service android:name=".vpn.AdVpnService" android:exported="false" />
        </application>
      </manifest>
    `;
    const validBanner = `<vector android:width="320dp" android:height="180dp" />`;

    const ok = auditAndroidTvManifest(validManifest, validBanner);
    expect(ok.total).toBe(6);
    expect(ok.passedCount).toBe(6);
    expect(ok.passed).toBe(true);

    const bad = auditAndroidTvManifest(
      validManifest
        .replace('android.intent.category.LEANBACK_LAUNCHER', 'android.intent.category.LAUNCHER')
        .replace('</manifest>', '<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" /></manifest>'),
      `<vector android:width="100dp" android:height="100dp" />`,
    );
    expect(bad.passed).toBe(false);
    expect(bad.checks.find((c) => c.id === 'tv-leanback-launcher')?.passed).toBe(false);
    expect(bad.checks.find((c) => c.id === 'tv-banner-320x180')?.passed).toBe(false);
    expect(bad.checks.find((c) => c.id === 'tv-no-disallowed-permissions')?.passed).toBe(false);
  });
});
