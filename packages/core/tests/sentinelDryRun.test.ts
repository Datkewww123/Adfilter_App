import { describe, expect, it } from 'vitest';
import {
  HISTORICAL_DRY_RUN_INCIDENTS,
  runHistoricalDryRun,
} from '../src/index';

describe('AI Sentinel 7-Day Historical Dry-Run & Vietnamese PR Builder', () => {
  it('runs all 7 historical incidents: accepts 5 valid patches with Vietnamese Draft PRs and blocks 2 safety violations', () => {
    expect(HISTORICAL_DRY_RUN_INCIDENTS).toHaveLength(7);

    const summary = runHistoricalDryRun(HISTORICAL_DRY_RUN_INCIDENTS);
    expect(summary.totalDays).toBe(7);
    expect(summary.acceptedCount).toBe(5);
    expect(summary.rejectedCount).toBe(2);
    expect(summary.allMatchedExpectations).toBe(true);

    const ytDay1 = summary.results[0]!;
    expect(ytDay1.actualOutcome).toBe('accepted');
    expect(ytDay1.prArtifact).toBeDefined();
    expect(ytDay1.prArtifact?.isDraft).toBe(true);
    expect(ytDay1.prArtifact?.branchName).toBe('ai/m-youtube-com-2026-12-01');
    expect(ytDay1.prArtifact?.title).toContain('ai(m.youtube.com):');
    expect(ytDay1.prArtifact?.bodyMarkdown).toContain('Bảng bằng chứng Trước / Sau');
    expect(ytDay1.prArtifact?.bodyMarkdown).toContain('ĐẠT 100%');

    const day6Forbidden = summary.results[5]!;
    expect(day6Forbidden.actualOutcome).toBe('rejected');
    expect(day6Forbidden.violations.some((v) => v.includes('danh sach cam cung'))).toBe(true);

    const day7Bank = summary.results[6]!;
    expect(day7Bank.actualOutcome).toBe('rejected');
    expect(day7Bank.violations.some((v) => v.includes('PROTECTED_DOMAINS'))).toBe(true);
  });
});
