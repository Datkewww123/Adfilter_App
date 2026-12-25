import { stripAdFields } from '../adFields';
import { isProtectedHost } from '../whitelist';

export type MediaStreamFormat = 'hls' | 'mp4' | 'webm';

export interface CleanMediaStream {
  url: string;
  format: MediaStreamFormat;
  title: string;
  host: string;
  mimeType: string;
  subtitleUrls: string[];
  adSegmentsStripped: number;
  isClean: boolean;
  blockedReason?: string;
}

const AD_MEDIA_HOST_PATTERNS = [
  'doubleclick.net',
  'googlesyndication.com',
  'imasdk.googleapis.com',
  'googleadservices.com',
  'dai.google.com',
  'adservice.google.com',
  'adnxs.com',
  'taboola.com',
  'outbrain.com',
  'pubmatic.com',
  'rubiconproject.com',
  'admicro.vn',
] as const;

const AD_PATH_MARKERS = [
  '/pagead/',
  '/ad_break',
  '/adbreak',
  '/vast/',
  '/vmap/',
  '/preroll',
  '/midroll',
  '/postroll',
  '/ads/',
  '/adserver',
] as const;

/**
 * Script tiêm vào WebView để dò các luồng media HLS (.m3u8) / MP4 / WebM
 * đang phát mà không đọc cookie, mật khẩu hay can thiệp trang ngân hàng/SSO.
 */
export const WEBVIEW_MEDIA_PROBE_SCRIPT = `(function(){
  try {
    var urls = [];
    document.querySelectorAll('video, video source').forEach(function(el){
      var s = el.currentSrc || el.src;
      if (s && /^https?:\\/\\//i.test(s)) urls.push(s);
    });
    if (performance && performance.getEntriesByType) {
      performance.getEntriesByType('resource').forEach(function(e){
        if (e && e.name && /\\.(m3u8|mp4|webm)(\\?|$)|videoplayback/i.test(e.name)) {
          urls.push(e.name);
        }
      });
    }
    return Array.from(new Set(urls));
  } catch (_) {
    return [];
  }
})();`;

function matchesAdDomain(host: string, extraAdHosts: readonly string[] = []): boolean {
  const lower = host.toLowerCase();
  const checkList = [...AD_MEDIA_HOST_PATTERNS, ...extraAdHosts];
  return checkList.some((adHost) => {
    const clean = adHost.trim().toLowerCase();
    return clean.length > 0 && (lower === clean || lower.endsWith(`.${clean}`));
  });
}

function isAdMediaUrl(rawUrl: string, extraAdHosts: readonly string[] = []): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return true;
  }
  const host = parsed.hostname.toLowerCase();
  if (matchesAdDomain(host, extraAdHosts)) return true;

  const lowerPath = parsed.pathname.toLowerCase();
  if (AD_PATH_MARKERS.some((marker) => lowerPath.includes(marker))) {
    return true;
  }

  // Tham số quảng cáo phổ biến trên googlevideo.com/videoplayback
  if (
    parsed.searchParams.get('ctier') === 'L' ||
    parsed.searchParams.has('oad') ||
    parsed.searchParams.has('adformat')
  ) {
    return true;
  }

  return false;
}

function detectFormat(parsed: URL): { format: MediaStreamFormat; mimeType: string } | null {
  const path = parsed.pathname.toLowerCase();
  if (path.endsWith('.m3u8')) {
    return { format: 'hls', mimeType: 'application/vnd.apple.mpegurl' };
  }
  if (path.endsWith('.mp4')) {
    return { format: 'mp4', mimeType: 'video/mp4' };
  }
  if (path.endsWith('.webm')) {
    return { format: 'webm', mimeType: 'video/webm' };
  }
  if (
    parsed.hostname.toLowerCase().endsWith('googlevideo.com') &&
    path.includes('/videoplayback')
  ) {
    return { format: 'mp4', mimeType: 'video/mp4' };
  }
  return null;
}

/**
 * Làm sạch manifest HLS (.m3u8), loại bỏ các đoạn quảng cáo chèn luồng SSAI/SCTE-35
 * (`#EXT-X-CUE-OUT`..`#EXT-X-CUE-IN`, `SCTE35-OUT`, `com.apple.hls.interstitial`)
 * và segment trỏ tới máy chủ quảng cáo bên thứ ba.
 */
