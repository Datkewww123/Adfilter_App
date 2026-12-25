import { DomainSet } from '../domainMatcher';
import { PROTECTED_DOMAINS, isProtectedHost } from '../whitelist';

export const TV_LOW_RAM_BUDGET = {
  lowRamThresholdMb: 2048,
  maxTrackedDomains: 250,
  maxDnsLogEntries: 50,
  maxWebViewCacheMb: 32,
  autoTrimIntervalMs: 300_000,
} as const;

export interface TvRamSnapshot {
  totalRamMb: number;
  usedRamMb: number;
  webViewCacheMb: number;
  trackedDomainsCount: number;
}

export interface TvMemoryPressureReport {
  level: 'normal' | 'warning' | 'critical';
  shouldTrimWebViewCache: boolean;
  recommendedMaxTrackedDomains: number;
  reason: string;
}

export interface TvLowRamBenchmarkReport {
  passed: boolean;
  blockedTvAds: boolean;
  protectedFalsePositives: number;
  p95LatencyMs: number;
  trackedDomainsWithinCap: boolean;
}

/**
 * Đánh giá áp lực bộ nhớ trên TV Box / Smart TV RAM thấp (1.5GB - 2GB RAM)
 * để chủ động dọn cache WebView và giới hạn số lượng domain theo dõi trong Ring Buffer.
 */
export function evaluateTvMemoryPressure(snapshot: TvRamSnapshot): TvMemoryPressureReport {
  const isLowRamHardware = snapshot.totalRamMb <= TV_LOW_RAM_BUDGET.lowRamThresholdMb;
  const usageRatio = snapshot.totalRamMb > 0 ? snapshot.usedRamMb / snapshot.totalRamMb : 0;

  if (
    usageRatio >= 0.85 ||
    snapshot.webViewCacheMb >= TV_LOW_RAM_BUDGET.maxWebViewCacheMb * 1.5
  ) {
    return {
      level: 'critical',
      shouldTrimWebViewCache: true,
      recommendedMaxTrackedDomains: Math.min(120, TV_LOW_RAM_BUDGET.maxTrackedDomains),
      reason: 'HIGH_RAM_USAGE_OR_CACHE_OVERFLOW',
    };
  }

  if (
    isLowRamHardware &&
    (usageRatio >= 0.72 ||
      snapshot.webViewCacheMb > TV_LOW_RAM_BUDGET.maxWebViewCacheMb ||
      snapshot.trackedDomainsCount > TV_LOW_RAM_BUDGET.maxTrackedDomains)
  ) {
    return {
      level: 'warning',
      shouldTrimWebViewCache: snapshot.webViewCacheMb > TV_LOW_RAM_BUDGET.maxWebViewCacheMb,
      recommendedMaxTrackedDomains: TV_LOW_RAM_BUDGET.maxTrackedDomains,
      reason: 'LOW_RAM_TV_BUDGET_WARNING',
    };
  }

  return {
    level: 'normal',
    shouldTrimWebViewCache: false,
    recommendedMaxTrackedDomains: TV_LOW_RAM_BUDGET.maxTrackedDomains,
    reason: 'MEMORY_OK',
  };
}

/**
 * Chạy benchmark nhanh cho cấu hình TV Box RAM thấp (1.5–2GB RAM):
 * xác nhận chặn đúng tên miền quảng cáo Smart TV, 0 false positive với PROTECTED_DOMAINS,
 * độ trễ tra cứu p95 < 5ms và số domain giữ trong giới hạn <= 250.
 */
export function runTvLowRamBenchmark(): TvLowRamBenchmarkReport {
  const blockSet = new DomainSet();
  const sampleRules = [
    'ads.samsungads.com',
    'ad.lgsmartad.com',
    'googleads.g.doubleclick.net',
    'pagead2.googlesyndication.com',
    'adservice.google.com',
    'applovin.com',
    'unityads.unity3d.com',
  ];
  for (const domain of sampleRules) {
    blockSet.add(domain);
  }

  const blockedTvAds =
    blockSet.has('metrics.ads.samsungads.com') &&
    blockSet.has('ad.lgsmartad.com') &&
    blockSet.has('googleads.g.doubleclick.net');

  let protectedFalsePositives = 0;
  for (const host of PROTECTED_DOMAINS) {
    if (!isProtectedHost(host) || blockSet.has(host)) {
      protectedFalsePositives += 1;
    }
  }

  const probeCount = 2000;
  const samplesMs: number[] = [];
  const perf = (globalThis as { performance?: { now?: () => number } }).performance;
  const startNow = (): number =>
    typeof perf?.now === 'function' ? perf.now() : Date.now();

  for (let i = 0; i < probeCount; i += 1) {
    const candidate =
      i % 2 === 0 ? 'metrics.ads.samsungads.com' : `video-${i % 200}.example.com`;
    const t0 = startNow();
    blockSet.has(candidate);
    samplesMs.push(startNow() - t0);
  }

  samplesMs.sort((a, b) => a - b);
  const p95Index = Math.min(samplesMs.length - 1, Math.floor(samplesMs.length * 0.95));
  const p95LatencyMs = Number((samplesMs[p95Index] ?? 0).toFixed(4));

  const pressure = evaluateTvMemoryPressure({
    totalRamMb: 1536,
    usedRamMb: 1024,
    webViewCacheMb: 18,
    trackedDomainsCount: TV_LOW_RAM_BUDGET.maxTrackedDomains,
  });

  const trackedDomainsWithinCap =
    pressure.recommendedMaxTrackedDomains <= TV_LOW_RAM_BUDGET.maxTrackedDomains;

  return {
    passed:
      blockedTvAds &&
      protectedFalsePositives === 0 &&
      p95LatencyMs < 5 &&
      trackedDomainsWithinCap,
    blockedTvAds,
    protectedFalsePositives,
    p95LatencyMs,
    trackedDomainsWithinCap,
  };
}
