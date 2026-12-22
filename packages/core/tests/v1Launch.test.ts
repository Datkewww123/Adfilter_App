import { describe, expect, test } from 'vitest';
import {
  SMART_TV_ECOSYSTEM_TARGETS,
  STORE_REVIEW_RESPONSE_PLAYBOOK,
  findReviewerResponsePlaybook,
  runMobileV1LaunchSimulation,
  verifyCoreSmartTvCompatibility,
} from '../src/index';

describe('Phase 20 v1.0.0 Launch & Smart TV Phase F Readiness', () => {
  test('findReviewerResponsePlaybook matches Play VpnService and Apple 2.5.2/3.1.2/5.1.1 review notes', () => {
    expect(STORE_REVIEW_RESPONSE_PLAYBOOK).toHaveLength(5);
    expect(findReviewerResponsePlaybook('Please clarify VpnService usage')[0]?.id).toBe(
      'play_vpn_clarification',
    );
    expect(findReviewerResponsePlaybook('Guideline 2.5.2 remote download')[0]?.id).toBe(
      'apple_2_5_2_ota',
    );
    expect(findReviewerResponsePlaybook('Guideline 3.1.2 auto-renew terms')[0]?.id).toBe(
      'apple_3_1_2_subscription',
    );
    expect(findReviewerResponsePlaybook('Missing PrivacyInfo.xcprivacy CA92.1')[0]?.id).toBe(
      'apple_5_1_1_privacy_manifest',
    );
  });

  test('runMobileV1LaunchSimulation completes 10->50->100% rollout and verifies auto-rollback safety', () => {
    const report = runMobileV1LaunchSimulation();
    expect(report.passed).toBe(true);
    expect(report.rollbackSafetyVerified).toBe(true);
    expect(report.rolloutStages.map((s) => s.stagePercent)).toEqual([10, 50, 100]);
    expect(report.rolloutStages[2]?.action).toBe('COMPLETED');
    expect(report.rolloutStages[2]?.activeVersion).toBe('1.0.0');
  });

  test('SMART_TV_ECOSYSTEM_TARGETS covers Phases 21-24 and core modules are TV-compatible', () => {
    expect(SMART_TV_ECOSYSTEM_TARGETS).toHaveLength(4);
    expect(SMART_TV_ECOSYSTEM_TARGETS.map((t) => t.phase)).toEqual([21, 22, 23, 24]);

    const compat = verifyCoreSmartTvCompatibility();
    expect(compat.ready).toBe(true);
    expect(compat.checksPassed).toBe(compat.totalChecks);
  });
});
