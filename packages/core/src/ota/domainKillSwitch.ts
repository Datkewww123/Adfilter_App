import { normalizeHost } from '../domainMatcher';

export type KillSwitchLayer = 'dns' | 'cosmetic' | 'webview';

export interface DomainKillSwitchEntry {
  domain: string;
  reasonVi: string;
  issuedAt: string;
  expiresAt: string;
  disableDnsBlocking: boolean;
  disableCosmeticBlocking: boolean;
  disableWebViewIntercept: boolean;
}

export interface DomainKillSwitchSnapshot {
  revision: number;
  updatedAt: string;
  entries: DomainKillSwitchEntry[];
}

/**
 * Kho lưu trữ Kill-Switch từ xa theo từng tên miền (Phase 13 T5):
 * Cho phép vô hiệu hóa khẩn cấp luật chặn ở cả 3 tầng (DNS / Cosmetic / WebView)
 * trên domain gốc và mọi subdomain trong vài giây khi có sự cố chặn nhầm.
 */
export class DomainKillSwitchStore {
  private currentRevision = 0;
  private readonly entriesByDomain = new Map<string, DomainKillSwitchEntry>();

  applySnapshot(
    snapshot: DomainKillSwitchSnapshot,
    nowMs: number = Date.now(),
  ): { applied: boolean; activeCount: number; reason?: string } {
    if (snapshot.revision <= this.currentRevision) {
      return {
        applied: false,
        activeCount: this.listActiveEntries(nowMs).length,
        reason: `Bo qua snapshot revision ${snapshot.revision} <= revision hien tai (${this.currentRevision}).`,
      };
    }

    this.entriesByDomain.clear();
    for (const rawEntry of snapshot.entries) {
      const domain = normalizeHost(rawEntry.domain);
      if (!domain || !domain.includes('.')) continue;

      const expiresMs = Date.parse(rawEntry.expiresAt);
      if (Number.isNaN(expiresMs) || expiresMs <= nowMs) continue;

      this.entriesByDomain.set(domain, {
        ...rawEntry,
        domain,
      });
    }

    this.currentRevision = snapshot.revision;
    return {
      applied: true,
      activeCount: this.entriesByDomain.size,
    };
  }

  activateEmergencyKill(
    rawDomain: string,
    reasonVi: string,
    ttlMinutes: number = 120,
    nowMs: number = Date.now(),
  ): DomainKillSwitchEntry | null {
    const domain = normalizeHost(rawDomain);
    if (!domain || !domain.includes('.')) {
      return null;
    }

    const ttlMs = Math.max(1, ttlMinutes) * 60_000;
    const entry: DomainKillSwitchEntry = {
      domain,
      reasonVi: reasonVi.trim() || 'Tam tat chan khan cap do su co.',
      issuedAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + ttlMs).toISOString(),
      disableDnsBlocking: true,
      disableCosmeticBlocking: true,
      disableWebViewIntercept: true,
    };

    this.currentRevision += 1;
    this.entriesByDomain.set(domain, entry);
    return { ...entry };
  }

  isDomainKilled(
    rawHost: string,
    layer: KillSwitchLayer,
    nowMs: number = Date.now(),
  ): boolean {
    const host = normalizeHost(rawHost);
    if (!host || !host.includes('.')) return false;

    for (const [domain, entry] of this.entriesByDomain.entries()) {
      const expiresMs = Date.parse(entry.expiresAt);
      if (Number.isNaN(expiresMs) || expiresMs <= nowMs) {
        this.entriesByDomain.delete(domain);
        continue;
      }

      const hostMatches = host === domain || host.endsWith(`.${domain}`);
      if (!hostMatches) continue;

      if (layer === 'dns' && entry.disableDnsBlocking) return true;
      if (layer === 'cosmetic' && entry.disableCosmeticBlocking) return true;
      if (layer === 'webview' && entry.disableWebViewIntercept) return true;
    }

    return false;
  }

  listActiveEntries(nowMs: number = Date.now()): DomainKillSwitchEntry[] {
    const active: DomainKillSwitchEntry[] = [];
    for (const [domain, entry] of this.entriesByDomain.entries()) {
      const expiresMs = Date.parse(entry.expiresAt);
      if (Number.isNaN(expiresMs) || expiresMs <= nowMs) {
        this.entriesByDomain.delete(domain);
        continue;
      }
      active.push({ ...entry });
    }
    return active.sort((a, b) => a.domain.localeCompare(b.domain));
  }

  clear(): void {
    this.entriesByDomain.clear();
    this.currentRevision = 0;
  }
}
