import {
  IOS_DNS_PROFILES,
  type IosDnsProfileConfig,
  type IosDnsProviderId,
  buildIosDohMobileConfigXml,
} from '@adfilter/core';
import { NativeModules, Platform } from 'react-native';

export { IOS_DNS_PROFILES, type IosDnsProfileConfig, type IosDnsProviderId };

export interface IosDnsStatus {
  enabled: boolean;
  providerId: IosDnsProviderId | null;
  serverUrl: string;
  localizedDescription: string;
}

interface NativeAdIosDnsSpec {
  getDnsStatus(): Promise<{
    enabled: boolean;
    serverUrl: string;
    localizedDescription: string;
  }>;
  applyDohProfile(
    serverUrl: string,
    bootstrapIps: string[],
    label: string,
  ): Promise<{
    enabled: boolean;
    serverUrl: string;
    localizedDescription: string;
  }>;
  disableDnsProfile(): Promise<{ enabled: boolean; serverUrl: string }>;
}

const nativeIosDns = (NativeModules as { AdIosDnsModule?: NativeAdIosDnsSpec }).AdIosDnsModule;

let fallbackDnsStatus: IosDnsStatus = {
  enabled: false,
  providerId: null,
  serverUrl: '',
  localizedDescription: 'AdFilter Encrypted DNS',
};

function inferProviderId(serverUrl: string): IosDnsProviderId | null {
  for (const profile of Object.values(IOS_DNS_PROFILES)) {
    if (profile.dohServerUrl === serverUrl) {
      return profile.id;
    }
  }
  return null;
}

export function resetFallbackIosDnsForTests(): void {
  fallbackDnsStatus = {
    enabled: false,
    providerId: null,
    serverUrl: '',
    localizedDescription: 'AdFilter Encrypted DNS',
  };
}

export async function getIosDnsStatus(): Promise<IosDnsStatus> {
  if (Platform.OS === 'ios' && nativeIosDns) {
    const raw = await nativeIosDns.getDnsStatus();
    return {
      enabled: Boolean(raw.enabled),
      providerId: inferProviderId(raw.serverUrl),
      serverUrl: raw.serverUrl,
      localizedDescription: raw.localizedDescription,
    };
  }
  return { ...fallbackDnsStatus };
}

export async function applyIosDohProvider(
  providerId: IosDnsProviderId,
): Promise<IosDnsStatus> {
  const profile = IOS_DNS_PROFILES[providerId];
  if (Platform.OS === 'ios' && nativeIosDns) {
    const raw = await nativeIosDns.applyDohProfile(
      profile.dohServerUrl,
      [...profile.bootstrapIps],
      profile.label,
    );
    return {
      enabled: Boolean(raw.enabled),
      providerId,
      serverUrl: raw.serverUrl,
      localizedDescription: raw.localizedDescription,
    };
  }

  fallbackDnsStatus = {
    enabled: true,
    providerId,
    serverUrl: profile.dohServerUrl,
    localizedDescription: profile.label,
  };
  return { ...fallbackDnsStatus };
}

export async function disableIosDnsProfile(): Promise<IosDnsStatus> {
  if (Platform.OS === 'ios' && nativeIosDns) {
    await nativeIosDns.disableDnsProfile();
  }
  fallbackDnsStatus = {
    enabled: false,
    providerId: null,
    serverUrl: '',
    localizedDescription: 'AdFilter Encrypted DNS',
  };
  return { ...fallbackDnsStatus };
}

export function generateIosMobileConfig(providerId: IosDnsProviderId): string {
  return buildIosDohMobileConfigXml(providerId);
}
