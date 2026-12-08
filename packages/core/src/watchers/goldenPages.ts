import { YOUTUBE_SAFE_COSMETIC_SELECTORS } from '../cosmeticEngine';
import type { MobileUserAgentKey } from '../mobileFixtures';

export type GoldenPageRegion = 'youtube' | 'vn' | 'global';
export type GoldenPageKind = 'video_watch' | 'video_shorts' | 'video_home' | 'news' | 'portal';

export interface GoldenPageTarget {
  id: string;
  name: string;
  url: string;
  host: string;
  region: GoldenPageRegion;
  pageKind: GoldenPageKind;
  userAgents: readonly MobileUserAgentKey[];
  expectedAdSelectors: readonly string[];
  protectedSelectors: readonly string[];
  expectedAdRequestUrls: readonly string[];
  maxSkipLatencyMs: number;
}

export interface GoldenPageObservation {
  pageId: string;
  host: string;
  userAgent: MobileUserAgentKey;
  totalAdsDetected: number;
  adsLeaked: number;
  matchedSelectorsCount: number;
  totalActiveSelectorsCount: number;
  skipLatencyMs: number;
  protectedElementHidden: boolean;
}

export interface WatcherHealthThresholds {
  maxAdLeakRate: number;
  minSelectorHitRate: number;
  maxSkipLatencyMs: number;
}

export const DEFAULT_WATCHER_HEALTH_THRESHOLDS: WatcherHealthThresholds = {
  maxAdLeakRate: 0.1,
  minSelectorHitRate: 0.85,
  maxSkipLatencyMs: 500,
};

export interface GoldenHealthSummary {
  totalPages: number;
  adLeakRate: number;
  selectorHitRate: number;
  avgSkipLatencyMs: number;
  maxSkipLatencyMs: number;
  brokenProtectedPages: string[];
  degradedPageIds: string[];
  healthy: boolean;
}

const ALL_MOBILE_UAS: readonly MobileUserAgentKey[] = [
  'androidChrome',
  'iosSafari',
  'androidWebView',
];

const NEWS_PROTECTED_SELECTORS: readonly string[] = ['body', 'html', 'main'];

/**
 * Bộ 33 Golden Pages cố định (3 YouTube Mobile + 15 trang báo/cổng tin Việt Nam + 15 trang quốc tế)
 * dùng cho hệ thống Watchers theo dõi trong < 24h.
 */
