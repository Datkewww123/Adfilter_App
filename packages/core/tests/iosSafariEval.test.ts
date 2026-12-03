import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MOBILE_EVAL_DATASET,
  evaluateMobileBrowserProtection,
} from '../src/mobileBrowserEval';

describe('Safari iOS Cosmetic & WKWebView Eval Gate (Phase 7 >= 85%)', () => {
  it('achieves >= 0.85 cosmetic/network recall and >= 0.90 precision with 0 banking false positives', () => {
    const report = evaluateMobileBrowserProtection(DEFAULT_MOBILE_EVAL_DATASET, 0.85);
    expect(report.recall).toBeGreaterThanOrEqual(0.85);
    expect(report.precision).toBeGreaterThanOrEqual(0.9);
    expect(report.falsePositives).toBe(0);
    expect(report.passesQualityGate).toBe(true);
  });
});
