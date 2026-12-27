import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface SmartDnsServerConfig {
  bindHost: string;
  udpPort: number;
  dohPort: number;
  dotPort: number;
  upstreamHost: string;
  upstreamPort: number;
  upstreamTimeoutMs: number;
  rateLimitQps: number;
  hmacKey?: string;
  blocklistPath: string;
  tvFilterPath: string;
  allowLocalhostWithoutLink: boolean;
}

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = join(packageRoot, '..', '..');

function parseIntEnv(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    return fallback;
  }
  return parsed;
}

export function loadSmartDnsConfigFromEnv(): SmartDnsServerConfig {
  return {
    bindHost: process.env.SMART_DNS_BIND_HOST?.trim() || '0.0.0.0',
    udpPort: parseIntEnv('SMART_DNS_UDP_PORT', 53, 0, 65535),
    dohPort: parseIntEnv('SMART_DNS_DOH_PORT', 8053, 0, 65535),
    dotPort: parseIntEnv('SMART_DNS_DOT_PORT', 853, 0, 65535),
    upstreamHost: process.env.SMART_DNS_UPSTREAM_HOST?.trim() || '1.1.1.1',
    upstreamPort: parseIntEnv('SMART_DNS_UPSTREAM_PORT', 53, 1, 65535),
    upstreamTimeoutMs: parseIntEnv('SMART_DNS_UPSTREAM_TIMEOUT_MS', 1500, 100, 10_000),
    rateLimitQps: parseIntEnv('SMART_DNS_RATE_LIMIT_QPS', 120, 1, 10_000),
    hmacKey: process.env.SMART_DNS_LINK_SECRET?.trim() || undefined,
    blocklistPath:
      process.env.SMART_DNS_BLOCKLIST_PATH?.trim() ||
      join(repoRoot, 'apps', 'mobile', 'android', 'app', 'src', 'main', 'assets', 'blocklist.txt'),
    tvFilterPath:
      process.env.SMART_DNS_TV_FILTER_PATH?.trim() ||
      join(repoRoot, 'packages', 'core', 'filters', 'smart-tv-acr-ads.txt'),
    allowLocalhostWithoutLink: process.env.SMART_DNS_ALLOW_LOCALHOST === 'true',
  };
}
