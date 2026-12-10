import { describe, expect, it } from 'vitest';
import { DomainKillSwitchStore } from '../src/index';

describe('Remote Domain Kill-Switch Store', () => {
  it('activates emergency kill-switch across dns/cosmetic/webview for root and subdomains', () => {
    const store = new DomainKillSwitchStore();
    const now = Date.UTC(2026, 11, 10, 12, 0, 0);

    const entry = store.activateEmergencyKill(
      'vietcombank.com.vn',
      'Tam tat khan cap khi luat moi gay loi dang nhap.',
      60,
      now,
    );
    expect(entry).not.toBeNull();

    expect(store.isDomainKilled('vietcombank.com.vn', 'dns', now)).toBe(true);
    expect(store.isDomainKilled('vcbdigibank.vietcombank.com.vn', 'webview', now)).toBe(true);
    expect(store.isDomainKilled('vcbdigibank.vietcombank.com.vn', 'cosmetic', now)).toBe(true);
    expect(store.isDomainKilled('doubleclick.net', 'dns', now)).toBe(false);

    // Sau khi hết TTL (61 phút) -> tự động hết hiệu lực
    const afterExpiry = now + 61 * 60_000;
    expect(store.isDomainKilled('vcbdigibank.vietcombank.com.vn', 'dns', afterExpiry)).toBe(false);
    expect(store.listActiveEntries(afterExpiry)).toEqual([]);
  });

  it('rejects stale snapshot revisions and accepts newer snapshots', () => {
    const store = new DomainKillSwitchStore();
    const now = Date.UTC(2026, 11, 10, 12, 0, 0);

    const first = store.applySnapshot(
      {
        revision: 5,
        updatedAt: new Date(now).toISOString(),
        entries: [
          {
            domain: 'shopee.vn',
            reasonVi: 'Tam tat de kiem tra gio hang',
            issuedAt: new Date(now).toISOString(),
            expiresAt: new Date(now + 3_600_000).toISOString(),
            disableDnsBlocking: true,
            disableCosmeticBlocking: false,
            disableWebViewIntercept: true,
          },
        ],
      },
      now,
    );
    expect(first.applied).toBe(true);
    expect(store.isDomainKilled('checkout.shopee.vn', 'dns', now)).toBe(true);
    expect(store.isDomainKilled('checkout.shopee.vn', 'cosmetic', now)).toBe(false);

    const stale = store.applySnapshot(
      {
        revision: 4,
        updatedAt: new Date(now).toISOString(),
        entries: [],
      },
      now,
    );
    expect(stale.applied).toBe(false);
    expect(store.isDomainKilled('checkout.shopee.vn', 'dns', now)).toBe(true);
  });
});
