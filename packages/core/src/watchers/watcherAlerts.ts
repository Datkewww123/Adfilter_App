import type { ReleaseNoteSignal, StructureDiffReport } from './changeDetector';
import type { GoldenHealthSummary } from './goldenPages';
import type { AggregatedSelectorMetric } from './selectorTelemetry';

export type WatcherAlertSeverity = 'ok' | 'warning' | 'critical';

export interface WatcherAlertInput {
  healthSummary: GoldenHealthSummary;
  structureDiffs: readonly StructureDiffReport[];
  releaseSignals: readonly ReleaseNoteSignal[];
  deadSelectors: readonly AggregatedSelectorMetric[];
  detectedAt?: string;
}

export interface WatcherAlertDecision {
  shouldOpenIssue: boolean;
  severity: WatcherAlertSeverity;
  reasons: string[];
  issueTitle: string;
  issueBodyMarkdown: string;
  labels: string[];
}

function maxSeverity(
  current: WatcherAlertSeverity,
  candidate: WatcherAlertSeverity,
): WatcherAlertSeverity {
  const rank: Record<WatcherAlertSeverity, number> = { ok: 0, warning: 1, critical: 2 };
  return rank[candidate] > rank[current] ? candidate : current;
}

/**
 * Đánh giá ngưỡng cảnh báo tổng hợp cho hệ thống Watchers:
 * - Tỷ lệ QC lọt / Selector hit-rate / Độ trễ / Ẩn nhầm phần tử bảo vệ trên Golden Pages
 * - Diff DOM / JSON (`ytInitialPlayerResponse`, `ytcfg`)
 * - Kênh phát hành Chrome / WebView / Safari Beta
 * - Selector chết từ Opt-in Telemetry
 */
