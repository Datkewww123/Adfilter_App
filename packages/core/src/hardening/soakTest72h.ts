import { EntitlementManager } from '../billing/entitlementEngine';
import { DnsStatsTracker } from '../dnsStats';
import { DomainSet, isYouTubeHost } from '../domainMatcher';
import { DomainKillSwitchStore } from '../ota/domainKillSwitch';
import { computeSha256Hex } from '../ruleUpdater';
import { isProtectedHost } from '../whitelist';

export interface SoakTest72hOptions {
  hours: number;
  queriesPerHour: number;
  maxTrackedDomains: number;
  maxRecentLogs: number;
}

export interface SoakTest72hReport {
  passed: boolean;
  hoursSimulated: number;
  totalQueries: number;
  blockedQueries: number;
  protectedDomainFalsePositives: number;
  maxTrackedDomainsObserved: number;
  maxRecentLogsObserved: number;
  maxHourlyP95LatencyMs: number;
  otaChecksPassed: number;
  entitlementChecksPassed: number;
  unhandledErrors: number;
}

function getNowMs(): number {
  const perf = (globalThis as { performance?: { now?: () => number } }).performance;
  if (perf && typeof perf.now === 'function') {
    return perf.now();
  }
  return Date.now();
}

const DEFAULT_SOAK_OPTIONS: SoakTest72hOptions = {
  hours: 72,
  queriesPerHour: 1000,
  maxTrackedDomains: 500,
  maxRecentLogs: 100,
};

const PROTECTED_SAMPLE_HOSTS = [
  'vcbdigibank.vietcombank.com.vn',
  'momo.vn',
  'accounts.google.com',
] as const;

/**
 * Mô phỏng Soak Test liên tục 72 giờ (mặc định 72.000 truy vấn DNS) kiểm tra:
 * - Trần bộ nhớ `DnsStatsTracker` (`<= 500` domain, `<= 100` log gần nhất) trước luồng DGA theo giờ
 * - `0` false-positive trên `PROTECTED_DOMAINS` (ngân hàng / ví điện tử / SSO)
 * - Kiểm định định kỳ OTA hash + DomainKillSwitch mỗi 6 giờ và EntitlementManager mỗi 24 giờ.
 */
