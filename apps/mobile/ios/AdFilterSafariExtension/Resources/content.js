(function () {
  'use strict';

  const host = (window.location.hostname || '').toLowerCase();
  if (!host) return;

  // Khóa bảo vệ cứng Quy tắc 7: tuyệt đối không can thiệp ngân hàng, ví điện tử, cổng đăng nhập SSO
  const PROTECTED_SUFFIXES = [
    'vietcombank.com.vn',
    'techcombank.com.vn',
    'bidv.com.vn',
    'vietinbank.vn',
    'mbbank.com.vn',
    'tpb.vn',
    'vpbank.com.vn',
    'acb.com.vn',
    'momo.vn',
    'zalopay.vn',
    'vnpay.vn',
    'paypal.com',
    'stripe.com',
    'accounts.google.com',
    'appleid.apple.com',
    'login.microsoftonline.com',
  ];

  const isProtected = PROTECTED_SUFFIXES.some(
    (s) => host === s || host.endsWith('.' + s),
  );
  if (isProtected) return;

  const isYouTube =
    host === 'youtube.com' ||
    host.endsWith('.youtube.com') ||
    host === 'youtu.be';

  const YOUTUBE_SELECTORS = [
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

  const GENERAL_SELECTORS = [
    '.ad-banner',
    '.ad-slot',
    '.ad-container',
    '.adsbox',
    '.sponsored-post',
    '[data-ad-slot]',
    '[data-ad-client]',
    'iframe[src*="doubleclick.net"]',
    'iframe[src*="googlesyndication.com"]',
    '.box-quang-cao',
    '.dantri-ad-box',
    '.tto-ad-wrapper',
  ];

  const activeSelectors = isYouTube ? YOUTUBE_SELECTORS : GENERAL_SELECTORS;
  const css =
    activeSelectors.join(',\n') +
    ' {\n  display: none !important;\n  visibility: hidden !important;\n  height: 0 !important;\n  pointer-events: none !important;\n}';

  function applyCosmeticStyle() {
    const root = document.head || document.documentElement;
    if (!root || document.getElementById('adfilter-safari-style')) return;
    const style = document.createElement('style');
    style.id = 'adfilter-safari-style';
    style.textContent = css;
    root.appendChild(style);
  }

  applyCosmeticStyle();
  document.addEventListener('DOMContentLoaded', applyCosmeticStyle, { once: true });

  if (isYouTube) {
    const AD_KEYS = [
      'adPlacements',
      'playerAds',
      'adSlots',
      'adBreakParams',
      'adBreakHeartbeatParams',
      'adBreaks',
    ];
    const origParse = JSON.parse;
    JSON.parse = function (text, reviver) {
      const data = origParse.call(this, text, reviver);
      if (data && typeof data === 'object') {
        for (let i = 0; i < AD_KEYS.length; i++) {
          if (AD_KEYS[i] in data) {
            try {
              delete data[AD_KEYS[i]];
            } catch (_) {}
          }
        }
      }
      return data;
    };

    setInterval(function () {
      const skipBtn = document.querySelector(
        '.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button',
      );
      if (skipBtn && typeof skipBtn.click === 'function') {
        skipBtn.click();
      }
    }, 500);
  }
})();
