import { AD_PAGE_FIELDS, AD_PLAYER_FIELDS } from './adFields';
import {
  DEFAULT_COSMETIC_RULES,
  buildCosmeticStylesheet,
  isSafeCosmeticSelector,
  resolveCosmeticSelectorsForHost,
} from './cosmeticEngine';
import { DomainSet, isYouTubeHost, normalizeHost } from './domainMatcher';
import type { CosmeticRule } from './types';
import { isProtectedHost, isUserWhitelisted } from './whitelist';

/**
 * User-Agent sạch chuẩn Chrome/Safari Mobile (loại bỏ `; wv` trên Android WebView)
 * để tránh lỗi Google chặn đăng nhập `403 disallowed_useragent` và đồng bộ 100% tài khoản YouTube thật.
 */
export const CLEAN_MOBILE_USER_AGENTS = {
  android:
    'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  ios:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
} as const;

const YOUTUBE_MOBILE_HIDE_CSS =
  [
    'ytm-promoted-sparkles-web-renderer',
    'ytm-promoted-video-renderer',
    'ytm-companion-ad-renderer',
    'ytm-ad-slot-renderer',
    'ytm-statement-banner-renderer',
    'ytm-mealbar-promo-renderer',
    'ytm-app-promo-banner-renderer',
    '.ad-showing .video-ads',
    '.ytp-ad-overlay-container',
    '.ytp-ad-module',
    '.mobile-topbar-header-endpoint[href*="open_app"]',
  ].join(', ') +
  ' { display: none !important; }\n' +
  'html { touch-action: manipulation; }\n' +
  '* { -webkit-tap-highlight-color: transparent !important; }\n' +
  'ytm-video-with-context-renderer ytm-thumbnail-cover, ytm-media-item .media-item-thumbnail-container { border-radius: 14px !important; overflow: hidden !important; }';

const DEFAULT_AD_DOMAINS = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'adservice.google.com',
  'taboola.com',
  'outbrain.com',
  'criteo.com',
  'popads.net',
  'exoclick.com',
  'clickadu.com',
  'adqc.net',
  'admicro.vn',
  'adtima.vn',
  'eclick.vn',
  'novanet.vn',
] as const;

const defaultAdDomainSet = new DomainSet();
for (const domain of DEFAULT_AD_DOMAINS) {
  defaultAdDomainSet.add(domain);
}

const YOUTUBE_AD_PATH_PATTERNS: readonly RegExp[] = [
  /\/pagead\//i,
  /\/ptracking/i,
  /\/api\/stats\/ads/i,
  /\/youtubei\/v1\/player\/ad_break/i,
  /\/get_midroll_info/i,
];

export interface WebViewInterceptDecision {
  shouldBlock: boolean;
  reason: 'BLOCKED_AD_DOMAIN' | 'BLOCKED_YOUTUBE_AD_PATH' | 'PROTECTED_HOST' | 'WHITELISTED' | 'ALLOWED';
  requestHost: string;
}

/**
 * Quyết định có chặn một sub-request trong trình duyệt WebView tích hợp (`shouldInterceptRequest`) hay không.
 */