export const GOLDEN_PAGES: readonly GoldenPageTarget[] = [
  // 3 trang YouTube Mobile
  {
    id: 'yt-mobile-watch',
    name: 'YouTube Mobile Watch',
    url: 'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
    host: 'm.youtube.com',
    region: 'youtube',
    pageKind: 'video_watch',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: [...YOUTUBE_SAFE_COSMETIC_SELECTORS],
    protectedSelectors: ['#movie_player', 'video'],
    expectedAdRequestUrls: [
      'https://m.youtube.com/youtubei/v1/player/ad_break?key=watch',
      'https://m.youtube.com/api/stats/ads?v=dQw4w9WgXcQ',
    ],
    maxSkipLatencyMs: 350,
  },
  {
    id: 'yt-mobile-shorts',
    name: 'YouTube Mobile Shorts',
    url: 'https://m.youtube.com/shorts/abc123',
    host: 'm.youtube.com',
    region: 'youtube',
    pageKind: 'video_shorts',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['ytm-promoted-sparkles-web-renderer', 'ytd-ad-slot-renderer'],
    protectedSelectors: ['#movie_player', 'video'],
    expectedAdRequestUrls: ['https://m.youtube.com/youtubei/v1/player/ad_break?key=shorts'],
    maxSkipLatencyMs: 350,
  },
  {
    id: 'yt-mobile-home',
    name: 'YouTube Mobile Home',
    url: 'https://m.youtube.com/',
    host: 'm.youtube.com',
    region: 'youtube',
    pageKind: 'video_home',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['ytm-promoted-sparkles-web-renderer', 'ytd-ad-slot-renderer', '#masthead-ad'],
    protectedSelectors: ['#movie_player', 'video'],
    expectedAdRequestUrls: ['https://m.youtube.com/pagead/viewthroughconversion/999'],
    maxSkipLatencyMs: 350,
  },

  // 15 trang báo / cổng tin Việt Nam
  {
    id: 'vn-vnexpress',
    name: 'VnExpress',
    url: 'https://vnexpress.net/',
    host: 'vnexpress.net',
    region: 'vn',
    pageKind: 'news',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.box-quang-cao'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://ads.admicro.vn/core/admicro.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'vn-dantri',
    name: 'Dân Trí',
    url: 'https://dantri.com.vn/',
    host: 'dantri.com.vn',
    region: 'vn',
    pageKind: 'news',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.dantri-ad-box'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://media1.admicro.vn/core/adm_tracking.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'vn-tuoitre',
    name: 'Tuổi Trẻ',
    url: 'https://tuoitre.vn/',
    host: 'tuoitre.vn',
    region: 'vn',
    pageKind: 'news',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.tto-ad-wrapper'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://cdn.taboola.com/libtrc/tuoitre/loader.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'vn-thanhnien',
    name: 'Thanh Niên',
    url: 'https://thanhnien.vn/',
    host: 'thanhnien.vn',
    region: 'vn',
    pageKind: 'news',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.ad-slot'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://eclick.vn/delivery/zone/123.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'vn-kenh14',
    name: 'Kenh14',
    url: 'https://kenh14.vn/',
    host: 'kenh14.vn',
    region: 'vn',
    pageKind: 'portal',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.k14-sponsor-banner'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://novanet.vn/sdk/ad.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'vn-znews',
    name: 'ZNews',
    url: 'https://znews.vn/',
    host: 'znews.vn',
    region: 'vn',
    pageKind: 'news',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.ad-slot'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://adtima.vn/api/vast.xml'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'vn-vietnamnet',
    name: 'VietNamNet',
    url: 'https://vietnamnet.vn/',
    host: 'vietnamnet.vn',
    region: 'vn',
    pageKind: 'news',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '[data-ad-slot]'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://ads.admicro.vn/core/vnn.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'vn-24h',
    name: '24h',
    url: 'https://24h.com.vn/',
    host: '24h.com.vn',
    region: 'vn',
    pageKind: 'portal',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.ad-container'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'vn-soha',
    name: 'Soha',
    url: 'https://soha.vn/',
    host: 'soha.vn',
    region: 'vn',
    pageKind: 'news',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.adsbox'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://ads.admicro.vn/soha/banner.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'vn-cafef',
    name: 'CafeF',
    url: 'https://cafef.vn/',
    host: 'cafef.vn',
    region: 'vn',
    pageKind: 'portal',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.sponsored-post'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://ads.admicro.vn/cafef/zone.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'vn-genk',
    name: 'GenK',
    url: 'https://genk.vn/',
    host: 'genk.vn',
    region: 'vn',
    pageKind: 'portal',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.ad-slot'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://ads.admicro.vn/genk/tech.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'vn-laodong',
    name: 'Lao Động',
    url: 'https://laodong.vn/',
    host: 'laodong.vn',
    region: 'vn',
    pageKind: 'news',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '[data-ad-client]'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://securepubads.g.doubleclick.net/tag/js/gpt.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'vn-nld',
    name: 'Người Lao Động',
    url: 'https://nld.com.vn/',
    host: 'nld.com.vn',
    region: 'vn',
    pageKind: 'news',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.ad-container'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://eclick.vn/delivery/nld.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'vn-tienphong',
    name: 'Tiền Phong',
    url: 'https://tienphong.vn/',
    host: 'tienphong.vn',
    region: 'vn',
    pageKind: 'news',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.ad-slot'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://novanet.vn/sdk/tp.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'vn-vtv',
    name: 'VTV News',
    url: 'https://vtv.vn/',
    host: 'vtv.vn',
    region: 'vn',
    pageKind: 'news',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '[data-ad-slot]'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'],
    maxSkipLatencyMs: 450,
  },

  // 15 trang báo / công nghệ quốc tế
  {
    id: 'global-cnn',
    name: 'CNN Edition',
    url: 'https://edition.cnn.com/',
    host: 'edition.cnn.com',
    region: 'global',
    pageKind: 'news',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.ad-slot'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://securepubads.g.doubleclick.net/tag/js/gpt.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'global-bbc',
    name: 'BBC News',
    url: 'https://www.bbc.com/news',
    host: 'www.bbc.com',
    region: 'global',
    pageKind: 'news',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '[data-ad-slot]'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://www.googleadservices.com/pagead/conversion.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'global-forbes',
    name: 'Forbes',
    url: 'https://www.forbes.com/',
    host: 'www.forbes.com',
    region: 'global',
    pageKind: 'news',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.ad-container'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://c1.popads.net/pop.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'global-guardian',
    name: 'The Guardian',
    url: 'https://www.theguardian.com/',
    host: 'www.theguardian.com',
    region: 'global',
    pageKind: 'news',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.ad-slot'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://widgets.outbrain.com/outbrain.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'global-nytimes',
    name: 'The New York Times',
    url: 'https://www.nytimes.com/',
    host: 'www.nytimes.com',
    region: 'global',
    pageKind: 'news',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '[data-ad-slot]'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://securepubads.g.doubleclick.net/tag/js/gpt.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'global-reuters',
    name: 'Reuters',
    url: 'https://www.reuters.com/',
    host: 'www.reuters.com',
    region: 'global',
    pageKind: 'news',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.ad-slot'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://cdn.taboola.com/libtrc/reuters/loader.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'global-theverge',
    name: 'The Verge',
    url: 'https://www.theverge.com/',
    host: 'www.theverge.com',
    region: 'global',
    pageKind: 'portal',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.sponsored-post'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'global-techcrunch',
    name: 'TechCrunch',
    url: 'https://techcrunch.com/',
    host: 'techcrunch.com',
    region: 'global',
    pageKind: 'portal',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.ad-container'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://securepubads.g.doubleclick.net/tag/js/gpt.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'global-ign',
    name: 'IGN',
    url: 'https://www.ign.com/',
    host: 'www.ign.com',
    region: 'global',
    pageKind: 'portal',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.ad-slot'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://a.exoclick.com/ads.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'global-cnet',
    name: 'CNET',
    url: 'https://www.cnet.com/',
    host: 'www.cnet.com',
    region: 'global',
    pageKind: 'portal',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '[data-ad-client]'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://static.criteo.com/js/ld/publishertag.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'global-dailymail',
    name: 'Daily Mail',
    url: 'https://www.dailymail.co.uk/',
    host: 'www.dailymail.co.uk',
    region: 'global',
    pageKind: 'news',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.ad-slot'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://cdn.taboola.com/libtrc/dailymail/loader.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'global-yahoo',
    name: 'Yahoo',
    url: 'https://www.yahoo.com/',
    host: 'www.yahoo.com',
    region: 'global',
    pageKind: 'portal',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.sponsored-post'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://widgets.outbrain.com/outbrain.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'global-msn',
    name: 'MSN',
    url: 'https://www.msn.com/',
    host: 'www.msn.com',
    region: 'global',
    pageKind: 'portal',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.ad-container'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://adservice.google.com/adsid/integrator.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'global-espncricinfo',
    name: 'ESPNcricinfo',
    url: 'https://www.espncricinfo.com/',
    host: 'www.espncricinfo.com',
    region: 'global',
    pageKind: 'portal',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '.adsbox'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://securepubads.g.doubleclick.net/tag/js/gpt.js'],
    maxSkipLatencyMs: 450,
  },
  {
    id: 'global-fandom',
    name: 'Fandom',
    url: 'https://www.fandom.com/',
    host: 'www.fandom.com',
    region: 'global',
    pageKind: 'portal',
    userAgents: ALL_MOBILE_UAS,
    expectedAdSelectors: ['.ad-banner', '[data-ad-slot]'],
    protectedSelectors: NEWS_PROTECTED_SELECTORS,
    expectedAdRequestUrls: ['https://a.clickadu.com/show.js'],
    maxSkipLatencyMs: 450,
  },
];

