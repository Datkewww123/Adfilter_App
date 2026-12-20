import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  auditReleaseCandidateAssets,
  validateStoreListingCopy,
} from '../src/index';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..', '..', '..');

function readRepoFile(relPath: string): string {
  const fullPath = path.join(repoRoot, relPath);
  return fs.existsSync(fullPath) ? fs.readFileSync(fullPath, 'utf8') : '';
}

function extractTextBlocks(md: string): string[] {
  const blocks: string[] = [];
  const regex = /^[ \t]*```text\r?\n([\s\S]*?)\r?\n[ \t]*```/gm;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(md)) !== null) {
    blocks.push((match[1] ?? '').trim());
  }
  return blocks;
}

const googlePlayListingMd = readRepoFile('store-assets/GOOGLE_PLAY_LISTING.md');
const appStoreListingMd = readRepoFile('store-assets/APP_STORE_LISTING.md');
const screenshotsVideoMd = readRepoFile('store-assets/SCREENSHOTS_AND_VIDEO_SCRIPT.md');
const landingHtml = readRepoFile('website/index.html');
const faqSupportMd = readRepoFile('docs/FAQ_AND_SUPPORT.md');
const appReviewDossierMd = readRepoFile('docs/APP_REVIEW_DOSSIER.md');

const rootPkg = JSON.parse(readRepoFile('package.json')) as { version?: string };
const packageVersion = rootPkg.version ?? '';

const pbxproj = readRepoFile('apps/mobile/ios/AdFilterMobile.xcodeproj/project.pbxproj');
const marketingMatch = /MARKETING_VERSION\s*=\s*([^;]+);/.exec(pbxproj);
const iosMarketingVersion = (marketingMatch?.[1] ?? '').trim();

const assetReport = auditReleaseCandidateAssets({
  googlePlayListingMd,
  appStoreListingMd,
  screenshotsVideoMd,
  landingHtml,
  faqSupportMd,
  appReviewDossierMd,
  packageVersion,
  iosMarketingVersion,
});

const playBlocks = extractTextBlocks(googlePlayListingMd);
const appleBlocks = extractTextBlocks(appStoreListingMd);

const copyReport = validateStoreListingCopy({
  playTitleVi: playBlocks[0] ?? '',
  playShortDescVi: playBlocks[1] ?? '',
  playTitleEn: playBlocks[3] ?? '',
  playShortDescEn: playBlocks[4] ?? '',
  appleNameEn: appleBlocks[0] ?? '',
  appleSubtitleEn: appleBlocks[1] ?? '',
  appleKeywordsEn: appleBlocks[3] ?? '',
  fullDescriptions: [
    playBlocks[2] ?? '',
    playBlocks[5] ?? '',
    appleBlocks[4] ?? '',
    appleBlocks[10] ?? '',
  ].filter(Boolean),
});

const allPassed = assetReport.passed && copyReport.passed;

console.log(
  `Release Candidate Audit -> version=${packageVersion}, iosMarketing=${iosMarketingVersion}, assets=${assetReport.passedCount}/${assetReport.total}, copy=${copyReport.passed ? 'PASS' : 'FAIL'} (${allPassed ? 'PASS' : 'FAIL'})`,
);

if (!allPassed) {
  if (!assetReport.passed) {
    console.error(
      'Failed RC asset checks:',
      assetReport.checks.filter((c) => !c.passed),
    );
  }
  if (!copyReport.passed) {
    console.error('Store listing copy violations:', copyReport.violations);
  }
  process.exit(1);
}
