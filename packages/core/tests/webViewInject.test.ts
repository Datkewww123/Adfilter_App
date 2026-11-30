import { describe, expect, it } from 'vitest';
import {
  buildMobileInjectScript,
  normalizePickedSelector,
  shouldInterceptWebViewRequest,
} from '../src/webViewInject';

describe('webViewInject & WebView sub-request interceptor', () => {
  it('intercepts ad network domains and YouTube ad endpoints while allowing video streams', () => {
    expect(
      shouldInterceptWebViewRequest(
        'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js',
        'vnexpress.net',
      ).shouldBlock,
    ).toBe(true);

    expect(
      shouldInterceptWebViewRequest(
        'https://m.youtube.com/youtubei/v1/player/ad_break?key=123',
        'm.youtube.com',
      ).shouldBlock,
    ).toBe(true);

    expect(
      shouldInterceptWebViewRequest(
        'https://rr1---sn-8pxuuxa-i5oe.googlevideo.com/videoplayback?id=123',
        'm.youtube.com',
      ).shouldBlock,
    ).toBe(false);

    expect(
      shouldInterceptWebViewRequest(
        'https://vcbdigibank.vietcombank.com.vn/login',
        'vcbdigibank.vietcombank.com.vn',
      ).reason,
    ).toBe('PROTECTED_HOST');
  });

  it('generates mobile-inject.js with cosmetic stylesheet, YouTube defuser, and bypasses protected hosts', () => {
    const protectedScript = buildMobileInjectScript({
      host: 'vcbdigibank.vietcombank.com.vn',
    });
    expect(protectedScript).toContain('injection bypassed');

    const ytScript = buildMobileInjectScript({
      host: 'm.youtube.com',
      enableElementPicker: true,
    });
    expect(ytScript).toContain('adfilter-cosmetic-style');
    expect(ytScript).toContain('adPlacements');
    expect(ytScript).toContain('ytp-ad-skip-button');
    expect(ytScript).toContain('onElementPicked');
  });

  it('validates and normalizes picked selectors from touch element picker', () => {
    expect(normalizePickedSelector('  .banner-top-ads  ')).toBe('.banner-top-ads');
    expect(normalizePickedSelector('#movie_player')).toBeNull();
    expect(normalizePickedSelector('video')).toBeNull();
    expect(normalizePickedSelector('body')).toBeNull();
  });
});
