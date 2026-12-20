import {
  CLOSED_BETA_THRESHOLDS,
  runClosedBetaHealthCheck,
} from '../src/index';

const report = runClosedBetaHealthCheck();
const openBlockers = report.triage.openP0Blockers + report.triage.openP1Majors;

console.log(
  `Closed Beta Readiness -> androidTesters=${report.readiness.qualifiedAndroidTesters}/${CLOSED_BETA_THRESHOLDS.minAndroidTesters}, iosTesters=${report.readiness.qualifiedIosTesters}/${CLOSED_BETA_THRESHOLDS.minIosTestFlightTesters}, openBlockers=${openBlockers}, aiHealth=${report.aiOpsSnapshot.ruleHealthScore}, ready=${report.readiness.readyForProductionAccess} (${report.passed ? 'PASS' : 'FAIL'})`,
);

if (!report.passed) {
  console.error('Failed beta gates:', report.readiness.failedGates);
  process.exit(1);
}
