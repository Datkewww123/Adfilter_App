import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  auditStoreCompliance,
  runApiOtaPentestSuite,
  scanFilesForSecrets,
} from '../src/index';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..', '..', '..');

const SKIP_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'coverage',
  '.gradle',
  'build',
  'Pods',
  '.bundle',
]);

const SKIP_FILES = new Set(['pnpm-lock.yaml']);

const BINARY_EXTS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.ico',
  '.keystore',
  '.jks',
  '.p12',
  '.mobileprovision',
  '.jar',
  '.so',
  '.dylib',
  '.a',
  '.ttf',
  '.otf',
  '.woff',
  '.woff2',
  '.pdf',
  '.zip',
  '.pbxproj',
]);

function collectTextFiles(dirPath: string): { path: string; content: string }[] {
  const results: { path: string; content: string }[] = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      results.push(...collectTextFiles(fullPath));
    } else if (entry.isFile()) {
      if (SKIP_FILES.has(entry.name)) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (BINARY_EXTS.has(ext)) continue;
      const stat = fs.statSync(fullPath);
      if (stat.size > 1024 * 1024) continue;
      const relPath = path.relative(repoRoot, fullPath).replace(/\\/g, '/');
      results.push({
        path: relPath,
        content: fs.readFileSync(fullPath, 'utf8'),
      });
    }
  }
  return results;
}

function readRepoFile(relPath: string): string {
  const fullPath = path.join(repoRoot, relPath);
  return fs.existsSync(fullPath) ? fs.readFileSync(fullPath, 'utf8') : '';
}

const scannedFiles = collectTextFiles(repoRoot);
const secretReport = scanFilesForSecrets(scannedFiles);
const pentestReport = runApiOtaPentestSuite();
const complianceReport = auditStoreCompliance({
  privacyMd: readRepoFile('PRIVACY.md'),
  termsMd: readRepoFile('TERMS.md'),
  androidManifestXml: readRepoFile('apps/mobile/android/app/src/main/AndroidManifest.xml'),
  androidBuildGradle: readRepoFile('apps/mobile/android/app/build.gradle'),
  networkSecurityConfigXml: readRepoFile(
    'apps/mobile/android/app/src/main/res/xml/network_security_config.xml',
  ),
  iosInfoPlist: readRepoFile('apps/mobile/ios/AdFilterMobile/Info.plist'),
  iosPrivacyManifestXml: readRepoFile('apps/mobile/ios/AdFilterMobile/PrivacyInfo.xcprivacy'),
});

const allPassed =
  secretReport.passed && pentestReport.passed && complianceReport.passed;

console.log(
  `Security Audit -> files=${secretReport.scannedFiles}, secrets=${secretReport.findings.length}, pentest=${pentestReport.passedCount}/${pentestReport.total} (${pentestReport.passed ? 'PASS' : 'FAIL'}), storeCompliance=${complianceReport.passedCount}/${complianceReport.total} (${complianceReport.passed ? 'PASS' : 'FAIL'})`,
);

if (!allPassed) {
  if (!secretReport.passed) {
    console.error('Secret findings:', secretReport.findings);
  }
  if (!pentestReport.passed) {
    console.error(
      'Failed pentest vectors:',
      pentestReport.vectors.filter((v) => !v.passed),
    );
  }
  if (!complianceReport.passed) {
    console.error(
      'Failed store compliance checks:',
      complianceReport.checks.filter((c) => !c.passed),
    );
  }
  process.exit(1);
}