export function evaluateWatcherAlert(input: WatcherAlertInput): WatcherAlertDecision {
  const detectedAt = input.detectedAt ?? new Date().toISOString();
  const dateLabel = detectedAt.slice(0, 10);
  let severity: WatcherAlertSeverity = 'ok';
  const reasons: string[] = [];

  if (input.healthSummary.brokenProtectedPages.length > 0) {
    severity = maxSeverity(severity, 'critical');
    reasons.push(
      `Phát hiện ẩn nhầm phần tử bảo vệ (#movie_player / video / trang chính) trên: ${input.healthSummary.brokenProtectedPages.join(', ')}`,
    );
  }

  if (!input.healthSummary.healthy) {
    severity = maxSeverity(severity, 'critical');
    reasons.push(
      `Chỉ số sức khỏe Golden Pages suy giảm (QC lọt=${(input.healthSummary.adLeakRate * 100).toFixed(1)}%, hit-rate=${(input.healthSummary.selectorHitRate * 100).toFixed(1)}%, maxLatency=${input.healthSummary.maxSkipLatencyMs}ms, trang lỗi=[${input.healthSummary.degradedPageIds.join(', ')}])`,
    );
  }

  for (const diff of input.structureDiffs) {
    if (diff.severity === 'critical') {
      severity = maxSeverity(severity, 'critical');
      reasons.push(diff.summary);
    } else if (diff.severity === 'warning') {
      severity = maxSeverity(severity, 'warning');
      reasons.push(diff.summary);
    }
  }

  for (const signal of input.releaseSignals) {
    if (signal.impactLevel === 'high') {
      severity = maxSeverity(severity, 'critical');
      reasons.push(signal.summary);
    } else if (signal.impactLevel === 'medium') {
      severity = maxSeverity(severity, 'warning');
      reasons.push(signal.summary);
    }
  }

  if (input.deadSelectors.length > 0) {
    severity = maxSeverity(severity, 'critical');
    const formatted = input.deadSelectors
      .map(
        (d) =>
          `${d.host} (${d.platform}): \`${d.selector}\` [hitRate=${(d.hitRate * 100).toFixed(1)}%]`,
      )
      .join('; ');
    reasons.push(`Phát hiện ${input.deadSelectors.length} selector bị chết: ${formatted}`);
  }

  const shouldOpenIssue =
    severity === 'critical' || (severity === 'warning' && reasons.length >= 2);

  const issueTitle = shouldOpenIssue
    ? `[Watcher Alert] Phat hien thay doi lam suy giam chan QC (${dateLabel})`
    : `[Watcher Report] He thong chan QC on dinh (${dateLabel})`;

  const lines: string[] = [
    `## Báo cáo Giám sát Thay đổi (Watchers) — ${dateLabel}`,
    `- **Thời điểm phát hiện:** \`${detectedAt}\``,
    `- **Mức độ cảnh báo:** \`${severity.toUpperCase()}\``,
    `- **Cần mở Issue tự động:** ${shouldOpenIssue ? 'CÓ' : 'KHÔNG'}`,
    '',
    '### 1. Sức khỏe Bộ 33 Golden Pages',
    `- **Số trang kiểm tra:** ${input.healthSummary.totalPages}`,
    `- **Tỷ lệ quảng cáo lọt:** ${(input.healthSummary.adLeakRate * 100).toFixed(1)}%`,
    `- **Selector Hit-Rate trung bình:** ${(input.healthSummary.selectorHitRate * 100).toFixed(1)}%`,
    `- **Độ trễ tua TB / Tối đa:** ${input.healthSummary.avgSkipLatencyMs} ms / ${input.healthSummary.maxSkipLatencyMs} ms`,
    `- **Trang suy giảm:** ${input.healthSummary.degradedPageIds.length > 0 ? input.healthSummary.degradedPageIds.join(', ') : 'Không có'}`,
    '',
    '### 2. Chi tiết DOM / JSON Structure Diff',
  ];

  const nonEmptyDiffs = input.structureDiffs.filter((d) => d.severity !== 'none');
  if (nonEmptyDiffs.length === 0) {
    lines.push('- Không phát hiện thay đổi bất thường ở DOM/JSON.');
  } else {
    for (const diff of nonEmptyDiffs) {
      lines.push(`- **${diff.host} (${diff.severity}):** ${diff.summary}`);
      if (diff.removedAdClasses.length > 0) {
        lines.push(`  - Class bị gỡ: \`${diff.removedAdClasses.join('`, `')}\``);
      }
      if (diff.addedAdClasses.length > 0) {
        lines.push(`  - Class mới xuất hiện: \`${diff.addedAdClasses.join('`, `')}\``);
      }
      if (diff.removedPlayerKeys.length > 0) {
        lines.push(`  - Khóa Player JSON bị gỡ: \`${diff.removedPlayerKeys.join('`, `')}\``);
      }
      if (diff.addedPlayerKeys.length > 0) {
        lines.push(`  - Khóa Player JSON mới: \`${diff.addedPlayerKeys.join('`, `')}\``);
      }
    }
  }

  lines.push('', '### 3. Selector bị chết (Opt-in Telemetry)');
  if (input.deadSelectors.length === 0) {
    lines.push('- Không có selector nào rơi dưới ngưỡng.');
  } else {
    for (const dead of input.deadSelectors) {
      lines.push(
        `- \`${dead.host}\` (\`${dead.platform}\`): \`${dead.selector}\` — hits=${dead.hits}, misses=${dead.misses}, hitRate=${(dead.hitRate * 100).toFixed(1)}%`,
      );
    }
  }

  lines.push('', '### 4. Kênh phát hành trình duyệt ảnh hưởng');
  const significantReleases = input.releaseSignals.filter((r) => r.impactLevel !== 'none');
  if (significantReleases.length === 0) {
    lines.push('- Chưa có ghi chú phát hành rủi ro cao từ Chrome / Android WebView / iOS Safari Beta.');
  } else {
    for (const rel of significantReleases) {
      lines.push(`- **${rel.channel} ${rel.version} (${rel.impactLevel}):** ${rel.summary}`);
    }
  }

  lines.push(
    '',
    '### 5. Checklist đề xuất cho Phase 11 (AI Sentinel)',
    '- [ ] Xác minh các class/khóa mới trên thiết bị thật hoặc Playwright Mobile UA.',
    '- [ ] Đề xuất selector/scriptlet thay thế trên nhánh `ai/...` qua cổng an toàn (Quy tắc 7).',
    '- [ ] Xác nhận không vi phạm danh sách cấm cứng (`#movie_player`, `video`, `PROTECTED_DOMAINS`).',
  );

  return {
    shouldOpenIssue,
    severity,
    reasons,
    issueTitle,
    issueBodyMarkdown: lines.join('\n'),
    labels: ['bug', 'watcher-alert'],
  };
}
