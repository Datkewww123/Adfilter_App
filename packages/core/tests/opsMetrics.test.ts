import { describe, expect, it } from 'vitest';
import { OpsMetricsRegistry } from '../src/index';

describe('AI Ops Prometheus / Grafana Metrics Registry (Phase 14 Day 4)', () => {
  it('computes AI PR approval rates and renders valid Prometheus exposition metrics', () => {
    const registry = new OpsMetricsRegistry();
    registry.updateRuleHealth(0.97, 33);
    registry.updateBenchmarkAccuracy(1);
    registry.updateAiSpendUsd(0.842);
    registry.updateActiveKillSwitches(1);
    registry.recordAiPrOutcome('approved');
    registry.recordAiPrOutcome('approved');
    registry.recordAiPrOutcome('rejected');

    const snap = registry.getSnapshot();
    expect(snap.totalAiPrsCreated).toBe(3);
    expect(snap.aiPrsApproved).toBe(2);
    expect(snap.aiPrsRejected).toBe(1);
    expect(snap.aiPrApprovalRate).toBe(0.667);

    const promText = registry.renderPrometheusMetrics();
    expect(promText).toContain('# TYPE adfilter_rule_health_score gauge');
    expect(promText).toContain('adfilter_rule_health_score 0.97');
    expect(promText).toContain('adfilter_golden_pages_healthy 33');
    expect(promText).toContain('adfilter_ai_prs_total{status="approved"} 2');
    expect(promText).toContain('adfilter_ai_prs_total{status="rejected"} 1');
    expect(promText).toContain('adfilter_ai_pr_approval_rate 0.667');
    expect(promText).toContain('adfilter_ai_daily_spend_usd 0.842');
    expect(promText).toContain('adfilter_active_kill_switches 1');
    expect(promText).toContain('adfilter_youtube_benchmark_accuracy 1');
  });
});
