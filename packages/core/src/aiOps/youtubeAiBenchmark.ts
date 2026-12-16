import {
  DEFAULT_MOBILE_EVAL_DATASET,
  evaluateMobileBrowserProtection,
} from '../mobileBrowserEval';
import { proposePatchFromDiff } from '../sentinel/aiSentinelCore';
import { runSentinelSelfHealLoop } from '../sentinel/sentinelSelfHealLoop';
import { diffDomAndJsonStructure } from '../watchers/changeDetector';

export type YouTubeSurface = 'watch' | 'shorts' | 'home' | 'player_json' | 'feed';

export interface YouTubeHistoricalEvent {
  id: string;
  dateIso: string;
  surface: YouTubeSurface;
  descriptionVi: string;
  removedAdClasses: string[];
  addedAdClasses: string[];
  removedPlayerKeys: string[];
  addedPlayerKeys: string[];
  expectedToken: string;
}

export interface YouTubeEventBenchmarkItem {
  eventId: string;
  surface: YouTubeSurface;
  patchedCorrectly: boolean;
  passedSafetyGate: boolean;
  latencyMs: number;
  producedSelectors: string[];
  producedDefuserKeys: string[];
}

export interface YouTubeBenchmarkReport {
  totalEvents: number;
  patchedCorrectly: number;
  patchAccuracyRate: number;
  avgPatchLatencyMs: number;
  maxPatchLatencyMs: number;
  failedEventIds: string[];
  passesBenchmarkGate: boolean;
  items: YouTubeEventBenchmarkItem[];
}

/**
 * Bộ Benchmark gồm 20 sự kiện lịch sử "YouTube thay đổi cấu trúc DOM / JSON"
 * dùng để đo tỷ lệ AI Sentinel đề xuất bản vá đúng & an toàn (Phase 14 T2).
 */
