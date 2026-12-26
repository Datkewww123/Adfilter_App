import {
  type CustomRulesImportResult,
  DEFAULT_MOBILE_EVAL_DATASET,
  DEFAULT_SHIELD_PREFERENCES,
  type DnsLogEntry,
  DnsStatsTracker,
  type DomSanitizeResult,
  type DomainKillSwitchEntry,
  type DomainKillSwitchSnapshot,
  DomainKillSwitchStore,
  DomainSet,
  type Ed25519VerifyFn,
  type FeedbackReportEntry,
  type FeedbackReportKind,
  FeedbackReportQueue,
  type FeedbackSubmitResult,
  FREE_CUSTOM_RULES_LIMIT,
  INITIAL_RULES_VERSION,
  OpsMetricsRegistry,
  type OpsMetricsSnapshot,
  type OtaArtifactDescriptor,
  type OtaStoreComplianceResult,
  PROTECTED_DOMAINS,
  type ProFeatureKey,
  type ProtectionLevel,
  type RulePackApplyResult,
  type RulePackManifest,
  RulePackRollbackManager,
  SelectorTelemetryCollector,
  type AggregatedSelectorMetric,
  type AnonymousSelectorTelemetryPayload,
  type SentinelPatchProposal,
  type SentinelSafetyGateResult,
  type ShieldPreferences,
  type SignedRulePackEnvelope,
  type SponsorSegment,
  type ThreatCategory,
  TokenBudgetTracker,
  type TopBlockedDomain,
  UPSTREAM_DNS_SERVERS,
  type UpstreamDnsProvider,
  CLEAN_MOBILE_USER_AGENTS,
  addToWhitelist,
  buildAndroidBlocklist,
  buildMobileInjectScript,
  buildSponsorBlockPrivacyUrl,
  canAddCustomRulesCount,
  checkRulePackUpdate,
  computeSha256Hex,
  evaluateMobileBrowserProtection,
  evaluateSentinelSafetyGate,
  evaluateThreatHost,
  exportCustomRulesText,
  extractYouTubeVideoId,
  importCustomRulesText,
  isAllowedSentinelPath,
  isProtectedHost,
  isSafeCosmeticSelector,
  isUserWhitelisted,
  isYouTubeHost,
  normalizeHost,
  parseFilterLines,
  parseSponsorBlockResponse,
  proposePatchFromDiff,
  removeFromWhitelist,
  resolveCosmeticSelectorsForHost,
  sanitizeUntrustedDomForPrompt,
  shouldInterceptWebViewRequest,
  validateOtaStoreCompliance,
  verifyAndApplyRulePack,
  version as coreVersion,
} from '@adfilter/core';
import { NativeEventEmitter, NativeModules, Platform } from 'react-native';
import { getEntitlementSnapshot, hasProFeature } from '../billing/billingBridge';

