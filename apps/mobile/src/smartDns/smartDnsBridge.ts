import {
  SMART_DNS_ENDPOINTS,
  SMART_DNS_SETUP_GUIDES,
  type SmartDnsEndpoints,
  type SmartDnsPairingSession,
  SmartDnsPairingManager,
  type SmartDnsSetupGuide,
  getSmartDnsGuidesByCategory,
  normalizeClientIp,
} from '@adfilter/core';
import { hasProFeature } from '../billing/billingBridge';
import { getShieldPreferences } from '../vpn/vpnBridge';

export {
  SMART_DNS_ENDPOINTS,
  SMART_DNS_SETUP_GUIDES,
  getSmartDnsGuidesByCategory,
  type SmartDnsEndpoints,
  type SmartDnsPairingSession,
  type SmartDnsSetupGuide,
};

export interface SmartDnsStateSnapshot {
  linkedIp: string | null;
  linkedAtIso: string | null;
  expiresAtIso: string | null;
  profileId: string;
  activePairing: SmartDnsPairingSession | null;
  syncedWhitelist: string[];
  antiOpenResolverActive: boolean;
}

export interface SmartDnsActionResult {
  ok: boolean;
  reason?: 'PRO_REQUIRED' | 'INVALID_IP' | 'EXPIRED' | 'INVALID_SIGNATURE' | 'INVALID_CODE_OR_URI';
  state: SmartDnsStateSnapshot;
}

const DEFAULT_PROFILE_ID = 'family-home';

let pairingManager = new SmartDnsPairingManager();
let state: SmartDnsStateSnapshot = {
  linkedIp: null,
  linkedAtIso: null,
  expiresAtIso: null,
  profileId: DEFAULT_PROFILE_ID,
  activePairing: null,
  syncedWhitelist: [],
  antiOpenResolverActive: true,
};

function cloneState(): SmartDnsStateSnapshot {
  return {
    ...state,
    activePairing: state.activePairing ? { ...state.activePairing } : null,
    syncedWhitelist: [...state.syncedWhitelist],
  };
}

export function resetSmartDnsStateForTests(): void {
  pairingManager = new SmartDnsPairingManager();
  state = {
    linkedIp: null,
    linkedAtIso: null,
    expiresAtIso: null,
    profileId: DEFAULT_PROFILE_ID,
    activePairing: null,
    syncedWhitelist: [],
    antiOpenResolverActive: true,
  };
}

export function getSmartDnsState(): SmartDnsStateSnapshot {
  return cloneState();
}

export function createTvQrPairing(profileId: string = DEFAULT_PROFILE_ID): SmartDnsActionResult {
  if (!hasProFeature('smart_dns_family')) {
    return { ok: false, reason: 'PRO_REQUIRED', state: cloneState() };
  }
  const session = pairingManager.createPairingSession(profileId);
  state = {
    ...state,
    profileId: session.profileId,
    activePairing: session,
  };
  return { ok: true, state: cloneState() };
}

export function activateAndLinkHouseholdIp(rawIp: string): SmartDnsActionResult {
  if (!hasProFeature('smart_dns_family')) {
    return { ok: false, reason: 'PRO_REQUIRED', state: cloneState() };
  }
  const normalizedIp = normalizeClientIp(rawIp);
  if (!normalizedIp) {
    return { ok: false, reason: 'INVALID_IP', state: cloneState() };
  }

  const session =
    state.activePairing ?? pairingManager.createPairingSession(state.profileId);
  const redeemed = pairingManager.redeemPairingAndLinkIp(session.qrUri, normalizedIp);
  if (!redeemed.ok || !redeemed.linkedIp || !redeemed.expiresAtMs) {
    return {
      ok: false,
      reason: redeemed.reason === 'OK' ? 'INVALID_IP' : redeemed.reason,
      state: cloneState(),
    };
  }

  const nowIso = new Date().toISOString();
  state = {
    ...state,
    linkedIp: redeemed.linkedIp,
    linkedAtIso: nowIso,
    expiresAtIso: new Date(redeemed.expiresAtMs).toISOString(),
    profileId: redeemed.profileId ?? state.profileId,
    activePairing: session,
  };
  return { ok: true, state: cloneState() };
}

export async function syncWhitelistFromPhone(): Promise<SmartDnsActionResult> {
  if (!hasProFeature('smart_dns_family')) {
    return { ok: false, reason: 'PRO_REQUIRED', state: cloneState() };
  }
  const prefs = await getShieldPreferences();
  const synced = pairingManager.syncProfileWhitelist(
    state.profileId,
    prefs.whitelistedDomains ?? [],
  );
  state = {
    ...state,
    syncedWhitelist: synced,
  };
  return { ok: true, state: cloneState() };
}

export function disconnectSmartDnsLink(): SmartDnsStateSnapshot {
  if (state.linkedIp) {
    pairingManager.registry.unlinkIp(state.linkedIp);
  }
  state = {
    ...state,
    linkedIp: null,
    linkedAtIso: null,
    expiresAtIso: null,
    activePairing: null,
  };
  return cloneState();
}
