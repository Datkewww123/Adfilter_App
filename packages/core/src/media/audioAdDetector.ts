export const DEFAULT_AUDIO_AD_PACKAGES = [
  'com.spotify.music',
  'com.spotify.lite',
  'com.soundcloud.android',
  'com.aspiro.tidal',
] as const;

export const AUDIO_AD_WATCHDOG_MS = 45_000;
export const PODCAST_MIN_DURATION_MS = 300_000;
export const SHORT_AD_MAX_DURATION_MS = 35_000;

export interface AudioPlaybackMetadata {
  packageName: string;
  title: string;
  artist?: string;
  album?: string;
  mediaId?: string;
  mediaUri?: string;
  durationMs?: number;
  isAdvertisementFlag?: boolean;
  isPlaying?: boolean;
  timestampMs?: number;
}

export interface AudioAdDetectionResult {
  isAdvertisement: boolean;
  confidence: 'high' | 'medium' | 'low' | 'none';
  signals: string[];
  exemptReason?: 'PACKAGE_NOT_MONITORED' | 'PODCAST_DURATION_EXEMPT';
}

export interface AudioMuteActionResult {
  action: 'MUTE' | 'RESTORE' | 'NONE';
  targetVolume: number | null;
  reason: string;
  detection?: AudioAdDetectionResult;
}

export interface AudioMuteSnapshot {
  isMutedByAdFilter: boolean;
  previousVolume: number | null;
  mutedAtMs: number | null;
  userOverrodeVolume: boolean;
  adsMutedCount: number;
}

const AD_TITLE_TERMS = [
  'advertisement',
  'quảng cáo',
  'quang cao',
  'spotify',
  'sponsored',
  'werbung',
  'publicité',
  'anuncio',
  'ad',
] as const;

const APP_GENERIC_ARTISTS = new Set([
  '',
  'spotify',
  'soundcloud',
  'tidal',
  'advertisement',
  'quảng cáo',
  'sponsored',
]);

