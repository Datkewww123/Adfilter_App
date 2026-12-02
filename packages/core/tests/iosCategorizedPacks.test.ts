import { describe, expect, it } from 'vitest';
import { buildCategorizedIosPacks } from '../src/compile/ios';
import { parseFilterLines } from '../src/ruleParser';

describe('buildCategorizedIosPacks (4 Safari Content Blockers)', () => {
  it('partitions compiled rules into general, adnetworks, trackers, and vietnam packs', () => {
    const parsed = parseFilterLines([
      '||doubleclick.net^',
      '||taboola.com^',
      '||google-analytics.com^',
      '||admicro.vn^',
      '||ads.example.org^',
      'vnexpress.net##.box-quang-cao',
    ]);

    const packs = buildCategorizedIosPacks(parsed);
    expect(packs.adnetworks.length).toBeGreaterThanOrEqual(2);
    expect(packs.trackers.length).toBeGreaterThanOrEqual(1);
    expect(packs.vietnam.length).toBeGreaterThanOrEqual(2);
    expect(packs.general.length).toBeGreaterThanOrEqual(1);
  });

  it('enforces max rules per blocker cap', () => {
    const parsed = parseFilterLines([
      '||doubleclick.net^',
      '||taboola.com^',
      '||outbrain.com^',
    ]);
    const packs = buildCategorizedIosPacks(parsed, 1);
    expect(packs.adnetworks.length).toBe(1);
  });
});
