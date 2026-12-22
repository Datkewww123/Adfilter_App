import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  runMobileV1LaunchSimulation,
  verifyCoreSmartTvCompatibility,
} from '../src/index';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..', '..', '..');

const requiredDocs = [
  'docs/STORE_LAUNCH_AND_REVIEW_PLAYBOOK.md',
  'docs/RELEASE_NOTES_v1.0.0.md',
  'docs/SMART_TV_PHASE_F_ROADMAP.md',
];

const missingDocs = requiredDocs.filter((relPath) => {
  const fullPath = path.join(repoRoot, relPath);
  return !fs.existsSync(fullPath) || fs.readFileSync(fullPath, 'utf8').trim().length === 0;
});

const sim = runMobileV1LaunchSimulation();
const tv = verifyCoreSmartTvCompatibility();
const allPassed = sim.passed && tv.ready && missingDocs.length === 0;

console.log(
  `v1.0.0 Launch Gate -> rollout=10->50->100% (${sim.rolloutStages[2]?.action ?? 'UNKNOWN'}), rollbackSafety=${sim.rollbackSafetyVerified ? 'PASS' : 'FAIL'}, reviewPlaybooks=${sim.reviewPlaybookCount}, smartTvReady=${tv.targetsCount}/4, docsOk=${missingDocs.length === 0} (${allPassed ? 'PASS' : 'FAIL'})`,
);

if (!allPassed) {
  if (missingDocs.length > 0) console.error('Missing required docs:', missingDocs);
  if (!sim.passed) console.error('Launch simulation failed:', sim);
  if (!tv.ready) console.error('Smart TV compatibility failed:', tv);
  process.exit(1);
}
