import { OpsMetricsRegistry, type OpsMetricsSnapshot } from '../aiOps/opsMetrics';
import { type RolloutDecision, StagedRolloutController } from '../ota/stagedRollout';

export type StoreChannel = 'google_play' | 'app_store';

export type ReviewPlaybookId =
  | 'play_vpn_clarification'
  | 'play_fgs_special_use'
  | 'apple_2_5_2_ota'
  | 'apple_3_1_2_subscription'
  | 'apple_5_1_1_privacy_manifest';

export interface StoreReviewPlaybookEntry {
  id: ReviewPlaybookId;
  store: StoreChannel;
  policyRef: string;
  triggerKeywords: readonly string[];
  responseTemplateEn: string;
  evidencePaths: readonly string[];
}

export const STORE_REVIEW_RESPONSE_PLAYBOOK: readonly StoreReviewPlaybookEntry[] = [
  {
    id: 'play_vpn_clarification',
    store: 'google_play',
    policyRef: 'Google Play VpnService Policy',
    triggerKeywords: ['vpnservice', 'vpn', 'local loopback', 'tun'],
    responseTemplateEn:
      'AdFilter Mobile uses android.net.VpnService solely as an on-device local loopback TUN interface for DNS ad/tracker filtering (10.0.0.3/32 and 2606:4700:4700::1111/128). Zero user traffic passes through remote VPN servers, zero HTTPS decryption occurs, and banking/SSO domains (PROTECTED_DOMAINS) are strictly bypassed.',
    evidencePaths: ['PRIVACY.md', 'docs/APP_REVIEW_DOSSIER.md'],
  },
  {
    id: 'play_fgs_special_use',
    store: 'google_play',
    policyRef: 'Android 14+ Foreground Service specialUse',
    triggerKeywords: ['specialuse', 'foreground service', 'fgs'],
    responseTemplateEn:
      'The specialUse subtype "local_dns_ad_filter" is required to keep the user-initiated local DNS shield running continuously while displaying a persistent notification with a one-tap stop control.',
    evidencePaths: [
      'apps/mobile/android/app/src/main/AndroidManifest.xml',
      'docs/APP_REVIEW_DOSSIER.md',
    ],
  },
  {
    id: 'apple_2_5_2_ota',
    store: 'app_store',
    policyRef: 'App Store Guideline 2.5.2',
    triggerKeywords: ['2.5.2', 'ota', 'executable', 'remote code', 'download'],
    responseTemplateEn:
      'Remote rule pack updates deliver declarative JSON filter lists and signed WebView/Safari JS assets only. No native executable binaries or code outside Apple-permitted WebKit/Safari contexts are ever downloaded.',
    evidencePaths: ['docs/STORE_OTA_POLICY.md', 'docs/APP_REVIEW_DOSSIER.md'],
  },
  {
    id: 'apple_3_1_2_subscription',
    store: 'app_store',
    policyRef: 'App Store Guideline 3.1.1 / 3.1.2',
    triggerKeywords: ['3.1.1', '3.1.2', 'subscription', 'storekit', 'auto-renew', 'trial'],
    responseTemplateEn:
      'AdFilter Pro subscriptions (adfilter_pro_monthly, adfilter_pro_yearly with optional 7-day free trial) use Apple StoreKit 2 exclusively. Trial terms, auto-renewal cancellation instructions, and Restore Purchases are surfaced inside SubscriptionScreen (Settings -> AdFilter Plan) and TERMS.md.',
    evidencePaths: [
      'TERMS.md',
      'apps/mobile/src/screens/SubscriptionScreen.tsx',
      'docs/BILLING_SANDBOX_GUIDE.md',
    ],
  },
  {
    id: 'apple_5_1_1_privacy_manifest',
    store: 'app_store',
    policyRef: 'App Store Guideline 5.1.1 / 5.1.2 & PrivacyInfo.xcprivacy',
    triggerKeywords: ['5.1.1', '5.1.2', 'privacyinfo', 'xcprivacy', 'ca92.1', 'tracking'],
    responseTemplateEn:
      'AdFilter Mobile collects zero browsing or DNS history (NSPrivacyTracking = false). PrivacyInfo.xcprivacy declares UserDefaults reason CA92.1 for App Group configuration sharing, and empty unused NSLocationWhenInUseUsageDescription has been removed from Info.plist.',
    evidencePaths: [
      'apps/mobile/ios/AdFilterMobile/PrivacyInfo.xcprivacy',
      'docs/DATA_SAFETY_AND_PRIVACY_LABELS.md',
    ],
  },
];

