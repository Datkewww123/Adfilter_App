import {
  DEFAULT_SHIELD_PREFERENCES,
  type DnsLogEntry,
  DnsStatsTracker,
  DomainSet,
  PROTECTED_DOMAINS,
  type ShieldPreferences,
  type TopBlockedDomain,
  UPSTREAM_DNS_SERVERS,
  type UpstreamDnsProvider,
  addToWhitelist,
  isProtectedHost,
  isUserWhitelisted,
  isYouTubeHost,
  normalizeHost,
  removeFromWhitelist,
  version as coreVersion,
} from '@adfilter/core';
import { NativeEventEmitter, NativeModules, Platform } from 'react-native';

export {
  DEFAULT_SHIELD_PREFERENCES,
  UPSTREAM_DNS_SERVERS,
  type DnsLogEntry,
  type ShieldPreferences,
  type TopBlockedDomain,
  type UpstreamDnsProvider,
};

export type VpnStatus = 'DISCONNECTED' | 'STARTING' | 'CONNECTED' | 'STOPPING' | 'ERROR';

export interface VpnSnapshot {
  status: VpnStatus;
  blockedCount: number;
  allowedCount: number;
  loadedRulesCount: number;
  lastBlockedDomain: string | null;
  errorMessage: string | null;
  recentLogs?: DnsLogEntry[];
  topBlocked?: TopBlockedDomain[];
}

export type DomainVerdictKind =
  | 'BLOCKED_AD'
  | 'PROTECTED_SAFE'
  | 'USER_WHITELISTED'
  | 'YOUTUBE_EXCLUDED'
  | 'ALLOWED';

export interface DomainCheckResult {
  host: string;
  verdict: DomainVerdictKind;
  reason: string;
}

