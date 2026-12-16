import { computeSha256Hex } from '../ruleUpdater';

export type RolloutStagePercent = 0 | 10 | 50 | 100;

export interface RolloutHealthMetrics {
  activeDevices: number;
  crashRate: number;
  falsePositiveRate: number;
  bankingErrorCount: number;
  adLeakRate: number;
}

export interface RolloutHealthThresholds {
  maxCrashRate: number;
  maxFalsePositiveRate: number;
  maxBankingErrorCount: number;
  maxAdLeakRate: number;
}

export const DEFAULT_ROLLOUT_HEALTH_THRESHOLDS: RolloutHealthThresholds = {
  maxCrashRate: 0.005,
  maxFalsePositiveRate: 0.01,
  maxBankingErrorCount: 0,
  maxAdLeakRate: 0.1,
};

export interface RolloutDecision {
  action: 'ADVANCE' | 'COMPLETED' | 'AUTO_ROLLBACK';
  activeVersion: string;
  stagePercent: RolloutStagePercent;
  reasons: string[];
}

export type StagedRolloutStatus = 'idle' | 'rolling_out' | 'completed' | 'rolled_back';

/**
 * Chia nhóm (bucket 0..99) tất định bằng SHA-256 trên salt cài đặt cục bộ + rulesVersion
 * (không dùng định danh cá nhân hay PII).
 */
export function computeRolloutBucket(
  deviceInstallSalt: string,
  rulesVersion: string,
): number {
  const hash = computeSha256Hex(`${deviceInstallSalt}|${rulesVersion}`);
  const int32 = Number.parseInt(hash.slice(0, 8), 16);
  return int32 % 100;
}

export function isDeviceInRolloutCohort(
  deviceInstallSalt: string,
  rulesVersion: string,
  stagePercent: RolloutStagePercent,
): boolean {
  if (stagePercent <= 0) return false;
  if (stagePercent >= 100) return true;
  return computeRolloutBucket(deviceInstallSalt, rulesVersion) < stagePercent;
}

/**
 * Bộ điều phối Staged Rollout (10% -> 50% -> 100%) theo chỉ số sức khỏe OTA:
 * Tự động quay lui (`AUTO_ROLLBACK`) về phiên bản ổn định trước đó ngay khi
 * tỷ lệ crash, chặn nhầm (false-positive) hoặc lỗi ngân hàng vượt ngưỡng.
 */
export class StagedRolloutController {
  private activeVersion: string;
  private previousStableVersion: string;
  private currentStage: RolloutStagePercent = 100;
  private status: StagedRolloutStatus = 'idle';
  private readonly history: RolloutDecision[] = [];

  constructor(initialStableVersion: string) {
    this.activeVersion = initialStableVersion;
    this.previousStableVersion = initialStableVersion;
  }

  startRollout(candidateVersion: string): RolloutDecision {
    this.previousStableVersion = this.activeVersion;
    this.activeVersion = candidateVersion;
    this.currentStage = 10;
    this.status = 'rolling_out';

    const decision: RolloutDecision = {
      action: 'ADVANCE',
      activeVersion: this.activeVersion,
      stagePercent: 10,
      reasons: [`Bat dau rollout phien ban ${candidateVersion} o muc 10% thiet bi.`],
    };
    this.history.push(decision);
    return decision;
  }

  evaluateAndAdvance(
    metrics: RolloutHealthMetrics,
    thresholds: RolloutHealthThresholds = DEFAULT_ROLLOUT_HEALTH_THRESHOLDS,
  ): RolloutDecision {
    const violations: string[] = [];

    if (metrics.crashRate > thresholds.maxCrashRate) {
      violations.push(
        `Ty le crash (${(metrics.crashRate * 100).toFixed(2)}%) vuot nguong ${(thresholds.maxCrashRate * 100).toFixed(2)}%.`,
      );
    }
    if (metrics.falsePositiveRate > thresholds.maxFalsePositiveRate) {
      violations.push(
        `Ty le chan nham false-positive (${(metrics.falsePositiveRate * 100).toFixed(2)}%) vuot nguong ${(thresholds.maxFalsePositiveRate * 100).toFixed(2)}%.`,
      );
    }
    if (metrics.bankingErrorCount > thresholds.maxBankingErrorCount) {
      violations.push(
        `Phat hien ${metrics.bankingErrorCount} loi truy cap trang ngan hang / SSO.`,
      );
    }
    if (metrics.adLeakRate > thresholds.maxAdLeakRate) {
      violations.push(
        `Ty le quang cao lot (${(metrics.adLeakRate * 100).toFixed(1)}%) vuot nguong ${(thresholds.maxAdLeakRate * 100).toFixed(1)}%.`,
      );
    }

    if (violations.length > 0) {
      this.activeVersion = this.previousStableVersion;
      this.currentStage = 0;
      this.status = 'rolled_back';
      const decision: RolloutDecision = {
        action: 'AUTO_ROLLBACK',
        activeVersion: this.activeVersion,
        stagePercent: 0,
        reasons: violations,
      };
      this.history.push(decision);
      return decision;
    }

    if (this.currentStage === 10) {
      this.currentStage = 50;
      this.status = 'rolling_out';
      const decision: RolloutDecision = {
        action: 'ADVANCE',
        activeVersion: this.activeVersion,
        stagePercent: 50,
        reasons: ['Chi so suc khoe dat chuan o moc 10% — nang rollout len 50%.'],
      };
      this.history.push(decision);
      return decision;
    }

    this.currentStage = 100;
    this.status = 'completed';
    this.previousStableVersion = this.activeVersion;
    const decision: RolloutDecision = {
      action: 'COMPLETED',
      activeVersion: this.activeVersion,
      stagePercent: 100,
      reasons: [`Hoan tat rollout 100% phien ban ${this.activeVersion} an toan.`],
    };
    this.history.push(decision);
    return decision;
  }

  getState(): {
    activeVersion: string;
    previousStableVersion: string;
    currentStage: RolloutStagePercent;
    status: StagedRolloutStatus;
    history: RolloutDecision[];
  } {
    return {
      activeVersion: this.activeVersion,
      previousStableVersion: this.previousStableVersion,
      currentStage: this.currentStage,
      status: this.status,
      history: [...this.history],
    };
  }
}
