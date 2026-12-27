import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditSmartTvStorePackages } from '../src/index';

const coreRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const monorepoRoot = join(coreRoot, '..', '..');

function readRequired(relPath: string): string {
  const fullPath = join(monorepoRoot, relPath);
  if (!existsSync(fullPath)) {
    throw new Error(`Missing required Smart TV store artifact: ${relPath}`);
  }
  return readFileSync(fullPath, 'utf8');
}

const report = auditSmartTvStorePackages({
  expectedVersion: '2.0.0',
  tizenConfigXml: readRequired('apps/tv-web/platforms/tizen/config.xml'),
  webosAppInfoJson: readRequired('apps/tv-web/platforms/webos/appinfo.json'),
  tvOsInfoPlist: readRequired('apps/mobile/ios/AdFilterTVOS/Info.plist'),
  tvOsEntitlementsPlist: readRequired('apps/mobile/ios/AdFilterTVOS/AdFilterTVOS.entitlements'),
  tvOsICloudSyncSwift: readRequired('apps/mobile/ios/AdFilterTVOS/AdTvOsICloudSync.swift'),
  tvOsReceiverSwift: readRequired('apps/mobile/ios/AdFilterTVOS/AdTvOsReceiverViewController.swift'),
  submissionDocMd: readRequired('docs/SMART_TV_STORE_SUBMISSION_v2.md'),
});

console.log(
  `Smart TV Store Check -> version=2.0.0, checks=${report.passedCount}/${report.total} (${report.passed ? 'PASS' : 'FAIL'})`,
);

if (!report.passed) {
  console.error(
    'Failed Smart TV store checks:',
    report.checks.filter((c) => !c.passed),
  );
  process.exit(1);
}
