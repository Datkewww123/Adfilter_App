export interface OpsMetricsSnapshot {
  ruleHealthScore: number;
  goldenPagesHealthy: number;
  totalAiPrsCreated: number;
  aiPrsApproved: number;
  aiPrsRejected: number;
  aiPrApprovalRate: number;
  dailyAiSpendUsd: number;
  activeKillSwitches: number;
  lastBenchmarkAccuracy: number;
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, Math.round(value * 1000) / 1000));
}

/**
 * Bộ đếm và xuất chỉ số vận hành AI Sentinel chuẩn Prometheus (`prom-client` / Grafana)
 * chạy thuần TypeScript trên cả Node CI và ứng dụng Mobile.
 */
export class OpsMetricsRegistry {
  private ruleHealthScore = 1;
  private goldenPagesHealthy = 33;
  private aiPrsApproved = 0;
  private aiPrsRejected = 0;
  private dailyAiSpendUsd = 0;
  private activeKillSwitches = 0;
  private lastBenchmarkAccuracy = 1;

  updateRuleHealth(ruleHealthScore: number, goldenPagesHealthy: number): void {
    this.ruleHealthScore = clampUnit(ruleHealthScore);
    this.goldenPagesHealthy = Math.max(0, Math.round(goldenPagesHealthy));
  }

  recordAiPrOutcome(outcome: 'approved' | 'rejected'): void {
    if (outcome === 'approved') {
      this.aiPrsApproved += 1;
    } else {
      this.aiPrsRejected += 1;
    }
  }

  updateAiSpendUsd(usd: number): void {
    this.dailyAiSpendUsd = Math.max(0, Math.round(usd * 100000) / 100000);
  }

  updateActiveKillSwitches(count: number): void {
    this.activeKillSwitches = Math.max(0, Math.round(count));
  }

  updateBenchmarkAccuracy(rate: number): void {
    this.lastBenchmarkAccuracy = clampUnit(rate);
  }

  getSnapshot(): OpsMetricsSnapshot {
    const totalAiPrsCreated = this.aiPrsApproved + this.aiPrsRejected;
    const aiPrApprovalRate =
      totalAiPrsCreated > 0
        ? Math.round((this.aiPrsApproved / totalAiPrsCreated) * 1000) / 1000
        : 1;

    return {
      ruleHealthScore: this.ruleHealthScore,
      goldenPagesHealthy: this.goldenPagesHealthy,
      totalAiPrsCreated,
      aiPrsApproved: this.aiPrsApproved,
      aiPrsRejected: this.aiPrsRejected,
      aiPrApprovalRate,
      dailyAiSpendUsd: this.dailyAiSpendUsd,
      activeKillSwitches: this.activeKillSwitches,
      lastBenchmarkAccuracy: this.lastBenchmarkAccuracy,
    };
  }

  /**
   * Xuất định dạng Prometheus exposition format sẵn sàng cho Grafana scrape.
   */
  renderPrometheusMetrics(): string {
    const snap = this.getSnapshot();
    return [
      '# HELP adfilter_rule_health_score Overall filter rule health score (0-1)',
      '# TYPE adfilter_rule_health_score gauge',
      `adfilter_rule_health_score ${snap.ruleHealthScore}`,
      '# HELP adfilter_golden_pages_healthy Number of passing golden test pages',
      '# TYPE adfilter_golden_pages_healthy gauge',
      `adfilter_golden_pages_healthy ${snap.goldenPagesHealthy}`,
      '# HELP adfilter_ai_prs_total Total AI Sentinel draft pull requests by review outcome',
      '# TYPE adfilter_ai_prs_total counter',
      `adfilter_ai_prs_total{status="approved"} ${snap.aiPrsApproved}`,
      `adfilter_ai_prs_total{status="rejected"} ${snap.aiPrsRejected}`,
      '# HELP adfilter_ai_pr_approval_rate Ratio of approved AI Sentinel pull requests',
      '# TYPE adfilter_ai_pr_approval_rate gauge',
      `adfilter_ai_pr_approval_rate ${snap.aiPrApprovalRate}`,
      '# HELP adfilter_ai_daily_spend_usd Accumulated AI token spend for the current UTC day (USD)',
      '# TYPE adfilter_ai_daily_spend_usd gauge',
      `adfilter_ai_daily_spend_usd ${snap.dailyAiSpendUsd}`,
      '# HELP adfilter_active_kill_switches Number of currently active emergency domain kill-switches',
      '# TYPE adfilter_active_kill_switches gauge',
      `adfilter_active_kill_switches ${snap.activeKillSwitches}`,
      '# HELP adfilter_youtube_benchmark_accuracy Accuracy on the 20 historical YouTube change benchmark events',
      '# TYPE adfilter_youtube_benchmark_accuracy gauge',
      `adfilter_youtube_benchmark_accuracy ${snap.lastBenchmarkAccuracy}`,
    ].join('\n');
  }
}