interface NativeAdVpnSpec {
  startVpn(): Promise<VpnSnapshot>;
  stopVpn(): Promise<VpnSnapshot>;
  getSnapshot(): Promise<VpnSnapshot>;
  clearStats(): Promise<VpnSnapshot>;
  getPreferences(): Promise<ShieldPreferences>;
  setUpstreamDns(provider: string): Promise<ShieldPreferences>;
  setFilterToggles(
    globalEnabled: boolean,
    vietnamEnabled: boolean,
    autoStartOnBoot: boolean,
  ): Promise<ShieldPreferences>;
  addWhitelistedDomain(domain: string): Promise<ShieldPreferences>;
  removeWhitelistedDomain(domain: string): Promise<ShieldPreferences>;
  addWhitelistedApp(packageName: string): Promise<ShieldPreferences>;
  removeWhitelistedApp(packageName: string): Promise<ShieldPreferences>;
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

const nativeAdVpn = (NativeModules as { AdVpnModule?: NativeAdVpnSpec }).AdVpnModule;
const fallbackTracker = new DnsStatsTracker(50);

let fallbackPrefs: ShieldPreferences = {
  ...DEFAULT_SHIELD_PREFERENCES,
  whitelistedDomains: [],
  whitelistedApps: [],
};

let fallbackSnapshot: VpnSnapshot = {
  status: 'DISCONNECTED',
  blockedCount: 0,
  allowedCount: 0,
  loadedRulesCount: previewBlockSet.size,
  lastBlockedDomain: null,
  errorMessage: null,
  recentLogs: [],
  topBlocked: [],
};

const fallbackListeners = new Set<(snapshot: VpnSnapshot) => void>();

function syncFallbackSnapshotFromTracker(): void {
  const summary = fallbackTracker.getSummary(5);
  fallbackSnapshot = {
    ...fallbackSnapshot,
    blockedCount: summary.totalBlocked,
    allowedCount: summary.totalAllowed,
    lastBlockedDomain: summary.topBlocked[0]?.domain ?? fallbackSnapshot.lastBlockedDomain,
    recentLogs: summary.recentLogs,
    topBlocked: summary.topBlocked,
  };
}

function notifyFallbackListeners(): void {
  for (const listener of fallbackListeners) {
    listener({ ...fallbackSnapshot });
  }
}

export function evaluateDomainDecision(
  rawInput: string,
  userWhitelist: readonly string[] = fallbackPrefs.whitelistedDomains,
): DomainCheckResult {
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

  if (isUserWhitelisted(host, userWhitelist)) {
    return {
      host,
      verdict: 'USER_WHITELISTED',
      reason: 'Đang nằm trong danh sách Ngoại lệ (Whitelist) do bạn thêm',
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

export function resetFallbackVpnForTests(): void {
  fallbackTracker.clear();
  fallbackPrefs = {
    ...DEFAULT_SHIELD_PREFERENCES,
    whitelistedDomains: [],
    whitelistedApps: [],
  };
  fallbackSnapshot = {
    status: 'DISCONNECTED',
    blockedCount: 0,
    allowedCount: 0,
    loadedRulesCount: previewBlockSet.size,
    lastBlockedDomain: null,
    errorMessage: null,
    recentLogs: [],
    topBlocked: [],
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
  fallbackTracker.record('ads.taboola.com', true);
  fallbackTracker.record('doubleclick.net', true);
  fallbackTracker.record('vnexpress.net', false);
  syncFallbackSnapshotFromTracker();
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

export async function clearVpnStats(): Promise<VpnSnapshot> {
  if (Platform.OS === 'android' && nativeAdVpn) {
    const next = await nativeAdVpn.clearStats();
    return next;
  }
  fallbackTracker.clear();
  syncFallbackSnapshotFromTracker();
  fallbackSnapshot = {
    ...fallbackSnapshot,
    lastBlockedDomain: null,
  };
  notifyFallbackListeners();
  return { ...fallbackSnapshot };
}

export async function getShieldPreferences(): Promise<ShieldPreferences> {
  if (Platform.OS === 'android' && nativeAdVpn) {
    return nativeAdVpn.getPreferences();
  }
  return {
    ...fallbackPrefs,
    whitelistedDomains: [...fallbackPrefs.whitelistedDomains],
    whitelistedApps: [...fallbackPrefs.whitelistedApps],
  };
}

export async function updateUpstreamDns(
  provider: UpstreamDnsProvider,
): Promise<ShieldPreferences> {
  if (Platform.OS === 'android' && nativeAdVpn) {
    return nativeAdVpn.setUpstreamDns(provider);
  }
  fallbackPrefs = { ...fallbackPrefs, upstreamDns: provider };
  return getShieldPreferences();
}

export async function updateFilterToggles(
  globalFilterEnabled: boolean,
  vietnamFilterEnabled: boolean,
  autoStartOnBoot: boolean,
): Promise<ShieldPreferences> {
  if (Platform.OS === 'android' && nativeAdVpn) {
    return nativeAdVpn.setFilterToggles(
      globalFilterEnabled,
      vietnamFilterEnabled,
      autoStartOnBoot,
    );
  }
  fallbackPrefs = {
    ...fallbackPrefs,
    globalFilterEnabled,
    vietnamFilterEnabled,
    autoStartOnBoot,
  };
  return getShieldPreferences();
}

export async function addDomainToWhitelist(domain: string): Promise<ShieldPreferences> {
  if (Platform.OS === 'android' && nativeAdVpn) {
    return nativeAdVpn.addWhitelistedDomain(domain);
  }
  fallbackPrefs = {
    ...fallbackPrefs,
    whitelistedDomains: addToWhitelist(fallbackPrefs.whitelistedDomains, domain),
  };
  return getShieldPreferences();
}

export async function removeDomainFromWhitelist(domain: string): Promise<ShieldPreferences> {
  if (Platform.OS === 'android' && nativeAdVpn) {
    return nativeAdVpn.removeWhitelistedDomain(domain);
  }
  fallbackPrefs = {
    ...fallbackPrefs,
    whitelistedDomains: removeFromWhitelist(fallbackPrefs.whitelistedDomains, domain),
  };
  return getShieldPreferences();
}

export async function addAppToWhitelist(packageName: string): Promise<ShieldPreferences> {
  if (Platform.OS === 'android' && nativeAdVpn) {
    return nativeAdVpn.addWhitelistedApp(packageName);
  }
  const pkg = packageName.trim();
  const next = new Set(fallbackPrefs.whitelistedApps);
  if (pkg && pkg.includes('.')) {
    next.add(pkg);
  }
  fallbackPrefs = {
    ...fallbackPrefs,
    whitelistedApps: [...next].sort(),
  };
  return getShieldPreferences();
}

export async function removeAppFromWhitelist(packageName: string): Promise<ShieldPreferences> {
  if (Platform.OS === 'android' && nativeAdVpn) {
    return nativeAdVpn.removeWhitelistedApp(packageName);
  }
  const pkg = packageName.trim();
  fallbackPrefs = {
    ...fallbackPrefs,
    whitelistedApps: fallbackPrefs.whitelistedApps.filter((item) => item !== pkg),
  };
  return getShieldPreferences();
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
