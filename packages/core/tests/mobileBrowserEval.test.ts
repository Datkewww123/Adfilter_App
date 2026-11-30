import { describe, expect, it } from 'vitest';
import { evaluateMobileBrowserProtection } from '../src/mobileBrowserEval';

describe('mobileBrowserEval quality gate (Rule 7 & Phase 4 acceptance)', () => {
  it('achieves precision >= 0.90, recall >= 0.90, and 0 false positives on banking/video streams', () => {
    const report = evaluateMobileBrowserProtection();
    expect(report.precision).toBeGreaterThanOrEqual(0.9);
    expect(report.recall).toBeGreaterThanOrEqual(0.9);
    expect(report.falsePositives).toBe(0);
    expect(report.passesQualityGate).toBe(true);
  });
});
