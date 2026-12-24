import { NativeModules, Platform } from 'react-native';
import {
  TV_LOW_RAM_BUDGET,
  TV_YOUTUBE_URL,
  type TvDirectionalMove,
  type TvFocusDirection,
  type TvFocusNode,
  type TvVirtualCursorState,
  createTvVirtualCursor,
  evaluateTvMemoryPressure,
  isTvVideoPlaybackUrl,
  moveTvVirtualCursor,
  resolveNextTvFocus,
} from '@adfilter/core';

export {
  TV_LOW_RAM_BUDGET,
  TV_YOUTUBE_URL,
  createTvVirtualCursor,
  evaluateTvMemoryPressure,
  isTvVideoPlaybackUrl,
  moveTvVirtualCursor,
  resolveNextTvFocus,
};
export type { TvDirectionalMove, TvFocusDirection, TvFocusNode, TvVirtualCursorState };

export interface TvEnvironmentInfo {
  isTvDevice: boolean;
  isFireTv: boolean;
  hasLeanback: boolean;
  totalRamMb: number;
  isLowRamDevice: boolean;
  keepAwakeEnabled: boolean;
  webViewCacheMb: number;
  manufacturer: string;
  model: string;
}

export interface TvCacheTrimResult {
  trimmed: boolean;
  freedKb: number;
  remainingCacheMb: number;
}

interface AdTvNativeModule {
  getTvEnvironmentInfo: () => Promise<{
    isTvDevice: boolean;
    isFireTv: boolean;
    hasLeanback: boolean;
    totalRamMb: number;
    isLowRamDevice: boolean;
    keepAwakeEnabled: boolean;
    manufacturer: string;
    model: string;
  }>;
  setKeepAwake: (enabled: boolean) => Promise<boolean>;
  trimWebViewCache: () => Promise<{ trimmed: boolean; freedKb: number }>;
}

const nativeTv = NativeModules.AdTvModule as AdTvNativeModule | undefined;

let fallbackKeepAwake = false;
let fallbackWebViewCacheMb = 38;
let fallbackTotalRamMb = 1536;

export function resetFallbackTvForTests(): void {
  fallbackKeepAwake = false;
  fallbackWebViewCacheMb = 38;
  fallbackTotalRamMb = 1536;
}

export function isRunningOnTvHardware(): boolean {
  return Boolean((Platform as { isTV?: boolean }).isTV);
}

function buildFallbackEnv(): TvEnvironmentInfo {
  const isTv = isRunningOnTvHardware();
  return {
    isTvDevice: isTv,
    isFireTv: false,
    hasLeanback: isTv,
    totalRamMb: fallbackTotalRamMb,
    isLowRamDevice: fallbackTotalRamMb <= TV_LOW_RAM_BUDGET.lowRamThresholdMb,
    keepAwakeEnabled: fallbackKeepAwake,
    webViewCacheMb: fallbackWebViewCacheMb,
    manufacturer: isTv ? 'Android TV' : 'Preview Device',
    model: isTv ? 'TV Box 1.5GB' : '10-foot UI Preview',
  };
}

export async function getTvEnvironment(): Promise<TvEnvironmentInfo> {
  if (Platform.OS === 'android' && nativeTv?.getTvEnvironmentInfo) {
    try {
      const info = await nativeTv.getTvEnvironmentInfo();
      fallbackKeepAwake = Boolean(info.keepAwakeEnabled);
      fallbackTotalRamMb = info.totalRamMb || fallbackTotalRamMb;
      return {
        ...info,
        webViewCacheMb: fallbackWebViewCacheMb,
      };
    } catch {
      return buildFallbackEnv();
    }
  }
  return buildFallbackEnv();
}

export async function setTvKeepAwake(enabled: boolean): Promise<boolean> {
  fallbackKeepAwake = enabled;
  if (Platform.OS === 'android' && nativeTv?.setKeepAwake) {
    try {
      fallbackKeepAwake = await nativeTv.setKeepAwake(enabled);
    } catch {
      // Giữ trạng thái cục bộ an toàn nếu module native chưa sẵn sàng
    }
  }
  return fallbackKeepAwake;
}

export async function trimTvWebViewCache(): Promise<TvCacheTrimResult> {
  const beforeMb = fallbackWebViewCacheMb;
  let freedKb = Math.max(0, (beforeMb - 4) * 1024);
  if (Platform.OS === 'android' && nativeTv?.trimWebViewCache) {
    try {
      const nativeRes = await nativeTv.trimWebViewCache();
      if (nativeRes.freedKb > 0) {
        freedKb = nativeRes.freedKb;
      }
    } catch {
      // Fallback dọn cache mô phỏng cho emulator/test
    }
  }
  fallbackWebViewCacheMb = 4;
  return {
    trimmed: true,
    freedKb,
    remainingCacheMb: fallbackWebViewCacheMb,
  };
}
