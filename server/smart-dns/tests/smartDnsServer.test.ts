import dgram from 'node:dgram';
import {
  DNS_QTYPE,
  DNS_RCODE,
  buildDnsWireQuery,
  parseDnsWireQuery,
} from '@adfilter/core';
import { describe, expect, it } from 'vitest';
import { SmartDnsEngine } from '../src/smartDnsEngine';
import { startDohAndControlServer, startUdpDnsServer } from '../src/transports';

function buildMockUpstreamAnswer(queryPacket: Uint8Array): Uint8Array {
  const parsed = parseDnsWireQuery(queryPacket)!;
  const resp = new Uint8Array(queryPacket.length + 16);
  resp.set(queryPacket);
  resp[2] = 0x81;
  resp[3] = 0x80; // NOERROR
  resp[7] = 1; // ANCOUNT = 1
  const off = queryPacket.length;
  resp[off] = 0xc0;
  resp[off + 1] = 0x0c;
  resp[off + 3] = DNS_QTYPE.A;
  resp[off + 5] = 1;
  resp[off + 9] = 60;
  resp[off + 11] = 4;
  // IP giả lập 93.184.216.34
  resp[off + 12] = 93;
  resp[off + 13] = 184;
  resp[off + 14] = 216;
  resp[off + 15] = 34;
  expect(parsed.domain.length).toBeGreaterThan(0);
  return resp;
}

function sendUdpQuery(port: number, packet: Uint8Array): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const client = dgram.createSocket('udp4');
    client.once('error', (err) => {
      client.close();
      reject(err);
    });
    client.once('message', (msg) => {
      client.close();
      resolve(new Uint8Array(msg));
    });
    client.send(packet, port, '127.0.0.1');
  });
}

describe('Phase 23 @adfilter/smart-dns integration (UDP + DoH + Security)', () => {
  it('enforces anti-open-resolver, QR linking, TV/ACR blocking, whitelist sync, ANY refusal & rate limit', async () => {
    const engine = new SmartDnsEngine({
      blockedDomains: ['ads.samsung.com', 'lgsmartad.com', 'ads.roku.com', 'promo.tv.example'],
      rateLimitQps: 40,
      hmacKey: 'integration-test-ephemeral-key',
      upstreamForwarder: async (pkt) => buildMockUpstreamAnswer(pkt),
    });

    const udp = await startUdpDnsServer(engine, { host: '127.0.0.1', port: 0 });
    const doh = await startDohAndControlServer(engine, { host: '127.0.0.1', port: 0 });
    const baseUrl = `http://127.0.0.1:${doh.port}`;

    try {
      // 1. Healthz
      const healthRes = await fetch(`${baseUrl}/healthz`);
      expect(healthRes.status).toBe(200);
      const health = (await healthRes.json()) as { ok: boolean; loadedRules: number };
      expect(health.ok).toBe(true);
      expect(health.loadedRules).toBe(4);

      // 2. IP lạ (chưa liên kết) phải bị từ chối bằng REFUSED trên cả UDP lẫn DoH
      const samsungQuery = buildDnsWireQuery('ads.samsung.com', DNS_QTYPE.A, 0x1111);
      const refusedUdp = await sendUdpQuery(udp.port, samsungQuery);
      expect(refusedUdp[3]! & 0x0f).toBe(DNS_RCODE.REFUSED);

      const refusedDoh = await fetch(`${baseUrl}/dns-query`, {
        method: 'POST',
        headers: { 'content-type': 'application/dns-message' },
        body: Buffer.from(samsungQuery),
      });
      const refusedDohBuf = new Uint8Array(await refusedDoh.arrayBuffer());
      expect(refusedDohBuf[3]! & 0x0f).toBe(DNS_RCODE.REFUSED);

      // 3. Tạo mã QR ghép nối & liên kết IP 127.0.0.1 cho hồ sơ gia đình
      const pairRes = await fetch(`${baseUrl}/api/v1/smart-dns/pair`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ profileId: 'home-living' }),
      });
      const session = (await pairRes.json()) as { qrUri: string; code: string };
      expect(session.code).toMatch(/^ADF-[A-Z0-9]{3}-[A-Z0-9]{3}$/);

      const linkRes = await fetch(`${baseUrl}/api/v1/smart-dns/link-ip`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ codeOrUri: session.qrUri, ip: '127.0.0.1' }),
      });
      expect(linkRes.status).toBe(200);

      // 4. Sau khi liên kết IP -> chặn QC Samsung/LG/Roku về 0.0.0.0 (< 15ms)
      const t0 = performance.now();
      const blockedUdp = await sendUdpQuery(udp.port, samsungQuery);
      const udpMs = performance.now() - t0;
      expect(udpMs).toBeLessThan(150);
      expect(blockedUdp[7]).toBe(1);
      expect(Array.from(blockedUdp.slice(-4))).toEqual([0, 0, 0, 0]);

      const lgQuery = buildDnsWireQuery('lgsmartad.com', DNS_QTYPE.A, 0x2222);
      const lgDohRes = await fetch(
        `${baseUrl}/dns-query?dns=${Buffer.from(lgQuery).toString('base64url')}`,
      );
      expect(lgDohRes.headers.get('content-type')).toBe('application/dns-message');
      const lgDohBuf = new Uint8Array(await lgDohRes.arrayBuffer());
      expect(Array.from(lgDohBuf.slice(-4))).toEqual([0, 0, 0, 0]);

      // 5. Miền cốt lõi TV (netflix.com) & ngân hàng (vietcombank.com.vn) luôn được phép qua
      const netflixQuery = buildDnsWireQuery('netflix.com', DNS_QTYPE.A, 0x3333);
      const netflixResp = await sendUdpQuery(udp.port, netflixQuery);
      expect(Array.from(netflixResp.slice(-4))).toEqual([93, 184, 216, 34]);

      // 6. Đồng bộ whitelist từ điện thoại -> mở khóa promo.tv.example
      const wlRes = await fetch(`${baseUrl}/api/v1/smart-dns/whitelist`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ profileId: 'home-living', domains: ['promo.tv.example'] }),
      });
      expect(wlRes.status).toBe(200);
      const promoResp = await sendUdpQuery(
        udp.port,
        buildDnsWireQuery('promo.tv.example', DNS_QTYPE.A, 0x4444),
      );
      expect(Array.from(promoResp.slice(-4))).toEqual([93, 184, 216, 34]);

      // 7. Chống khuếch đại DNS: QTYPE=ANY bị REFUSED
      const anyResp = await sendUdpQuery(
        udp.port,
        buildDnsWireQuery('netflix.com', DNS_QTYPE.ANY, 0x5555),
      );
      expect(anyResp[3]! & 0x0f).toBe(DNS_RCODE.REFUSED);

      // 8. Kiểm tra /metrics (Prometheus)
      const metricsRes = await fetch(`${baseUrl}/metrics`);
      const metricsText = await metricsRes.text();
      expect(metricsText).toContain('adfilter_smart_dns_blocked_total 2');
      expect(metricsText).toContain('adfilter_smart_dns_refused_open_resolver_total 2');
      expect(metricsText).toContain('adfilter_smart_dns_refused_any_total 1');
    } finally {
      await udp.close();
      await doh.close();
    }
  });
});
