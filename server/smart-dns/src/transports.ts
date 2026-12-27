import dgram from 'node:dgram';
import http from 'node:http';
import tls from 'node:tls';
import type { AddressInfo } from 'node:net';
import type { SmartDnsEngine } from './smartDnsEngine';

export interface ListenOptions {
  host: string;
  port: number;
}

export interface DotListenOptions extends ListenOptions {
  cert: string | Buffer;
  key: string | Buffer;
}

const MAX_BODY_BYTES = 64 * 1024;
const MAX_DNS_UDP_BYTES = 4096;

function setSecurityHeaders(res: http.ServerResponse): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
}

function readBoundedBody(req: http.IncomingMessage, maxBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function resolveClientIp(req: http.IncomingMessage): string {
  const realIpHeader = req.headers['x-real-ip'];
  if (typeof realIpHeader === 'string' && realIpHeader.trim()) {
    return realIpHeader.trim();
  }
  return req.socket.remoteAddress ?? '127.0.0.1';
}

function sendJson(res: http.ServerResponse, status: number, payload: unknown): void {
  setSecurityHeaders(res);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

/**
 * Khởi chạy UDP DNS server (cổng 53 mặc định) cho Smart TV & Router gia đình.
 */
export function startUdpDnsServer(
  engine: SmartDnsEngine,
  options: ListenOptions,
): Promise<{ socket: dgram.Socket; port: number; close: () => Promise<void> }> {
  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket('udp4');
    socket.once('error', reject);

    socket.on('message', (msg, rinfo) => {
      if (msg.length === 0 || msg.length > MAX_DNS_UDP_BYTES) return;
      void engine
        .handleQuery(new Uint8Array(msg), rinfo.address)
        .then((resp) => {
          socket.send(resp, rinfo.port, rinfo.address);
        })
        .catch(() => {});
    });

    socket.bind(options.port, options.host, () => {
      socket.removeListener('error', reject);
      const addr = socket.address();
      resolve({
        socket,
        port: addr.port,
        close: () =>
          new Promise<void>((resClose) => {
            socket.close(() => resClose());
          }),
      });
    });
  });
}

/**
 * Khởi chạy HTTP DoH server (RFC 8484 `/dns-query`) + Control API ghép nối QR/Linked IP
 * + `/healthz` + `/metrics` (Prometheus).
 */
