import { describe, expect, it } from 'vitest';
import { buildAndroidBlocklist } from '../src/compile/android';
import {
  isSafeCosmeticSelector,
  resolveCosmeticSelectorsForHost,
} from '../src/cosmeticEngine';
import { normalizeHost } from '../src/domainMatcher';
import { parseFilterLines } from '../src/ruleParser';
import { computeSha256Hex } from '../src/ruleUpdater';
import { shouldInterceptWebViewRequest } from '../src/webViewInject';
import { PROTECTED_DOMAINS, isProtectedHost } from '../src/whitelist';

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FUZZ_ALPHABET =
  'abcdefghijklmnopqrstuvwxyz0123456789.-_/:?=&|$#@^!*~{}<>[]() \t\n\x00\x07\x1f🔥🛡️áàảãạ';

function generateFuzzStrings(count: number, seed: number = 20261206): string[] {
  const rng = createSeededRng(seed);
  const out: string[] = [];

  for (let i = 0; i < count; i++) {
    const length = i % 25 === 0 ? 1500 : Math.floor(rng() * 120);
    let s = '';
    for (let j = 0; j < length; j++) {
      const idx = Math.floor(rng() * FUZZ_ALPHABET.length);
      s += FUZZ_ALPHABET[idx] ?? 'a';
    }
    if (i % 7 === 0) s = `||${s}^$third-party`;
    if (i % 11 === 0) s = `${s}##.ad-box`;
    out.push(s);
  }
  return out;
}

describe('fuzzAndSafety: deterministic fuzzing & PROTECTED_DOMAINS regression (Phase 8 Day 3)', () => {
  it('handles 600 malformed/unicode/oversized fuzz inputs without throwing exceptions', () => {
    const fuzzInputs = generateFuzzStrings(600);

    expect(() => parseFilterLines(fuzzInputs)).not.toThrow();
    const parsed = parseFilterLines(fuzzInputs);
    expect(parsed.network.length + parsed.cosmetic.length + parsed.skipped).toBeGreaterThan(0);

    for (const sample of fuzzInputs.slice(0, 200)) {
      expect(() => normalizeHost(sample)).not.toThrow();
      expect(() => isSafeCosmeticSelector(sample)).not.toThrow();
      expect(() => shouldInterceptWebViewRequest(sample, sample)).not.toThrow();
      expect(computeSha256Hex(sample)).toMatch(/^[a-f0-9]{64}$/);
    }
  });

  it('guarantees 100% of PROTECTED_DOMAINS (and subdomains) cannot be blocked or cosmetically altered', () => {
    expect(PROTECTED_DOMAINS.length).toBeGreaterThanOrEqual(20);

    const maliciousLines: string[] = [];
    for (const domain of PROTECTED_DOMAINS) {
      const candidates = [domain, `ebank.${domain}`, `pay.${domain}`];
      for (const host of candidates) {
        expect(isProtectedHost(host)).toBe(true);
        expect(resolveCosmeticSelectorsForHost(host)).toEqual([]);
        expect(
          shouldInterceptWebViewRequest(`https://${host}/login`, host).shouldBlock,
        ).toBe(false);
        maliciousLines.push(`||${host}^`);
      }
    }

    const parsedMalicious = parseFilterLines(maliciousLines);
    const compiledAndroid = buildAndroidBlocklist(parsedMalicious.network);
    expect(compiledAndroid).toEqual([]);
  });
});
