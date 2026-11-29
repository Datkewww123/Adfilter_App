import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SHIELD_PREFERENCES,
  DnsStatsTracker,
  UPSTREAM_DNS_SERVERS,
} from '../src/dnsStats';

describe('DnsStatsTracker & ShieldPreferences', () => {
  it('exposes valid default preferences and upstream DNS endpoints', () => {
    expect(DEFAULT_SHIELD_PREFERENCES.upstreamDns).toBe('cloudflare');
    expect(UPSTREAM_DNS_SERVERS.cloudflare.primaryIp).toBe('1.1.1.1');
    expect(UPSTREAM_DNS_SERVERS.google.primaryIp).toBe('8.8.8.8');
    expect(UPSTREAM_DNS_SERVERS.quad9.primaryIp).toBe('9.9.9.9');
  });

  it('caps recent logs to maxLogs ring buffer capacity and ranks top blocked domains', () => {
    const tracker = new DnsStatsTracker(3);

    tracker.record('Ads.Taboola.com', true, 1000);
    tracker.record('vnexpress.net', false, 2000);
    tracker.record('ads.taboola.com', true, 3000);
    tracker.record('popads.net', true, 4000);

    const summary = tracker.getSummary();
    expect(summary.totalQueries).toBe(4);
    expect(summary.totalBlocked).toBe(3);
    expect(summary.totalAllowed).toBe(1);
    expect(summary.blockRatePercent).toBe(75);
    expect(summary.recentLogs).toHaveLength(3);
    expect(summary.recentLogs[0]?.domain).toBe('popads.net');
    expect(summary.topBlocked).toEqual([
      { domain: 'ads.taboola.com', count: 2 },
      { domain: 'popads.net', count: 1 },
    ]);

    tracker.clear();
    expect(tracker.getSummary().totalQueries).toBe(0);
  });
});
