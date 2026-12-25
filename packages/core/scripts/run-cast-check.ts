import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CastSessionController,
  buildDlnaSoapEnvelope,
  extractCleanMediaStreams,
  isPrivateLanIp,
  sanitizeHlsManifest,
} from '../src/index';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..', '..', '..');

const androidModulePath = path.join(
  repoRoot,
  'apps',
  'mobile',
  'android',
  'app',
  'src',
  'main',
  'java',
  'com',
  'adfiltermobile',
  'cast',
  'AdCastModule.kt',
);
const iosModulePath = path.join(
  repoRoot,
  'apps',
  'mobile',
  'ios',
  'AdFilterMobile',
  'AdAirPlayModule.swift',
);

const hlsRes = sanitizeHlsManifest(
  [
    '#EXTM3U',
    '#EXTINF:6.0,',
    'https://cdn.example.com/main1.ts',
    '#EXT-X-CUE-OUT:15.0',
    '#EXTINF:15.0,',
    'https://dai.google.com/ads/ad1.ts',
    '#EXT-X-CUE-IN',
    '#EXT-X-DATERANGE:ID="ad",SCTE35-OUT=0xFC',
    '#EXTINF:6.0,',
    'https://cdn.example.com/main2.ts',
  ].join('\n'),
);

const bankingStreams = extractCleanMediaStreams(
  'https://vcbdigibank.vietcombank.com.vn/login',
  ['https://cdn.example.com/promo.mp4'],
);

const cleanStreams = extractCleanMediaStreams(
  'https://m.youtube.com/watch?v=demo',
  [
    'https://googleads.g.doubleclick.net/pagead/ad.mp4',
    'https://cdn.example.com/ep1.m3u8',
    'https://cdn.example.com/ep2.mp4',
  ],
  'Demo',
);

const ssrfBlocked = !isPrivateLanIp('169.254.169.254') && !isPrivateLanIp('8.8.8.8');
const lanAllowed = isPrivateLanIp('192.168.1.55');
const soap = buildDlnaSoapEnvelope('SetAVTransportURI', {
  mediaUrl: 'https://cdn.example.com/ep2.mp4?a=1&b=2',
  title: 'Safe <Test>',
});
const soapEscaped =
  soap.bodyXml.includes('&amp;') && !soap.bodyXml.includes('<Test>');

const controller = new CastSessionController();
const rejectPublic = !controller.connect({
  id: 'evil',
  name: 'Public',
  manufacturer: 'Unknown',
  protocol: 'dlna',
  host: '203.0.113.10',
  supportsHls: true,
  supportsSubtitles: true,
}).ok;

controller.connect({
  id: 'tv',
  name: 'Living Room TV',
  manufacturer: 'Samsung',
  protocol: 'google_cast',
  host: '192.168.1.40',
  supportsHls: true,
  supportsSubtitles: true,
});
controller.loadQueue(
  cleanStreams.map((stream, i) => ({
    id: `ep-${i + 1}`,
    stream,
    durationSec: 120,
    subtitles: [],
  })),
);
const autoAdvanced = controller.onTrackEnded().currentIndex === 1;
const nativePresent = fs.existsSync(androidModulePath) && fs.existsSync(iosModulePath);

const allPassed =
  hlsRes.strippedAdSegments >= 2 &&
  bankingStreams.length === 0 &&
  cleanStreams.length === 2 &&
  ssrfBlocked &&
  lanAllowed &&
  soapEscaped &&
  rejectPublic &&
  autoAdvanced &&
  nativePresent;

console.log(
  `Clean Cast Gate -> hlsStripped=${hlsRes.strippedAdSegments}, bankingBlocked=${bankingStreams.length === 0}, ` +
    `ssrfGuard=${ssrfBlocked && rejectPublic ? 'PASS' : 'FAIL'}, soapEscaped=${soapEscaped}, ` +
    `autoAdvance=${autoAdvanced}, nativeBridges=${nativePresent} (${allPassed ? 'PASS' : 'FAIL'})`,
);

if (!allPassed) {
  process.exit(1);
}
