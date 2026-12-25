import { NativeModules, Platform } from 'react-native';
import {
  type CastDevice,
  type CastOperationResult,
  type CastProtocol,
  type CastQueueItem,
  CastSessionController,
  type CastSessionSnapshot,
  type CleanMediaStream,
  buildDlnaSoapEnvelope,
  checkProtocolMediaCompatibility,
  extractCleanMediaStreams,
  sanitizeHlsManifest,
} from '@adfilter/core';
import { hasProFeature } from '../billing/billingBridge';

export {
  CastSessionController,
  buildDlnaSoapEnvelope,
  checkProtocolMediaCompatibility,
  extractCleanMediaStreams,
  sanitizeHlsManifest,
};
export type {
  CastDevice,
  CastOperationResult,
  CastProtocol,
  CastQueueItem,
  CastSessionSnapshot,
  CleanMediaStream,
};

interface AdCastNativeModule {
  discoverLanDlnaDevices?: (timeoutMs: number) => Promise<CastDevice[]>;
  sendDlnaSoapCommand?: (
    controlUrl: string,
    soapAction: string,
    soapXml: string,
  ) => Promise<{ ok: boolean; statusCode: number }>;
  getCastCapabilities?: () => Promise<{
    googleCastSupported: boolean;
    dlnaLanSupported: boolean;
    airPlaySupported: boolean;
  }>;
}

interface AdAirPlayNativeModule {
  presentAirPlayRoutePicker?: () => Promise<boolean>;
  getAirPlayStatus?: () => Promise<{ active: boolean; deviceName: string | null }>;
}

const nativeCast = NativeModules.AdCastModule as AdCastNativeModule | undefined;
const nativeAirPlay = NativeModules.AdAirPlayModule as AdAirPlayNativeModule | undefined;

const castController = new CastSessionController();

export const SAMPLE_CAST_DEVICES: readonly CastDevice[] = [
  {
    id: 'chromecast',
    name: 'Chromecast / Android TV',
    manufacturer: 'Google',
    protocol: 'google_cast',
    host: '192.168.1.40',
    supportsHls: true,
    supportsSubtitles: true,
  },
  {
    id: 'airplay',
    name: 'Apple TV / Samsung AirPlay 2',
    manufacturer: 'Apple / Samsung',
    protocol: 'airplay2',
    host: '192.168.1.42',
    supportsHls: true,
    supportsSubtitles: true,
  },
  {
    id: 'dlna',
    name: 'LG / Samsung DLNA TV (LAN)',
    manufacturer: 'LG / Samsung',
    protocol: 'dlna',
    host: '192.168.1.55',
    controlUrl: 'http://192.168.1.55:7676/smp_10_',
    supportsHls: false,
    supportsSubtitles: true,
  },
];

export function buildDemoCleanQueue(
  pageUrl: string = 'https://m.youtube.com/watch?v=clean101',
  pageTitle: string = 'Video Sạch QC',
): CastQueueItem[] {
  const sampleManifest = [
    '#EXTM3U',
    '#EXTINF:10.0,',
    'https://cdn.example.com/clean/ep1-part1.ts',
    '#EXT-X-CUE-OUT:20.0',
    '#EXTINF:10.0,',
    'https://dai.google.com/ads/midroll-1.ts',
    '#EXT-X-CUE-IN',
    '#EXTINF:10.0,',
    'https://cdn.example.com/clean/ep1-part2.ts',
    '#EXT-X-ENDLIST',
  ].join('\n');
  const hlsSanitized = sanitizeHlsManifest(sampleManifest);

  const extracted = extractCleanMediaStreams(
    pageUrl,
    [
      'https://googleads.g.doubleclick.net/pagead/ad.mp4',
      'https://cdn.example.com/clean/ep1-master.m3u8',
      'https://cdn.example.com/clean/ep1-1080p.mp4',
    ],
    pageTitle,
    ['https://cdn.example.com/sub/vi.vtt', 'https://cdn.example.com/sub/en.vtt'],
  );

  const primaryStream: CleanMediaStream = extracted[0] ?? {
    url: 'https://cdn.example.com/clean/ep1-1080p.mp4',
    format: 'mp4',
    title: pageTitle,
    host: 'cdn.example.com',
    mimeType: 'video/mp4',
    subtitleUrls: [],
    adSegmentsStripped: 0,
    isClean: true,
  };
  const fallbackMp4: CleanMediaStream = extracted[1] ?? primaryStream;

  return [
    {
      id: 'ep-1',
      durationSec: 240,
      stream: {
        ...primaryStream,
        title: `${pageTitle} — Tập 1`,
        adSegmentsStripped:
          primaryStream.adSegmentsStripped + hlsSanitized.strippedAdSegments,
      },
      subtitles: [
        {
          id: 'vi',
          label: 'Tiếng Việt',
          language: 'vi',
          url: 'https://cdn.example.com/sub/vi.vtt',
        },
        {
          id: 'en',
          label: 'English',
          language: 'en',
          url: 'https://cdn.example.com/sub/en.vtt',
        },
      ],
    },
    {
      id: 'ep-2',
      durationSec: 300,
      stream: {
        ...fallbackMp4,
        title: `${pageTitle} — Tập 2`,
        adSegmentsStripped: 1,
      },
      subtitles: [
        {
          id: 'vi',
          label: 'Tiếng Việt',
          language: 'vi',
          url: 'https://cdn.example.com/sub/ep2-vi.vtt',
        },
      ],
    },
  ];
}