/**
 * Tìm nhanh các mẫu phản hồi tiếng Anh chuẩn cho Reviewer dựa trên nội dung email/note kiểm duyệt.
 */
export function findReviewerResponsePlaybook(
  reviewerNote: string,
): StoreReviewPlaybookEntry[] {
  const lower = reviewerNote.toLowerCase();
  return STORE_REVIEW_RESPONSE_PLAYBOOK.filter(
    (entry) =>
      lower.includes(entry.policyRef.toLowerCase()) ||
      entry.triggerKeywords.some((kw) => lower.includes(kw.toLowerCase())),
  );
}

export interface MobileV1LaunchSimulationReport {
  passed: boolean;
  rolloutStages: RolloutDecision[];
  rollbackSafetyVerified: boolean;
  reviewPlaybookCount: number;
  aiOpsSnapshot: OpsMetricsSnapshot;
}

/**
 * Diễn tập quy trình Staged Rollout phát hành chính thức `v1.0.0` (10% -> 50% -> 100%)
 * và xác minh cơ chế tự động quay lui (`AUTO_ROLLBACK`) khi crash hoặc lỗi ngân hàng vượt ngưỡng.
 */
export function runMobileV1LaunchSimulation(): MobileV1LaunchSimulationReport {
  const rollout = new StagedRolloutController('1.0.0-rc.1');
  const stage10 = rollout.startRollout('1.0.0');
  const stage50 = rollout.evaluateAndAdvance({
    activeDevices: 2500,
    crashRate: 0.0012,
    falsePositiveRate: 0.002,
    bankingErrorCount: 0,
    adLeakRate: 0.025,
  });
  const stage100 = rollout.evaluateAndAdvance({
    activeDevices: 12000,
    crashRate: 0.0015,
    falsePositiveRate: 0.0025,
    bankingErrorCount: 0,
    adLeakRate: 0.028,
  });

  const rollbackController = new StagedRolloutController('1.0.0-rc.1');
  rollbackController.startRollout('1.0.0');
  const rollbackDecision = rollbackController.evaluateAndAdvance({
    activeDevices: 500,
    crashRate: 0.02,
    falsePositiveRate: 0.004,
    bankingErrorCount: 1,
    adLeakRate: 0.03,
  });

  const rollbackSafetyVerified =
    rollbackDecision.action === 'AUTO_ROLLBACK' &&
    rollbackDecision.activeVersion === '1.0.0-rc.1' &&
    rollbackDecision.stagePercent === 0;

  const ops = new OpsMetricsRegistry();
  ops.updateRuleHealth(0.99, 33);
  ops.recordAiPrOutcome('approved');
  ops.recordAiPrOutcome('approved');
  ops.recordAiPrOutcome('approved');
  ops.updateAiSpendUsd(0.12);
  ops.updateActiveKillSwitches(0);
  ops.updateBenchmarkAccuracy(1.0);
  const aiOpsSnapshot = ops.getSnapshot();

  const rolloutPassed =
    stage10.action === 'ADVANCE' &&
    stage10.stagePercent === 10 &&
    stage50.action === 'ADVANCE' &&
    stage50.stagePercent === 50 &&
    stage100.action === 'COMPLETED' &&
    stage100.stagePercent === 100 &&
    stage100.activeVersion === '1.0.0';

  return {
    passed:
      rolloutPassed &&
      rollbackSafetyVerified &&
      aiOpsSnapshot.ruleHealthScore >= 0.9 &&
      aiOpsSnapshot.activeKillSwitches === 0,
    rolloutStages: [stage10, stage50, stage100],
    rollbackSafetyVerified,
    reviewPlaybookCount: STORE_REVIEW_RESPONSE_PLAYBOOK.length,
    aiOpsSnapshot,
  };
}