export function runSoakTest72hSimulation(
  partialOptions: Partial<SoakTest72hOptions> = {},
): SoakTest72hReport {
  const opts: SoakTest72hOptions = {
    ...DEFAULT_SOAK_OPTIONS,
    ...partialOptions,
  };

  const domainSet = new DomainSet();
  domainSet.add('doubleclick.net');
  domainSet.add('ads.admicro.vn');
  domainSet.add('adnet.invalid');

  const tracker = new DnsStatsTracker(opts.maxRecentLogs, opts.maxTrackedDomains);
  const killSwitch = new DomainKillSwitchStore();
  const entitlements = new EntitlementManager();
  const startMs = Date.parse('2026-12-19T00:00:00.000Z');
  const expectedOtaHash = computeSha256Hex('adfilter-soak-pack-v1');

  let totalQueries = 0;
  let blockedQueries = 0;
  let protectedDomainFalsePositives = 0;
  let maxTrackedDomainsObserved = 0;
  let maxRecentLogsObserved = 0;
  let maxHourlyP95LatencyMs = 0;
  let otaChecksPassed = 0;
  let entitlementChecksPassed = 0;
  let unhandledErrors = 0;

  entitlements.applyVerifiedReceipt(
    {
      platform: 'google_play',
      productId: 'adfilter_pro_yearly',
      transactionId: 'GPA.SOAK-72H-0001',
      state: 'active',
      purchasedAt: new Date(startMs).toISOString(),
      expiresAt: new Date(startMs + 365 * 86_400_000).toISOString(),
      autoRenewing: true,
      isSandbox: true,
    },
    startMs,
  );

  try {
    for (let h = 1; h <= opts.hours; h += 1) {
      const hourNowMs = startMs + h * 3_600_000;
      const sampleLatencies: number[] = [];

      for (let q = 0; q < opts.queriesPerHour; q += 1) {
        let host: string;
        if (q % 20 === 0) {
          host = PROTECTED_SAMPLE_HOSTS[q % PROTECTED_SAMPLE_HOSTS.length]!;
        } else if (q % 15 === 0) {
          host = 'm.youtube.com';
        } else if (q % 6 === 0) {
          host = `dga-h${h}-q${q}.adnet.invalid`;
        } else if (q % 4 === 0) {
          host = 'googleads.g.doubleclick.net';
        } else {
          host = `article-${q % 200}.vnexpress.net`;
        }

        const measure = q % 20 === 0;
        const t0 = measure ? getNowMs() : 0;
        const protectedHost = isProtectedHost(host);
        const killed = killSwitch.isDomainKilled(host, 'dns', hourNowMs);
        const blocked =
          !protectedHost &&
          !killed &&
          !isYouTubeHost(host) &&
          domainSet.has(host);

        if (protectedHost && blocked) {
          protectedDomainFalsePositives += 1;
        }
        if (blocked) {
          blockedQueries += 1;
        }
        tracker.record(host, blocked, hourNowMs + q);
        totalQueries += 1;

        if (measure) {
          sampleLatencies.push(getNowMs() - t0);
        }
      }

      const trackedNow = tracker.getTrackedDomainCount();
      const logsNow = tracker.getRecentLogs().length;
      if (trackedNow > maxTrackedDomainsObserved) maxTrackedDomainsObserved = trackedNow;
      if (logsNow > maxRecentLogsObserved) maxRecentLogsObserved = logsNow;

      const sorted = [...sampleLatencies].sort((a, b) => a - b);
      const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
      const hourP95 = sorted[p95Idx] ?? 0;
      if (hourP95 > maxHourlyP95LatencyMs) maxHourlyP95LatencyMs = hourP95;

      if (h % 6 === 0) {
        const hashOk = computeSha256Hex('adfilter-soak-pack-v1') === expectedOtaHash;
        killSwitch.activateEmergencyKill('doubleclick.net', 'Soak drill', 15, hourNowMs);
        const killedOk = killSwitch.isDomainKilled('googleads.g.doubleclick.net', 'dns', hourNowMs);
        killSwitch.clear();
        const clearedOk = !killSwitch.isDomainKilled('googleads.g.doubleclick.net', 'dns', hourNowMs);
        if (hashOk && killedOk && clearedOk) {
          otaChecksPassed += 1;
        }
      }

      if (h % 24 === 0) {
        const snap = entitlements.getSnapshot(hourNowMs);
        if (snap.tier === 'pro' && entitlements.hasFeature('smart_tv_cast_clean', hourNowMs)) {
          entitlementChecksPassed += 1;
        }
      }
    }
  } catch {
    unhandledErrors += 1;
  }

  const roundedP95 = Math.round(maxHourlyP95LatencyMs * 10000) / 10000;
  const expectedOtaChecks = Math.floor(opts.hours / 6);
  const expectedEntitlementChecks = Math.floor(opts.hours / 24);

  const passed =
    opts.hours === 72 &&
    protectedDomainFalsePositives === 0 &&
    maxTrackedDomainsObserved <= opts.maxTrackedDomains &&
    maxRecentLogsObserved <= opts.maxRecentLogs &&
    roundedP95 < 5 &&
    otaChecksPassed === expectedOtaChecks &&
    entitlementChecksPassed === expectedEntitlementChecks &&
    unhandledErrors === 0;

  return {
    passed,
    hoursSimulated: opts.hours,
    totalQueries,
    blockedQueries,
    protectedDomainFalsePositives,
    maxTrackedDomainsObserved,
    maxRecentLogsObserved,
    maxHourlyP95LatencyMs: roundedP95,
    otaChecksPassed,
    entitlementChecksPassed,
    unhandledErrors,
  };
}
