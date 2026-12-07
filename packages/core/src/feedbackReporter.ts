import { normalizeHost } from './domainMatcher';
import type { ProtectionLevel } from './protectionModes';

export type FeedbackReportKind = 'missed_ad' | 'broken_page';
export type FeedbackReportStatus = 'pending' | 'approved' | 'rejected';

export interface FeedbackReportEntry {
  id: number;
  kind: FeedbackReportKind;
  sanitizedUrl: string;
  host: string;
  protectionLevel: ProtectionLevel;
  note: string;
  status: FeedbackReportStatus;
  createdAt: number;
}

export interface FeedbackSubmitInput {
  kind: FeedbackReportKind;
  rawUrl: string;
  userConsent: boolean;
  protectionLevel: ProtectionLevel;
  note?: string;
  timestamp?: number;
}

export interface FeedbackSubmitResult {
  accepted: boolean;
  reason: 'QUEUED' | 'CONSENT_REQUIRED' | 'INVALID_URL' | 'DUPLICATE_PENDING';
  entry?: FeedbackReportEntry;
}

/**
 * Ẩn danh hóa URL trước khi đưa vào báo cáo QC lọt / trang lỗi:
 * - Chỉ nhận http:// hoặc https://
 * - Cắt bỏ 100% ?query, #hash và thông tin user:pass@
 * - Thay các chuỗi số dài >= 6 chữ số trong pathname bằng `:id` để tránh lộ mã đơn hàng/tài khoản.
 */
export function sanitizeReportedUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    const host = normalizeHost(parsed.hostname);
    if (!host || !host.includes('.')) return null;

    const cleanPath = parsed.pathname.replace(/\d{6,}/g, ':id') || '/';
    return `${parsed.protocol.toLowerCase()}//${host}${cleanPath}`;
  } catch {
    return null;
  }
}

/**
 * Hàng đợi tiếp nhận & duyệt báo cáo QC lọt / trang lỗi (tối đa 100 bản ghi).
 */
export class FeedbackReportQueue {
  private readonly maxItems: number;
  private readonly items: FeedbackReportEntry[] = [];
  private nextId = 1;

  constructor(maxItems: number = 100) {
    this.maxItems = Math.max(1, maxItems);
  }

  submit(input: FeedbackSubmitInput): FeedbackSubmitResult {
    if (!input.userConsent) {
      return { accepted: false, reason: 'CONSENT_REQUIRED' };
    }

    const sanitizedUrl = sanitizeReportedUrl(input.rawUrl);
    if (!sanitizedUrl) {
      return { accepted: false, reason: 'INVALID_URL' };
    }

    const host = normalizeHost(new URL(sanitizedUrl).hostname);
    const hasDuplicate = this.items.some(
      (item) =>
        item.status === 'pending' &&
        item.host === host &&
        item.kind === input.kind,
    );
    if (hasDuplicate) {
      return { accepted: false, reason: 'DUPLICATE_PENDING' };
    }

    const entry: FeedbackReportEntry = {
      id: this.nextId++,
      kind: input.kind,
      sanitizedUrl,
      host,
      protectionLevel: input.protectionLevel,
      note: (input.note ?? '').trim().slice(0, 200),
      status: 'pending',
      createdAt: input.timestamp ?? Date.now(),
    };

    this.items.unshift(entry);
    if (this.items.length > this.maxItems) {
      this.items.length = this.maxItems;
    }

    return { accepted: true, reason: 'QUEUED', entry };
  }

  review(id: number, decision: 'approved' | 'rejected'): FeedbackReportEntry | null {
    const found = this.items.find((item) => item.id === id);
    if (!found) return null;
    found.status = decision;
    return { ...found };
  }

  list(status?: FeedbackReportStatus): FeedbackReportEntry[] {
    const source = status ? this.items.filter((i) => i.status === status) : this.items;
    return source.map((i) => ({ ...i }));
  }

  clear(): void {
    this.items.length = 0;
  }
}