function normalizeText(value: string | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

function isGenericOrEmptyArtist(artist: string | undefined): boolean {
  return APP_GENERIC_ARTISTS.has(normalizeText(artist));
}

function hasAdTitleMatch(title: string): boolean {
  const normalized = normalizeText(title);
  if (!normalized) return false;
  return AD_TITLE_TERMS.some((term) => normalized === term || normalized.startsWith(`${term} `));
}

/**
 * Nhận diện quảng cáo âm thanh đa tín hiệu (chỉ chạy cục bộ trên RAM, không lưu thông báo).
 * Miễn trừ Podcast / Audiobook dài >= 5 phút khi không có cờ quảng cáo hoặc URI spotify:ad:.
 */
export function detectAudioAdvertisement(
  meta: AudioPlaybackMetadata,
  monitoredPackages: readonly string[] = DEFAULT_AUDIO_AD_PACKAGES,
): AudioAdDetectionResult {
  const pkg = meta.packageName.trim().toLowerCase();
  const allowed = monitoredPackages.some((p) => p.trim().toLowerCase() === pkg);
  if (!allowed) {
    return {
      isAdvertisement: false,
      confidence: 'none',
      signals: [],
      exemptReason: 'PACKAGE_NOT_MONITORED',
    };
  }

  const signals: string[] = [];
  const mediaId = normalizeText(meta.mediaId);
  const mediaUri = normalizeText(meta.mediaUri);

  if (meta.isAdvertisementFlag === true) {
    signals.push('METADATA_KEY_ADVERTISEMENT');
  }
  if (mediaId.startsWith('spotify:ad:') || mediaUri.startsWith('spotify:ad:')) {
    signals.push('SPOTIFY_AD_URI');
  }

  const hasStrongSignal = signals.length > 0;
  if (
    !hasStrongSignal &&
    typeof meta.durationMs === 'number' &&
    meta.durationMs >= PODCAST_MIN_DURATION_MS
  ) {
    return {
      isAdvertisement: false,
      confidence: 'none',
      signals: [],
      exemptReason: 'PODCAST_DURATION_EXEMPT',
    };
  }

  if (hasAdTitleMatch(meta.title)) {
    if (isGenericOrEmptyArtist(meta.artist)) {
      signals.push('AD_TITLE_WITH_EMPTY_OR_APP_ARTIST');
    } else if (
      typeof meta.durationMs === 'number' &&
      meta.durationMs > 0 &&
      meta.durationMs <= SHORT_AD_MAX_DURATION_MS
    ) {
      signals.push('AD_TITLE_WITH_SHORT_DURATION');
    }
  }

  if (
    !hasStrongSignal &&
    typeof meta.durationMs === 'number' &&
    meta.durationMs > 0 &&
    meta.durationMs <= SHORT_AD_MAX_DURATION_MS &&
    isGenericOrEmptyArtist(meta.artist)
  ) {
    signals.push('SHORT_DURATION_GENERIC_ARTIST');
  }

  if (signals.length === 0) {
    return { isAdvertisement: false, confidence: 'none', signals: [] };
  }

  const confidence: AudioAdDetectionResult['confidence'] = hasStrongSignal
    ? 'high'
    : signals.includes('AD_TITLE_WITH_EMPTY_OR_APP_ARTIST') ||
        signals.includes('AD_TITLE_WITH_SHORT_DURATION')
      ? 'medium'
      : 'low';

  return {
    isAdvertisement: true,
    confidence,
    signals,
  };
}

/**
 * State machine quản lý tắt tiếng tạm thời khi phát quảng cáo audio trên Android.
 * Bao gồm: watchdog 45 giây tự mở tiếng và tôn trọng nếu người dùng tự chỉnh âm lượng.
 */
export class AudioMuteStateMachine {
  private isMutedByAdFilter = false;
  private previousVolume: number | null = null;
  private mutedAtMs: number | null = null;
  private userOverrodeVolume = false;
  private adsMutedCount = 0;

  evaluate(
    meta: AudioPlaybackMetadata,
    currentVolume: number,
    nowMs: number = meta.timestampMs ?? Date.now(),
    monitoredPackages: readonly string[] = DEFAULT_AUDIO_AD_PACKAGES,
  ): AudioMuteActionResult {
    const detection = detectAudioAdvertisement(meta, monitoredPackages);

    if (detection.isAdvertisement) {
      if (this.userOverrodeVolume) {
        return {
          action: 'NONE',
          targetVolume: null,
          reason: 'USER_VOLUME_OVERRIDE_RESPECTED',
          detection,
        };
      }

      if (!this.isMutedByAdFilter) {
        this.previousVolume = Math.max(0, currentVolume);
        this.isMutedByAdFilter = true;
        this.mutedAtMs = nowMs;
        this.adsMutedCount += 1;
        return {
          action: 'MUTE',
          targetVolume: 0,
          reason: `AD_DETECTED:${detection.signals.join(',')}`,
          detection,
        };
      }

      return {
        action: 'NONE',
        targetVolume: null,
        reason: 'ALREADY_MUTED_FOR_AD',
        detection,
      };
    }

    // Chuyển sang bài nhạc hoặc podcast thật -> reset override & khôi phục âm lượng
    this.userOverrodeVolume = false;
    if (this.isMutedByAdFilter) {
      const restoreTo = this.previousVolume ?? currentVolume;
      this.isMutedByAdFilter = false;
      this.previousVolume = null;
      this.mutedAtMs = null;
      return {
        action: 'RESTORE',
        targetVolume: restoreTo,
        reason: detection.exemptReason ?? 'CONTENT_RESUMED',
        detection,
      };
    }

    return {
      action: 'NONE',
      targetVolume: null,
      reason: detection.exemptReason ?? 'NO_AD_DETECTED',
      detection,
    };
  }

  /**
   * Nếu người dùng chủ động tăng âm lượng khi đang bị mute -> nhả quyền điều khiển ngay lập tức.
   */
  notifyUserVolumeChanged(newVolume: number): AudioMuteActionResult {
    if (this.isMutedByAdFilter && newVolume > 0) {
      this.isMutedByAdFilter = false;
      this.previousVolume = null;
      this.mutedAtMs = null;
      this.userOverrodeVolume = true;
      return {
        action: 'NONE',
        targetVolume: null,
        reason: 'USER_MANUAL_UNMUTE',
      };
    }
    return {
      action: 'NONE',
      targetVolume: null,
      reason: 'VOLUME_CHANGE_IGNORED',
    };
  }

  /**
   * Watchdog an toàn: quá 45 giây chưa nhận track mới -> tự động mở lại tiếng.
   */
  checkWatchdog(nowMs: number): AudioMuteActionResult {
    if (
      this.isMutedByAdFilter &&
      this.mutedAtMs !== null &&
      nowMs - this.mutedAtMs >= AUDIO_AD_WATCHDOG_MS
    ) {
      const restoreTo = this.previousVolume ?? 0;
      this.isMutedByAdFilter = false;
      this.previousVolume = null;
      this.mutedAtMs = null;
      return {
        action: 'RESTORE',
        targetVolume: restoreTo,
        reason: 'WATCHDOG_TIMEOUT_45S',
      };
    }
    return {
      action: 'NONE',
      targetVolume: null,
      reason: 'WATCHDOG_OK',
    };
  }

  getSnapshot(): AudioMuteSnapshot {
    return {
      isMutedByAdFilter: this.isMutedByAdFilter,
      previousVolume: this.previousVolume,
      mutedAtMs: this.mutedAtMs,
      userOverrodeVolume: this.userOverrodeVolume,
      adsMutedCount: this.adsMutedCount,
    };
  }

  reset(): void {
    this.isMutedByAdFilter = false;
    this.previousVolume = null;
    this.mutedAtMs = null;
    this.userOverrodeVolume = false;
    this.adsMutedCount = 0;
  }
}
