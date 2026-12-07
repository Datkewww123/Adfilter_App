import { describe, expect, it } from 'vitest';
import {
  exportCustomRulesText,
  importCustomRulesText,
  normalizeHostsOrAbpLine,
} from '../src/customRulesManager';

describe('customRulesManager (ABP & Hosts import/export — Phase 9 Day 2)', () => {
  it('normalizes hosts entries and ABP rules while blocking protected domains and forbidden selectors', () => {
    expect(normalizeHostsOrAbpLine('0.0.0.0 custom-ad-host.org')).toBe('||custom-ad-host.org^');
    expect(normalizeHostsOrAbpLine('127.0.0.1 tracker.example.net # comment')).toBe(
      '||tracker.example.net^',
    );
    expect(normalizeHostsOrAbpLine('@@||safe.example.com^')).toBe('@@||safe.example.com^');
    expect(normalizeHostsOrAbpLine('vnexpress.net##.promo-banner')).toBe(
      'vnexpress.net##.promo-banner',
    );

    // Chặn các dòng nguy hiểm / ngân hàng
    expect(normalizeHostsOrAbpLine('0.0.0.0 vietcombank.com.vn')).toBeNull();
    expect(normalizeHostsOrAbpLine('||accounts.google.com^')).toBeNull();
    expect(normalizeHostsOrAbpLine('example.com###movie_player')).toBeNull();
    expect(normalizeHostsOrAbpLine('##body')).toBeNull();
  });

  it('imports mixed rules, deduplicates, and round-trips through exportCustomRulesText', () => {
    const rawInput = [
      '# User backup',
      '0.0.0.0 ad1.example.org',
      '||ad1.example.org^',
      '0.0.0.0 momo.vn',
      'vnexpress.net##.custom-popup',
      '##video',
    ].join('\n');

    const imported = importCustomRulesText(rawInput);
    expect(imported.acceptedCount).toBe(3);
    expect(imported.rejectedCount).toBe(2);
    expect(imported.rules).toEqual([
      '||ad1.example.org^',
      'vnexpress.net##.custom-popup',
    ]);
    expect(imported.parsed.network.length).toBe(1);
    expect(imported.parsed.cosmetic.length).toBe(1);

    const exported = exportCustomRulesText(imported.rules, '2026.12.07-custom');
    expect(exported).toContain('# AdFilter Custom Rules');
    const reImported = importCustomRulesText(exported);
    expect(reImported.rules).toEqual(imported.rules);
  });
});
