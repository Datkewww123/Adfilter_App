import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildAndroidBlocklist } from '../src/compile/android';
import { DomainSet } from '../src/domainMatcher';
import { parseFilterLines } from '../src/ruleParser';
import {
  DNS_QTYPE,
  DNS_RCODE,
  buildDnsBlockedResponse,
  buildDnsErrorResponse,
  buildDnsWireQuery,
  parseDnsWireQuery,
} from '../src/smartDns/dnsWireCodec';
import { SmartDnsPairingManager } from '../src/smartDns/smartDnsPairing';
import {
  SMART_DNS_ENDPOINTS,
  SMART_DNS_SETUP_GUIDES,
  getSmartDnsGuidesByCategory,
} from '../src/smartDns/smartDnsSetupGuides';
import {
  LinkedIpRegistry,
  SMART_TV_CORE_SAFE_DOMAINS,
  SmartDnsMetricsTracker,
  SubnetRateLimiter,
  getSubnetBucketKey,
  normalizeClientIp,
} from '../src/smartDns/smartDnsSecurity';
import { isProtectedHost } from '../src/whitelist';

const testDir = dirname(fileURLToPath(import.meta.url));
const tvFilterPath = join(testDir, '..', 'filters', 'smart-tv-acr-ads.txt');

describe('Phase 23 Smart DNS Core (@adfilter/core)', () => {
  it('smart-tv-acr-ads.txt contains >= 50 TV/ACR domains with 0% false positives on core TV & protected domains', () => {
    const rawLines = readFileSync(tvFilterPath, 'utf8').split(/\r?\n/);
    const parsed = parseFilterLines(rawLines);
    const blockedDomains = buildAndroidBlocklist(parsed.network);

    expect(blockedDomains.length).toBeGreaterThanOrEqual(50);

    const set = new DomainSet();
    for (const d of blockedDomains) {
      expect(isProtectedHost(d)).toBe(false);
      set.add(d);
    }

    // Xác nhận chặn đủ các hãng TV lớn
    expect(set.has('ads.samsung.com')).toBe(true);
    expect(set.has('samsungacr.com')).toBe(true);
    expect(set.has('lgsmartad.com')).toBe(true);
    expect(set.has('ads.roku.com')).toBe(true);
    expect(set.has('telemetry.vidaa.com')).toBe(true);
    expect(set.has('inscape.tv')).toBe(true);
    expect(set.has('ads.samba.tv')).toBe(true);
    expect(set.has('ssm1.internet.sony.tv')).toBe(true);
    expect(set.has('mads.amazon.com')).toBe(true);

    // Tuyệt đối không chặn nhầm NTP, firmware update, streaming cốt lõi
    for (const safe of SMART_TV_CORE_SAFE_DOMAINS) {
      expect(set.has(safe)).toBe(false);
    }
  });

  it('encodes/decodes DNS wire queries and builds A/AAAA/NODATA/REFUSED responses safely', () => {
    const queryA = buildDnsWireQuery('ads.samsung.com', DNS_QTYPE.A, 0x4242);
    const parsedA = parseDnsWireQuery(queryA);
    expect(parsedA).not.toBeNull();
    expect(parsedA?.id).toBe(0x4242);
    expect(parsedA?.domain).toBe('ads.samsung.com');
    expect(parsedA?.qtype).toBe(DNS_QTYPE.A);

    const blockedA = buildDnsBlockedResponse(queryA, parsedA!);
    expect(blockedA[0]).toBe(0x42);
    expect(blockedA[1]).toBe(0x42);
    // QR bit = 1, ANCOUNT = 1, RDATA = 0.0.0.0 (4 bytes cuối)
    expect((blockedA[2]! & 0x80) !== 0).toBe(true);
    expect(blockedA[7]).toBe(1);
    expect(Array.from(blockedA.slice(-4))).toEqual([0, 0, 0, 0]);

    const queryAAAA = buildDnsWireQuery('lgsmartad.com', DNS_QTYPE.AAAA, 0x1010);
    const parsedAAAA = parseDnsWireQuery(queryAAAA);
    const blockedAAAA = buildDnsBlockedResponse(queryAAAA, parsedAAAA!);
    expect(blockedAAAA[7]).toBe(1);
    expect(Array.from(blockedAAAA.slice(-16)).every((b) => b === 0)).toBe(true);

    const queryHttps = buildDnsWireQuery('ads.roku.com', DNS_QTYPE.HTTPS, 0x2020);
    const parsedHttps = parseDnsWireQuery(queryHttps);
    const blockedHttps = buildDnsBlockedResponse(queryHttps, parsedHttps!);
    expect(blockedHttps[7]).toBe(0); // NODATA

    const refused = buildDnsErrorResponse(queryA, DNS_RCODE.REFUSED);
    expect(refused[3]! & 0x0f).toBe(DNS_RCODE.REFUSED);

    // Gói tin lỗi / vòng lặp nén con trỏ vô hạn phải bị từ chối an toàn
    expect(parseDnsWireQuery(new Uint8Array([1, 2, 3]))).toBeNull();
    const loopPacket = new Uint8Array(24);
    loopPacket[5] = 1; // QDCOUNT = 1
    loopPacket[12] = 0xc0;
    loopPacket[13] = 0x0c; // Con trỏ tự trỏ về chính byte 12
    expect(parseDnsWireQuery(loopPacket)).toBeNull();
  });

  it('enforces anti-open-resolver LinkedIpRegistry and subnet rate limiting (/24 & /56)', () => {
    expect(normalizeClientIp('::ffff:192.168.1.25')).toBe('192.168.1.25');
    expect(normalizeClientIp('not-an-ip')).toBeNull();
    expect(getSubnetBucketKey('113.161.42.88')).toBe('113.161.42.0/24');
    expect(getSubnetBucketKey('2001:0db8:85a3:4299:1000:8a2e:0370:7334')).toBe(
      '2001:db8:85a3:4200:0:0:0:0/56',
    );

    const now = 1_700_000_000_000;
    const registry = new LinkedIpRegistry({ defaultTtlMs: 60_000 });
    expect(registry.isAuthorized('203.0.113.10', now)).toBe(false);

    registry.linkIp('203.0.113.10', 'home-tv', now);
    expect(registry.isAuthorized('203.0.113.10', now + 30_000)).toBe(true);
    expect(registry.getProfileForIp('203.0.113.10', now + 30_000)).toBe('home-tv');
    expect(registry.isAuthorized('203.0.113.10', now + 61_000)).toBe(false);

    const limiter = new SubnetRateLimiter({ maxQueriesPerSecond: 3, ipv4Prefix: 24 });
    expect(limiter.allow('113.161.42.10', now)).toBe(true);
    expect(limiter.allow('113.161.42.20', now + 100)).toBe(true);
    expect(limiter.allow('113.161.42.30', now + 200)).toBe(true);
    // Thiết bị thứ 4 cùng /24 trong cùng 1 giây bị chặn
    expect(limiter.allow('113.161.42.40', now + 300)).toBe(false);
    // Sang cửa sổ giây tiếp theo được phép lại
    expect(limiter.allow('113.161.42.40', now + 1100)).toBe(true);
  });

  it('signs/verifies QR pairing URI, rejects tampering, and syncs safe per-profile whitelist', () => {
    const now = 1_700_000_000_000;
    const manager = new SmartDnsPairingManager({ hmacKey: 'unit-test-ephemeral-key' });
    const session = manager.createPairingSession('living-room', now);

    expect(session.code).toMatch(/^ADF-[A-Z0-9]{3}-[A-Z0-9]{3}$/);
    expect(manager.verifyPairingUri(session.qrUri, now + 1000).valid).toBe(true);

    // Giả mạo chữ ký phải bị từ chối
    const tampered = session.qrUri.replace(/sig=[0-9a-f]+/, 'sig=deadbeefdeadbeefdeadbeefdeadbeef');
    expect(manager.verifyPairingUri(tampered, now + 1000).reason).toBe('INVALID_SIGNATURE');
    expect(manager.redeemPairingAndLinkIp(tampered, '113.161.42.88', now + 1000).ok).toBe(false);

    // Hết hạn phải bị từ chối
    expect(manager.verifyPairingUri(session.qrUri, session.expiresAtMs + 1).reason).toBe('EXPIRED');

    // Ghép nối hợp lệ liên kết IP thành công (chỉ dùng 1 lần)
    const redeem = manager.redeemPairingAndLinkIp(session.qrUri, '113.161.42.88', now + 1000);
    expect(redeem.ok).toBe(true);
    expect(manager.registry.isAuthorized('113.161.42.88', now + 2000)).toBe(true);
    expect(manager.redeemPairingAndLinkIp(session.code, '113.161.42.99', now + 2000).ok).toBe(false);

    // Đồng bộ whitelist (bỏ qua trùng & domain bảo vệ cứng)
    const synced = manager.syncProfileWhitelist('living-room', [
      'HTTPS://Promo.MyTV.vn/path',
      'vietcombank.com.vn',
      'promo.mytv.vn',
    ]);
    expect(synced).toEqual(['promo.mytv.vn']);
    expect(manager.isDomainWhitelistedForProfile('living-room', 'cdn.promo.mytv.vn')).toBe(true);
    expect(manager.isDomainWhitelistedForProfile('living-room', 'ads.samsung.com')).toBe(false);
  });

  it('provides 9 bilingual TV/Router setup guides and keeps lookup p95 latency well under 15ms', () => {
    expect(SMART_DNS_ENDPOINTS.primaryIpv4).toMatch(/^\d+\.\d+\.\d+\.\d+$/);
    expect(SMART_DNS_SETUP_GUIDES.length).toBe(9);
    expect(getSmartDnsGuidesByCategory('tv').length).toBe(4);
    expect(getSmartDnsGuidesByCategory('router').length).toBe(5);
    for (const guide of SMART_DNS_SETUP_GUIDES) {
      expect(guide.stepsVi.length).toBeGreaterThanOrEqual(3);
      expect(guide.stepsEn.length).toBeGreaterThanOrEqual(3);
      expect(guide.antiBypassTipVi.length).toBeGreaterThan(10);
    }

    const rawLines = readFileSync(tvFilterPath, 'utf8').split(/\r?\n/);
    const domains = buildAndroidBlocklist(parseFilterLines(rawLines).network);
    const set = new DomainSet();
    for (const d of domains) set.add(d);

    const tracker = new SmartDnsMetricsTracker();
    const candidates = ['ads.samsung.com', 'lgsmartad.com', 'netflix.com', 'vietcombank.com.vn'];
    for (let i = 0; i < 5000; i += 1) {
      const host = candidates[i % candidates.length]!;
      const start = performance.now();
      const blocked = !isProtectedHost(host) && set.has(host);
      tracker.recordLatency(performance.now() - start);
      tracker.totalQueries += 1;
      if (blocked) tracker.blockedQueries += 1;
      else tracker.allowedQueries += 1;
    }

    const snap = tracker.snapshot();
    expect(snap.p95LatencyMs).toBeLessThan(15);
    expect(tracker.renderSmartDnsPrometheusMetrics()).toContain('adfilter_smart_dns_queries_total 5000');
  });
});
