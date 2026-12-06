import { DomainSet } from './domainMatcher';

function nowMs(): number {
  const perf = (globalThis as { performance?: { now(): number } }).performance;
  return perf ? perf.now() : Date.now();
}

export interface DnsBenchmarkReport {
  domainCount: number;
  iterations: number;
  matchedCount: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  maxLatencyMs: number;
  passesLatencyBudget: boolean;
}

/**
 * Đo độ trễ tra cứu tên miền DNS trên cấu trúc DomainSet (mục tiêu p95 < 5 ms).
 */
export function runDnsLookupBenchmark(
  domainCount: number = 50_000,
  lookupIterations: number = 1_000,
): DnsBenchmarkReport {
  const safeCount = Math.max(1, Math.floor(domainCount));
  const safeIterations = Math.max(1, Math.floor(lookupIterations));

  const set = new DomainSet();
  for (let i = 0; i < safeCount; i++) {
    set.add(`ad-${i}.network-${i % 100}.example`);
  }

  const queries: string[] = [];
  for (let i = 0; i < safeIterations; i++) {
    if (i % 3 === 0) {
      // Subdomain match (worst-case nhiều nhãn)
      const idx = i % safeCount;
      queries.push(`sub.deep.ad-${idx}.network-${idx % 100}.example`);
    } else if (i % 3 === 1) {
      // Exact match
      const idx = (i * 7) % safeCount;
      queries.push(`ad-${idx}.network-${idx % 100}.example`);
    } else {
      // Miss
      queries.push(`cdn-${i}.safe-news-site.vn`);
    }
  }

  // Warm-up V8 JIT
  for (let i = 0; i < Math.min(50, queries.length); i++) {
    set.has(queries[i] ?? '');
  }

  const latenciesMs: number[] = [];
  let matchedCount = 0;

  for (let i = 0; i < safeIterations; i++) {
    const query = queries[i] ?? '';
    const start = nowMs();
    const matched = set.has(query);
    const elapsed = nowMs() - start;
    if (matched) matchedCount += 1;
    latenciesMs.push(elapsed);
  }

  const sorted = [...latenciesMs].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const avgLatencyMs = Math.round((sum / sorted.length) * 10_000) / 10_000;
  const p95Index = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  const p95LatencyMs = Math.round((sorted[p95Index] ?? 0) * 10_000) / 10_000;
  const maxLatencyMs = Math.round((sorted[sorted.length - 1] ?? 0) * 10_000) / 10_000;

  return {
    domainCount: set.size,
    iterations: safeIterations,
    matchedCount,
    avgLatencyMs,
    p95LatencyMs,
    maxLatencyMs,
    passesLatencyBudget: p95LatencyMs < 5,
  };
}