function roundRate(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * Tính toán các chỉ số sức khỏe tổng hợp (tỷ lệ lọt QC, selector hit-rate, độ trễ tua)
 * từ tập quan sát các Golden Pages.
 */
export function evaluateGoldenHealth(
  observations: readonly GoldenPageObservation[],
  thresholds: WatcherHealthThresholds = DEFAULT_WATCHER_HEALTH_THRESHOLDS,
): GoldenHealthSummary {
  if (observations.length === 0) {
    return {
      totalPages: 0,
      adLeakRate: 0,
      selectorHitRate: 1,
      avgSkipLatencyMs: 0,
      maxSkipLatencyMs: 0,
      brokenProtectedPages: [],
      degradedPageIds: [],
      healthy: true,
    };
  }

  let totalDetected = 0;
  let totalLeaked = 0;
  let totalMatchedSelectors = 0;
  let totalActiveSelectors = 0;
  let latencySum = 0;
  let maxLatency = 0;

  const brokenProtectedSet = new Set<string>();
  const degradedSet = new Set<string>();

  for (const obs of observations) {
    const detected = Math.max(0, obs.totalAdsDetected);
    const leaked = Math.max(0, Math.min(obs.adsLeaked, detected > 0 ? detected : obs.adsLeaked));
    const active = Math.max(0, obs.totalActiveSelectorsCount);
    const matched = Math.max(
      0,
      Math.min(obs.matchedSelectorsCount, active > 0 ? active : obs.matchedSelectorsCount),
    );
    const latency = Math.max(0, obs.skipLatencyMs);

    totalDetected += detected;
    totalLeaked += leaked;
    totalMatchedSelectors += matched;
    totalActiveSelectors += active;
    latencySum += latency;
    if (latency > maxLatency) {
      maxLatency = latency;
    }

    const pageLeakRate = detected > 0 ? leaked / detected : 0;
    const pageHitRate = active > 0 ? matched / active : 1;

    if (obs.protectedElementHidden) {
      brokenProtectedSet.add(obs.pageId);
      degradedSet.add(obs.pageId);
    }

    if (
      pageLeakRate > thresholds.maxAdLeakRate ||
      pageHitRate < thresholds.minSelectorHitRate ||
      latency > thresholds.maxSkipLatencyMs
    ) {
      degradedSet.add(obs.pageId);
    }
  }

  const adLeakRate = totalDetected > 0 ? roundRate(totalLeaked / totalDetected) : 0;
  const selectorHitRate =
    totalActiveSelectors > 0 ? roundRate(totalMatchedSelectors / totalActiveSelectors) : 1;
  const avgSkipLatencyMs = Math.round(latencySum / observations.length);

  const brokenProtectedPages = [...brokenProtectedSet];
  const degradedPageIds = [...degradedSet];

  const healthy =
    brokenProtectedPages.length === 0 &&
    degradedPageIds.length === 0 &&
    adLeakRate <= thresholds.maxAdLeakRate &&
    selectorHitRate >= thresholds.minSelectorHitRate &&
    maxLatency <= thresholds.maxSkipLatencyMs;

  return {
    totalPages: observations.length,
    adLeakRate,
    selectorHitRate,
    avgSkipLatencyMs,
    maxSkipLatencyMs: maxLatency,
    brokenProtectedPages,
    degradedPageIds,
    healthy,
  };
}
