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
}

/**
 * Sinh gói script `mobile-inject.js` tự khép kín (IIFE) để tiêm vào Android WebView
 * ở thời điểm `document-start` (hoặc `onPageStarted`).
 * - Tiêm stylesheet ẩn phần tử quảng cáo (Cosmetic Filtering).
 * - Trên YouTube: gỡ bỏ `adPlacements`/`playerAds`/`adSlots` khỏi JSON player và tự động tua/bấm nút Skip Ad.
 * - Khi bật `enableElementPicker`: cho phép người dùng chạm vào banner quảng cáo trên màn hình để tạo rule tùy chỉnh.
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
  const cssText = buildCosmeticStylesheet(selectors);
  const isYt = isYouTubeHost(host) && (options.enableYouTubeDefuser ?? true);
  const adKeys = JSON.stringify([...new Set([...AD_PLAYER_FIELDS, ...AD_PAGE_FIELDS])]);
  const enablePicker = Boolean(options.enableElementPicker);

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
  function stripYtAds(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    for (var i = 0; i < AD_KEYS.length; i++) {
      var k = AD_KEYS[i];
      if (k in obj) {
        try { delete obj[k]; } catch (_) {}
      }
    }
    return obj;
  }
  var origParse = JSON.parse;
  JSON.parse = function(text, reviver) {
    var data = origParse.call(this, text, reviver);
    if (data && typeof data === 'object') {
      stripYtAds(data);
    }
    return data;
  };
  setInterval(function() {
    var skipBtn = document.querySelector('.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button');
    if (skipBtn && typeof skipBtn.click === 'function') {
      skipBtn.click();
    }
    var player = document.querySelector('#movie_player.ad-showing video');
    if (player && Number.isFinite(player.duration) && player.duration > 0 && player.duration < 180) {
      player.muted = true;
      player.currentTime = player.duration;
    }
  }, 450);`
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
