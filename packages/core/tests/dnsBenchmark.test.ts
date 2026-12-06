import { describe, expect, it } from 'vitest';
import { runDnsLookupBenchmark } from '../src/dnsBenchmark';

describe('dnsBenchmark latency budget (< 5ms p95 — Phase 8 Day 2)', () => {
  it('resolves 50,000-domain blocklist lookups with p95 latency well under 5ms', () => {
    const report = runDnsLookupBenchmark(50_000, 1_000);
    expect(report.domainCount).toBe(50_000);
    expect(report.iterations).toBe(1_000);
    expect(report.matchedCount).toBeGreaterThan(0);
    expect(report.p95LatencyMs).toBeLessThan(5);
    expect(report.passesLatencyBudget).toBe(true);
  });
});