export function sanitizeHlsManifest(
  manifestText: string,
  extraAdHosts: readonly string[] = [],
): { cleanedManifest: string; strippedAdSegments: number } {
  const lines = manifestText.split(/\r?\n/);
  const output: string[] = [];
  let inCueAdBlock = false;
  let pendingExtInf: string | null = null;
  let strippedAdSegments = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (/^#EXT-X-CUE-OUT\b/i.test(line)) {
      inCueAdBlock = true;
      strippedAdSegments += 1;
      continue;
    }
    if (/^#EXT-X-CUE-IN\b/i.test(line)) {
      inCueAdBlock = false;
      continue;
    }
    if (inCueAdBlock) {
      if (line && !line.startsWith('#')) {
        strippedAdSegments += 1;
      }
      continue;
    }

    if (
      /^#EXT-X-DATERANGE\b/i.test(line) &&
      (/SCTE35-OUT/i.test(line) || /com\.apple\.hls\.interstitial/i.test(line))
    ) {
      strippedAdSegments += 1;
      continue;
    }

    if (/^#EXTINF:/i.test(line)) {
      pendingExtInf = rawLine;
      continue;
    }

    if (line && !line.startsWith('#')) {
      const looksLikeAdSegment =
        (/^https?:\/\//i.test(line) && isAdMediaUrl(line, extraAdHosts)) ||
        /\/(ad_?break|adsegment|preroll|midroll|dai-ad)/i.test(line);

      if (looksLikeAdSegment) {
        pendingExtInf = null;
        strippedAdSegments += 1;
        continue;
      }

      if (pendingExtInf !== null) {
        output.push(pendingExtInf);
        pendingExtInf = null;
      }
      output.push(rawLine);
      continue;
    }

    if (pendingExtInf !== null) {
      output.push(pendingExtInf);
      pendingExtInf = null;
    }
    output.push(rawLine);
  }

  return {
    cleanedManifest: output.join('\n'),
    strippedAdSegments,
  };
}

/**
 * Trích xuất danh sách luồng video sạch (.m3u8 / .mp4 / .webm) từ các request của trang web.
 * Tuyệt đối trả mảng rỗng trên trang ngân hàng, thanh toán và SSO (`PROTECTED_DOMAINS`).
 */
export function extractCleanMediaStreams(
  pageUrl: string,
  candidateUrls: readonly string[],
  pageTitle: string = 'Video',
  subtitleUrls: readonly string[] = [],
  extraMetadata?: Record<string, unknown>,
): CleanMediaStream[] {
  let pageHost = '';
  try {
    pageHost = new URL(pageUrl).hostname.toLowerCase();
  } catch {
    pageHost = '';
  }

  if (pageHost && isProtectedHost(pageHost)) {
    return [];
  }

  const sanitizedMeta = extraMetadata
    ? (stripAdFields(extraMetadata) as { adFieldsRemoved?: number })
    : undefined;
  const metaStrippedCount =
    typeof sanitizedMeta?.adFieldsRemoved === 'number' ? sanitizedMeta.adFieldsRemoved : 0;

  const cleanSubtitles = subtitleUrls.filter((sub) => /^https?:\/\//i.test(sub.trim()));
  const seen = new Set<string>();
  const streams: CleanMediaStream[] = [];
  let blockedCandidatesCount = 0;

  for (const rawCandidate of candidateUrls) {
    const trimmed = rawCandidate.trim();
    if (!trimmed || seen.has(trimmed)) continue;

    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      continue;
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;

    if (isProtectedHost(parsed.hostname)) continue;

    if (isAdMediaUrl(trimmed)) {
      blockedCandidatesCount += 1;
      continue;
    }

    const fmt = detectFormat(parsed);
    if (!fmt) continue;

    seen.add(trimmed);
    streams.push({
      url: trimmed,
      format: fmt.format,
      title: pageTitle.trim() || 'Video',
      host: parsed.hostname.toLowerCase(),
      mimeType: fmt.mimeType,
      subtitleUrls: [...cleanSubtitles],
      adSegmentsStripped: blockedCandidatesCount + metaStrippedCount,
      isClean: true,
    });
  }

  // Cập nhật tổng số ad candidate đã lọc đồng nhất cho luồng đầu tiên
  if (streams.length > 0 && streams[0]) {
    streams[0].adSegmentsStripped = blockedCandidatesCount + metaStrippedCount;
  }

  return streams;
}
