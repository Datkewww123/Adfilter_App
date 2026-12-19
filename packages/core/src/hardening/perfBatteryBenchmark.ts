import { DnsStatsTracker } from '../dnsStats';
import { DomainSet } from '../domainMatcher';
import { isProtectedHost } from '../whitelist';

export const MOBILE_RESOURCE_BUDGETS = {
  dnsLookupP95MaxMs: 5,
  trackedDomainsHardCap: 500,
  recentLogsHardCap: 100,
  estimatedBatteryDrainPer24hPercentMax: 2.5,
} as const;

export interface MemoryBatteryBenchmarkReport {
  passed: boolean;
  queryCount: number;
  totalDurationMs: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  queriesPerSecond: number;
  trackedDomainCount: number;
  recentLogsCount: number;
  estimatedBatteryDrainPer24hPercent: number;
}

function getNowMs(): number {
  const perf = (globalThis as { performance?: { now?: () => number } }).performance;
  if (perf && typeof perf.now === 'function') {
    return perf.now();
  }
  return Date.now();
}

/**
 * Benchmark độ trễ tra cứu DNS, trần bộ nhớ `DnsStatsTracker` (chống tràn RAM với DGA domain)
 * và ước tính mức tiêu hao pin nền 24h dựa trên thời gian CPU thực tế.
 */
export function runMemoryAndBatteryBenchmark(
  queryCount = 25_000,
): MemoryBatteryBenchmarkReport {
  const domainSet = new DomainSet();
  for (let i = 0; i < 5_000; i += 1) {
    domainSet.add(`ad-net-${i}.doubleclick.example`);
  }
  domainSet.add('tracker.invalid');

  const tracker = new DnsStatsTracker(
    MOBILE_RESOURCE_BUDGETS.recentLogsHardCap,
    MOBILE_RESOURCE_BUDGETS.trackedDomainsHardCap,
  );

  const sampleLatencies: number[] = [];
  const startTotal = getNowMs();

  for (let i = 0; i < queryCount; i += 1) {
    let host: string;
    if (i % 10 === 0) {
      host = 'vcbdigibank.vietcombank.com.vn';
    } else if (i % 5 === 0) {
      host = `ad-${i % 3500}.tracker.invalid`;
    } else if (i % 3 === 0) {
      host = 'ad-net-42.doubleclick.example';
    } else {
      host = `safe-${i % 400}.vnexpress.net`;
    }

    const sampleStart = i % 25 === 0 ? getNowMs() : 0;
    const blocked = !isProtectedHost(host) && domainSet.has(host);
    tracker.record(host, blocked, 1_700_000_000_000 + i);
    if (i % 25 === 0) {
      sampleLatencies.push(getNowMs() - sampleStart);
    }
  }

  const totalDurationMs = Math.max(0.01, getNowMs() - startTotal);
  const sorted = [...sampleLatencies].sort((a, b) => a - b);
  const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  const p95LatencyMs = Math.round((sorted[p95Idx] ?? 0) * 10000) / 10000;
  const avgLatencyMs = Math.round((totalDurationMs / queryCount) * 10000) / 10000;
  const queriesPerSecond = Math.round((queryCount / totalDurationMs) * 1000);
  const trackedDomainCount = tracker.getTrackedDomainCount();
  const recentLogsCount = tracker.getRecentLogs().length;

  // Ước tính CPU nền cho 24h (~36.000 truy vấn DNS/ngày trên điện thoại thường, quy đổi hệ số đánh thức TUN 0.08%/s CPU)
  const estimatedCpuSecondsPer24h = (36_000 / Math.max(1, queriesPerSecond));
  const estimatedBatteryDrainPer24hPercent =
    Math.round(Math.min(100, estimatedCpuSecondsPer24h * 0.08) * 1000) / 1000;

  const passed =
    p95LatencyMs < MOBILE_RESOURCE_BUDGETS.dnsLookupP95MaxMs &&
    trackedDomainCount <= MOBILE_RESOURCE_BUDGETS.trackedDomainsHardCap &&
    recentLogsCount <= MOBILE_RESOURCE_BUDGETS.recentLogsHardCap &&
    estimatedBatteryDrainPer24hPercent <=
      MOBILE_RESOURCE_BUDGETS.estimatedBatteryDrainPer24hPercentMax;

  return {
    passed,
    queryCount,
    totalDurationMs: Math.round(totalDurationMs * 100) / 100,
    avgLatencyMs,
    p95LatencyMs,
    queriesPerSecond,
    trackedDomainCount,
    recentLogsCount,
    estimatedBatteryDrainPer24hPercent,
  };
}
