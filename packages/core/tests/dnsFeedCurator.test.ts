import { describe, expect, it } from 'vitest';
import { curatePublicDnsFeeds, extractCandidateDomainsFromFeed } from '../src/index';

describe('DNS Feed Curator (Multi-source ingestion, AI classification, dedup & safety)', () => {
  it('extracts ABP, Hosts and plain domain rules while skipping comments and allow rules', () => {
    const extracted = extractCandidateDomainsFromFeed(`
      ! Comment
      # Hosts comment
      ||doubleclick.net^$third-party
      @@||trusted.example.com^
      0.0.0.0 pixel.tracker-example.com # inline comment
      127.0.0.1 localhost
      malware-c2.example.org
    `);

    expect(extracted).toEqual([
      'doubleclick.net',
      'pixel.tracker-example.com',
      'malware-c2.example.org',
    ]);
  });

  it('deduplicates overlapping sources and subdomains while protecting banking, YouTube and core infra', () => {
    const result = curatePublicDnsFeeds([
      {
        source: 'easylist',
        content: [
          '||doubleclick.net^$third-party',
          '||a.doubleclick.net^$third-party',
          '||googleapis.com^',
          '||m.youtube.com^',
        ].join('\n'),
      },
      {
        source: 'adguard_dns',
        content: [
          '0.0.0.0 doubleclick.net',
          '0.0.0.0 telemetry.mixpanel.com',
          '0.0.0.0 verify-account.badphish.org',
          '0.0.0.0 c2-bot.badmalware.org',
        ].join('\n'),
      },
      {
        source: 'vietnam_abpvn',
        content: [
          '||ads.admicro.vn^$third-party',
          '||vcbdigibank.vietcombank.com.vn^',
        ].join('\n'),
      },
    ]);

    const acceptedDomains = result.accepted.map((item) => item.domain);
    expect(acceptedDomains).toContain('doubleclick.net');
    expect(acceptedDomains).not.toContain('a.doubleclick.net');
    expect(acceptedDomains).not.toContain('googleapis.com');
    expect(acceptedDomains).not.toContain('m.youtube.com');
    expect(acceptedDomains).not.toContain('vcbdigibank.vietcombank.com.vn');

    expect(result.duplicatesRemoved).toBeGreaterThanOrEqual(2);
    expect(result.categoryCounts.vietnam_ads).toBeGreaterThanOrEqual(1);
    expect(result.categoryCounts.phishing).toBe(1);
    expect(result.categoryCounts.malware).toBe(1);
    expect(result.categoryCounts.tracker).toBe(1);

    expect(
      result.rejected.some(
        (r) => r.domain === 'vcbdigibank.vietcombank.com.vn' && r.reason === 'PROTECTED_DOMAIN',
      ),
    ).toBe(true);
    expect(
      result.rejected.some(
        (r) => r.domain === 'a.doubleclick.net' && r.reason === 'SUBDOMAIN_REDUNDANT',
      ),
    ).toBe(true);
    expect(result.abpFilterLines).toContain('||doubleclick.net^$third-party');
  });
});
