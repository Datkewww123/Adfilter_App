import { isProtectedHost, normalizeHost } from '@adfilter/core';
import { NativeModules, Platform } from 'react-native';
import { getSmartDnsState } from '../smartDns/smartDnsBridge';

interface NativeTvOsICloudSyncSpec {
  pushSmartDnsConfig(
    profileId: string,
    pairingCode: string,
    whitelistedDomains: string[],
  ): Promise<{
    profileId: string;
    pairingCode: string;
    whitelistedDomains: string[];
    syncedVia: string;
  }>;
  pullSmartDnsConfig(): Promise<{
    profileId: string;
    pairingCode: string;
    whitelistedDomains: string[];
    updatedAt: number;
  }>;
}

const nativeICloudSync = (
  NativeModules as { AdTvOsICloudSync?: NativeTvOsICloudSyncSpec }
).AdTvOsICloudSync;

export interface TvOsICloudSyncState {
  profileId: string;
  pairingCode: string;
  whitelistedDomains: string[];
  lastSyncedAtIso: string | null;
  syncedVia: 'icloud-kvs' | 'sandbox-memory';
}

let memoryState: TvOsICloudSyncState = {
  profileId: 'family-home',
  pairingCode: '',
  whitelistedDomains: [],
  lastSyncedAtIso: null,
  syncedVia: 'sandbox-memory',
};

export function resetTvOsSyncForTests(): void {
  memoryState = {
    profileId: 'family-home',
    pairingCode: '',
    whitelistedDomains: [],
    lastSyncedAtIso: null,
    syncedVia: 'sandbox-memory',
  };
}

export function getTvOsICloudSyncState(): TvOsICloudSyncState {
  return {
    ...memoryState,
    whitelistedDomains: [...memoryState.whitelistedDomains],
  };
}

function sanitizeDomains(rawDomains: readonly string[]): string[] {
  const unique = new Set<string>();
  for (const raw of rawDomains) {
    const host = normalizeHost(raw.trim().replace(/^[a-z]+:\/\//i, '').split(/[/?#]/)[0] ?? '');
    if (!host || !host.includes('.') || isProtectedHost(host)) continue;
    unique.add(host);
    if (unique.size >= 500) break;
  }
  return [...unique].sort();
}

export async function syncSmartDnsWithICloud(): Promise<TvOsICloudSyncState> {
  const dnsState = getSmartDnsState();
  const safeDomains = sanitizeDomains(dnsState.syncedWhitelist);
  const pairingCode = dnsState.activePairing?.code ?? 'ADF-TVO-S26';

  if (Platform.OS === 'ios' && nativeICloudSync) {
    const res = await nativeICloudSync.pushSmartDnsConfig(
      dnsState.profileId,
      pairingCode,
      safeDomains,
    );
    memoryState = {
      profileId: res.profileId,
      pairingCode: res.pairingCode,
      whitelistedDomains: sanitizeDomains(res.whitelistedDomains),
      lastSyncedAtIso: new Date().toISOString(),
      syncedVia: 'icloud-kvs',
    };
    return getTvOsICloudSyncState();
  }

  memoryState = {
    profileId: dnsState.profileId,
    pairingCode,
    whitelistedDomains: safeDomains,
    lastSyncedAtIso: new Date().toISOString(),
    syncedVia: 'sandbox-memory',
  };
  return getTvOsICloudSyncState();
}

export async function pullSmartDnsFromICloud(): Promise<TvOsICloudSyncState> {
  if (Platform.OS === 'ios' && nativeICloudSync) {
    const res = await nativeICloudSync.pullSmartDnsConfig();
    memoryState = {
      profileId: res.profileId,
      pairingCode: res.pairingCode,
      whitelistedDomains: sanitizeDomains(res.whitelistedDomains),
      lastSyncedAtIso: res.updatedAt > 0 ? new Date(res.updatedAt * 1000).toISOString() : null,
      syncedVia: 'icloud-kvs',
    };
  }
  return getTvOsICloudSyncState();
}
