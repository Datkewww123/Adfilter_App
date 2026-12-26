import { computeSha256Hex } from '../ruleUpdater';

/**
 * Khách hàng SponsorBlock ẩn danh sử dụng giao thức Hash-Prefix (chỉ gửi 4 ký tự đầu SHA-256 của Video ID).
 * Nhờ đó máy chủ SponsorBlock không biết chính xác người dùng đang xem video nào (tuân thủ Quy tắc 8).
 */

export type SponsorBlockCategory =
  | 'sponsor'
  | 'selfpromo'
  | 'intro'
  | 'outro'
  | 'interaction';

export const DEFAULT_SPONSORBLOCK_CATEGORIES: readonly SponsorBlockCategory[] = [
  'sponsor',
  'selfpromo',
  'intro',
] as const;

export interface SponsorSegment {
  uuid: string;
  category: SponsorBlockCategory;
  startSec: number;
  endSec: number;
}

const VALID_VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const VALID_CATEGORIES = new Set<string>([
  'sponsor',
  'selfpromo',
  'intro',
  'outro',
  'interaction',
]);

/**
 * Trích xuất YouTube Video ID (11 ký tự) từ URL m.youtube.com, www.youtube.com, youtu.be, /shorts/, /embed/.
 */
export function extractYouTubeVideoId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(normalized);
    const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');

    let candidate: string | null = null;
    if (host === 'youtu.be') {
      candidate = url.pathname.replace(/^\/+/, '').split('/')[0] ?? null;
    } else if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'music.youtube.com') {
      if (url.pathname === '/watch') {
        candidate = url.searchParams.get('v');
      } else {
        const match = /^\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{11})(?:[/?#]|$)/.exec(
          url.pathname,
        );
        candidate = match?.[1] ?? null;
      }
    }

    if (candidate && VALID_VIDEO_ID_REGEX.test(candidate)) {
      return candidate;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Tính 4 ký tự hex đầu tiên của SHA-256(videoId) để truy vấn API SponsorBlock ẩn danh.
 */
export function computeSponsorBlockHashPrefix(videoId: string): string {
  const cleaned = videoId.trim();
  if (!VALID_VIDEO_ID_REGEX.test(cleaned)) {
    throw new Error(`Invalid YouTube video ID for SponsorBlock hash prefix: ${cleaned}`);
  }
  return computeSha256Hex(cleaned).slice(0, 4).toLowerCase();
}

/**
 * Dựng URL API SponsorBlock dùng hash-prefix 4 ký tự bảo vệ quyền riêng tư.
 */
export function buildSponsorBlockPrivacyUrl(
  videoId: string,
  categories: readonly SponsorBlockCategory[] = DEFAULT_SPONSORBLOCK_CATEGORIES,
): string {
  const prefix = computeSponsorBlockHashPrefix(videoId);
  const validCats = categories.filter((c) => VALID_CATEGORIES.has(c));
  const encodedCategories = encodeURIComponent(
    JSON.stringify(validCats.length > 0 ? validCats : DEFAULT_SPONSORBLOCK_CATEGORIES),
  );
  return `https://sponsor.ajay.app/api/skipSegments/${prefix}?categories=${encodedCategories}`;
}

/**
 * Lọc phản hồi API SponsorBlock hash-prefix để lấy đúng danh sách đoạn tài trợ của videoId hiện tại.
 */
export function parseSponsorBlockResponse(
  videoId: string,
  payload: unknown,
): SponsorSegment[] {
  const cleanedId = videoId.trim();
  if (!VALID_VIDEO_ID_REGEX.test(cleanedId) || !Array.isArray(payload)) {
    return [];
  }

  const matchedEntry = payload.find(
    (item): item is { videoID?: unknown; segments?: unknown } =>
      Boolean(item) &&
      typeof item === 'object' &&
      (item as { videoID?: unknown }).videoID === cleanedId,
  );
  if (!matchedEntry || !Array.isArray(matchedEntry.segments)) {
    return [];
  }

  const result: SponsorSegment[] = [];
  for (const rawSeg of matchedEntry.segments) {
    if (!rawSeg || typeof rawSeg !== 'object') continue;
    const seg = rawSeg as { UUID?: unknown; category?: unknown; segment?: unknown };
    if (
      typeof seg.UUID !== 'string' ||
      typeof seg.category !== 'string' ||
      !VALID_CATEGORIES.has(seg.category) ||
      !Array.isArray(seg.segment) ||
      seg.segment.length < 2
    ) {
      continue;
    }
    const startSec = Number(seg.segment[0]);
    const endSec = Number(seg.segment[1]);
    if (!Number.isFinite(startSec) || !Number.isFinite(endSec) || startSec < 0 || endSec <= startSec) {
      continue;
    }
    result.push({
      uuid: seg.UUID,
      category: seg.category as SponsorBlockCategory,
      startSec,
      endSec,
    });
  }

  return result.sort((a, b) => a.startSec - b.startSec);
}

/**
 * Tìm đoạn tài trợ đang chứa mốc thời gian phát hiện tại (currentTimeSec).
 */
export function findActiveSponsorSegment(
  currentTimeSec: number,
  segments: readonly SponsorSegment[],
): SponsorSegment | null {
  if (!Number.isFinite(currentTimeSec) || currentTimeSec < 0) {
    return null;
  }
  for (const seg of segments) {
    if (currentTimeSec >= seg.startSec && currentTimeSec < seg.endSec - 0.25) {
      return seg;
    }
  }
  return null;
}
