import { AD_PAGE_FIELDS, AD_PLAYER_FIELDS, stripAdFields } from './adFields';
import { isYouTubeHost, normalizeHost } from './domainMatcher';
import type { CosmeticRule } from './types';
import { isProtectedHost, isUserWhitelisted } from './whitelist';

/**
 * Danh sách selector bị cấm tuyệt đối (Quy tắc 7) để không bao giờ làm trắng trang
 * hoặc làm hỏng trình phát video chính.
 */
export const FORBIDDEN_COSMETIC_SELECTORS = new Set<string>([
  '#movie_player',
  'video',
  'body',
  'html',
  'head',
  'main',
  '#app',
  '#root',
  '#content',
  '#page-manager',
  'ytd-app',
  'ytm-app',
]);

const UNSAFE_SELECTOR_PATTERN = /[{}<>]|expression\s*\(|javascript:|url\s*\(/i;

/**
 * Bộ selector CSS ẩn quảng cáo mặc định dùng chung cho các trang tin tức/web di động.
 */
export const DEFAULT_COSMETIC_RULES: readonly CosmeticRule[] = [
  { domains: [], selector: '.ad-banner' },
  { domains: [], selector: '.ad-slot' },
  { domains: [], selector: '.ad-container' },
  { domains: [], selector: '.adsbox' },
  { domains: [], selector: '.sponsored-post' },
  { domains: [], selector: '[data-ad-slot]' },
  { domains: [], selector: '[data-ad-client]' },
  { domains: [], selector: 'iframe[src*="doubleclick.net"]' },
  { domains: [], selector: 'iframe[src*="googlesyndication.com"]' },
  { domains: ['vnexpress.net'], selector: '.box-quang-cao' },
  { domains: ['dantri.com.vn'], selector: '.dantri-ad-box' },
  { domains: ['tuoitre.vn'], selector: '.tto-ad-wrapper' },
  { domains: ['kenh14.vn'], selector: '.k14-sponsor-banner' },
];

/**
 * Bộ selector an toàn chỉ ẩn lớp phủ/khung quảng cáo trên YouTube Mobile (m.youtube.com),
 * tuyệt đối không đụng vào `#movie_player` hoặc thẻ `video`.
 */
export const YOUTUBE_SAFE_COSMETIC_SELECTORS: readonly string[] = [
  'ytm-promoted-sparkles-web-renderer',
  'ytm-promoted-video-renderer',
  'ytm-companion-ad-renderer',
  'ytd-ad-slot-renderer',
  'ytd-in-feed-ad-layout-renderer',
  'ytd-banner-promo-renderer',
  '.ytp-ad-overlay-container',
  '.ytp-ad-message-container',
  '#masthead-ad',
];

/**
 * Kiểm tra một CSS selector có an toàn để tiêm hoặc lưu làm luật tùy chỉnh hay không.
 */
export function isSafeCosmeticSelector(rawSelector: string): boolean {
  const selector = rawSelector.trim();
  if (!selector || selector.length > 240) return false;
  const lower = selector.toLowerCase();
  if (FORBIDDEN_COSMETIC_SELECTORS.has(lower)) return false;
  if (lower === '*' || lower.startsWith('body ') || lower.endsWith(' video')) {
    if (FORBIDDEN_COSMETIC_SELECTORS.has(lower.replace(/^body\s+/, '').trim())) {
      return false;
    }
  }
  if (UNSAFE_SELECTOR_PATTERN.test(selector)) return false;
  return true;
}

function hostMatchesDomain(host: string, ruleDomain: string): boolean {
  const cleanRule = normalizeHost(ruleDomain);
  if (!cleanRule) return false;
  return host === cleanRule || host.endsWith(`.${cleanRule}`);
}

/**
 * Trích xuất danh sách CSS selector áp dụng cho một trang web cụ thể.
 * Tự động trả về mảng rỗng nếu trang thuộc PROTECTED_DOMAINS (ngân hàng/thanh toán/SSO)
 * hoặc nằm trong Whitelist của người dùng.
 */
export function resolveCosmeticSelectorsForHost(
  rawHost: string,
  rules: readonly CosmeticRule[] = DEFAULT_COSMETIC_RULES,
  customUserSelectors: readonly string[] = [],
  userWhitelist: readonly string[] = [],
): string[] {
  const host = normalizeHost(rawHost);
  if (!host) return [];

  if (isProtectedHost(host) || isUserWhitelisted(host, userWhitelist)) {
    return [];
  }

  const result = new Set<string>();

  if (isYouTubeHost(host)) {
    for (const ytSelector of YOUTUBE_SAFE_COSMETIC_SELECTORS) {
      if (isSafeCosmeticSelector(ytSelector)) {
        result.add(ytSelector);
      }
    }
  } else {
    for (const rule of rules) {
      if (!isSafeCosmeticSelector(rule.selector)) continue;
      if (
        rule.domains.length === 0 ||
        rule.domains.some((d) => hostMatchesDomain(host, d))
      ) {
        result.add(rule.selector.trim());
      }
    }
  }

  for (const custom of customUserSelectors) {
    if (isSafeCosmeticSelector(custom)) {
      result.add(custom.trim());
    }
  }

  return [...result];
}

/**
 * Tạo chuỗi CSS hoàn chỉnh để ẩn các phần tử quảng cáo trong WebView.
 */
export function buildCosmeticStylesheet(selectors: readonly string[]): string {
  const safe = selectors.map((s) => s.trim()).filter(isSafeCosmeticSelector);
  if (safe.length === 0) return '';
  return `${safe.join(',\n')} {\n  display: none !important;\n  visibility: hidden !important;\n  height: 0 !important;\n  min-height: 0 !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  pointer-events: none !important;\n}`;
}

/**
 * Làm sạch payload JSON của YouTube Player / InitialData bằng cách gỡ các trường quảng cáo
 * (`adPlacements`, `playerAds`, `adSlots`...) mà không ảnh hưởng luồng video chính.
 */
export function sanitizeYouTubePayload<T extends Record<string, unknown>>(payload: T): T {
  if (!payload || typeof payload !== 'object') return payload;
  const copy = { ...payload };
  stripAdFields(copy, [...AD_PLAYER_FIELDS, ...AD_PAGE_FIELDS]);
  return copy;
}
