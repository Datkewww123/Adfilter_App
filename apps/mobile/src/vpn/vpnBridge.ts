import {
  DomainSet,
  PROTECTED_DOMAINS,
  isProtectedHost,
  isYouTubeHost,
  normalizeHost,
  version as coreVersion,
} from '@adfilter/core';
import { NativeEventEmitter, NativeModules, Platform } from 'react-native';

export type VpnStatus = 'DISCONNECTED' | 'STARTING' | 'CONNECTED' | 'STOPPING' | 'ERROR';

export interface VpnSnapshot {
  status: VpnStatus;
  blockedCount: number;
  allowedCount: number;
  loadedRulesCount: number;
  lastBlockedDomain: string | null;
  errorMessage: string | null;
}

export type DomainVerdictKind = 'BLOCKED_AD' | 'PROTECTED_SAFE' | 'YOUTUBE_EXCLUDED' | 'ALLOWED';

export interface DomainCheckResult {
  host: string;
  verdict: DomainVerdictKind;
  reason: string;
}

interface NativeAdVpnSpec {
  startVpn(): Promise<VpnSnapshot>;
  stopVpn(): Promise<VpnSnapshot>;
  getSnapshot(): Promise<VpnSnapshot>;
  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

const VPN_STATE_EVENT = 'AdVpnStateChanged';

const BUILTIN_PREVIEW_ADS = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'taboola.com',
  'outbrain.com',
  'criteo.com',
  'popads.net',
  'exoclick.com',
  'clickadu.com',
  'adqc.net',
] as const;

const previewBlockSet = new DomainSet();
for (const domain of BUILTIN_PREVIEW_ADS) {
  previewBlockSet.add(domain);
}

export const CORE_ENGINE_VERSION = coreVersion;
export const PROTECTED_DOMAINS_COUNT = PROTECTED_DOMAINS.length;

/**
 * Kiểm tra quyết định lọc DNS cho 1 tên miền dựa trên engine @adfilter/core.
 */
export function evaluateDomainDecision(rawInput: string): DomainCheckResult {
  const cleaned = rawInput.trim().replace(/^https?:\/\//i, '').split('/')[0] ?? '';
  const host = normalizeHost(cleaned);

  if (!host || !host.includes('.')) {
    return {
      host: rawInput.trim(),
      verdict: 'ALLOWED',
      reason: 'Tên miền chưa hợp lệ — hãy nhập dạng ví dụ: taboola.com',
    };
  }

  if (isProtectedHost(host)) {
    return {
      host,
      verdict: 'PROTECTED_SAFE',
      reason: 'Được bảo vệ cứng (Ngân hàng / Thanh toán / Đăng nhập SSO)',
    };
  }

  if (isYouTubeHost(host)) {
    return {
      host,
      verdict: 'YOUTUBE_EXCLUDED',
      reason: 'Được loại trừ khỏi tầng DNS để không làm đứng luồng phát video',
    };
  }

  if (previewBlockSet.has(host)) {
    return {
      host,
      verdict: 'BLOCKED_AD',
      reason: 'Sẽ bị chặn ngay ở tầng VPN DNS cục bộ (0.0.0.0)',
    };
  }

  return {
    host,
    verdict: 'ALLOWED',
    reason: 'Tên miền bình thường — cho phép đi qua DNS an toàn',
  };
}

const nativeAdVpn = (NativeModules as { AdVpnModule?: NativeAdVpnSpec }).AdVpnModule;

let fallbackSnapshot: VpnSnapshot = {
  status: 'DISCONNECTED',
  blockedCount: 0,
  allowedCount: 0,
  loadedRulesCount: previewBlockSet.size,
  lastBlockedDomain: null,
  errorMessage: null,
};

const fallbackListeners = new Set<(snapshot: VpnSnapshot) => void>();

function notifyFallbackListeners(): void {
  for (const listener of fallbackListeners) {
    listener({ ...fallbackSnapshot });
  }
}

export function resetFallbackVpnForTests(): void {
  fallbackSnapshot = {
    status: 'DISCONNECTED',
    blockedCount: 0,
    allowedCount: 0,
    loadedRulesCount: previewBlockSet.size,
    lastBlockedDomain: null,
    errorMessage: null,
  };
}

export async function getVpnSnapshot(): Promise<VpnSnapshot> {
  if (Platform.OS === 'android' && nativeAdVpn) {
    return nativeAdVpn.getSnapshot();
  }
  return { ...fallbackSnapshot };
}

export async function startVpnShield(): Promise<VpnSnapshot> {
  if (Platform.OS === 'android' && nativeAdVpn) {
    return nativeAdVpn.startVpn();
  }
  fallbackSnapshot = {
    ...fallbackSnapshot,
    status: 'CONNECTED',
    errorMessage: null,
  };
  notifyFallbackListeners();
  return { ...fallbackSnapshot };
}

export async function stopVpnShield(): Promise<VpnSnapshot> {
  if (Platform.OS === 'android' && nativeAdVpn) {
    return nativeAdVpn.stopVpn();
  }
  fallbackSnapshot = {
    ...fallbackSnapshot,
    status: 'DISCONNECTED',
  };
  notifyFallbackListeners();
  return { ...fallbackSnapshot };
}

export function subscribeVpnSnapshot(onChange: (snapshot: VpnSnapshot) => void): () => void {
  if (Platform.OS === 'android' && nativeAdVpn) {
    const emitter = new NativeEventEmitter(NativeModules.AdVpnModule);
    const sub = emitter.addListener(VPN_STATE_EVENT, (event: unknown) => {
      if (event && typeof event === 'object') {
        onChange(event as VpnSnapshot);
      }
    });
    return () => sub.remove();
  }

  fallbackListeners.add(onChange);
  return () => {
    fallbackListeners.delete(onChange);
  };
}