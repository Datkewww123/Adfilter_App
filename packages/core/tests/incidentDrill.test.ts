import { describe, expect, it } from 'vitest';
import {
  BANKING_INCIDENT_SLA_SECONDS,
  runBankingRollbackIncidentDrill,
} from '../src/index';

describe('Banking False-Positive Incident Drill (< 15 min SLA)', () => {
  it('completes kill-switch + staged rollout auto-rollback + Android/iOS recovery well within 15 minutes', () => {
    const report = runBankingRollbackIncidentDrill();

    expect(report.affectedDomain).toBe('login.vietcombank.com.vn');
    expect(report.restoredVersion).toBe('2026.12.10-stable');
    expect(report.recoveryElapsedSeconds).toBeLessThan(BANKING_INCIDENT_SLA_SECONDS);
    expect(report.within15MinuteSla).toBe(true);
    expect(report.killSwitchRestoredAccess).toBe(true);
    expect(report.rolloutAutoRolledBack).toBe(true);
    expect(report.androidRolledBack).toBe(true);
    expect(report.iosRolledBack).toBe(true);
    expect(report.steps).toHaveLength(5);
    expect(report.steps.every((s) => s.ok)).toBe(true);
  });
});