export function resetFallbackCastForTests(): void {
  castController.reset();
}

export function getCastSnapshot(): CastSessionSnapshot {
  return castController.getSnapshot();
}

export async function discoverCastDevices(): Promise<CastDevice[]> {
  const merged: CastDevice[] = [...SAMPLE_CAST_DEVICES];
  if (Platform.OS === 'android' && nativeCast?.discoverLanDlnaDevices) {
    try {
      const lanDevices = await nativeCast.discoverLanDlnaDevices(1500);
      for (const dev of lanDevices) {
        if (!merged.some((d) => d.host === dev.host)) {
          merged.push(dev);
        }
      }
    } catch {
      // Giữ danh sách fallback an toàn khi mạng không hỗ trợ multicast
    }
  }
  return merged;
}

export async function startCleanCastSession(
  device: CastDevice,
  queue: readonly CastQueueItem[],
): Promise<{
  ok: boolean;
  reason?: string;
  warning?: string;
  snapshot: CastSessionSnapshot;
}> {
  if (!hasProFeature('smart_tv_cast_clean')) {
    return {
      ok: false,
      reason: 'PRO_REQUIRED',
      snapshot: castController.getSnapshot(),
    };
  }

  const connectRes = castController.connect(device);
  if (!connectRes.ok) {
    return {
      ok: false,
      reason: connectRes.reason,
      snapshot: connectRes.snapshot,
    };
  }

  const loadRes = castController.loadQueue(queue, 0);
  if (!loadRes.ok) {
    return {
      ok: false,
      reason: loadRes.reason,
      snapshot: loadRes.snapshot,
    };
  }

  const firstStream = queue[0]?.stream;
  const compat = firstStream
    ? checkProtocolMediaCompatibility(device, firstStream)
    : { compatible: true };

  if (
    Platform.OS === 'android' &&
    device.protocol === 'dlna' &&
    device.controlUrl &&
    firstStream &&
    nativeCast?.sendDlnaSoapCommand
  ) {
    try {
      const soap = buildDlnaSoapEnvelope('SetAVTransportURI', {
        mediaUrl: firstStream.url,
        title: firstStream.title,
      });
      await nativeCast.sendDlnaSoapCommand(device.controlUrl, soap.soapAction, soap.bodyXml);
    } catch {
      // Không làm crash UI nếu TV cục bộ đang tắt hoặc emulator
    }
  }

  return {
    ok: true,
    warning: compat.warning,
    snapshot: castController.getSnapshot(),
  };
}

export async function openIosAirPlayPicker(): Promise<boolean> {
  if (Platform.OS === 'ios' && nativeAirPlay?.presentAirPlayRoutePicker) {
    try {
      return await nativeAirPlay.presentAirPlayRoutePicker();
    } catch {
      return false;
    }
  }
  return false;
}

export function castTogglePlayPause(): CastSessionSnapshot {
  const snap = castController.getSnapshot();
  return snap.playbackState === 'PLAYING'
    ? castController.pause()
    : castController.play();
}

export function castSeekBy(deltaSeconds: number): CastSessionSnapshot {
  return castController.seekBy(deltaSeconds);
}

export function castSetVolume(percent: number): CastSessionSnapshot {
  return castController.setVolume(percent);
}

export function castToggleMute(): CastSessionSnapshot {
  return castController.toggleMute();
}

export function castSelectSubtitle(subtitleId: string | null): CastSessionSnapshot {
  return castController.selectSubtitle(subtitleId);
}

export function castNextEpisode(): CastSessionSnapshot {
  return castController.nextTrack();
}

export function castPreviousEpisode(): CastSessionSnapshot {
  return castController.previousTrack();
}

export function castSimulateEpisodeEnd(): CastSessionSnapshot {
  return castController.onTrackEnded();
}

export function castDisconnect(): CastSessionSnapshot {
  return castController.disconnect();
}
