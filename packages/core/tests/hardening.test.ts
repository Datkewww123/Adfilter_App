import { describe, expect, test } from 'vitest';
import {
  DnsStatsTracker,
  HARDENING_DEVICE_MATRIX,
  MOBILE_RESOURCE_BUDGETS,
  runDeviceMatrixRegression,
  runMemoryAndBatteryBenchmark,
  runSoakTest72hSimulation,
} from '../src/index';

describe('Phase 17 Hardening: Device Matrix, RAM/Battery & Soak 72h', () => {
  test('HARDENING_DEVICE_MATRIX covers at least 8 devices (9 exact) and passes all regression checks', () => {
    expect(HARDENING_DEVICE_MATRIX.length).toBeGreaterThanOrEqual(8);
    expect(HARDENING_DEVICE_MATRIX.length).toBe(9);

    const report = runDeviceMatrixRegression();
    expect(report.passed).toBe(true);
    expect(report.androidCount).toBe(5);
    expect(report.iosCount).toBe(4);
    expect(report.passedDevices).toBe(9);
  });

  test('DnsStatsTracker bounds tracked domains map to prevent RAM leak while keeping top offenders', () => {
    const tracker = new DnsStatsTracker(100, 500);
    for (let i = 0; i < 25; i += 1) {
      tracker.record('heavy-ad.doubleclick.net', true);
    }
    for (let i = 0; i < 1500; i += 1) {
      tracker.record(`dga-${i}.tracker.invalid`, true);
    }

    expect(tracker.getTrackedDomainCount()).toBeLessThanOrEqual(500);
    expect(tracker.getRecentLogs().length).toBeLessThanOrEqual(100);
    expect(tracker.getTopBlocked(1)[0]).toEqual({
      domain: 'heavy-ad.doubleclick.net',
      count: 25,
    });
  });

  test('runMemoryAndBatteryBenchmark passes latency, RAM cap and battery budgets', () => {
    const perf = runMemoryAndBatteryBenchmark(15_000);
    expect(perf.passed).toBe(true);
    expect(perf.trackedDomainCount).toBeLessThanOrEqual(
      MOBILE_RESOURCE_BUDGETS.trackedDomainsHardCap,
    );
    expect(perf.recentLogsCount).toBeLessThanOrEqual(
      MOBILE_RESOURCE_BUDGETS.recentLogsHardCap,
    );
    expect(perf.p95LatencyMs).toBeLessThan(MOBILE_RESOURCE_BUDGETS.dnsLookupP95MaxMs);
    expect(perf.estimatedBatteryDrainPer24hPercent).toBeLessThanOrEqual(
      MOBILE_RESOURCE_BUDGETS.estimatedBatteryDrainPer24hPercentMax,
    );
  });

  test('runSoakTest72hSimulation runs 72 continuous simulated hours with bounded memory and 0 banking false positives', () => {
    const soak = runSoakTest72hSimulation({ hours: 72, queriesPerHour: 500 });
    expect(soak.passed).toBe(true);
    expect(soak.hoursSimulated).toBe(72);
    expect(soak.totalQueries).toBe(36_000);
    expect(soak.protectedDomainFalsePositives).toBe(0);
    expect(soak.maxTrackedDomainsObserved).toBeLessThanOrEqual(500);
    expect(soak.maxRecentLogsObserved).toBeLessThanOrEqual(100);
    expect(soak.otaChecksPassed).toBe(12);
    expect(soak.entitlementChecksPassed).toBe(3);
  });
});
