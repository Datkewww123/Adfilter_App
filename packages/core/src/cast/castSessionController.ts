import { type CastDevice, isPrivateLanIp } from './dlnaUpnpProtocol';
import type { CleanMediaStream } from './mediaStreamExtractor';

export type CastPlaybackState =
  | 'IDLE'
  | 'CONNECTING'
  | 'BUFFERING'
  | 'PLAYING'
  | 'PAUSED'
  | 'ENDED';

export interface CastSubtitleTrack {
  id: string;
  label: string;
  language: string;
  url: string;
}

export interface CastQueueItem {
  id: string;
  stream: CleanMediaStream;
  durationSec: number;
  subtitles: CastSubtitleTrack[];
}

export interface CastSessionSnapshot {
  connectedDevice: CastDevice | null;
  playbackState: CastPlaybackState;
  queue: CastQueueItem[];
  currentIndex: number;
  positionSec: number;
  volumePercent: number;
  muted: boolean;
  activeSubtitleId: string | null;
  autoAdvance: boolean;
  adSegmentsPrevented: number;
}

export interface CastOperationResult {
  ok: boolean;
  reason?: string;
  snapshot: CastSessionSnapshot;
}

/**
 * Bộ điều khiển phiên truyền phát hợp nhất cho Google Cast, Apple AirPlay 2 và DLNA/UPnP.
 * Ràng buộc bảo mật: từ chối kết nối DLNA tới địa chỉ không thuộc mạng LAN RFC1918 (chống SSRF).
 */
export class CastSessionController {
  private connectedDevice: CastDevice | null = null;
  private playbackState: CastPlaybackState = 'IDLE';
  private queue: CastQueueItem[] = [];
  private currentIndex = 0;
  private positionSec = 0;
  private volumePercent = 70;
  private muted = false;
  private activeSubtitleId: string | null = null;
  private autoAdvance = true;
  private adSegmentsPrevented = 0;

  connect(device: CastDevice): CastOperationResult {
    if (device.protocol === 'dlna' && !isPrivateLanIp(device.host)) {
      return {
        ok: false,
        reason: 'DLNA_NON_LAN_HOST_REJECTED',
        snapshot: this.getSnapshot(),
      };
    }
    this.connectedDevice = { ...device };
    this.playbackState = 'IDLE';
    return { ok: true, snapshot: this.getSnapshot() };
  }

  disconnect(): CastSessionSnapshot {
    this.connectedDevice = null;
    this.playbackState = 'IDLE';
    this.positionSec = 0;
    this.activeSubtitleId = null;
    return this.getSnapshot();
  }

  loadQueue(items: readonly CastQueueItem[], startIndex: number = 0): CastOperationResult {
    if (items.length === 0) {
      return { ok: false, reason: 'EMPTY_QUEUE', snapshot: this.getSnapshot() };
    }
    this.queue = items.map((item) => ({
      ...item,
      stream: { ...item.stream, subtitleUrls: [...item.stream.subtitleUrls] },
      subtitles: item.subtitles.map((s) => ({ ...s })),
    }));
    this.currentIndex = Math.max(0, Math.min(items.length - 1, startIndex));
    this.positionSec = 0;
    this.adSegmentsPrevented = items.reduce(
      (sum, item) => sum + Math.max(0, item.stream.adSegmentsStripped),
      0,
    );
    this.playbackState = this.connectedDevice ? 'PLAYING' : 'IDLE';
    return { ok: true, snapshot: this.getSnapshot() };
  }

  play(): CastSessionSnapshot {
    if (this.connectedDevice && this.queue.length > 0) {
      this.playbackState = 'PLAYING';
    }
    return this.getSnapshot();
  }

  pause(): CastSessionSnapshot {
    if (this.playbackState === 'PLAYING' || this.playbackState === 'BUFFERING') {
      this.playbackState = 'PAUSED';
    }
    return this.getSnapshot();
  }

  seek(seconds: number): CastSessionSnapshot {
    const activeItem = this.queue[this.currentIndex];
    const maxSec = activeItem ? Math.max(0, activeItem.durationSec) : 0;
    this.positionSec = Math.max(0, Math.min(maxSec, Math.round(seconds)));
    return this.getSnapshot();
  }

  seekBy(deltaSeconds: number): CastSessionSnapshot {
    return this.seek(this.positionSec + deltaSeconds);
  }

  setVolume(percent: number): CastSessionSnapshot {
    this.volumePercent = Math.max(0, Math.min(100, Math.round(percent)));
    if (this.volumePercent > 0 && this.muted) {
      this.muted = false;
    }
    return this.getSnapshot();
  }

  toggleMute(): CastSessionSnapshot {
    this.muted = !this.muted;
    return this.getSnapshot();
  }

  selectSubtitle(subtitleId: string | null): CastSessionSnapshot {
    if (subtitleId === null) {
      this.activeSubtitleId = null;
      return this.getSnapshot();
    }
    const activeItem = this.queue[this.currentIndex];
    if (activeItem?.subtitles.some((s) => s.id === subtitleId)) {
      this.activeSubtitleId = subtitleId;
    }
    return this.getSnapshot();
  }

  setAutoAdvance(enabled: boolean): CastSessionSnapshot {
    this.autoAdvance = enabled;
    return this.getSnapshot();
  }

  nextTrack(): CastSessionSnapshot {
    if (this.currentIndex + 1 < this.queue.length) {
      this.currentIndex += 1;
      this.positionSec = 0;
      this.activeSubtitleId = null;
      this.playbackState = this.connectedDevice ? 'PLAYING' : 'IDLE';
    }
    return this.getSnapshot();
  }

  previousTrack(): CastSessionSnapshot {
    if (this.currentIndex > 0) {
      this.currentIndex -= 1;
      this.positionSec = 0;
      this.activeSubtitleId = null;
      this.playbackState = this.connectedDevice ? 'PLAYING' : 'IDLE';
    } else {
      this.positionSec = 0;
    }
    return this.getSnapshot();
  }

  /**
   * Khi tập hiện tại phát xong: tự chuyển tập kế tiếp mượt mà nếu autoAdvance = true.
   */
  onTrackEnded(): CastSessionSnapshot {
    if (this.autoAdvance && this.currentIndex + 1 < this.queue.length) {
      return this.nextTrack();
    }
    this.playbackState = 'ENDED';
    return this.getSnapshot();
  }

  getSnapshot(): CastSessionSnapshot {
    return {
      connectedDevice: this.connectedDevice ? { ...this.connectedDevice } : null,
      playbackState: this.playbackState,
      queue: this.queue.map((item) => ({
        ...item,
        stream: { ...item.stream },
        subtitles: item.subtitles.map((s) => ({ ...s })),
      })),
      currentIndex: this.currentIndex,
      positionSec: this.positionSec,
      volumePercent: this.volumePercent,
      muted: this.muted,
      activeSubtitleId: this.activeSubtitleId,
      autoAdvance: this.autoAdvance,
      adSegmentsPrevented: this.adSegmentsPrevented,
    };
  }

  reset(): void {
    this.connectedDevice = null;
    this.playbackState = 'IDLE';
    this.queue = [];
    this.currentIndex = 0;
    this.positionSec = 0;
    this.volumePercent = 70;
    this.muted = false;
    this.activeSubtitleId = null;
    this.autoAdvance = true;
    this.adSegmentsPrevented = 0;
  }
}
