import { describe, expect, it } from 'vitest';
import { SelectorTelemetryCollector } from '../src/index';

describe('SelectorTelemetryCollector (Opt-in, Host-only, Protected Safe)', () => {
  it('drops all samples when optInEnabled is false and ignores protected banking/SSO hosts even when enabled', () => {
    const collector = new SelectorTelemetryCollector();

    // 1. Mặc định TẮT -> từ chối
    expect(
      collector.record(
        {
          rawHostOrUrl: 'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
          selector: '.ytp-ad-overlay-container',
          hit: true,
          platform: 'android',
        },
        false,
      ),
    ).toBe(false);
    expect(collector.buildAnonymousPayload('0.10.0', '2026.12.08-1').metrics).toEqual([]);

    // 2. Khi bật Opt-in, vẫn tuyệt đối bỏ qua PROTECTED_DOMAINS
    expect(
      collector.record(
        {
          rawHostOrUrl: 'https://vcbdigibank.vietcombank.com.vn/transfer',
          selector: '.ad-banner',
          hit: false,
          platform: 'android',
        },
        true,
      ),
    ).toBe(false);

    expect(
      collector.record(
        {
          rawHostOrUrl: 'https://accounts.google.com/v3/signin',
          selector: '.ad-slot',
          hit: false,
          platform: 'ios',
        },
        true,
      ),
    ).toBe(false);

    expect(collector.buildAnonymousPayload('0.10.0', '2026.12.08-1').metrics).toEqual([]);
  });

  it('strips sensitive path/query/userinfo to host-only and identifies dead selectors via findDeadSelectors', () => {
    const collector = new SelectorTelemetryCollector();

    for (let i = 0; i < 5; i++) {
      const ok = collector.record(
        {
          rawHostOrUrl: 'https://user:pass@m.youtube.com:443/watch?v=secret&token=xyz#top',
          selector: '.ytp-ad-overlay-container',
          hit: false,
          skipLatencyMs: 25,
          platform: 'android',
        },
        true,
      );
      expect(ok).toBe(true);
    }

    collector.record(
      {
        rawHostOrUrl: 'https://vnexpress.net/thoi-su/tin-moi-123456.html',
        selector: '.box-quang-cao',
        hit: true,
        skipLatencyMs: 15,
        platform: 'ios',
      },
      true,
    );

    const payload = collector.buildAnonymousPayload('0.10.0', '2026.12.08-1');
    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain('secret');
    expect(serialized).not.toContain('token=xyz');
    expect(serialized).not.toContain('user:pass');
    expect(serialized).not.toContain('/watch');
    expect(serialized).not.toContain('tin-moi-123456');

    expect(payload.metrics).toHaveLength(2);
    const dead = collector.findDeadSelectors(5, 0.2);
    expect(dead).toHaveLength(1);
    expect(dead[0]).toMatchObject({
      host: 'm.youtube.com',
      selector: '.ytp-ad-overlay-container',
      hits: 0,
      misses: 5,
      hitRate: 0,
      platform: 'android',
    });
  });
});
