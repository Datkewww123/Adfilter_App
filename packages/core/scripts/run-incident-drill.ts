import { runBankingRollbackIncidentDrill } from '../src/index';

function main(): void {
  const report = runBankingRollbackIncidentDrill();
  console.log(
    `Incident Drill [${report.incidentId}] -> domain=${report.affectedDomain}, restored=${report.restoredVersion}, elapsed=${report.recoveryElapsedSeconds}s, within15MinSLA=${report.within15MinuteSla}, killSwitch=${report.killSwitchRestoredAccess}, rolloutRollback=${report.rolloutAutoRolledBack}, androidRollback=${report.androidRolledBack}, iosRollback=${report.iosRolledBack}`,
  );
  if (!report.within15MinuteSla) {
    process.exitCode = 1;
  }
}

main();
