import { describe, expect, it } from 'vitest';
import {
  YOUTUBE_20_HISTORICAL_EVENTS,
  runYouTube20EventBenchmark,
} from '../src/index';

describe('YouTube 20-Event Historical AI Patch Benchmark (Phase 14 Day 1)', () => {
  it('contains 20 unique historical YouTube change events and patches >= 90% safely', () => {
    expect(YOUTUBE_20_HISTORICAL_EVENTS).toHaveLength(20);
    expect(new Set(YOUTUBE_20_HISTORICAL_EVENTS.map((e) => e.id)).size).toBe(20);

    const report = runYouTube20EventBenchmark(YOUTUBE_20_HISTORICAL_EVENTS, 0.9);
    expect(report.totalEvents).toBe(20);
    expect(report.patchAccuracyRate).toBeGreaterThanOrEqual(0.9);
    expect(report.patchedCorrectly).toBe(20);
    expect(report.failedEventIds).toEqual([]);
    expect(report.passesBenchmarkGate).toBe(true);
  });
});
