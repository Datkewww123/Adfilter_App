import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildMobileInjectScript,
  CLEAN_MOBILE_USER_AGENTS,
  computeSponsorBlockHashPrefix,
  isProtectedHost,
  PROTECTED_DOMAINS,
} from '../src/index';

const coreRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const monorepoRoot = join(coreRoot, '..', '..');

const blocklistPath = join(
  monorepoRoot,
  'apps',
  'mobile',
  'android',
  'app',
  'src',
  'main',
  'assets',
  'blocklist.txt',
);
const audioServicePath = join(
  monorepoRoot,
  'apps',
  'mobile',
  'android',
  'app',
  'src',
  'main',
  'java',
  'com',
  'adfiltermobile',
  'media',
  'AdAudioMuteService.kt',
);

if (!existsSync(blocklistPath)) {
  throw new Error(`Missing Android blocklist.txt at ${blocklistPath}`);
}
const domains = readFileSync(blocklistPath, 'utf8')
  .split(/\r?\n/)
  .map((l) => l.trim().toLowerCase())
  .filter((l) => l && !l.startsWith('#'));

if (domains.length < 300) {
  throw new Error(`Expected >= 300 DNS blocklist domains, got ${domains.length}`);
}

const domainSet = new Set(domains);
for (const protectedDomain of PROTECTED_DOMAINS) {
  if (domainSet.has(protectedDomain.toLowerCase())) {
    throw new Error(`Protected domain leaked into blocklist: ${protectedDomain}`);
  }
}
if (domains.some((d) => isProtectedHost(d))) {
  throw new Error('Detected a subdomain of PROTECTED_DOMAINS in blocklist.txt');
}

const mustAllowCore = [
  'apresolve.spotify.com',
  'spclient.wg.spotify.com',
  'audio-ak-spotify-com.akamaized.net',
  'scdn.co',
  'youtube.com',
  'googlevideo.com',
  'accounts.google.com',
];
for (const coreHost of mustAllowCore) {
  if (domainSet.has(coreHost)) {
    throw new Error(`Core streaming/auth domain must NOT be blocked: ${coreHost}`);
  }
}

const ytScript = buildMobileInjectScript({
  host: 'm.youtube.com',
  enableBackgroundPlayGuard: true,
  enableSponsorBlockBridge: true,
  hideYouTubeOpenAppBanner: true,
});
for (const marker of [
  'stripYtAdsDeep',
  'ytInitialPlayerResponse',
  'visibilityState',
  '__ADFILTER_SET_SPONSOR_SEGMENTS__',
]) {
  if (!ytScript.includes(marker)) {
    throw new Error(`YouTube inject script missing marker: ${marker}`);
  }
}

if (!buildMobileInjectScript({ host: 'accounts.google.com' }).includes('injection bypassed')) {
  throw new Error('accounts.google.com must bypass injection');
}
if (!buildMobileInjectScript({ host: 'vietcombank.com.vn' }).includes('injection bypassed')) {
  throw new Error('vietcombank.com.vn must bypass injection');
}

if (CLEAN_MOBILE_USER_AGENTS.android.includes('; wv')) {
  throw new Error('Android User-Agent must not contain "; wv"');
}

const hashPrefix = computeSponsorBlockHashPrefix('dQw4w9WgXcQ');
if (!/^[0-9a-f]{4}$/.test(hashPrefix)) {
  throw new Error(`Invalid SponsorBlock hash prefix: ${hashPrefix}`);
}

const audioServiceKt = readFileSync(audioServicePath, 'utf8');
if (
  !audioServiceKt.includes('OnActiveSessionsChangedListener') ||
  !audioServiceKt.includes('MediaController.Callback')
) {
  throw new Error('AdAudioMuteService.kt missing real-time MediaSession callbacks');
}

console.log(
  `Media Shield Check PASS -> dnsDomains=${domains.length}, protectedFP=0, ` +
    `spotifyCoreSafe=true, ytDefuserDeep=true, loginBypass=true, cleanUA=true, ` +
    `sponsorHashPrefix=${hashPrefix}, spotifyRealtimeCallback=true`,
);
