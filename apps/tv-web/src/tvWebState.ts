import {
  type CleanMediaStream,
  SMART_DNS_ENDPOINTS,
  type SmartDnsPairingSession,
  SmartDnsMetricsTracker,
  SmartDnsPairingManager,
  extractCleanMediaStreams,
  isProtectedHost,
} from '@adfilter/core';
import type { TvRemoteAction } from './remotes/tizenOneRemote';

export type TvWebPlatform = 'tizen' | 'webos' | 'browser';
export type TvWebFocusId =
  | 'pairing'
  | 'stats'
  | 'receiver'
  | 'play-pause'
  | 'seek-back'
  | 'seek-fwd';

export interface CastReceiveRequest {
  pageUrl: string;
  candidateUrls: readonly string[];
  title: string;
  seekSec?: number;
}

export interface CastReceiveResult {
  accepted: boolean;
  reason?: 'PROTECTED_DOMAIN' | 'NO_CLEAN_STREAM';
  stream?: CleanMediaStream;
  strippedAdCount: number;
}

export interface TvWebAppSnapshot {
  platform: TvWebPlatform;
  pairing: SmartDnsPairingSession;
  endpoints: typeof SMART_DNS_ENDPOINTS;
  blockedQueries: number;
  allowedQueries: number;
  p95LatencyMs: number;
  focusedId: TvWebFocusId;
  playbackState: 'IDLE' | 'PLAYING' | 'PAUSED';
  activeStream: CleanMediaStream | null;
  positionSec: number;
}

const FOCUS_ORDER: readonly TvWebFocusId[] = [
  'pairing',
  'stats',
  'receiver',
  'seek-back',
  'play-pause',
  'seek-fwd',
];

/**
 * Bộ điều khiển trung tâm cho `apps/tv-web` (Samsung Tizen `.wgt` & LG webOS `.ipk`):
 * - Quản lý mã ghép nối Smart DNS 6 ký tự (`ADF-XXX-XXX`) & QR URI
 * - Thống kê truy vấn QC/ACR đã chặn (0 log lịch sử truy vấn)
 * - Custom Cast Receiver lọc sạch quảng cáo HLS/MP4 & từ chối tuyệt đối `PROTECTED_DOMAINS`
 * - Xử lý D-Pad / phím Media thống nhất cho cả Samsung One Remote & LG Magic Remote
 */
export class TvWebAppController {
  private readonly platform: TvWebPlatform;
  private readonly pairingManager: SmartDnsPairingManager;
  private readonly metrics = new SmartDnsMetricsTracker();
  private pairing: SmartDnsPairingSession;
  private focusedId: TvWebFocusId = 'pairing';
  private playbackState: 'IDLE' | 'PLAYING' | 'PAUSED' = 'IDLE';
  private activeStream: CleanMediaStream | null = null;
  private positionSec = 0;

  constructor(platform: TvWebPlatform = 'browser', hmacKey?: string) {
    this.platform = platform;
    this.pairingManager = new SmartDnsPairingManager({ hmacKey });
    this.pairing = this.pairingManager.createPairingSession(`${platform}-tv`);
  }

  refreshPairingCode(nowMs: number = Date.now()): SmartDnsPairingSession {
    this.pairing = this.pairingManager.createPairingSession(`${this.platform}-tv`, nowMs);
    return { ...this.pairing };
  }

  recordDnsStats(blocked: number, allowed: number, latencyMs: number = 0.8): void {
    const safeBlocked = Math.max(0, Math.floor(blocked));
    const safeAllowed = Math.max(0, Math.floor(allowed));
    this.metrics.blockedQueries += safeBlocked;
    this.metrics.allowedQueries += safeAllowed;
    this.metrics.totalQueries += safeBlocked + safeAllowed;
    this.metrics.recordLatency(latencyMs);
  }

