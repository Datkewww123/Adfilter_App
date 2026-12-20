import { describe, expect, test } from 'vitest';
import {
  type BetaTesterRecord,
  CLOSED_BETA_THRESHOLDS,
  classifyBetaFeedback,
  evaluateClosedBetaReadiness,
  runClosedBetaHealthCheck,
  summarizeBetaTriage,
} from '../src/index';

function buildTesters(androidCount: number, androidDays: number, iosCount: number): BetaTesterRecord[] {
  const list: BetaTesterRecord[] = [];
  for (let i = 0; i < androidCount; i += 1) {
    list.push({
      id: `and-${i}`,
      platform: 'android',
      deviceModel: i % 2 === 0 ? 'Galaxy S24' : 'Xiaomi 14',
      optedInDays: androidDays,
      activeInLast7Days: true,
      feedbackSubmitted: i % 3 === 0,
    });
  }
  for (let i = 0; i < iosCount; i += 1) {
    list.push({
      id: `ios-${i}`,
      platform: 'ios',
      deviceModel: i % 2 === 0 ? 'iPhone 14' : 'iPhone 16 Pro',
      optedInDays: 10,
      activeInLast7Days: true,
      feedbackSubmitted: true,
    });
  }
  return list;
}

describe('Phase 18 Closed Beta: Readiness Gate, Feedback Triage & AI Monitor', () => {
  test('evaluateClosedBetaReadiness passes Play 12-tester/14-day + TestFlight gates and fails when insufficient', () => {
    const passing = evaluateClosedBetaReadiness({
      testers: buildTesters(CLOSED_BETA_THRESHOLDS.minAndroidTesters, 14, 4),
      crashFreeRatePercent: 99.8,
      openBlockerCount: 0,
      aiRuleHealthScore: 0.98,
    });
    expect(passing.readyForProductionAccess).toBe(true);
    expect(passing.qualifiedAndroidTesters).toBe(12);
    expect(passing.qualifiedIosTesters).toBe(4);
    expect(passing.failedGates).toHaveLength(0);

    const tooFewAndroid = evaluateClosedBetaReadiness({
      testers: buildTesters(10, 14, 3),
      crashFreeRatePercent: 99.8,
      openBlockerCount: 0,
      aiRuleHealthScore: 0.95,
    });
    expect(tooFewAndroid.readyForProductionAccess).toBe(false);
    expect(tooFewAndroid.failedGates.length).toBeGreaterThan(0);

    const tooShortAndBlocker = evaluateClosedBetaReadiness({
      testers: buildTesters(14, 10, 3),
      crashFreeRatePercent: 99.0,
      openBlockerCount: 1,
      aiRuleHealthScore: 0.85,
    });
    expect(tooShortAndBlocker.readyForProductionAccess).toBe(false);
    expect(tooShortAndBlocker.failedGates).toHaveLength(4);
  });

  test('classifyBetaFeedback sanitizes URLs, assigns P0/P1/P3 severities, and summarizeBetaTriage enforces blocker gate', () => {
    const bankTicket = classifyBetaFeedback({
      id: 'FB-01',
      platform: 'android',
      deviceModel: 'Galaxy S24',
      summary: 'Chặn nhầm trang chuyển khoản',
      rawUrl: 'https://vcbdigibank.vietcombank.com.vn/transfer/123456789?token=secret',
      resolved: false,
    });
    expect(bankTicket.category).toBe('banking_breakage');
    expect(bankTicket.severity).toBe('p0_blocker');
    expect(bankTicket.sanitizedUrl).toBe('https://vcbdigibank.vietcombank.com.vn/transfer/:id');
    expect(bankTicket.sanitizedUrl).not.toContain('secret');

    const billingTicket = classifyBetaFeedback({
      id: 'FB-02',
      platform: 'ios',
      deviceModel: 'iPhone 15 Pro',
      summary: 'Chậm khôi phục mua gói StoreKit 2 khi đổi máy',
      resolved: true,
    });
    expect(billingTicket.category).toBe('billing_restore');
    expect(billingTicket.severity).toBe('p1_major');

    const onboardingTicket = classifyBetaFeedback({
      id: 'FB-03',
      platform: 'android',
      deviceModel: 'Oppo Reno 12',
      summary: 'Cần thêm mẹo giữ pin ở màn hình Onboarding',
      resolved: true,
    });
    expect(onboardingTicket.category).toBe('onboarding_friction');
    expect(onboardingTicket.severity).toBe('p3_ux');

    const blockedSummary = summarizeBetaTriage([bankTicket, billingTicket, onboardingTicket]);
    expect(blockedSummary.openP0Blockers).toBe(1);
    expect(blockedSummary.blockerGateClear).toBe(false);

    const clearSummary = summarizeBetaTriage([
      { ...bankTicket, resolved: true },
      billingTicket,
      onboardingTicket,
    ]);
    expect(clearSummary.openP0Blockers).toBe(0);
    expect(clearSummary.openP1Majors).toBe(0);
    expect(clearSummary.blockerGateClear).toBe(true);
    expect(clearSummary.resolutionRatePercent).toBe(100);
  });

  test('runClosedBetaHealthCheck verifies 14-day cohort, 0 blockers and healthy AI ops dashboard', () => {
    const health = runClosedBetaHealthCheck();
    expect(health.passed).toBe(true);
    expect(health.readiness.readyForProductionAccess).toBe(true);
    expect(health.readiness.qualifiedAndroidTesters).toBe(14);
    expect(health.readiness.qualifiedIosTesters).toBe(6);
    expect(health.triage.blockerGateClear).toBe(true);
    expect(health.aiOpsSnapshot.ruleHealthScore).toBeGreaterThanOrEqual(0.9);
    expect(health.prometheusMetricsLines).toBeGreaterThan(10);
  });
});
