import { describe, expect, it } from 'vitest';
import {
  evaluateThreatHost,
  resolveActiveCategories,
} from '../src/protectionModes';

describe('protectionModes (basic, strict, custom — Phase 9 Day 1)', () => {
  it('resolves active threat categories accurately per mode', () => {
    expect(resolveActiveCategories('basic')).toEqual(['ads']);
    expect(resolveActiveCategories('strict')).toEqual([
      'ads',
      'trackers',
      'malware',
      'phishing',
    ]);
    expect(resolveActiveCategories('custom', ['ads', 'phishing', 'ads'])).toEqual([
      'ads',
      'phishing',
    ]);
  });

  it('blocks trackers/malware/phishing in strict mode while never blocking PROTECTED_DOMAINS', () => {
    // Basic mode không chặn tracker riêng lẻ
    expect(evaluateThreatHost('google-analytics.com', 'basic').blocked).toBe(false);

    // Strict mode chặn đủ tracker, malware, phishing
    expect(evaluateThreatHost('google-analytics.com', 'strict')).toEqual({
      host: 'google-analytics.com',
      blocked: true,
      category: 'trackers',
    });
    expect(evaluateThreatHost('cryptominer-pool.test', 'strict').category).toBe('malware');
    expect(evaluateThreatHost('fake-bank-login.test', 'strict').category).toBe('phishing');

    // Custom mode chỉ chặn đúng nhóm đã chọn
    expect(evaluateThreatHost('fake-bank-login.test', 'custom', ['phishing']).blocked).toBe(
      true,
    );
    expect(evaluateThreatHost('google-analytics.com', 'custom', ['phishing']).blocked).toBe(
      false,
    );

    // Ngân hàng & SSO luôn an toàn 100% kể cả ở strict mode
    expect(evaluateThreatHost('vcbdigibank.vietcombank.com.vn', 'strict')).toEqual({
      host: 'vcbdigibank.vietcombank.com.vn',
      blocked: false,
      category: 'protected_safe',
    });
  });
});
