import { normalizeHost } from '../domainMatcher';
import { isProtectedHost } from '../whitelist';

export interface SelectorTelemetrySample {
  rawHostOrUrl: string;
  selector: string;
  hit: boolean;
  skipLatencyMs?: number;
  platform: 'android' | 'ios';
}

export interface AggregatedSelectorMetric {
  host: string;
  selector: string;
  platform: 'android' | 'ios';
  hits: number;
  misses: number;
  hitRate: number;
  avgSkipLatencyMs: number;
}

export interface AnonymousSelectorTelemetryPayload {
  schemaVersion: 1;
  appVersion: string;
  rulesVersion: string;
  generatedAt: string;
  metrics: AggregatedSelectorMetric[];
}

interface MetricAccumulator {
  host: string;
  selector: string;
  platform: 'android' | 'ios';
  hits: number;
  misses: number;
  latencySum: number;
  latencyCount: number;
}

function extractHostOnly(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const withoutProtocol = trimmed.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  const beforePath = (withoutProtocol.split(/[/?#]/)[0] ?? '').trim();
  const withoutUserInfo = beforePath.includes('@')
    ? (beforePath.split('@').pop() ?? '')
    : beforePath;
  const hostWithoutPort = (withoutUserInfo.split(':')[0] ?? '').trim();

  const normalized = normalizeHost(hostWithoutPort);
  if (!normalized || !normalized.includes('.')) {
    return null;
  }
  return normalized;
}

function roundRate(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * Bộ thu thập tỷ lệ khớp selector (Selector Hit-rate) ẩn danh:
 * - Mặc định luôn TẮT (chỉ ghi khi `optInEnabled === true`).
 * - Chỉ giữ lại `host` thuần (cắt bỏ 100% đường dẫn, ?query, #hash, user:pass).
 * - Bỏ qua 100% các tên miền Ngân hàng / Thanh toán / SSO trong `PROTECTED_DOMAINS`.
 */
export class SelectorTelemetryCollector {
  private readonly maxKeys: number;
  private readonly buckets = new Map<string, MetricAccumulator>();

  constructor(maxKeys: number = 200) {
    this.maxKeys = Math.max(1, maxKeys);
  }

  record(sample: SelectorTelemetrySample, optInEnabled: boolean): boolean {
    if (!optInEnabled) {
      return false;
    }

    const host = extractHostOnly(sample.rawHostOrUrl);
    if (!host || isProtectedHost(host)) {
      return false;
    }

    const selector = sample.selector.trim();
    if (!selector || selector.length > 240) {
      return false;
    }

    const key = `${sample.platform}|${host}|${selector}`;
    let acc = this.buckets.get(key);
    if (!acc) {
      if (this.buckets.size >= this.maxKeys) {
        const oldestKey = this.buckets.keys().next().value;
        if (oldestKey !== undefined) {
          this.buckets.delete(oldestKey);
        }
      }
      acc = {
        host,
        selector,
        platform: sample.platform,
        hits: 0,
        misses: 0,
        latencySum: 0,
        latencyCount: 0,
      };
      this.buckets.set(key, acc);
    }

    if (sample.hit) {
      acc.hits += 1;
    } else {
      acc.misses += 1;
    }

    if (
      typeof sample.skipLatencyMs === 'number' &&
      Number.isFinite(sample.skipLatencyMs) &&
      sample.skipLatencyMs >= 0
    ) {
      acc.latencySum += sample.skipLatencyMs;
      acc.latencyCount += 1;
    }

    return true;
  }

  private toMetrics(): AggregatedSelectorMetric[] {
    const result: AggregatedSelectorMetric[] = [];
    for (const acc of this.buckets.values()) {
      const total = acc.hits + acc.misses;
      const hitRate = total > 0 ? roundRate(acc.hits / total) : 0;
      const avgSkipLatencyMs =
        acc.latencyCount > 0 ? Math.round(acc.latencySum / acc.latencyCount) : 0;
      result.push({
        host: acc.host,
        selector: acc.selector,
        platform: acc.platform,
        hits: acc.hits,
        misses: acc.misses,
        hitRate,
        avgSkipLatencyMs,
      });
    }
    return result;
  }

  buildAnonymousPayload(
    appVersion: string,
    rulesVersion: string,
    generatedAt: string = new Date().toISOString(),
  ): AnonymousSelectorTelemetryPayload {
    return {
      schemaVersion: 1,
      appVersion,
      rulesVersion,
      generatedAt,
      metrics: this.toMetrics(),
    };
  }

  findDeadSelectors(
    minSamples: number = 5,
    maxHitRate: number = 0.2,
  ): AggregatedSelectorMetric[] {
    return this.toMetrics().filter(
      (metric) => metric.hits + metric.misses >= minSamples && metric.hitRate <= maxHitRate,
    );
  }

  clear(): void {
    this.buckets.clear();
  }
}
