import { readFileSync } from 'node:fs';
import { loadSmartDnsConfigFromEnv } from './config';
import { SmartDnsEngine } from './smartDnsEngine';
import {
  startDohAndControlServer,
  startDotDnsServer,
  startUdpDnsServer,
} from './transports';

async function main(): Promise<void> {
  const config = loadSmartDnsConfigFromEnv();
  const engine = new SmartDnsEngine({
    blocklistPath: config.blocklistPath,
    tvFilterPath: config.tvFilterPath,
    upstreamHost: config.upstreamHost,
    upstreamPort: config.upstreamPort,
    upstreamTimeoutMs: config.upstreamTimeoutMs,
    rateLimitQps: config.rateLimitQps,
    hmacKey: config.hmacKey,
    alwaysAllowedIps: config.allowLocalhostWithoutLink ? ['127.0.0.1', '::1'] : [],
  });

  const closers: (() => Promise<void>)[] = [];

  const udp = await startUdpDnsServer(engine, {
    host: config.bindHost,
    port: config.udpPort,
  });
  closers.push(udp.close);

  const doh = await startDohAndControlServer(engine, {
    host: config.bindHost,
    port: config.dohPort,
  });
  closers.push(doh.close);

  const tlsCertPath = process.env.SMART_DNS_TLS_CERT_PATH;
  const tlsKeyPath = process.env.SMART_DNS_TLS_KEY_PATH;
  if (tlsCertPath && tlsKeyPath) {
    const dot = await startDotDnsServer(engine, {
      host: config.bindHost,
      port: config.dotPort,
      cert: readFileSync(tlsCertPath),
      key: readFileSync(tlsKeyPath),
    });
    closers.push(dot.close);
    console.log(`AdFilter Smart DNS DoT listening on ${config.bindHost}:${dot.port}`);
  }

  console.log(
    `AdFilter Smart DNS ready -> rules=${engine.loadedRuleCount}, ` +
      `udp=${udp.port}, doh=${doh.port}, rateLimit=${config.rateLimitQps}qps/subnet`,
  );

  const shutdown = async (): Promise<void> => {
    for (const close of closers) {
      await close();
    }
    process.exit(0);
  };
  process.once('SIGINT', () => void shutdown());
  process.once('SIGTERM', () => void shutdown());
}

void main();
