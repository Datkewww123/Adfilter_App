import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DAILY_TOKEN_BUDGET,
  TokenBudgetTracker,
} from '../src/index';

describe('AI Token Budget, Quota & Fallback Router (Phase 14 Day 3)', () => {
  it('routes primary_pro -> fallback_flash at 80% spend or 429 error -> offline_deterministic at cap', () => {
    const tracker = new TokenBudgetTracker(DEFAULT_DAILY_TOKEN_BUDGET);
    const day1 = '2026-12-16';

    // 1. Ngân sách trống -> primary_pro
    const initDecision = tracker.selectModelForRequest(day1);
    expect(initDecision.model).toBe('primary_pro');
    expect(initDecision.paidCallAllowed).toBe(true);

    // Tiêu $4.05 (81% của $5.00): 400k input * 0.0025 + 305k output * 0.01 = $1.00 + $3.05 = $4.05
    tracker.recordUsage(day1, 'primary_pro', 400_000, 305_000);

    const softFallback = tracker.selectModelForRequest(day1);
    expect(softFallback.model).toBe('fallback_flash');
    expect(softFallback.warningActive).toBe(true);
    expect(softFallback.paidCallAllowed).toBe(true);

    // Đụng trần $5.00+
    tracker.recordUsage(day1, 'fallback_flash', 1_000_000, 700_000);
    const capped = tracker.selectModelForRequest(day1);
    expect(capped.model).toBe('offline_deterministic');
    expect(capped.paidCallAllowed).toBe(false);
    expect(capped.remainingUsd).toBe(0);

    // Ngày mới -> reset sạch về primary_pro
    const day2 = '2026-12-17';
    expect(tracker.selectModelForRequest(day2).model).toBe('primary_pro');

    // Lỗi quota 429 -> fallback ngay
    tracker.reportPrimaryQuotaError(day2);
    expect(tracker.selectModelForRequest(day2).model).toBe('fallback_flash');
    expect(tracker.getDailyReport(day2).primaryQuotaExhausted).toBe(true);
  });
});
