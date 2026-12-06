import { shouldInterceptWebViewRequest } from './webViewInject';

export type MobileUserAgentKey = 'androidChrome' | 'iosSafari' | 'androidWebView';

export const MOBILE_USER_AGENTS: Record<MobileUserAgentKey, string> = {
  androidChrome:
    'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  iosSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  androidWebView:
    'Mozilla/5.0 (Linux; Android 15; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36',
};

export type MobileFixtureCategory = 'vn_news' | 'global_news' | 'youtube_mobile' | 'banking_sso';

export interface MobilePageFixture {
  id: string;
  userAgent: MobileUserAgentKey;
  url: string;
  host: string;
  category: MobileFixtureCategory;
  sampleRequests: string[];
  expectedBlockedUrls: string[];
  expectedAllowedUrls: string[];
}

export const MOBILE_TEST_FIXTURES: readonly MobilePageFixture[] = [
  {
    id: 'vnexpress-home-android',
    userAgent: 'androidChrome',
    url: 'https://vnexpress.net/',
    host: 'vnexpress.net',
    category: 'vn_news',
    sampleRequests: [
      'https://ads.admicro.vn/core/admicro.js',
      'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js',
      'https://s1.vnecdn.net/vnexpress/restruct/i/v950/logo.svg',
    ],
    expectedBlockedUrls: [
      'https://ads.admicro.vn/core/admicro.js',
      'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js',
    ],
    expectedAllowedUrls: ['https://s1.vnecdn.net/vnexpress/restruct/i/v950/logo.svg'],
  },
  {
    id: 'dantri-article-ios',
    userAgent: 'iosSafari',
    url: 'https://dantri.com.vn/cong-nghe.htm',
    host: 'dantri.com.vn',
    category: 'vn_news',
    sampleRequests: [
      'https://media1.admicro.vn/core/adm_tracking.js',
      'https://cdn.dantri.com.vn/bundle/app.css',
    ],
    expectedBlockedUrls: ['https://media1.admicro.vn/core/adm_tracking.js'],
    expectedAllowedUrls: ['https://cdn.dantri.com.vn/bundle/app.css'],
  },
  {
    id: 'tuoitre-mobile-webview',
    userAgent: 'androidWebView',
    url: 'https://tuoitre.vn/',
    host: 'tuoitre.vn',
    category: 'vn_news',
    sampleRequests: [
      'https://cdn.taboola.com/libtrc/tuoitre/loader.js',
      'https://static.tuoitre.vn/tto/i/s626/2026/news.jpg',
    ],
    expectedBlockedUrls: ['https://cdn.taboola.com/libtrc/tuoitre/loader.js'],
    expectedAllowedUrls: ['https://static.tuoitre.vn/tto/i/s626/2026/news.jpg'],
  },
  {
    id: 'thanhnien-news-android',
    userAgent: 'androidChrome',
    url: 'https://thanhnien.vn/',
    host: 'thanhnien.vn',
    category: 'vn_news',
    sampleRequests: [
      'https://eclick.vn/delivery/zone/123.js',
      'https://images.thanhnien.vn/2026/cover.webp',
    ],
    expectedBlockedUrls: ['https://eclick.vn/delivery/zone/123.js'],
    expectedAllowedUrls: ['https://images.thanhnien.vn/2026/cover.webp'],
  },
  {
    id: 'kenh14-ios-safari',
    userAgent: 'iosSafari',
    url: 'https://kenh14.vn/',
    host: 'kenh14.vn',
    category: 'vn_news',
    sampleRequests: [
      'https://novanet.vn/sdk/ad.js',
      'https://kenh14cdn.com/web_images/logo.png',
    ],
    expectedBlockedUrls: ['https://novanet.vn/sdk/ad.js'],
    expectedAllowedUrls: ['https://kenh14cdn.com/web_images/logo.png'],
  },
  {
    id: 'zingnews-webview',
    userAgent: 'androidWebView',
    url: 'https://znews.vn/',
    host: 'znews.vn',
    category: 'vn_news',
    sampleRequests: [
      'https://adtima.vn/api/vast.xml',
      'https://photo.znews.vn/w660/article.jpg',
    ],
    expectedBlockedUrls: ['https://adtima.vn/api/vast.xml'],
    expectedAllowedUrls: ['https://photo.znews.vn/w660/article.jpg'],
  },
  {
    id: 'cnn-global-android',
    userAgent: 'androidChrome',
    url: 'https://edition.cnn.com/',
    host: 'edition.cnn.com',
    category: 'global_news',
    sampleRequests: [
      'https://securepubads.g.doubleclick.net/tag/js/gpt.js',
      'https://widgets.outbrain.com/outbrain.js',
      'https://media.cnn.com/api/v1/images/hero.jpg',
    ],
    expectedBlockedUrls: [
      'https://securepubads.g.doubleclick.net/tag/js/gpt.js',
      'https://widgets.outbrain.com/outbrain.js',
    ],
    expectedAllowedUrls: ['https://media.cnn.com/api/v1/images/hero.jpg'],
  },
  {
    id: 'bbc-global-ios',
    userAgent: 'iosSafari',
    url: 'https://www.bbc.com/news',
    host: 'www.bbc.com',
    category: 'global_news',
    sampleRequests: [
      'https://static.criteo.net/js/ld/publishertag.js',
      'https://www.googleadservices.com/pagead/conversion.js',
      'https://ichef.bbci.co.uk/news/976/cpsprodpb/photo.jpg',
    ],
    expectedBlockedUrls: ['https://www.googleadservices.com/pagead/conversion.js'],
    expectedAllowedUrls: ['https://ichef.bbci.co.uk/news/976/cpsprodpb/photo.jpg'],
  },
  {
    id: 'forbes-global-webview',
    userAgent: 'androidWebView',
    url: 'https://www.forbes.com/',
    host: 'www.forbes.com',
    category: 'global_news',
    sampleRequests: [
      'https://c1.popads.net/pop.js',
      'https://a.exoclick.com/ads.js',
      'https://imageio.forbes.com/specials-images/cover.jpg',
    ],
    expectedBlockedUrls: [
      'https://c1.popads.net/pop.js',
      'https://a.exoclick.com/ads.js',
    ],
    expectedAllowedUrls: ['https://imageio.forbes.com/specials-images/cover.jpg'],
  },
  {
    id: 'youtube-watch-android',
    userAgent: 'androidWebView',
    url: 'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
    host: 'm.youtube.com',
    category: 'youtube_mobile',
    sampleRequests: [
      'https://m.youtube.com/youtubei/v1/player/ad_break?key=test',
      'https://m.youtube.com/api/stats/ads?v=123',
      'https://rr1---sn-8pxuuxa.googlevideo.com/videoplayback?id=main',
    ],
    expectedBlockedUrls: [
      'https://m.youtube.com/youtubei/v1/player/ad_break?key=test',
      'https://m.youtube.com/api/stats/ads?v=123',
    ],
    expectedAllowedUrls: [
      'https://rr1---sn-8pxuuxa.googlevideo.com/videoplayback?id=main',
    ],
  },
  {
    id: 'youtube-home-ios',
    userAgent: 'iosSafari',
    url: 'https://m.youtube.com/',
    host: 'm.youtube.com',
    category: 'youtube_mobile',
    sampleRequests: [
      'https://m.youtube.com/pagead/viewthroughconversion/999',
      'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    ],
    expectedBlockedUrls: ['https://m.youtube.com/pagead/viewthroughconversion/999'],
    expectedAllowedUrls: ['https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'],
  },
  {
    id: 'vietcombank-banking-safe',
    userAgent: 'androidChrome',
    url: 'https://vcbdigibank.vietcombank.com.vn/',
    host: 'vcbdigibank.vietcombank.com.vn',
    category: 'banking_sso',
    sampleRequests: [
      'https://vcbdigibank.vietcombank.com.vn/api/v1/auth/login',
      'https://doubleclick.net/analytics/ping.js',
    ],
    expectedBlockedUrls: [],
    expectedAllowedUrls: [
      'https://vcbdigibank.vietcombank.com.vn/api/v1/auth/login',
      'https://doubleclick.net/analytics/ping.js',
    ],
  },
  {
    id: 'acb-banking-safe',
    userAgent: 'iosSafari',
    url: 'https://online.acb.com.vn/',
    host: 'online.acb.com.vn',
    category: 'banking_sso',
    sampleRequests: ['https://online.acb.com.vn/api/transfer/otp'],
    expectedBlockedUrls: [],
    expectedAllowedUrls: ['https://online.acb.com.vn/api/transfer/otp'],
  },
  {
    id: 'tpbank-banking-safe',
    userAgent: 'androidWebView',
    url: 'https://ebank.tpb.vn/',
    host: 'ebank.tpb.vn',
    category: 'banking_sso',
    sampleRequests: ['https://ebank.tpb.vn/hydro/api/session'],
    expectedBlockedUrls: [],
    expectedAllowedUrls: ['https://ebank.tpb.vn/hydro/api/session'],
  },
  {
    id: 'momo-payment-safe',
    userAgent: 'androidChrome',
    url: 'https://payment.momo.vn/',
    host: 'payment.momo.vn',
    category: 'banking_sso',
    sampleRequests: ['https://payment.momo.vn/v2/gateway/pay'],
    expectedBlockedUrls: [],
    expectedAllowedUrls: ['https://payment.momo.vn/v2/gateway/pay'],
  },
  {
    id: 'google-sso-safe',
    userAgent: 'iosSafari',
    url: 'https://accounts.google.com/',
    host: 'accounts.google.com',
    category: 'banking_sso',
    sampleRequests: ['https://accounts.google.com/v3/signin/challenge'],
    expectedBlockedUrls: [],
    expectedAllowedUrls: ['https://accounts.google.com/v3/signin/challenge'],
  },
];

export interface MobileFixtureRunResult {
  totalChecked: number;
  passed: number;
  failedIds: string[];
}

/**
 * Chạy kiểm định toàn bộ bộ trang kiểm thử cố định Mobile UA thông qua shouldInterceptWebViewRequest.
 */
export function runMobileFixtureSuite(
  fixtures: readonly MobilePageFixture[] = MOBILE_TEST_FIXTURES,
): MobileFixtureRunResult {
  const failedIds: string[] = [];
  let passed = 0;

  for (const fixture of fixtures) {
    let fixtureOk = true;
    const sampleSet = new Set(fixture.sampleRequests);

    for (const blockedUrl of fixture.expectedBlockedUrls) {
      if (!sampleSet.has(blockedUrl)) {
        fixtureOk = false;
        break;
      }
      const decision = shouldInterceptWebViewRequest(blockedUrl, fixture.host);
      if (!decision.shouldBlock) {
        fixtureOk = false;
        break;
      }
    }

    if (fixtureOk) {
      for (const allowedUrl of fixture.expectedAllowedUrls) {
        if (!sampleSet.has(allowedUrl)) {
          fixtureOk = false;
          break;
        }
        const decision = shouldInterceptWebViewRequest(allowedUrl, fixture.host);
        if (decision.shouldBlock) {
          fixtureOk = false;
          break;
        }
      }
    }

    if (fixtureOk) {
      passed += 1;
    } else {
      failedIds.push(fixture.id);
    }
  }

  return {
    totalChecked: fixtures.length,
    passed,
    failedIds,
  };
}
