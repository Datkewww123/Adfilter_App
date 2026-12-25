export const ADFILTER_DEEP_LINK_SCHEME = 'adfilter' as const;

export interface ParsedSharedUrl {
  rawText: string;
  targetUrl: string | null;
  host: string | null;
  isYouTube: boolean;
  isSupported: boolean;
  reason?: string;
}

const UNSAFE_SCHEME_REGEX = /^\s*(javascript|data|file|vbscript|blob|about):/i;
const HTTP_URL_MATCH_REGEX = /https?:\/\/[^\s<>"'`]+/i;
const SAFE_YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{6,20}$/;

function stripTrailingPunctuation(raw: string): string {
  return raw.replace(/[),.;!?\]}>"']+$/, '');
}

function normalizeYouTubeUrl(url: URL): { normalized: string; host: string; isYouTube: boolean } {
  const host = url.hostname.toLowerCase().replace(/^www\./, '');

  if (host === 'youtu.be') {
    const seg = url.pathname.split('/').filter(Boolean)[0] ?? '';
    if (SAFE_YOUTUBE_ID_REGEX.test(seg)) {
      const next = new URL('https://m.youtube.com/watch');
      next.searchParams.set('v', seg);
      const t = url.searchParams.get('t');
      if (t && /^\d+s?$/.test(t)) {
        next.searchParams.set('t', t);
      }
      return { normalized: next.toString(), host: 'm.youtube.com', isYouTube: true };
    }
    return { normalized: url.toString(), host: 'm.youtube.com', isYouTube: true };
  }

  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
    const next =
      host === 'youtube.com'
        ? new URL(`https://m.youtube.com${url.pathname}${url.search}${url.hash}`)
        : new URL(url.toString());
    // Loại bỏ tham số theo dõi chia sẻ thông dụng
    next.searchParams.delete('si');
    next.searchParams.delete('feature');
    return { normalized: next.toString(), host: next.hostname.toLowerCase(), isYouTube: true };
  }

  return { normalized: url.toString(), host: url.hostname.toLowerCase(), isYouTube: false };
}

/**
 * Phân tích deep link adfilter://open?url=<encoded> thành URL mục tiêu an toàn.
 */
export function parseAdFilterDeepLink(deepLink: string): ParsedSharedUrl {
  const rawText = deepLink.trim();
  if (!rawText) {
    return {
      rawText,
      targetUrl: null,
      host: null,
      isYouTube: false,
      isSupported: false,
      reason: 'EMPTY_DEEP_LINK',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawText);
  } catch {
    return {
      rawText,
      targetUrl: null,
      host: null,
      isYouTube: false,
      isSupported: false,
      reason: 'INVALID_DEEP_LINK',
    };
  }

  const scheme = parsed.protocol.replace(/:$/, '').toLowerCase();
  if (scheme !== ADFILTER_DEEP_LINK_SCHEME) {
    return {
      rawText,
      targetUrl: null,
      host: null,
      isYouTube: false,
      isSupported: false,
      reason: 'UNSUPPORTED_SCHEME',
    };
  }

  const embedded = parsed.searchParams.get('url');
  if (!embedded) {
    return {
      rawText,
      targetUrl: null,
      host: null,
      isYouTube: false,
      isSupported: false,
      reason: 'MISSING_TARGET_URL',
    };
  }

  return extractSharedTargetUrl(embedded);
}

/**
 * Trích xuất & chuẩn hóa URL HTTP/HTTPS an toàn từ văn bản chia sẻ (Android ACTION_SEND)
 * hoặc deep link iOS Share Extension (adfilter://open?url=...).
 */
export function extractSharedTargetUrl(rawInput: string): ParsedSharedUrl {
  const rawText = rawInput.trim();
  if (!rawText) {
    return {
      rawText,
      targetUrl: null,
      host: null,
      isYouTube: false,
      isSupported: false,
      reason: 'EMPTY_INPUT',
    };
  }

  if (UNSAFE_SCHEME_REGEX.test(rawText)) {
    return {
      rawText,
      targetUrl: null,
      host: null,
      isYouTube: false,
      isSupported: false,
      reason: 'UNSAFE_SCHEME',
    };
  }

  if (rawText.toLowerCase().startsWith(`${ADFILTER_DEEP_LINK_SCHEME}://`)) {
    return parseAdFilterDeepLink(rawText);
  }

  const match = rawText.match(HTTP_URL_MATCH_REGEX);
  const candidate = match?.[0] ? stripTrailingPunctuation(match[0]) : '';
  if (!candidate) {
    return {
      rawText,
      targetUrl: null,
      host: null,
      isYouTube: false,
      isSupported: false,
      reason: 'NO_HTTP_URL_FOUND',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      rawText,
      targetUrl: null,
      host: null,
      isYouTube: false,
      isSupported: false,
      reason: 'MALFORMED_URL',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      rawText,
      targetUrl: null,
      host: null,
      isYouTube: false,
      isSupported: false,
      reason: 'UNSAFE_SCHEME',
    };
  }

  const { normalized, host, isYouTube } = normalizeYouTubeUrl(parsed);
  return {
    rawText,
    targetUrl: normalized,
    host,
    isYouTube,
    isSupported: true,
  };
}

/**
 * Tạo deep link adfilter://open?url=<encoded> an toàn để chuyển tiếp từ Share Extension sang app chính.
 */
export function buildAdFilterDeepLink(targetUrl: string): string | null {
  const parsed = extractSharedTargetUrl(targetUrl);
  if (!parsed.isSupported || !parsed.targetUrl) {
    return null;
  }
  return `${ADFILTER_DEEP_LINK_SCHEME}://open?url=${encodeURIComponent(parsed.targetUrl)}`;
}
