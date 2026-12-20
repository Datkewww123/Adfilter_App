import { extractHost } from '../domainMatcher';
import { sanitizeReportedUrl } from '../feedbackReporter';
import { isProtectedHost } from '../whitelist';

export type BetaFeedbackSeverity = 'p0_blocker' | 'p1_major' | 'p2_minor' | 'p3_ux';

export type BetaFeedbackCategory =
  | 'vpn_drop'
  | 'banking_breakage'
  | 'youtube_ad_leak'
  | 'billing_restore'
  | 'onboarding_friction'
  | 'battery_ram'
  | 'other';

export interface RawBetaFeedbackInput {
  id: string;
  platform: 'android' | 'ios';
  deviceModel: string;
  summary: string;
  rawUrl?: string;
  resolved?: boolean;
}

export interface BetaFeedbackTicket {
  id: string;
  platform: 'android' | 'ios';
  deviceModel: string;
  summary: string;
  sanitizedUrl: string | null;
  category: BetaFeedbackCategory;
  severity: BetaFeedbackSeverity;
  resolved: boolean;
}

export interface BetaTriageSummary {
  totalTickets: number;
  resolvedCount: number;
  resolutionRatePercent: number;
  openP0Blockers: number;
  openP1Majors: number;
  byCategory: Record<BetaFeedbackCategory, number>;
  blockerGateClear: boolean;
}

/**
 * Phân loại tự động phản hồi Beta kín, ẩn danh hóa URL (`sanitizeReportedUrl`)
 * và tự động nâng lên `p0_blocker` nếu ảnh hưởng ngân hàng/SSO hoặc gây crash/ngắt VPN.
 */
export function classifyBetaFeedback(input: RawBetaFeedbackInput): BetaFeedbackTicket {
  const sanitizedUrl = input.rawUrl ? sanitizeReportedUrl(input.rawUrl) : null;
  const host = sanitizedUrl ? extractHost(sanitizedUrl) : null;
  const lower = input.summary.toLowerCase();

  let category: BetaFeedbackCategory = 'other';
  let severity: BetaFeedbackSeverity = 'p2_minor';

  if (
    (host && isProtectedHost(host)) ||
    /ngân hàng|ngan hang|bank|vietcombank|momo|thanh toán|thanh toan|sso/.test(lower)
  ) {
    category = 'banking_breakage';
    severity = 'p0_blocker';
  } else if (/crash|anr|ngắt vpn|ngat vpn|vpn drop|khởi động lại|khoi dong lai/.test(lower)) {
    category = 'vpn_drop';
    severity = 'p0_blocker';
  } else if (/billing|mua gói|mua goi|khôi phục|khoi phuc|restore|storekit|play billing|phát video|phat video/.test(lower)) {
    category = 'billing_restore';
    severity = 'p1_major';
  } else if (/onboarding|hướng dẫn|huong dan|nút|nut|chữ|chu|ux|giao diện|giao dien/.test(lower)) {
    category = 'onboarding_friction';
    severity = 'p3_ux';
  } else if (/youtube|quảng cáo lọt|quang cao lot|ad leak/.test(lower)) {
    category = 'youtube_ad_leak';
    severity = 'p2_minor';
  } else if (/pin|battery|ram|tắt nền|tat nen|oem/.test(lower)) {
    category = 'battery_ram';
    severity = 'p2_minor';
  }

  return {
    id: input.id,
    platform: input.platform,
    deviceModel: input.deviceModel,
    summary: input.summary.trim(),
    sanitizedUrl,
    category,
    severity,
    resolved: Boolean(input.resolved),
  };
}

/**
 * Tổng hợp trạng thái triage toàn bộ ticket Beta kín và cổng chặn P0/P1 Blocker.
 */
export function summarizeBetaTriage(
  tickets: readonly BetaFeedbackTicket[],
): BetaTriageSummary {
  const byCategory: Record<BetaFeedbackCategory, number> = {
    vpn_drop: 0,
    banking_breakage: 0,
    youtube_ad_leak: 0,
    billing_restore: 0,
    onboarding_friction: 0,
    battery_ram: 0,
    other: 0,
  };

  let resolvedCount = 0;
  let openP0Blockers = 0;
  let openP1Majors = 0;

  for (const ticket of tickets) {
    byCategory[ticket.category] += 1;
    if (ticket.resolved) {
      resolvedCount += 1;
      continue;
    }
    if (ticket.severity === 'p0_blocker') openP0Blockers += 1;
    if (ticket.severity === 'p1_major') openP1Majors += 1;
  }

  const totalTickets = tickets.length;
  const resolutionRatePercent =
    totalTickets > 0 ? Math.round((resolvedCount / totalTickets) * 1000) / 10 : 100;

  return {
    totalTickets,
    resolvedCount,
    resolutionRatePercent,
    openP0Blockers,
    openP1Majors,
    byCategory,
    blockerGateClear: openP0Blockers === 0 && openP1Majors === 0,
  };
}