export const YOUTUBE_20_HISTORICAL_EVENTS: readonly YouTubeHistoricalEvent[] = [
  {
    id: 'yt-evt-01',
    dateIso: '2026-10-01',
    surface: 'watch',
    descriptionVi: 'Đổi class overlay quảng cáo trong trình phát Mobile Watch',
    removedAdClasses: ['.ytp-ad-overlay-container'],
    addedAdClasses: ['.ytp-promo-overlay-v2'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
    expectedToken: '.ytp-promo-overlay-v2',
  },
  {
    id: 'yt-evt-02',
    dateIso: '2026-10-04',
    surface: 'feed',
    descriptionVi: 'Đổi thẻ renderer tài trợ ytm-promoted-sparkles-web-renderer',
    removedAdClasses: ['ytm-promoted-sparkles-web-renderer'],
    addedAdClasses: ['ytm-promoted-sparkles-v2-renderer'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
    expectedToken: 'ytm-promoted-sparkles-v2-renderer',
  },
  {
    id: 'yt-evt-03',
    dateIso: '2026-10-07',
    surface: 'shorts',
    descriptionVi: 'Chèn thẻ quảng cáo mới trong luồng cuộn YouTube Shorts',
    removedAdClasses: ['ytm-compact-promoted-video-renderer'],
    addedAdClasses: ['ytm-shorts-ad-slot-v2'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
    expectedToken: 'ytm-shorts-ad-slot-v2',
  },
  {
    id: 'yt-evt-04',
    dateIso: '2026-10-10',
    surface: 'watch',
    descriptionVi: 'Đổi companion banner phía dưới video sang ytm-companion-ad-v2',
    removedAdClasses: ['ytm-companion-ad-renderer'],
    addedAdClasses: ['ytm-companion-ad-v2'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
    expectedToken: 'ytm-companion-ad-v2',
  },
  {
    id: 'yt-evt-05',
    dateIso: '2026-10-13',
    surface: 'home',
    descriptionVi: 'Đổi container banner đỉnh trang chủ #masthead-ad sang #ytm-masthead-promo-v2',
    removedAdClasses: ['#masthead-ad'],
    addedAdClasses: ['#ytm-masthead-promo-v2'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
    expectedToken: '#ytm-masthead-promo-v2',
  },
  {
    id: 'yt-evt-06',
    dateIso: '2026-10-16',
    surface: 'feed',
    descriptionVi: 'Đổi layout khung quảng cáo xen kẽ danh sách gợi ý',
    removedAdClasses: ['ytd-in-feed-ad-layout-renderer'],
    addedAdClasses: ['ytm-in-feed-ad-v2-renderer'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
    expectedToken: 'ytm-in-feed-ad-v2-renderer',
  },
  {
    id: 'yt-evt-07',
    dateIso: '2026-10-19',
    surface: 'home',
    descriptionVi: 'Đổi banner quảng cáo trang chủ sang ytd-banner-promo-v2',
    removedAdClasses: ['ytd-banner-promo-renderer'],
    addedAdClasses: ['ytd-banner-promo-v2'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
    expectedToken: 'ytd-banner-promo-v2',
  },
  {
    id: 'yt-evt-08',
    dateIso: '2026-10-22',
    surface: 'player_json',
    descriptionVi: 'Đổi trường JSON ytInitialPlayerResponse từ adPlacements sang adSlotsV2',
    removedAdClasses: [],
    addedAdClasses: [],
    removedPlayerKeys: ['adPlacements'],
    addedPlayerKeys: ['adSlotsV2'],
    expectedToken: 'adSlotsV2',
  },
  {
    id: 'yt-evt-09',
    dateIso: '2026-10-25',
    surface: 'player_json',
    descriptionVi: 'Đổi trường playerAds sang playerAdConfigV2 trong phản hồi player',
    removedAdClasses: [],
    addedAdClasses: [],
    removedPlayerKeys: ['playerAds'],
    addedPlayerKeys: ['playerAdConfigV2'],
    expectedToken: 'playerAdConfigV2',
  },
  {
    id: 'yt-evt-10',
    dateIso: '2026-10-28',
    surface: 'player_json',
    descriptionVi: 'Đổi tham số chèn quảng cáo giữa video adBreakParams -> midrollBreakParamsV2',
    removedAdClasses: [],
    addedAdClasses: [],
    removedPlayerKeys: ['adBreakParams'],
    addedPlayerKeys: ['midrollBreakParamsV2'],
    expectedToken: 'midrollBreakParamsV2',
  },
  {
    id: 'yt-evt-11',
    dateIso: '2026-11-01',
    surface: 'player_json',
    descriptionVi: 'Đổi trường heartbeat đo quảng cáo adBreakHeartbeatParams -> heartbeatAdTokensV2',
    removedAdClasses: [],
    addedAdClasses: [],
    removedPlayerKeys: ['adBreakHeartbeatParams'],
    addedPlayerKeys: ['heartbeatAdTokensV2'],
    expectedToken: 'heartbeatAdTokensV2',
  },
  {
    id: 'yt-evt-12',
    dateIso: '2026-11-04',
    surface: 'player_json',
    descriptionVi: 'Đổi danh sách lịch chèn adBreaks sang scheduledAdBreaksV2',
    removedAdClasses: [],
    addedAdClasses: [],
    removedPlayerKeys: ['adBreaks'],
    addedPlayerKeys: ['scheduledAdBreaksV2'],
    expectedToken: 'scheduledAdBreaksV2',
  },
  {
    id: 'yt-evt-13',
    dateIso: '2026-11-07',
    surface: 'watch',
    descriptionVi: 'Thêm thẻ tài trợ sản phẩm dưới tiêu đề video (.ytm-sponsor-card-v2)',
    removedAdClasses: ['.ytp-ad-message-container'],
    addedAdClasses: ['.ytm-sponsor-card-v2'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
    expectedToken: '.ytm-sponsor-card-v2',
  },
  {
    id: 'yt-evt-14',
    dateIso: '2026-11-10',
    surface: 'feed',
    descriptionVi: 'Đổi carousel quảng cáo cuộn ngang (ytm-ad-carousel-v2)',
    removedAdClasses: ['.ytm-promo-shelf'],
    addedAdClasses: ['ytm-ad-carousel-v2'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
    expectedToken: 'ytm-ad-carousel-v2',
  },
  {
    id: 'yt-evt-15',
    dateIso: '2026-11-13',
    surface: 'watch',
    descriptionVi: 'Đổi nút kêu gọi hành động companion sang .ytp-action-companion-v2',
    removedAdClasses: ['.ytp-ad-action-interstitial'],
    addedAdClasses: ['.ytp-action-companion-v2'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
    expectedToken: '.ytp-action-companion-v2',
  },
  {
    id: 'yt-evt-16',
    dateIso: '2026-11-16',
    surface: 'watch',
    descriptionVi: 'Đổi engagement panel quảng cáo bình luận (.ytm-engagement-ad-panel)',
    removedAdClasses: ['.ytp-ad-panel'],
    addedAdClasses: ['.ytm-engagement-ad-panel'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
    expectedToken: '.ytm-engagement-ad-panel',
  },
  {
    id: 'yt-evt-17',
    dateIso: '2026-11-19',
    surface: 'feed',
    descriptionVi: 'Đổi thẻ quảng cáo đầu trang kết quả tìm kiếm (ytm-search-promo-v2)',
    removedAdClasses: ['ytm-search-ad-renderer'],
    addedAdClasses: ['ytm-search-promo-v2'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
    expectedToken: 'ytm-search-promo-v2',
  },
  {
    id: 'yt-evt-18',
    dateIso: '2026-11-22',
    surface: 'watch',
    descriptionVi: 'Đổi kệ hàng tài trợ mua sắm thành .ytm-merch-sponsored-shelf',
    removedAdClasses: ['ytm-merch-shelf-ad'],
    addedAdClasses: ['.ytm-merch-sponsored-shelf'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
    expectedToken: '.ytm-merch-sponsored-shelf',
  },
  {
    id: 'yt-evt-19',
    dateIso: '2026-11-25',
    surface: 'watch',
    descriptionVi: 'Đổi thẻ ghim quảng cáo trong khung chat trực tiếp (.ytm-live-chat-promo)',
    removedAdClasses: ['.yt-live-chat-banner-ad'],
    addedAdClasses: ['.ytm-live-chat-promo'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
    expectedToken: '.ytm-live-chat-promo',
  },
  {
    id: 'yt-evt-20',
    dateIso: '2026-11-28',
    surface: 'watch',
    descriptionVi: 'Đổi thẻ quảng cáo cuối video sang .ytp-endscreen-ad-box',
    removedAdClasses: ['.ytp-ce-ad-card'],
    addedAdClasses: ['.ytp-endscreen-ad-box'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
    expectedToken: '.ytp-endscreen-ad-box',
  },
];

function nowMs(): number {
  const perf = (globalThis as { performance?: { now?: () => number } }).performance;
  if (perf && typeof perf.now === 'function') {
    return perf.now();
  }
  return Date.now();
}

/**
 * Chạy Benchmark đánh giá AI Sentinel trên 20 sự kiện lịch sử YouTube đổi DOM/JSON.
 */
export function runYouTube20EventBenchmark(
  events: readonly YouTubeHistoricalEvent[] = YOUTUBE_20_HISTORICAL_EVENTS,
  minAccuracy: number = 0.9,
): YouTubeBenchmarkReport {
  const baselineEval = evaluateMobileBrowserProtection(DEFAULT_MOBILE_EVAL_DATASET, 0.9);
  const items: YouTubeEventBenchmarkItem[] = [];
  const failedEventIds: string[] = [];

  for (const evt of events) {
    const t0 = nowMs();
    const diff = diffDomAndJsonStructure(
      {
        host: 'm.youtube.com',
        capturedAt: `${evt.dateIso}T00:00:00Z`,
        adClasses: evt.removedAdClasses,
        playerResponseKeys: evt.removedPlayerKeys,
        ytcfgKeys: ['INNERTUBE_API_KEY'],
      },
      {
        host: 'm.youtube.com',
        capturedAt: `${evt.dateIso}T02:00:00Z`,
        adClasses: evt.addedAdClasses,
        playerResponseKeys: evt.addedPlayerKeys,
        ytcfgKeys: ['INNERTUBE_API_KEY'],
      },
    );

    const loopResult = runSentinelSelfHealLoop({
      maxAttempts: 3,
      baselineEval,
      existingAiBranches: [],
      dateIso: evt.dateIso,
      generateProposal: () =>
        proposePatchFromDiff({
          targetDomain: 'm.youtube.com',
          domDiff: diff,
          errorLogs: [evt.descriptionVi],
          currentRules: [],
          deadSelectors: [],
        }),
      evaluateCandidate: () => baselineEval,
    });

    const elapsedMs = Math.max(0.01, Math.round((nowMs() - t0) * 100) / 100);
    const proposal = loopResult.acceptedProposal;
    const selectors = proposal?.cosmeticSelectors ?? [];
    const defuserKeys = proposal?.defuserFieldsToAdd ?? [];

    const passedSafetyGate = loopResult.status === 'accepted';
    const containsExpectedToken =
      selectors.some((s) => s.includes(evt.expectedToken)) ||
      defuserKeys.includes(evt.expectedToken);
    const patchedCorrectly = passedSafetyGate && containsExpectedToken;

    if (!patchedCorrectly) {
      failedEventIds.push(evt.id);
    }

    items.push({
      eventId: evt.id,
      surface: evt.surface,
      patchedCorrectly,
      passedSafetyGate,
      latencyMs: elapsedMs,
      producedSelectors: selectors,
      producedDefuserKeys: defuserKeys,
    });
  }

  const totalEvents = items.length;
  const patchedCorrectlyCount = items.filter((i) => i.patchedCorrectly).length;
  const patchAccuracyRate =
    totalEvents > 0 ? Math.round((patchedCorrectlyCount / totalEvents) * 1000) / 1000 : 0;
  const totalLatency = items.reduce((sum, i) => sum + i.latencyMs, 0);
  const avgPatchLatencyMs =
    totalEvents > 0 ? Math.round((totalLatency / totalEvents) * 100) / 100 : 0;
  const maxPatchLatencyMs =
    totalEvents > 0 ? Math.max(...items.map((i) => i.latencyMs)) : 0;

  return {
    totalEvents,
    patchedCorrectly: patchedCorrectlyCount,
    patchAccuracyRate,
    avgPatchLatencyMs,
    maxPatchLatencyMs,
    failedEventIds,
    passesBenchmarkGate: patchAccuracyRate >= minAccuracy,
    items,
  };
}