  receiveCleanCastPayload(request: CastReceiveRequest): CastReceiveResult {
    let host = '';
    try {
      host = new URL(request.pageUrl).hostname.toLowerCase();
    } catch {
      host = '';
    }
    if (host && isProtectedHost(host)) {
      return { accepted: false, reason: 'PROTECTED_DOMAIN', strippedAdCount: 0 };
    }

    const streams = extractCleanMediaStreams(
      request.pageUrl,
      request.candidateUrls,
      request.title,
    );
    const firstClean = streams[0];
    if (!firstClean) {
      return { accepted: false, reason: 'NO_CLEAN_STREAM', strippedAdCount: 0 };
    }

    this.activeStream = firstClean;
    this.playbackState = 'PLAYING';
    this.positionSec = Math.max(0, Math.floor(request.seekSec ?? 0));
    this.focusedId = 'play-pause';
    return {
      accepted: true,
      stream: { ...firstClean },
      strippedAdCount: firstClean.adSegmentsStripped,
    };
  }

  togglePlayPause(): void {
    if (!this.activeStream) return;
    this.playbackState = this.playbackState === 'PLAYING' ? 'PAUSED' : 'PLAYING';
  }

  seekBy(deltaSec: number): void {
    this.positionSec = Math.max(0, Math.floor(this.positionSec + deltaSec));
  }

  stopPlayback(): void {
    this.activeStream = null;
    this.playbackState = 'IDLE';
    this.positionSec = 0;
  }

  handleRemoteAction(action: TvRemoteAction): { shouldExitApp: boolean } {
    switch (action) {
      case 'PLAY_PAUSE':
        this.togglePlayPause();
        return { shouldExitApp: false };
      case 'PLAY':
        if (this.activeStream) this.playbackState = 'PLAYING';
        return { shouldExitApp: false };
      case 'PAUSE':
        if (this.activeStream) this.playbackState = 'PAUSED';
        return { shouldExitApp: false };
      case 'REWIND':
        this.seekBy(-15);
        return { shouldExitApp: false };
      case 'FAST_FORWARD':
        this.seekBy(15);
        return { shouldExitApp: false };
      case 'RIGHT':
      case 'DOWN': {
        const idx = FOCUS_ORDER.indexOf(this.focusedId);
        this.focusedId = FOCUS_ORDER[(idx + 1) % FOCUS_ORDER.length] ?? 'pairing';
        return { shouldExitApp: false };
      }
      case 'LEFT':
      case 'UP': {
        const idx = FOCUS_ORDER.indexOf(this.focusedId);
        const prevIdx = (idx - 1 + FOCUS_ORDER.length) % FOCUS_ORDER.length;
        this.focusedId = FOCUS_ORDER[prevIdx] ?? 'pairing';
        return { shouldExitApp: false };
      }
      case 'SELECT':
        if (this.focusedId === 'pairing') this.refreshPairingCode();
        else if (this.focusedId === 'play-pause') this.togglePlayPause();
        else if (this.focusedId === 'seek-back') this.seekBy(-15);
        else if (this.focusedId === 'seek-fwd') this.seekBy(15);
        return { shouldExitApp: false };
      case 'BACK':
        if (this.playbackState !== 'IDLE') {
          this.stopPlayback();
          this.focusedId = 'pairing';
          return { shouldExitApp: false };
        }
        return { shouldExitApp: true };
      default:
        return { shouldExitApp: false };
    }
  }

  getSnapshot(): TvWebAppSnapshot {
    const snap = this.metrics.snapshot();
    return {
      platform: this.platform,
      pairing: { ...this.pairing },
      endpoints: SMART_DNS_ENDPOINTS,
      blockedQueries: snap.blockedQueries,
      allowedQueries: snap.allowedQueries,
      p95LatencyMs: snap.p95LatencyMs,
      focusedId: this.focusedId,
      playbackState: this.playbackState,
      activeStream: this.activeStream ? { ...this.activeStream } : null,
      positionSec: this.positionSec,
    };
  }
}
