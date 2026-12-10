import { describe, expect, it } from 'vitest';
import {
  auditCandidateRulesAgainstTopSites,
  buildTop1000CommonDomains,
} from '../src/index';

describe('Top-1000 Common Domains False-Positive Safety Audit', () => {
  it('builds exactly 1000 unique common domains and passes clean ad candidates with 0 false positives', () => {
    const top1000 = buildTop1000CommonDomains();
    expect(top1000).toHaveLength(1000);
    expect(new Set(top1000).size).toBe(1000);

    const cleanAudit = auditCandidateRulesAgainstTopSites(
      ['doubleclick.net', 'googlesyndication.com', 'ads.admicro.vn', 'popads.net'],
      top1000,
    );
    expect(cleanAudit.totalSimulatedDomains).toBe(1000);
    expect(cleanAudit.falsePositiveHits).toEqual([]);
    expect(cleanAudit.falsePositiveRate).toBe(0);
    expect(cleanAudit.passed).toBe(true);
    expect(cleanAudit.safeDomains).toHaveLength(4);
  });

  it('catches and removes accidental blocks on vnexpress.net, apple.com and vietcombank.com.vn', () => {
    const dirtyAudit = auditCandidateRulesAgainstTopSites([
      'doubleclick.net',
      'vnexpress.net',
      'apple.com',
      'vietcombank.com.vn',
    ]);

    expect(dirtyAudit.passed).toBe(false);
    expect(dirtyAudit.falsePositiveHits).toContain('vnexpress.net');
    expect(dirtyAudit.falsePositiveHits).toContain('apple.com');
    expect(dirtyAudit.falsePositiveHits).toContain('vietcombank.com.vn');
    expect(dirtyAudit.safeDomains).toEqual(['doubleclick.net']);
  });
});
