import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  auditAndroidTvManifest,
  runTvLowRamBenchmark,
  verifyCoreSmartTvCompatibility,
} from '../src/index';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..', '..', '..');

const manifestPath = path.join(
  repoRoot,
  'apps',
  'mobile',
  'android',
  'app',
  'src',
  'main',
  'AndroidManifest.xml',
);
const bannerPath = path.join(
  repoRoot,
  'apps',
  'mobile',
  'android',
  'app',
  'src',
  'main',
  'res',
  'drawable',
  'tv_banner.xml',
);

const manifestXml = fs.existsSync(manifestPath)
  ? fs.readFileSync(manifestPath, 'utf8')
  : '';
const tvBannerXml = fs.existsSync(bannerPath)
  ? fs.readFileSync(bannerPath, 'utf8')
  : '';

const audit = auditAndroidTvManifest(manifestXml, tvBannerXml);
const lowRam = runTvLowRamBenchmark();
const compat = verifyCoreSmartTvCompatibility();

const allPassed = audit.passed && lowRam.passed && compat.ready;

console.log(
  `Android TV / Fire TV Gate -> manifest=${audit.passedCount}/${audit.total}, ` +
    `lowRamP95=${lowRam.p95LatencyMs}ms, protectedFP=${lowRam.protectedFalsePositives}, ` +
    `smartTvCompat=${compat.checksPassed}/${compat.totalChecks} (${allPassed ? 'PASS' : 'FAIL'})`,
);

if (!allPassed) {
  if (!audit.passed) {
    console.error(
      'Failed Android TV manifest checks:',
      audit.checks.filter((c) => !c.passed),
    );
  }
  if (!lowRam.passed) {
    console.error('TV Low-RAM benchmark failed:', lowRam);
  }
  if (!compat.ready) {
    console.error('Smart TV compatibility failed:', compat);
  }
  process.exit(1);
}