export function startDohAndControlServer(
  engine: SmartDnsEngine,
  options: ListenOptions,
): Promise<{ server: http.Server; port: number; close: () => Promise<void> }> {
  const server = http.createServer((req, res) => {
    void (async () => {
      const reqUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
      const pathname = reqUrl.pathname;
      const method = (req.method ?? 'GET').toUpperCase();
      const clientIp = resolveClientIp(req);

      try {
        if (pathname === '/healthz' && method === 'GET') {
          sendJson(res, 200, {
            ok: true,
            service: 'adfilter-smart-dns',
            loadedRules: engine.loadedRuleCount,
            linkedIps: engine.registry.getActiveCount(),
          });
          return;
        }

        if (pathname === '/metrics' && method === 'GET') {
          setSecurityHeaders(res);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
          res.end(engine.metrics.renderSmartDnsPrometheusMetrics());
          return;
        }

        // RFC 8484 DNS-over-HTTPS
        if (pathname === '/dns-query' && (method === 'POST' || method === 'GET')) {
          let dnsQuery: Uint8Array;
          if (method === 'POST') {
            const body = await readBoundedBody(req, MAX_BODY_BYTES);
            dnsQuery = new Uint8Array(body);
          } else {
            const dnsParam = reqUrl.searchParams.get('dns');
            if (!dnsParam) {
              sendJson(res, 400, { error: 'MISSING_DNS_PARAM' });
              return;
            }
            dnsQuery = new Uint8Array(Buffer.from(dnsParam, 'base64url'));
          }
          const dnsResp = await engine.handleQuery(dnsQuery, clientIp);
          setSecurityHeaders(res);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/dns-message');
          res.end(Buffer.from(dnsResp));
          return;
        }

        // Tạo mã ghép nối QR cho Smart TV
        if (pathname === '/api/v1/smart-dns/pair' && method === 'POST') {
          const body = await readBoundedBody(req, MAX_BODY_BYTES);
          const payload = body.length
            ? (JSON.parse(body.toString('utf8')) as { profileId?: string })
            : {};
          const session = engine.pairing.createPairingSession(
            payload.profileId ?? 'family-default',
          );
          sendJson(res, 200, session);
          return;
        }

        // Xác thực mã QR / mã 6 ký tự và liên kết IP gia đình
        if (pathname === '/api/v1/smart-dns/link-ip' && method === 'POST') {
          const body = await readBoundedBody(req, MAX_BODY_BYTES);
          const payload = JSON.parse(body.toString('utf8')) as {
            codeOrUri?: string;
            ip?: string;
          };
          const targetIp = payload.ip?.trim() || clientIp;
          const result = engine.pairing.redeemPairingAndLinkIp(
            payload.codeOrUri ?? '',
            targetIp,
          );
          sendJson(res, result.ok ? 200 : 400, result);
          return;
        }

        // Đồng bộ whitelist từ điện thoại lên hồ sơ Smart DNS
        if (pathname === '/api/v1/smart-dns/whitelist' && method === 'PUT') {
          const body = await readBoundedBody(req, MAX_BODY_BYTES);
          const payload = JSON.parse(body.toString('utf8')) as {
            profileId?: string;
            domains?: string[];
          };
          const synced = engine.pairing.syncProfileWhitelist(
            payload.profileId ?? 'family-default',
            Array.isArray(payload.domains) ? payload.domains : [],
          );
          sendJson(res, 200, { profileId: payload.profileId ?? 'family-default', domains: synced });
          return;
        }

        sendJson(res, 404, { error: 'NOT_FOUND' });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'BAD_REQUEST';
        if (msg === 'PAYLOAD_TOO_LARGE') {
          sendJson(res, 413, { error: 'PAYLOAD_TOO_LARGE' });
          return;
        }
        sendJson(res, 400, { error: 'INVALID_REQUEST' });
      }
    })();
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(options.port, options.host, () => {
      server.removeListener('error', reject);
      const addr = server.address() as AddressInfo;
      resolve({
        server,
        port: addr.port,
        close: () =>
          new Promise<void>((resClose, rejClose) => {
            server.close((err) => (err ? rejClose(err) : resClose()));
          }),
      });
    });
  });
}

/**
 * Khởi chạy DNS-over-TLS server (RFC 7858, cổng 853 mặc định, khung 2-byte length prefix).
 */
export function startDotDnsServer(
  engine: SmartDnsEngine,
  options: DotListenOptions,
): Promise<{ server: tls.Server; port: number; close: () => Promise<void> }> {
  const server = tls.createServer({ cert: options.cert, key: options.key }, (socket) => {
    let buffer = Buffer.alloc(0);
    const clientIp = socket.remoteAddress ?? '127.0.0.1';

    socket.on('data', (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= 2) {
        const frameLen = buffer.readUInt16BE(0);
        if (frameLen === 0 || frameLen > MAX_BODY_BYTES) {
          socket.destroy();
          return;
        }
        if (buffer.length < 2 + frameLen) {
          return;
        }
        const query = new Uint8Array(buffer.subarray(2, 2 + frameLen));
        buffer = buffer.subarray(2 + frameLen);
        void engine.handleQuery(query, clientIp).then((resp) => {
          if (socket.destroyed) return;
          const header = Buffer.alloc(2);
          header.writeUInt16BE(resp.length, 0);
          socket.write(Buffer.concat([header, Buffer.from(resp)]));
        });
      }
    });
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(options.port, options.host, () => {
      server.removeListener('error', reject);
      const addr = server.address() as AddressInfo;
      resolve({
        server,
        port: addr.port,
        close: () =>
          new Promise<void>((resClose, rejClose) => {
            server.close((err) => (err ? rejClose(err) : resClose()));
          }),
      });
    });
  });
}
