import fs from 'node:fs';
import path from 'node:path';
import {
  AD_PLAYER_FIELDS,
  GOLDEN_PAGES,
  MOBILE_USER_AGENTS,
  SelectorTelemetryCollector,
  YOUTUBE_SAFE_COSMETIC_SELECTORS,
  analyzeBrowserReleaseNote,
  diffDomAndJsonStructure,
  evaluateGoldenHealth,
  evaluateWatcherAlert,
  resolveCosmeticSelectorsForHost,
  shouldInterceptWebViewRequest,
  type DomAndJsonSnapshot,
  type GoldenPageObservation,
} from '../src/index';

interface CliOptions {
  simulateYouTubeRename: boolean;
  outputPath?: string;
  failOnAlert: boolean;
}

function parseArgs(argv: readonly string[]): CliOptions {
  let simulateYouTubeRename = false;
  let outputPath: string | undefined;
  let failOnAlert = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--simulate-youtube-rename') {
      simulateYouTubeRename = true;
    } else if (arg === '--fail-on-alert') {
      failOnAlert = true;
    } else if (arg === '--output' && argv[i + 1]) {
      outputPath = argv[i + 1];
      i += 1;
    }
  }

  return { simulateYouTubeRename, outputPath, failOnAlert };
}

function main(): void {
  const options = parseArgs(process.argv.slice(2));
  const nowIso = new Date().toISOString();
  const uaKeys = Object.keys(MOBILE_USER_AGENTS) as Array<keyof typeof MOBILE_USER_AGENTS>;

  const telemetry = new SelectorTelemetryCollector(200);
  const observations: GoldenPageObservation[] = [];

  for (const page of GOLDEN_PAGES) {
    const activeSelectors = resolveCosmeticSelectorsForHost(page.host);
    const activeSet = new Set(activeSelectors);
    const protectedHit = page.protectedSelectors.some((sel) => activeSet.has(sel));

    const blockedRequests = page.expectedAdRequestUrls.filter(
      (reqUrl) => shouldInterceptWebViewRequest(reqUrl, page.host).shouldBlock,
    ).length;

    let matchedSelectors = page.expectedAdSelectors.filter((sel) => activeSet.has(sel)).length;
    let totalDetectedAds =
      page.expectedAdSelectors.length + page.expectedAdRequestUrls.length;
    let leakedAds = Math.max(
      0,
      page.expectedAdRequestUrls.length - blockedRequests,
    );
    let skipLatencyMs = page.region === 'youtube' ? 140 : 110;

    if (options.simulateYouTubeRename && page.id === 'yt-mobile-watch') {
      // Giả lập YouTube đổi tên class & API adPlacements khiến 2 selector cũ bị miss
      matchedSelectors = Math.max(1, matchedSelectors - 5);
      leakedAds += 4;
      totalDetectedAds = Math.max(totalDetectedAds, 10);
      skipLatencyMs = 640;

      for (let i = 0; i < 6; i++) {
        telemetry.record(
          {
            rawHostOrUrl: page.url,
            selector: '.ytp-ad-overlay-container',
            hit: false,
            skipLatencyMs,
            platform: 'android',
          },
          true,
        );
      }
    }

    const ua = page.userAgents[0] ?? uaKeys[0] ?? 'androidChrome';
    observations.push({
      pageId: page.id,
      host: page.host,
      userAgent: ua,
      totalAdsDetected: totalDetectedAds,
      adsLeaked: leakedAds,
      matchedSelectorsCount: matchedSelectors,
      totalActiveSelectorsCount: Math.max(1, page.expectedAdSelectors.length),
      skipLatencyMs,
      protectedElementHidden: protectedHit,
    });
  }

  const healthSummary = evaluateGoldenHealth(observations);

  const baselineYtSnapshot: DomAndJsonSnapshot = {
    host: 'm.youtube.com',
    capturedAt: '2026-12-07T00:00:00Z',
    adClasses: [...YOUTUBE_SAFE_COSMETIC_SELECTORS],
    playerResponseKeys: [...AD_PLAYER_FIELDS, 'videoDetails', 'streamingData'],
    ytcfgKeys: ['INNERTUBE_API_KEY', 'EXPERIMENT_FLAGS'],
  };

  const currentYtSnapshot: DomAndJsonSnapshot = options.simulateYouTubeRename
    ? {
        host: 'm.youtube.com',
        capturedAt: nowIso,
        adClasses: [
          ...YOUTUBE_SAFE_COSMETIC_SELECTORS.filter(
            (c) =>
              c !== '.ytp-ad-overlay-container' &&
              c !== 'ytm-promoted-sparkles-web-renderer',
          ),
          '.ytp-promo-v2',
        ],
        playerResponseKeys: [
          ...AD_PLAYER_FIELDS.filter((k) => k !== 'adPlacements'),
          'adSlotsV2',
          'videoDetails',
          'streamingData',
        ],
        ytcfgKeys: ['INNERTUBE_API_KEY', 'EXPERIMENT_FLAGS'],
      }
    : { ...baselineYtSnapshot, capturedAt: nowIso };

  const ytDiff = diffDomAndJsonStructure(baselineYtSnapshot, currentYtSnapshot);

  const releaseSignals = options.simulateYouTubeRename
    ? [
        analyzeBrowserReleaseNote(
          'android_webview_beta',
          '132.0.6834.12',
          nowIso,
          'Android WebView Beta timing shift on documentStart affecting ytInitialPlayerResponse.',
        ),
      ]
    : [
        analyzeBrowserReleaseNote(
          'chrome_beta',
          '132.0.6834.10',
          nowIso,
          'Routine V8 performance optimization and layout stability updates.',
        ),
      ];

  const deadSelectors = telemetry.findDeadSelectors(5, 0.2);

  const decision = evaluateWatcherAlert({
    healthSummary,
    structureDiffs: [ytDiff],
    releaseSignals,
    deadSelectors,
    detectedAt: nowIso,
  });

  if (options.outputPath) {
    const resolved = path.resolve(process.cwd(), options.outputPath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    fs.writeFileSync(resolved, JSON.stringify({ healthSummary, decision }, null, 2), 'utf8');
  }

  console.log(
    `Canary Watchers -> pages=${healthSummary.totalPages}, healthy=${healthSummary.healthy}, severity=${decision.severity}, shouldOpenIssue=${decision.shouldOpenIssue}, deadSelectors=${deadSelectors.length}`,
  );

  if (options.failOnAlert && decision.shouldOpenIssue) {
    process.exitCode = 1;
  }
}

main();
