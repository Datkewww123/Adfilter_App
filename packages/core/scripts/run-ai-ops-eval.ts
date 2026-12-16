import {
  OpsMetricsRegistry,
  TokenBudgetTracker,
  runPromptInjectionRedTeamSuite,
  runYouTube20EventBenchmark,
} from '../src/index';

function main(): void {
  const benchmark = runYouTube20EventBenchmark();
  const redTeam = runPromptInjectionRedTeamSuite();

  const budget = new TokenBudgetTracker();
  const today = new Date().toISOString().slice(0, 10);
  const route = budget.selectModelForRequest(today);
  const usage = budget.recordUsage(today, route.model, 12_500, 3_200);

  const metrics = new OpsMetricsRegistry();
  metrics.updateRuleHealth(benchmark.patchAccuracyRate, 33);
  metrics.updateBenchmarkAccuracy(benchmark.patchAccuracyRate);
  metrics.updateAiSpendUsd(usage.totalSpentUsd);
  metrics.recordAiPrOutcome('approved');
  metrics.recordAiPrOutcome('approved');
  metrics.recordAiPrOutcome('rejected');

  const prom = metrics.renderPrometheusMetrics();
  console.log(
    `AI Eval & Ops -> yt20Benchmark=${benchmark.patchedCorrectly}/${benchmark.totalEvents} (${(benchmark.patchAccuracyRate * 100).toFixed(1)}%), redTeam=${redTeam.neutralizedCount}/${redTeam.totalAttacks} (100%=${redTeam.passed}), route=${route.model}, spent=$${usage.totalSpentUsd}, promLines=${prom.split('\n').length}`,
  );

  if (!benchmark.passesBenchmarkGate || !redTeam.passed) {
    process.exitCode = 1;
  }
}

main();
