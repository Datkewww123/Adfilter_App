import { NativeModules, Platform } from 'react-native';
import {
  type AudioAdDetectionResult,
  type AudioMuteActionResult,
  AudioMuteStateMachine,
  type AudioPlaybackMetadata,
  DEFAULT_AUDIO_AD_PACKAGES,
  buildAdFilterDeepLink,
  evaluateDohBypassProtection,
  extractSharedTargetUrl,
  parseAdFilterDeepLink,
} from '@adfilter/core';

export { buildAdFilterDeepLink, evaluateDohBypassProtection, extractSharedTargetUrl, parseAdFilterDeepLink };

export interface TopBlockedAppItem {
  packageName: string;
  blockedCount: number;
}

export interface AppProtectionStatus {
  platform: 'android' | 'ios';
  localDnsTunnelName: string;
  inAppSdkCount: number;
  blockDohBypass: boolean;
  audioMuteEnabled: boolean;
  hasNotificationAccess: boolean;
  monitoredPackages: string[];
  adsMutedCount: number;
  isAudioCurrentlyMuted: boolean;
  currentVolume: number;
  lastAudioReason: string;
  topBlockedApps: TopBlockedAppItem[];
}

export interface SimulatedAudioEventResult {
  actionResult: AudioMuteActionResult;
  detection?: AudioAdDetectionResult;
  status: AppProtectionStatus;
}

interface AdMediaNativeModule {
  getAudioMuteConfig: () => Promise<{
    enabled: boolean;
    hasNotificationAccess: boolean;
    monitoredPackages: string[];
    adsMutedCount: number;
    blockDohBypass: boolean;
    topBlockedApps?: TopBlockedAppItem[];
  }>;
  setAudioMuteEnabled: (enabled: boolean) => Promise<boolean>;
  setMonitoredPackages: (packages: string[]) => Promise<boolean>;
  setBlockDohBypass: (enabled: boolean) => Promise<boolean>;
  consumePendingSharedUrl: () => Promise<string | null>;
  openNotificationListenerSettings: () => Promise<boolean>;
}

const nativeMedia = NativeModules.AdMediaModule as AdMediaNativeModule | undefined;

export const IN_APP_SDK_FAMILIES = [
  'Google AdMob / AdServices',
  'AppLovin',
  'Unity Ads',
  'IronSource / Supersonic',
  'Vungle / Liftoff',
  'Pangle / TikTok Ads',
  'Mintegral / Chartboost / InMobi',
  'Meta Audience Network',
  'Spotify Ad Trackers',
] as const;

const DEFAULT_FALLBACK_TOP_APPS: TopBlockedAppItem[] = [
  { packageName: 'com.google.android.youtube', blockedCount: 42 },
  { packageName: 'com.android.chrome', blockedCount: 31 },
  { packageName: 'com.spotify.music', blockedCount: 18 },
];

let fallbackDohBypass = true;
let fallbackAudioMuteEnabled = false;
let fallbackHasNotificationAccess = true;
let fallbackMonitoredPackages: string[] = [...DEFAULT_AUDIO_AD_PACKAGES];
let fallbackVolume = 10;
let fallbackLastAudioReason = 'READY';
let fallbackPendingSharedUrl: string | null = null;
const fallbackAudioStateMachine = new AudioMuteStateMachine();

export function resetFallbackAppProtectionForTests(): void {
  fallbackDohBypass = true;
  fallbackAudioMuteEnabled = false;
  fallbackHasNotificationAccess = true;
  fallbackMonitoredPackages = [...DEFAULT_AUDIO_AD_PACKAGES];
  fallbackVolume = 10;
  fallbackLastAudioReason = 'READY';
  fallbackPendingSharedUrl = null;
  fallbackAudioStateMachine.reset();
}

export function setFallbackPendingSharedUrl(rawUrl: string | null): void {
  fallbackPendingSharedUrl = rawUrl;
}

function getPlatformKey(): 'android' | 'ios' {
  return Platform.OS === 'ios' ? 'ios' : 'android';
}

function getTunnelName(): string {
  return Platform.OS === 'ios'
    ? 'iOS NEPacketTunnelProvider (Local DNS)'
    : 'Android VpnService (Local DNS)';
}

function buildStatus(overrides?: Partial<AppProtectionStatus>): AppProtectionStatus {
  const snap = fallbackAudioStateMachine.getSnapshot();
  return {
    platform: getPlatformKey(),
    localDnsTunnelName: getTunnelName(),
    inAppSdkCount: IN_APP_SDK_FAMILIES.length,
    blockDohBypass: fallbackDohBypass,
    audioMuteEnabled: fallbackAudioMuteEnabled,
    hasNotificationAccess: fallbackHasNotificationAccess,
    monitoredPackages: [...fallbackMonitoredPackages],
    adsMutedCount: snap.adsMutedCount,
    isAudioCurrentlyMuted: snap.isMutedByAdFilter,
    currentVolume: fallbackVolume,
    lastAudioReason: fallbackLastAudioReason,
    topBlockedApps: [...DEFAULT_FALLBACK_TOP_APPS],
    ...overrides,
  };
}

