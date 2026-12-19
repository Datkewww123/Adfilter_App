import {
  MOBILE_RESOURCE_BUDGETS,
  runDeviceMatrixRegression,
  runMemoryAndBatteryBenchmark,
  runSoakTest72hSimulation,
} from '../src/index';

const devices = runDeviceMatrixRegression();
const perf = runMemoryAndBatteryBenchmark(25_000);
const soak = runSoakTest72hSimulation({ hours: 72, queriesPerHour: 1000 });

const allPassed = devices.passed && perf.passed && soak.passed;

console.log(
  `Hardening Suite -> devices=${devices.passedDevices}/${devices.totalDevices} (${devices.passed ? 'PASS' : 'FAIL'}), perfRamCap=${perf.trackedDomainCount}/${MOBILE_RESOURCE_BUDGETS.trackedDomainsHardCap}, p95=${perf.p95LatencyMs}ms, battery=${perf.estimatedBatteryDrainPer24hPercent}%/24h (${perf.passed ? 'PASS' : 'FAIL'}), soak72h=${soak.totalQueries}q/${soak.hoursSimulated}h, fp=${soak.protectedDomainFalsePositives} (${soak.passed ? 'PASS' : 'FAIL'})`,
);

if (!allPassed) {
  if (!devices.passed) {
    console.error(
      'Failed device checks:',
      devices.results.filter((r) => !r.passed),
    );
  }
  if (!perf.passed) {
    console.error('Perf/RAM/Battery budget exceeded:', perf);
  }
  if (!soak.passed) {
    console.error('72h Soak test failed:', soak);
  }
  process.exit(1);
}