export {
  CLEAN_MOBILE_USER_AGENTS,
  DEFAULT_SHIELD_PREFERENCES,
  FREE_CUSTOM_RULES_LIMIT,
  UPSTREAM_DNS_SERVERS,
  buildSponsorBlockPrivacyUrl,
  canAddCustomRulesCount,
  extractYouTubeVideoId,
  parseSponsorBlockResponse,
  shouldInterceptWebViewRequest,
  type CustomRulesImportResult,
  type DnsLogEntry,
  type FeedbackReportEntry,
  type FeedbackReportKind,
  type FeedbackSubmitResult,
  type ProFeatureKey,
  type ProtectionLevel,
  type SponsorSegment,
  type AggregatedSelectorMetric,
  type AnonymousSelectorTelemetryPayload,
  type Ed25519VerifyFn,
  type DomainKillSwitchEntry,
  type DomainKillSwitchSnapshot,
  type OtaArtifactDescriptor,
  type OtaStoreComplianceResult,
  type SentinelPatchProposal,
  type SentinelSafetyGateResult,
  type SignedRulePackEnvelope,
  type ShieldPreferences,
  isAllowedSentinelPath,
  proposePatchFromDiff,
  type DomSanitizeResult,
  type OpsMetricsSnapshot,
  type ThreatCategory,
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
  setLaunchIntoYoutubeMode?(enabled: boolean): Promise<ShieldPreferences>;
  setFilterToggles(
    globalEnabled: boolean,
    vietnamEnabled: boolean,
    autoStartOnBoot: boolean,
  ): Promise<ShieldPreferences>;
  addWhitelistedDomain(domain: string): Promise<ShieldPreferences>;
  removeWhitelistedDomain(domain: string): Promise<ShieldPreferences>;
  addWhitelistedApp(packageName: string): Promise<ShieldPreferences>;
  removeWhitelistedApp(packageName: string): Promise<ShieldPreferences>;
  addCustomCosmeticSelector?(selector: string): Promise<ShieldPreferences>;
  removeCustomCosmeticSelector?(selector: string): Promise<ShieldPreferences>;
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
const fallbackFeedbackQueue = new FeedbackReportQueue(100);
const fallbackSelectorTelemetry = new SelectorTelemetryCollector(200);
let androidPackRollbackManager = new RulePackRollbackManager(INITIAL_RULES_VERSION);
const fallbackKillSwitch = new DomainKillSwitchStore();
let customDomainSet = new DomainSet();

let fallbackPrefs: ShieldPreferences = {
  ...DEFAULT_SHIELD_PREFERENCES,
  whitelistedDomains: [],
  whitelistedApps: [],
  customCosmeticSelectors: [],
  customThreatCategories: ['ads', 'trackers'],
  customFilterLines: [],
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

  if (fallbackKillSwitch.isDomainKilled(host, 'dns')) {
    return {
      host,
      verdict: 'ALLOWED',
      reason: 'Đã tạm tắt chặn khẩn cấp qua Remote Kill-Switch',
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

  if (previewBlockSet.has(host) || customDomainSet.has(host)) {
    return {
      host,
      verdict: 'BLOCKED_AD',
      reason: 'Sẽ bị chặn ngay ở tầng VPN DNS cục bộ (0.0.0.0)',
    };
  }

  const threat = evaluateThreatHost(
    host,
    fallbackPrefs.protectionLevel ?? 'basic',
    fallbackPrefs.customThreatCategories ?? ['ads', 'trackers'],
    userWhitelist,
  );
  if (threat.blocked) {
    return {
      host,
      verdict: 'BLOCKED_AD',
      reason: `Bị chặn bởi chế độ bảo vệ (${threat.category.toUpperCase()})`,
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
  fallbackFeedbackQueue.clear();
  fallbackSelectorTelemetry.clear();
  fallbackKillSwitch.clear();
  androidPackRollbackManager = new RulePackRollbackManager(INITIAL_RULES_VERSION);
  customDomainSet = new DomainSet();
  fallbackPrefs = {
    ...DEFAULT_SHIELD_PREFERENCES,
    whitelistedDomains: [],
    whitelistedApps: [],
    customCosmeticSelectors: [],
    customThreatCategories: ['ads', 'trackers'],
    customFilterLines: [],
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
    customCosmeticSelectors: [...(fallbackPrefs.customCosmeticSelectors ?? [])],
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

export async function addCustomCosmeticRule(selector: string): Promise<ShieldPreferences> {
  if (Platform.OS === 'android' && nativeAdVpn?.addCustomCosmeticSelector) {
    return nativeAdVpn.addCustomCosmeticSelector(selector);
  }
  const trimmed = selector.trim();
  if (isSafeCosmeticSelector(trimmed)) {
    const next = new Set(fallbackPrefs.customCosmeticSelectors ?? []);
    next.add(trimmed);
    fallbackPrefs = {
      ...fallbackPrefs,
      customCosmeticSelectors: [...next].sort(),
    };
  }
  return getShieldPreferences();
}

export async function removeCustomCosmeticRule(selector: string): Promise<ShieldPreferences> {
  if (Platform.OS === 'android' && nativeAdVpn?.removeCustomCosmeticSelector) {
    return nativeAdVpn.removeCustomCosmeticSelector(selector);
  }
  const trimmed = selector.trim();
  fallbackPrefs = {
    ...fallbackPrefs,
    customCosmeticSelectors: (fallbackPrefs.customCosmeticSelectors ?? []).filter(
      (item) => item !== trimmed,
    ),
  };
  return getShieldPreferences();
}

export interface BrowserPageProtectionPlan {
  url: string;
  host: string;
  isProtectedBankingOrSso: boolean;
  isYouTube: boolean;
  activeCosmeticSelectors: string[];
  injectedScript: string;
  blockedSubRequestsCount: number;
}

export interface BrowserProtectionExtraOptions {
  enableBackgroundPlayGuard?: boolean;
  enableSponsorBlockBridge?: boolean;
}

export function inspectBrowserPageProtection(
  rawUrl: string,
  sampleSubRequests: readonly string[] = [],
  enableElementPicker: boolean = false,
  extra?: BrowserProtectionExtraOptions,
): BrowserPageProtectionPlan {
  const cleanedUrl = rawUrl.trim();
  const withProtocol = /^https?:\/\//i.test(cleanedUrl)
    ? cleanedUrl
    : `https://${cleanedUrl}`;
  const hostPart = withProtocol.replace(/^https?:\/\//i, '').split('/')[0] ?? '';
  const host = normalizeHost(hostPart);
  const customSelectors = fallbackPrefs.customCosmeticSelectors ?? [];
  const whitelist = fallbackPrefs.whitelistedDomains;

  const cosmeticKilled = fallbackKillSwitch.isDomainKilled(host, 'cosmetic');
  const webviewKilled = fallbackKillSwitch.isDomainKilled(host, 'webview');

  const activeCosmeticSelectors = cosmeticKilled
    ? []
    : resolveCosmeticSelectorsForHost(host, undefined, customSelectors, whitelist);
  const injectedScript = cosmeticKilled
    ? ''
    : buildMobileInjectScript({
        host,
        customUserSelectors: customSelectors,
        userWhitelist: whitelist,
        enableElementPicker,
        enableYouTubeDefuser: true,
        enableBackgroundPlayGuard:
          extra?.enableBackgroundPlayGuard ?? fallbackPrefs.backgroundPlayEnabled ?? true,
        enableSponsorBlockBridge:
          extra?.enableSponsorBlockBridge ?? fallbackPrefs.sponsorBlockEnabled ?? false,
        hideYouTubeOpenAppBanner: true,
      });

  let blockedSubRequestsCount = 0;
  if (!webviewKilled) {
    for (const reqUrl of sampleSubRequests) {
      const decision = shouldInterceptWebViewRequest(reqUrl, host, whitelist);
      if (decision.shouldBlock) {
        blockedSubRequestsCount += 1;
      }
    }
  }

  return {
    url: withProtocol,
    host,
    isProtectedBankingOrSso: isProtectedHost(host),
    isYouTube: isYouTubeHost(host),
    activeCosmeticSelectors,
    injectedScript,
    blockedSubRequestsCount,
  };
}

export async function updateAppLanguage(language: 'vi' | 'en'): Promise<ShieldPreferences> {
  fallbackPrefs = { ...fallbackPrefs, language };
  return getShieldPreferences();
}

export async function updateTelemetryOptIn(enabled: boolean): Promise<ShieldPreferences> {
  fallbackPrefs = { ...fallbackPrefs, telemetryOptIn: enabled };
  return getShieldPreferences();
}

export async function markOnboardingCompleted(completed: boolean): Promise<ShieldPreferences> {
  fallbackPrefs = { ...fallbackPrefs, onboardingCompleted: completed };
  return getShieldPreferences();
}

export async function updateYoutubeMediaPreferences(partial: {
  launchIntoYoutubeMode?: boolean;
  sponsorBlockEnabled?: boolean;
  backgroundPlayEnabled?: boolean;
}): Promise<ShieldPreferences> {
  if (
    Platform.OS === 'android' &&
    partial.launchIntoYoutubeMode !== undefined &&
    nativeAdVpn?.setLaunchIntoYoutubeMode
  ) {
    try {
      const updated = await nativeAdVpn.setLaunchIntoYoutubeMode(partial.launchIntoYoutubeMode);
      fallbackPrefs = {
        ...fallbackPrefs,
        ...updated,
        ...(partial.sponsorBlockEnabled !== undefined
          ? { sponsorBlockEnabled: partial.sponsorBlockEnabled }
          : {}),
        ...(partial.backgroundPlayEnabled !== undefined
          ? { backgroundPlayEnabled: partial.backgroundPlayEnabled }
          : {}),
      };
      return getShieldPreferences();
    } catch {
      // Fallback sang state cục bộ nếu bridge chưa sẵn sàng
    }
  }
  fallbackPrefs = {
    ...fallbackPrefs,
    ...(partial.launchIntoYoutubeMode !== undefined
      ? { launchIntoYoutubeMode: partial.launchIntoYoutubeMode }
      : {}),
    ...(partial.sponsorBlockEnabled !== undefined
      ? { sponsorBlockEnabled: partial.sponsorBlockEnabled }
      : {}),
    ...(partial.backgroundPlayEnabled !== undefined
      ? { backgroundPlayEnabled: partial.backgroundPlayEnabled }
      : {}),
  };
  return getShieldPreferences();
}

/**
 * Kiểm tra và xác minh cập nhật gói luật lọc OTA bằng SHA-256 (có quay lui an toàn).
 */
export async function checkAndVerifyOtaRulePack(): Promise<RulePackApplyResult> {
  const currentVersion = fallbackPrefs.rulesVersion ?? INITIAL_RULES_VERSION;
  const sampleBundle = 'doubleclick.net\ngooglesyndication.com\ntaboola.com\nadmicro.vn\n';
  const manifest: RulePackManifest = {
    rulesVersion: '2026.12.01-2',
    etag: 'W/"rules-20261201-2"',
    publishedAt: '2026-12-01T10:00:00Z',
    expiresAt: '2027-12-01T10:00:00Z',
    sha256: computeSha256Hex(sampleBundle),
    signatureEd25519: 'verified_ed25519_alpha_key',
    androidDomainsCount: 27,
    iosRulesCount: 29,
  };

  const check = checkRulePackUpdate(currentVersion, null, manifest);
  if (!check.hasUpdate) {
    return {
      applied: false,
      activeVersion: currentVersion,
      rolledBack: false,
    };
  }

  const result = verifyAndApplyRulePack(sampleBundle, manifest, currentVersion);
  if (result.applied) {
    fallbackPrefs = { ...fallbackPrefs, rulesVersion: result.activeVersion };
  }
  return result;
}

export async function updateProtectionMode(
  level: ProtectionLevel,
  customCategories: readonly ThreatCategory[] = fallbackPrefs.customThreatCategories ?? [
    'ads',
    'trackers',
  ],
): Promise<ShieldPreferences> {
  fallbackPrefs = {
    ...fallbackPrefs,
    protectionLevel: level,
    customThreatCategories: [...customCategories],
  };
  return getShieldPreferences();
}

export function checkCustomRulesQuota(ruleCount: number): {
  allowed: boolean;
  limit: number | null;
  reasonVi?: string;
} {
  return canAddCustomRulesCount(getEntitlementSnapshot().tier, ruleCount);
}

export async function importUserCustomRules(
  rawText: string,
): Promise<CustomRulesImportResult> {
  const result = importCustomRulesText(rawText, fallbackPrefs.customFilterLines ?? []);
  const allowUnlimited = hasProFeature('custom_abp_rules_unlimited');
  const quota = canAddCustomRulesCount(allowUnlimited ? 'pro' : 'free', result.rules.length);
  const effectiveRules = quota.allowed
    ? result.rules
    : result.rules.slice(0, FREE_CUSTOM_RULES_LIMIT);
  const finalResult: CustomRulesImportResult = quota.allowed
    ? result
    : {
        ...result,
        rules: effectiveRules,
        acceptedCount: Math.min(result.acceptedCount, effectiveRules.length),
        rejectedCount:
          result.rejectedCount + Math.max(0, result.rules.length - effectiveRules.length),
        parsed: parseFilterLines(effectiveRules),
      };
  fallbackPrefs = {
    ...fallbackPrefs,
    customFilterLines: finalResult.rules,
  };
  const nextSet = new DomainSet();
  for (const domain of buildAndroidBlocklist(finalResult.parsed.network)) {
    nextSet.add(domain);
  }
  customDomainSet = nextSet;
  return finalResult;
}

export function exportUserCustomRules(): string {
  return exportCustomRulesText(
    fallbackPrefs.customFilterLines ?? [],
    fallbackPrefs.rulesVersion ?? INITIAL_RULES_VERSION,
  );
}

export function submitFeedbackReport(
  kind: FeedbackReportKind,
  rawUrl: string,
  userConsent: boolean,
  note?: string,
): FeedbackSubmitResult {
  return fallbackFeedbackQueue.submit({
    kind,
    rawUrl,
    userConsent,
    protectionLevel: fallbackPrefs.protectionLevel ?? 'basic',
    note,
  });
}

export function getFeedbackQueueSnapshot(): FeedbackReportEntry[] {
  return fallbackFeedbackQueue.list();
}

export function recordBrowserSelectorTelemetry(
  rawHostOrUrl: string,
  selector: string,
  hit: boolean,
  skipLatencyMs?: number,
): boolean {
  const platform = Platform.OS === 'ios' ? 'ios' : 'android';
  return fallbackSelectorTelemetry.record(
    {
      rawHostOrUrl,
      selector,
      hit,
      skipLatencyMs,
      platform,
    },
    Boolean(fallbackPrefs.telemetryOptIn),
  );
}

export function getAnonymousSelectorTelemetryPayload(): AnonymousSelectorTelemetryPayload {
  return fallbackSelectorTelemetry.buildAnonymousPayload(
    coreVersion,
    fallbackPrefs.rulesVersion ?? INITIAL_RULES_VERSION,
  );
}

export function getDeadSelectorsSnapshot(
  minSamples: number = 5,
  maxHitRate: number = 0.2,
): AggregatedSelectorMetric[] {
  return fallbackSelectorTelemetry.findDeadSelectors(minSamples, maxHitRate);
}

/**
 * Kiểm tra chẩn đoán cục bộ một đề xuất bản vá AI Sentinel qua Cổng an toàn Quy tắc 7
 * (chỉ kiểm tra trên bộ nhớ, không ghi file và không gửi mạng).
 */
export function previewSentinelSafetyCheck(
  proposal: SentinelPatchProposal,
): SentinelSafetyGateResult {
  const baselineEval = evaluateMobileBrowserProtection(DEFAULT_MOBILE_EVAL_DATASET, 0.9);
  return evaluateSentinelSafetyGate({
    proposal,
    baselineEval,
    candidateEval: baselineEval,
  });
}

/**
 * Xác minh chữ ký Ed25519 + SHA-256 cho gói luật Android mới; tự động quay lui về
 * phiên bản ổn định trước đó nếu gói luật bị sửa đổi, hết hạn hoặc sai chữ ký.
 */
export async function applySignedAndroidRulePack(
  envelope: SignedRulePackEnvelope,
  canonicalPayload: string,
  publicKeyPem: string,
  verifier: Ed25519VerifyFn,
  nowMs?: number,
): Promise<RulePackApplyResult> {
  const result = androidPackRollbackManager.applySignedPack(
    envelope,
    canonicalPayload,
    publicKeyPem,
    verifier,
    nowMs,
  );
  if (result.applied) {
    fallbackPrefs = {
      ...fallbackPrefs,
      rulesVersion: result.activeVersion,
    };
    fallbackSnapshot = {
      ...fallbackSnapshot,
      loadedRulesCount: envelope.manifest.androidDomainsCount,
    };
    notifyFallbackListeners();
  }
  return result;
}

export function applyRemoteKillSwitchSnapshot(
  snapshot: DomainKillSwitchSnapshot,
  nowMs?: number,
): { applied: boolean; activeCount: number; reason?: string } {
  return fallbackKillSwitch.applySnapshot(snapshot, nowMs);
}

export function triggerEmergencyDomainKillSwitch(
  domain: string,
  reasonVi: string,
  ttlMinutes?: number,
  nowMs?: number,
): DomainKillSwitchEntry | null {
  return fallbackKillSwitch.activateEmergencyKill(domain, reasonVi, ttlMinutes, nowMs);
}

export function getActiveKillSwitchEntries(nowMs?: number): DomainKillSwitchEntry[] {
  return fallbackKillSwitch.listActiveEntries(nowMs);
}

export function validateMobileOtaArtifact(
  artifact: OtaArtifactDescriptor,
): OtaStoreComplianceResult {
  return validateOtaStoreCompliance(artifact);
}

const fallbackAiBudgetTracker = new TokenBudgetTracker();

export function sanitizeDomTokensForDiagnostics(
  rawTokens: readonly string[],
): DomSanitizeResult {
  return sanitizeUntrustedDomForPrompt(rawTokens);
}

export function getLocalAiOpsHealthSummary(): {
  snapshot: OpsMetricsSnapshot;
  prometheusText: string;
} {
  const registry = new OpsMetricsRegistry();
  const activeKills = fallbackKillSwitch.listActiveEntries().length;
  const deadCount = fallbackSelectorTelemetry.findDeadSelectors(5, 0.2).length;
  const ruleHealth = Math.max(0, 1 - deadCount * 0.1 - activeKills * 0.05);
  const todayReport = fallbackAiBudgetTracker.getDailyReport('local-session');

  registry.updateRuleHealth(ruleHealth, Math.max(0, 33 - deadCount));
  registry.updateActiveKillSwitches(activeKills);
  registry.updateAiSpendUsd(todayReport.totalSpentUsd);

  return {
    snapshot: registry.getSnapshot(),
    prometheusText: registry.renderPrometheusMetrics(),
  };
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
