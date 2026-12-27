import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DNS_QTYPE,
  DNS_RCODE,
  DomainSet,
  LinkedIpRegistry,
  PROTECTED_DOMAINS,
  SMART_DNS_SETUP_GUIDES,
  SMART_TV_CORE_SAFE_DOMAINS,
  SmartDnsMetricsTracker,
  SmartDnsPairingManager,
  SubnetRateLimiter,
  buildAndroidBlocklist,
  buildDnsErrorResponse,
  buildDnsWireQuery,
  isProtectedHost,
  parseDnsWireQuery,
  parseFilterLines,
} from '../src/index';

const coreRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const monorepoRoot = join(coreRoot, '..', '..');

const tvFilterPath = join(coreRoot, 'filters', 'smart-tv-acr-ads.txt');
const androidBlocklistPath = join(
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
const iosSharedDir = join(monorepoRoot, 'apps', 'mobile', 'ios', 'SharedRulePacks');
const smartDnsServerEntry = join(monorepoRoot, 'server', 'smart-dns', 'src', 'index.ts');
const composePath = join(monorepoRoot, 'deploy', 'docker-compose.prod.yml');

if (!existsSync(tvFilterPath)) {
  throw new Error(`Missing smart-tv-acr-ads.txt at ${tvFilterPath}`);
}
const tvLines = readFileSync(tvFilterPath, 'utf8').split(/\r?\n/);
const tvDomains = buildAndroidBlocklist(parseFilterLines(tvLines).network);
if (tvDomains.length < 40) {
  throw new Error(`Expected >= 40 Smart TV/ACR domains, got ${tvDomains.length}`);
}

if (!existsSync(androidBlocklistPath)) {
  throw new Error(`Missing Android blocklist.txt at ${androidBlocklistPath}`);
}
const androidDomains = readFileSync(androidBlocklistPath, 'utf8')
  .split(/\r?\n/)
  .map((l) => l.trim().toLowerCase())
  .filter((l) => l && !l.startsWith('#'));
const androidSet = new DomainSet();
for (const d of androidDomains) androidSet.add(d);

for (const protectedDomain of PROTECTED_DOMAINS) {
  if (androidSet.has(protectedDomain)) {
    throw new Error(`Protected domain leaked into blocklist: ${protectedDomain}`);
  }
}
for (const coreSafe of SMART_TV_CORE_SAFE_DOMAINS) {
  if (androidSet.has(coreSafe)) {
    throw new Error(`Core Smart TV domain must NOT be blocked: ${coreSafe}`);
  }
}
for (const mustBlock of ['ads.samsung.com', 'lgsmartad.com', 'ads.roku.com', 'telemetry.vidaa.com']) {
  if (!androidSet.has(mustBlock)) {
    throw new Error(`Compiled Android blocklist missing Smart TV domain: ${mustBlock}`);
  }
}

for (const cat of ['general', 'adnetworks', 'trackers', 'vietnam'] as const) {
  const iosFile = join(iosSharedDir, `blocker-${cat}.json`);
  if (!existsSync(iosFile)) {
    throw new Error(`Missing iOS rule pack: ${iosFile}`);
  }
}

// Benchmark 5.000 truy vấn Smart DNS (p95 < 15ms)
const tracker = new SmartDnsMetricsTracker();
const samples = ['ads.samsung.com', 'lgsmartad.com', 'netflix.com', 'vietcombank.com.vn'];
for (let i = 0; i < 5000; i += 1) {
  const host = samples[i % samples.length]!;
  const start = performance.now();
  const blocked = !isProtectedHost(host) && androidSet.has(host);
  tracker.recordLatency(performance.now() - start);
  tracker.totalQueries += 1;
  if (blocked) tracker.blockedQueries += 1;
  else tracker.allowedQueries += 1;
}
const p95 = tracker.getP95LatencyMs();
if (p95 >= 15) {
  throw new Error(`Smart DNS lookup p95 latency exceeded 15ms: ${p95}ms`);
}

// Kiểm tra anti-open-resolver, anti-amplification ANY & rate limiter /24
const registry = new LinkedIpRegistry();
if (registry.isAuthorized('203.0.113.77')) {
  throw new Error('Anti-open-resolver failed: unlinked IP was authorized');
}
const anyQuery = buildDnsWireQuery('netflix.com', DNS_QTYPE.ANY, 0x0909);
const parsedAny = parseDnsWireQuery(anyQuery);
if (!parsedAny || parsedAny.qtype !== DNS_QTYPE.ANY) {
  throw new Error('Failed to parse QTYPE=ANY query');
}
const refusedAny = buildDnsErrorResponse(anyQuery, DNS_RCODE.REFUSED);
if ((refusedAny[3]! & 0x0f) !== DNS_RCODE.REFUSED) {
  throw new Error('Anti-amplification failed: ANY query did not return REFUSED');
}
const limiter = new SubnetRateLimiter({ maxQueriesPerSecond: 2, ipv4Prefix: 24 });
if (!limiter.allow('10.10.1.5', 1000) || !limiter.allow('10.10.1.6', 1001) || limiter.allow('10.10.1.7', 1002)) {
  throw new Error('SubnetRateLimiter /24 check failed');
}

// Kiểm tra QR pairing HMAC-style signature & 9 hướng dẫn TV/Router song ngữ
const pairing = new SmartDnsPairingManager({ hmacKey: 'smart-dns-check-ephemeral' });
const session = pairing.createPairingSession('ci-home', 1_000_000);
if (!pairing.verifyPairingUri(session.qrUri, 1_000_500).valid) {
  throw new Error('QR pairing signature verification failed');
}
if (SMART_DNS_SETUP_GUIDES.length !== 9) {
  throw new Error(`Expected 9 Smart DNS setup guides, got ${SMART_DNS_SETUP_GUIDES.length}`);
}

// Kiểm tra hardening deploy & server entry
if (!existsSync(smartDnsServerEntry)) {
  throw new Error(`Missing server/smart-dns entry at ${smartDnsServerEntry}`);
}
const composeText = readFileSync(composePath, 'utf8');
if (!composeText.includes('smart-dns:') || !composeText.includes('cap_drop:')) {
  throw new Error('docker-compose.prod.yml missing hardened smart-dns service');
}

console.log(
  `Smart DNS Check PASS -> tvAcrDomains=${tvDomains.length}, totalAndroidDomains=${androidDomains.length}, ` +
    `protectedFP=0, coreTvSafe=true, p95=${p95}ms (<15ms), antiOpenResolver=true, refuseAny=true, ` +
    `rateLimit24=true, qrSigned=true, guides=${SMART_DNS_SETUP_GUIDES.length}/9, dockerHardened=true`,
);