export function shouldInterceptWebViewRequest(
  requestUrl: string,
  pageHost: string,
  userWhitelist: readonly string[] = [],
  extraBlockedSet?: DomainSet,
): WebViewInterceptDecision {
  const cleanPageHost = normalizeHost(pageHost);
  const trimmedUrl = requestUrl.trim();
  const hostPart = trimmedUrl.replace(/^[a-z]+:\/\//i, '').split('/')[0] ?? '';
  const requestHost = normalizeHost(hostPart);

  if (!requestHost) {
    return { shouldBlock: false, reason: 'ALLOWED', requestHost: '' };
  }

  // Không bao giờ can thiệp nếu trang đang mở hoặc đích đến là Ngân hàng / Thanh toán / SSO
  if (isProtectedHost(cleanPageHost) || isProtectedHost(requestHost)) {
    return { shouldBlock: false, reason: 'PROTECTED_HOST', requestHost };
  }

  if (
    isUserWhitelisted(cleanPageHost, userWhitelist) ||
    isUserWhitelisted(requestHost, userWhitelist)
  ) {
    return { shouldBlock: false, reason: 'WHITELISTED', requestHost };
  }

  if (defaultAdDomainSet.has(requestHost) || extraBlockedSet?.has(requestHost)) {
    return { shouldBlock: true, reason: 'BLOCKED_AD_DOMAIN', requestHost };
  }

  if (isYouTubeHost(requestHost)) {
    for (const pattern of YOUTUBE_AD_PATH_PATTERNS) {
      if (pattern.test(trimmedUrl)) {
        return { shouldBlock: true, reason: 'BLOCKED_YOUTUBE_AD_PATH', requestHost };
      }
    }
  }

  return { shouldBlock: false, reason: 'ALLOWED', requestHost };
}

export interface MobileInjectOptions {
  host: string;
  cosmeticRules?: readonly CosmeticRule[];
  customUserSelectors?: readonly string[];
  userWhitelist?: readonly string[];
  enableElementPicker?: boolean;
  enableYouTubeDefuser?: boolean;
  enableBackgroundPlayGuard?: boolean;
  enableSponsorBlockBridge?: boolean;
  hideYouTubeOpenAppBanner?: boolean;
}

/**
 * Sinh gói script `mobile-inject.js` tự khép kín (IIFE) để tiêm vào Android WebView / iOS WKWebView
 * ở thời điểm `document-start` (hoặc `injectedJavaScriptBeforeContentLoaded`).
 * - Bypass tuyệt đối 0 can thiệp cho PROTECTED_DOMAINS (ngân hàng, thanh toán, accounts.google.com).
 * - Tiêm stylesheet ẩn phần tử quảng cáo (Cosmetic Filtering).
 * - Trên YouTube: đệ quy gỡ bỏ `adPlacements`/`playerAds`/`adSlots` trong `JSON.parse`, `window.fetch`
 *   và `ytInitialPlayerResponse`, ẩn banner "Mở ứng dụng YouTube", tự bấm Skip Ad / tua nhanh QC.
 * - Hỗ trợ Background Play Guard (phát nền tắt màn hình) và SponsorBlock hash-prefix bridge (Opt-in).
 */
export function buildMobileInjectScript(options: MobileInjectOptions): string {
  const host = normalizeHost(options.host);
  if (!host || isProtectedHost(host) || isUserWhitelisted(host, options.userWhitelist ?? [])) {
    return '/* AdFilter: Protected or Whitelisted host - injection bypassed */';
  }

  const selectors = resolveCosmeticSelectorsForHost(
    host,
    options.cosmeticRules ?? DEFAULT_COSMETIC_RULES,
    options.customUserSelectors ?? [],
    options.userWhitelist ?? [],
  );
  const baseCss = buildCosmeticStylesheet(selectors);
  const isYt = isYouTubeHost(host) && (options.enableYouTubeDefuser ?? true);
  const hideOpenApp = isYt && (options.hideYouTubeOpenAppBanner ?? true);
  const cssText = [baseCss, hideOpenApp ? YOUTUBE_MOBILE_HIDE_CSS : ''].filter(Boolean).join('\n');
  const adKeys = JSON.stringify([...new Set([...AD_PLAYER_FIELDS, ...AD_PAGE_FIELDS])]);
  const enablePicker = Boolean(options.enableElementPicker);
  const enableBgPlay = isYt && Boolean(options.enableBackgroundPlayGuard);
  const enableSponsorBlock = isYt && Boolean(options.enableSponsorBlockBridge);

  return `(function() {
  'use strict';
  if (window.__ADFILTER_INJECTED__) return;
  window.__ADFILTER_INJECTED__ = true;

  var css = ${JSON.stringify(cssText)};
  function injectStyle() {
    if (!css) return;
    var root = document.head || document.documentElement;
    if (!root) return;
    var existing = document.getElementById('adfilter-cosmetic-style');
    if (existing) {
      existing.textContent = css;
      return;
    }
    var style = document.createElement('style');
    style.id = 'adfilter-cosmetic-style';
    style.textContent = css;
    root.appendChild(style);
  }
  injectStyle();
  document.addEventListener('DOMContentLoaded', injectStyle, { once: true });

  ${
    isYt
      ? `var AD_KEYS = ${adKeys};
  function stripYtAdsDeep(obj, depth) {
    if (!obj || typeof obj !== 'object' || depth > 6) return obj;
    for (var i = 0; i < AD_KEYS.length; i++) {
      var k = AD_KEYS[i];
      if (k in obj) {
        try { delete obj[k]; } catch (_) {}
      }
    }
    if (Array.isArray(obj)) {
      for (var j = 0; j < obj.length; j++) {
        stripYtAdsDeep(obj[j], depth + 1);
      }
    } else {
      var keys = Object.keys(obj);
      for (var m = 0; m < keys.length; m++) {
        var val = obj[keys[m]];
        if (val && typeof val === 'object') {
          stripYtAdsDeep(val, depth + 1);
        }
      }
    }
    return obj;
  }

  var origParse = JSON.parse;
  JSON.parse = function(text, reviver) {
    var data = origParse.call(this, text, reviver);
    if (
      typeof text === 'string' &&
      (text.indexOf('adPlacements') !== -1 ||
        text.indexOf('playerAds') !== -1 ||
        text.indexOf('adSlots') !== -1 ||
        text.indexOf('adBreakHeartbeatParams') !== -1) &&
      data &&
      typeof data === 'object'
    ) {
      stripYtAdsDeep(data, 0);
    }
    return data;
  };

  if (typeof window.fetch === 'function') {
    var origFetch = window.fetch.bind(window);
    window.fetch = function(input, init) {
      var urlStr = typeof input === 'string' ? input : (input && input.url ? input.url : '');
      var isPlayerApi = urlStr.indexOf('/youtubei/v1/player') !== -1;
      if (!isPlayerApi) return origFetch(input, init);
      return origFetch(input, init).then(function(response) {
        if (!response || typeof response.clone !== 'function') return response;
        return response.clone().text().then(function(rawText) {
          if (
            rawText.indexOf('adPlacements') === -1 &&
            rawText.indexOf('playerAds') === -1 &&
            rawText.indexOf('adSlots') === -1 &&
            rawText.indexOf('adBreakHeartbeatParams') === -1
          ) {
            return response;
          }
          var json = origParse.call(JSON, rawText);
          stripYtAdsDeep(json, 0);
          var cleanHeaders = new Headers(response.headers);
          cleanHeaders.delete('content-encoding');
          cleanHeaders.delete('content-length');
          cleanHeaders.set('content-type', 'application/json; charset=UTF-8');
          return new Response(JSON.stringify(json), {
            status: response.status,
            statusText: response.statusText,
            headers: cleanHeaders
          });
        }).catch(function() { return response; });
      });
    };
  }

  try {
    var _ytInitialResp = window.ytInitialPlayerResponse;
    if (_ytInitialResp && typeof _ytInitialResp === 'object') {
      stripYtAdsDeep(_ytInitialResp, 0);
    }
    Object.defineProperty(window, 'ytInitialPlayerResponse', {
      configurable: true,
      get: function() { return _ytInitialResp; },
      set: function(nextVal) {
        _ytInitialResp = nextVal && typeof nextVal === 'object' ? stripYtAdsDeep(nextVal, 0) : nextVal;
      }
    });
  } catch (_) {}

  setInterval(function() {
    var adPlayer = document.querySelector('#movie_player.ad-showing');
    if (!adPlayer) return;
    var skipBtn = adPlayer.querySelector('.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button');
    if (skipBtn && typeof skipBtn.click === 'function') {
      skipBtn.click();
    }
    var player = adPlayer.querySelector('video');
    if (player && Number.isFinite(player.duration) && player.duration > 0 && player.duration < 180) {
      player.muted = true;
      player.currentTime = player.duration;
    }
  }, 500);`
      : ''
  }

  ${
    enableBgPlay
      ? `try {
    Object.defineProperty(document, 'hidden', { configurable: true, get: function() { return false; } });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: function() { return 'visible'; } });
  } catch (_) {}
  window.addEventListener('visibilitychange', function(ev) {
    ev.stopImmediatePropagation();
  }, true);
  document.addEventListener('visibilitychange', function(ev) {
    ev.stopImmediatePropagation();
  }, true);`
      : ''
  }

  ${
    enableSponsorBlock
      ? `window.__ADFILTER_SPONSOR_SEGMENTS__ = [];
  window.__ADFILTER_LAST_SPONSOR_UUID__ = null;
  window.__ADFILTER_SET_SPONSOR_SEGMENTS__ = function(segments) {
    window.__ADFILTER_SPONSOR_SEGMENTS__ = Array.isArray(segments) ? segments : [];
    window.__ADFILTER_LAST_SPONSOR_UUID__ = null;
  };
  setInterval(function() {
    var segs = window.__ADFILTER_SPONSOR_SEGMENTS__;
    if (!segs || !segs.length) return;
    var video = document.querySelector('video');
    if (!video || !Number.isFinite(video.currentTime)) return;
    var t = video.currentTime;
    for (var i = 0; i < segs.length; i++) {
      var seg = segs[i];
      if (t >= seg.startSec && t < seg.endSec - 0.25 && window.__ADFILTER_LAST_SPONSOR_UUID__ !== seg.uuid) {
        window.__ADFILTER_LAST_SPONSOR_UUID__ = seg.uuid;
        video.currentTime = seg.endSec;
        if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'SPONSOR_SKIPPED', category: seg.category }));
        }
        break;
      }
    }
  }, 400);`
      : ''
  }

  ${
    enablePicker
      ? `document.addEventListener('click', function(ev) {
    if (!window.__ADFILTER_PICKER_ACTIVE__) return;
    ev.preventDefault();
    ev.stopPropagation();
    var el = ev.target;
    if (!el || !el.tagName) return;
    var tag = el.tagName.toLowerCase();
    if (tag === 'body' || tag === 'html' || tag === 'video' || el.id === 'movie_player') return;
    var sel = el.id ? '#' + el.id : (el.className && typeof el.className === 'string'
      ? '.' + el.className.trim().split(/\\s+/).join('.')
      : tag);
    if (window.AdFilterBridge && typeof window.AdFilterBridge.onElementPicked === 'function') {
      window.AdFilterBridge.onElementPicked(sel);
    }
  }, true);`
      : ''
  }
})();`;
}

/**
 * Chuẩn hóa selector do người dùng chọn từ Element Picker cảm ứng trước khi lưu.
 */
export function normalizePickedSelector(rawSelector: string): string | null {
  const trimmed = rawSelector.trim();
  if (!isSafeCosmeticSelector(trimmed)) return null;
  return trimmed;
}
