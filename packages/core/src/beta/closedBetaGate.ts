export const CLOSED_BETA_THRESHOLDS = {
  minAndroidTesters: 12,
  minOptInDays: 14,
  minIosTestFlightTesters: 3,
  minIosOptInDays: 7,
  minCrashFreeRatePercent: 99.5,
  maxOpenBlockers: 0,
  minAiRuleHealthScore: 0.9,
} as const;

export interface BetaTesterRecord {
  id: string;
  platform: 'android' | 'ios';
  deviceModel: string;
  optedInDays: number;
  activeInLast7Days: boolean;
  feedbackSubmitted: boolean;
}

export interface ClosedBetaReadinessInput {
  testers: readonly BetaTesterRecord[];
  crashFreeRatePercent: number;
  openBlockerCount: number;
  aiRuleHealthScore: number;
}

export interface ClosedBetaReadinessReport {
  readyForProductionAccess: boolean;
  qualifiedAndroidTesters: number;
  qualifiedIosTesters: number;
  failedGates: string[];
  summaryVi: string;
}

/**
 * Đánh giá điều kiện mở quyền phát hành Production sau giai đoạn Beta kín:
 * - Google Play Closed Testing: >= 12 tester Android opt-in liên tục >= 14 ngày.
 * - Apple TestFlight: >= 3 tester iOS hoạt động >= 7 ngày.
 * - Crash-free >= 99.5%, 0 Blocker đang mở và AI Rule Health >= 0.90.
 */
export function evaluateClosedBetaReadiness(
  input: ClosedBetaReadinessInput,
): ClosedBetaReadinessReport {
  const qualifiedAndroidTesters = input.testers.filter(
    (t) =>
      t.platform === 'android' &&
      t.optedInDays >= CLOSED_BETA_THRESHOLDS.minOptInDays &&
      t.activeInLast7Days,
  ).length;

  const qualifiedIosTesters = input.testers.filter(
    (t) =>
      t.platform === 'ios' &&
      t.optedInDays >= CLOSED_BETA_THRESHOLDS.minIosOptInDays &&
      t.activeInLast7Days,
  ).length;

  const failedGates: string[] = [];

  if (qualifiedAndroidTesters < CLOSED_BETA_THRESHOLDS.minAndroidTesters) {
    failedGates.push(
      `Thieu tester Android dat chuan 14 ngay (${qualifiedAndroidTesters}/${CLOSED_BETA_THRESHOLDS.minAndroidTesters}).`,
    );
  }
  if (qualifiedIosTesters < CLOSED_BETA_THRESHOLDS.minIosTestFlightTesters) {
    failedGates.push(
      `Thieu tester iOS TestFlight dat chuan (${qualifiedIosTesters}/${CLOSED_BETA_THRESHOLDS.minIosTestFlightTesters}).`,
    );
  }
  if (input.crashFreeRatePercent < CLOSED_BETA_THRESHOLDS.minCrashFreeRatePercent) {
    failedGates.push(
      `Ty le khong crash thap hon nguong (${input.crashFreeRatePercent}% < ${CLOSED_BETA_THRESHOLDS.minCrashFreeRatePercent}%).`,
    );
  }
  if (input.openBlockerCount > CLOSED_BETA_THRESHOLDS.maxOpenBlockers) {
    failedGates.push(
      `Con ${input.openBlockerCount} loi blocker P0/P1 chua dong.`,
    );
  }
  if (input.aiRuleHealthScore < CLOSED_BETA_THRESHOLDS.minAiRuleHealthScore) {
    failedGates.push(
      `Diem suc khoe luat AI thap (${input.aiRuleHealthScore} < ${CLOSED_BETA_THRESHOLDS.minAiRuleHealthScore}).`,
    );
  }

  const readyForProductionAccess = failedGates.length === 0;
  const summaryVi = readyForProductionAccess
    ? `San sang buoc sang Release Candidate (Android ${qualifiedAndroidTesters}/${CLOSED_BETA_THRESHOLDS.minAndroidTesters}, iOS ${qualifiedIosTesters}/${CLOSED_BETA_THRESHOLDS.minIosTestFlightTesters}, 0 blocker, AI health ${input.aiRuleHealthScore}).`
    : `Chua du dieu kien mo Production: ${failedGates.join(' ')}`;

  return {
    readyForProductionAccess,
    qualifiedAndroidTesters,
    qualifiedIosTesters,
    failedGates,
    summaryVi,
  };
}
