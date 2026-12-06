import { describe, expect, it } from 'vitest';
import {
  MOBILE_TEST_FIXTURES,
  MOBILE_USER_AGENTS,
  runMobileFixtureSuite,
} from '../src/mobileFixtures';
import { shouldInterceptWebViewRequest } from '../src/webViewInject';

describe('mobileFixtures fixed Mobile UA suite (Phase 8 Day 1)', () => {
  it('contains >= 16 fixed fixtures covering VN news, global news, YouTube mobile, and banking/SSO', () => {
    expect(MOBILE_TEST_FIXTURES.length).toBeGreaterThanOrEqual(16);
    expect(MOBILE_USER_AGENTS.androidChrome).toContain('Android');
    expect(MOBILE_USER_AGENTS.iosSafari).toContain('iPhone');
    expect(MOBILE_USER_AGENTS.androidWebView).toContain('; wv)');
  });

  it('passes 100% of fixed fixtures with zero false positives on banking/SSO pages', () => {
    const result = runMobileFixtureSuite();
    expect(result.failedIds).toEqual([]);
    expect(result.passed).toBe(result.totalChecked);

    const bankingFixtures = MOBILE_TEST_FIXTURES.filter((f) => f.category === 'banking_sso');
    expect(bankingFixtures.length).toBeGreaterThanOrEqual(5);

    for (const fixture of bankingFixtures) {
      for (const reqUrl of fixture.sampleRequests) {
        const decision = shouldInterceptWebViewRequest(reqUrl, fixture.host);
        expect(decision.shouldBlock).toBe(false);
      }
    }
  });
});