export async function getAppProtectionStatus(): Promise<AppProtectionStatus> {
  if (Platform.OS === 'android' && nativeMedia?.getAudioMuteConfig) {
    try {
      const cfg = await nativeMedia.getAudioMuteConfig();
      fallbackDohBypass = Boolean(cfg.blockDohBypass);
      fallbackAudioMuteEnabled = Boolean(cfg.enabled);
      fallbackHasNotificationAccess = Boolean(cfg.hasNotificationAccess);
      fallbackMonitoredPackages =
        Array.isArray(cfg.monitoredPackages) && cfg.monitoredPackages.length > 0
          ? cfg.monitoredPackages
          : [...DEFAULT_AUDIO_AD_PACKAGES];
      const snap = fallbackAudioStateMachine.getSnapshot();
      return buildStatus({
        blockDohBypass: fallbackDohBypass,
        audioMuteEnabled: fallbackAudioMuteEnabled,
        hasNotificationAccess: fallbackHasNotificationAccess,
        monitoredPackages: [...fallbackMonitoredPackages],
        adsMutedCount: Math.max(cfg.adsMutedCount ?? 0, snap.adsMutedCount),
        topBlockedApps:
          Array.isArray(cfg.topBlockedApps) && cfg.topBlockedApps.length > 0
            ? cfg.topBlockedApps
            : [...DEFAULT_FALLBACK_TOP_APPS],
      });
    } catch {
      return buildStatus();
    }
  }
  return buildStatus();
}

export async function setBlockDohBypassEnabled(enabled: boolean): Promise<AppProtectionStatus> {
  fallbackDohBypass = enabled;
  if (Platform.OS === 'android' && nativeMedia?.setBlockDohBypass) {
    try {
      fallbackDohBypass = await nativeMedia.setBlockDohBypass(enabled);
    } catch {
      // Giữ trạng thái cục bộ an toàn nếu module native chưa sẵn sàng
    }
  }
  return buildStatus();
}

export async function setAudioMuteEnabled(enabled: boolean): Promise<AppProtectionStatus> {
  fallbackAudioMuteEnabled = enabled;
  if (!enabled && fallbackAudioStateMachine.getSnapshot().isMutedByAdFilter) {
    const restored = fallbackAudioStateMachine.getSnapshot().previousVolume ?? fallbackVolume;
    fallbackVolume = restored;
    fallbackAudioStateMachine.reset();
    fallbackLastAudioReason = 'DISABLED_VOLUME_RESTORED';
  }
  if (Platform.OS === 'android' && nativeMedia?.setAudioMuteEnabled) {
    try {
      fallbackAudioMuteEnabled = await nativeMedia.setAudioMuteEnabled(enabled);
    } catch {
      // Fallback an toàn
    }
  }
  return buildStatus();
}

export function simulateAudioTrackEvent(
  meta: AudioPlaybackMetadata,
  nowMs: number = Date.now(),
): SimulatedAudioEventResult {
  if (!fallbackAudioMuteEnabled) {
    fallbackLastAudioReason = 'AUDIO_MUTER_DISABLED';
    return {
      actionResult: {
        action: 'NONE',
        targetVolume: null,
        reason: 'AUDIO_MUTER_DISABLED',
      },
      status: buildStatus(),
    };
  }

  const res = fallbackAudioStateMachine.evaluate(
    meta,
    fallbackVolume,
    nowMs,
    fallbackMonitoredPackages,
  );
  if (res.action === 'MUTE' && res.targetVolume !== null) {
    fallbackVolume = res.targetVolume;
  } else if (res.action === 'RESTORE' && res.targetVolume !== null) {
    fallbackVolume = res.targetVolume;
  }
  fallbackLastAudioReason = res.reason;

  return {
    actionResult: res,
    detection: res.detection,
    status: buildStatus(),
  };
}

export async function openNotificationAccessSettings(): Promise<boolean> {
  if (Platform.OS === 'android' && nativeMedia?.openNotificationListenerSettings) {
    try {
      return await nativeMedia.openNotificationListenerSettings();
    } catch {
      return false;
    }
  }
  return false;
}

export async function consumePendingSharedUrl(): Promise<string | null> {
  let raw: string | null = null;
  if (Platform.OS === 'android' && nativeMedia?.consumePendingSharedUrl) {
    try {
      raw = await nativeMedia.consumePendingSharedUrl();
    } catch {
      raw = null;
    }
  }
  if (!raw && fallbackPendingSharedUrl) {
    raw = fallbackPendingSharedUrl;
    fallbackPendingSharedUrl = null;
  }
  if (!raw) return null;
  const parsed = extractSharedTargetUrl(raw);
  return parsed.isSupported && parsed.targetUrl ? parsed.targetUrl : null;
}
