import { describe, expect, it } from 'vitest';
import {
  FeedbackReportQueue,
  sanitizeReportedUrl,
} from '../src/feedbackReporter';

describe('feedbackReporter (privacy-safe issue reporting — Phase 9 Day 4)', () => {
  it('sanitizes URLs by stripping query params, hash fragments, credentials, and long numeric IDs', () => {
    expect(
      sanitizeReportedUrl(
        'https://user:pass@vnexpress.net/don-hang/987654321?token=secret&otp=112233#section',
      ),
    ).toBe('https://vnexpress.net/don-hang/:id');

    expect(sanitizeReportedUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeReportedUrl('not-a-url')).toBeNull();
  });

  it('requires explicit user consent, deduplicates pending reports, and supports review states', () => {
    const queue = new FeedbackReportQueue(50);

    const denied = queue.submit({
      kind: 'missed_ad',
      rawUrl: 'https://tuoitre.vn/bai-viet?ref=123',
      userConsent: false,
      protectionLevel: 'strict',
    });
    expect(denied.accepted).toBe(false);
    expect(denied.reason).toBe('CONSENT_REQUIRED');

    const ok = queue.submit({
      kind: 'missed_ad',
      rawUrl: 'https://tuoitre.vn/bai-viet?ref=123',
      userConsent: true,
      protectionLevel: 'strict',
      note: 'Quảng cáo banner đầu trang',
      timestamp: 1000,
    });
    expect(ok.accepted).toBe(true);
    expect(ok.entry?.sanitizedUrl).toBe('https://tuoitre.vn/bai-viet');
    expect(ok.entry?.status).toBe('pending');

    const dup = queue.submit({
      kind: 'missed_ad',
      rawUrl: 'https://tuoitre.vn/khac?x=1',
      userConsent: true,
      protectionLevel: 'strict',
    });
    expect(dup.accepted).toBe(false);
    expect(dup.reason).toBe('DUPLICATE_PENDING');

    const reviewed = queue.review(ok.entry!.id, 'approved');
    expect(reviewed?.status).toBe('approved');
    expect(queue.list('approved')).toHaveLength(1);
    expect(queue.list('pending')).toHaveLength(0);
  });
});
