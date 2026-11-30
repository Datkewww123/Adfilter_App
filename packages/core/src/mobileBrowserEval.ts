import { resolveCosmeticSelectorsForHost } from './cosmeticEngine';
import { shouldInterceptWebViewRequest } from './webViewInject';

export interface MobileEvalSample {
  id: string;
  pageHost: string;
  requestUrl?: string;
  domSelector?: string;
  isAdGroundTruth: boolean;
}

export interface MobileEvalReport {
  totalSamples: number;
  truePositives: number;
  falsePositives: number;
  trueNegatives: number;
  falseNegatives: number;
  precision: number;
  recall: number;
  f1: number;
  passesQualityGate: boolean;
}

/**
 * Bộ mẫu chuẩn (Golden Dataset) đại diện cho các trang tin tức Việt Nam, quốc tế,
 * YouTube Mobile và các cổng Ngân hàng / Thanh toán / SSO được bảo vệ cứng.
 */
export const DEFAULT_MOBILE_EVAL_DATASET: readonly MobileEvalSample[] = [
  // Quảng cáo thật (isAdGroundTruth = true)
  {
    id: 'vnexpress-doubleclick',
    pageHost: 'vnexpress.net',
    requestUrl: 'https://securepubads.g.doubleclick.net/tag/js/gpt.js',
    isAdGroundTruth: true,
  },
  {
    id: 'vnexpress-cosmetic-box',
    pageHost: 'vnexpress.net',
    domSelector: '.box-quang-cao',
    isAdGroundTruth: true,
  },
  {
    id: 'dantri-admicro',
    pageHost: 'dantri.com.vn',
    requestUrl: 'https://ads.admicro.vn/adsbyadmicro.js',
    isAdGroundTruth: true,
  },
  {
    id: 'dantri-cosmetic',
    pageHost: 'dantri.com.vn',
    domSelector: '.dantri-ad-box',
    isAdGroundTruth: true,
  },
  {
    id: 'tuoitre-taboola',
    pageHost: 'tuoitre.vn',
    requestUrl: 'https://cdn.taboola.com/libtrc/impl.js',
    isAdGroundTruth: true,
  },
  {
    id: 'youtube-ad-break-api',
    pageHost: 'm.youtube.com',
    requestUrl: 'https://m.youtube.com/youtubei/v1/player/ad_break?key=xyz',
    isAdGroundTruth: true,
  },
  {
    id: 'youtube-pagead-ping',
    pageHost: 'm.youtube.com',
    requestUrl: 'https://m.youtube.com/pagead/viewthroughconversion/123/',
    isAdGroundTruth: true,
  },
  {
    id: 'youtube-promoted-sparkles',
    pageHost: 'm.youtube.com',
    domSelector: 'ytm-promoted-sparkles-web-renderer',
    isAdGroundTruth: true,
  },
  {
    id: 'youtube-ad-slot-renderer',
    pageHost: 'm.youtube.com',
    domSelector: 'ytd-ad-slot-renderer',
    isAdGroundTruth: true,
  },
  {
    id: 'global-ad-banner-selector',
    pageHost: 'cnn.com',
    domSelector: '.ad-banner',
    isAdGroundTruth: true,
  },

  // Nội dung hợp lệ & trang ngân hàng/thanh toán/video chính (isAdGroundTruth = false)
  {
    id: 'youtube-main-video-stream',
    pageHost: 'm.youtube.com',
    requestUrl: 'https://rr1---sn-8pxuuxa.googlevideo.com/videoplayback?id=o-123',
    isAdGroundTruth: false,
  },
  {
    id: 'youtube-movie-player-dom',
    pageHost: 'm.youtube.com',
    domSelector: '#movie_player',
    isAdGroundTruth: false,
  },
  {
    id: 'youtube-video-tag-dom',
    pageHost: 'm.youtube.com',
    domSelector: 'video',
    isAdGroundTruth: false,
  },
  {
    id: 'vietcombank-login-api',
    pageHost: 'vcbdigibank.vietcombank.com.vn',
    requestUrl: 'https://vcbdigibank.vietcombank.com.vn/api/v1/login',
    isAdGroundTruth: false,
  },
  {
    id: 'vietcombank-dom-banner',
    pageHost: 'vcbdigibank.vietcombank.com.vn',
    domSelector: '.ad-banner',
    isAdGroundTruth: false,
  },
  {
    id: 'momo-payment-gateway',
    pageHost: 'payment.momo.vn',
    requestUrl: 'https://payment.momo.vn/v2/gateway/pay',
    isAdGroundTruth: false,
  },
  {
    id: 'google-sso-accounts',
    pageHost: 'accounts.google.com',
    requestUrl: 'https://accounts.google.com/ServiceLogin',
    isAdGroundTruth: false,
  },
  {
    id: 'vnexpress-article-image',
    pageHost: 'vnexpress.net',
    requestUrl: 'https://i1-vnexpress.vnecdn.net/2026/11/30/news.jpg',
    isAdGroundTruth: false,
  },
];

/**
 * Chạy đánh giá chất lượng bộ lọc Trình duyệt Mobile (Precision & Recall >= 0.90 theo Quy tắc 7).
 */
export function evaluateMobileBrowserProtection(
  samples: readonly MobileEvalSample[] = DEFAULT_MOBILE_EVAL_DATASET,
  minThreshold: number = 0.9,
): MobileEvalReport {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;

  for (const sample of samples) {
    let predictedBlocked = false;

    if (sample.requestUrl) {
      predictedBlocked = shouldInterceptWebViewRequest(
        sample.requestUrl,
        sample.pageHost,
      ).shouldBlock;
    } else if (sample.domSelector) {
      const activeSelectors = resolveCosmeticSelectorsForHost(sample.pageHost);
      predictedBlocked = activeSelectors.includes(sample.domSelector);
    }

    if (sample.isAdGroundTruth && predictedBlocked) {
      tp += 1;
    } else if (!sample.isAdGroundTruth && predictedBlocked) {
      fp += 1;
    } else if (!sample.isAdGroundTruth && !predictedBlocked) {
      tn += 1;
    } else {
      fn += 1;
    }
  }

  const precision = tp + fp > 0 ? Math.round((tp / (tp + fp)) * 1000) / 1000 : 1;
  const recall = tp + fn > 0 ? Math.round((tp / (tp + fn)) * 1000) / 1000 : 1;
  const f1 =
    precision + recall > 0
      ? Math.round(((2 * precision * recall) / (precision + recall)) * 1000) / 1000
      : 0;

  return {
    totalSamples: samples.length,
    truePositives: tp,
    falsePositives: fp,
    trueNegatives: tn,
    falseNegatives: fn,
    precision,
    recall,
    f1,
    passesQualityGate: precision >= minThreshold && recall >= minThreshold && fp === 0,
  };
}
