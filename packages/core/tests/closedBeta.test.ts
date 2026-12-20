import { describe, expect, test } from 'vitest';
import {
  type BetaTesterRecord,
  CLOSED_BETA_THRESHOLDS,
  evaluateClosedBetaReadiness,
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
});
