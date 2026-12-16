import { describe, expect, it } from 'vitest';
import {
  StagedRolloutController,
  computeRolloutBucket,
  isDeviceInRolloutCohort,
} from '../src/index';

describe('Staged Rollout (10% -> 50% -> 100%) & Health-Gated Auto-Rollback', () => {
  it('assigns deterministic 0..99 rollout buckets and advances 10 -> 50 -> 100 when healthy', () => {
    const bucketA = computeRolloutBucket('device-install-001', '2026.12.10-2');
    const bucketB = computeRolloutBucket('device-install-001', '2026.12.10-2');
    expect(bucketA).toBe(bucketB);
    expect(bucketA).toBeGreaterThanOrEqual(0);
    expect(bucketA).toBeLessThan(100);
    expect(isDeviceInRolloutCohort('device-install-001', '2026.12.10-2', 0)).toBe(false);
    expect(isDeviceInRolloutCohort('device-install-001', '2026.12.10-2', 100)).toBe(true);

    const controller = new StagedRolloutController('2026.12.10-1');
    const start = controller.startRollout('2026.12.10-2');
    expect(start.stagePercent).toBe(10);

    const healthyMetrics = {
      activeDevices: 1000,
      crashRate: 0.001,
      falsePositiveRate: 0.002,
      bankingErrorCount: 0,
      adLeakRate: 0.03,
    };

    const step50 = controller.evaluateAndAdvance(healthyMetrics);
    expect(step50.action).toBe('ADVANCE');
    expect(step50.stagePercent).toBe(50);

    const step100 = controller.evaluateAndAdvance({ ...healthyMetrics, activeDevices: 5000 });
    expect(step100.action).toBe('COMPLETED');
    expect(step100.stagePercent).toBe(100);
    expect(controller.getState().status).toBe('completed');
    expect(controller.getState().activeVersion).toBe('2026.12.10-2');
  });

  it('triggers immediate AUTO_ROLLBACK when crash rate, false-positive rate or banking errors spike', () => {
    const controller = new StagedRolloutController('2026.12.10-1');
    controller.startRollout('2026.12.10-bad');

    const rollback = controller.evaluateAndAdvance({
      activeDevices: 1200,
      crashRate: 0.02,
      falsePositiveRate: 0.03,
      bankingErrorCount: 2,
      adLeakRate: 0.05,
    });

    expect(rollback.action).toBe('AUTO_ROLLBACK');
    expect(rollback.stagePercent).toBe(0);
    expect(rollback.activeVersion).toBe('2026.12.10-1');
    expect(rollback.reasons.length).toBeGreaterThanOrEqual(3);
    expect(controller.getState().status).toBe('rolled_back');
    expect(controller.getState().activeVersion).toBe('2026.12.10-1');
  });
});
