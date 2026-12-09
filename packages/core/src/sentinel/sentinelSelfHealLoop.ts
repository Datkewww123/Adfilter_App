import type { MobileEvalReport } from '../mobileBrowserEval';
import type { SentinelPatchProposal } from './aiSentinelCore';
import {
  type SentinelSafetyGateResult,
  evaluateSentinelSafetyGate,
} from './sentinelSafetyGate';

export interface SentinelAttemptLog {
  attempt: number;
  status: 'accepted' | 'retryable_failure' | 'aborted_eval_drop';
  violations: string[];
  precision: number;
  recall: number;
  timestamp: string;
}

export interface SentinelSelfHealOptions {
  maxAttempts?: number;
  baselineEval: MobileEvalReport;
  existingAiBranches?: readonly string[];
  dateIso?: string;
  generateProposal: (
    attempt: number,
    previousViolations: readonly string[],
  ) => SentinelPatchProposal;
  evaluateCandidate: (proposal: SentinelPatchProposal) => MobileEvalReport;
}

export interface SentinelSelfHealResult {
  status: 'accepted' | 'aborted_eval_drop' | 'exhausted';
  attemptsUsed: number;
  acceptedProposal?: SentinelPatchProposal;
  finalGateResult?: SentinelSafetyGateResult;
  logs: SentinelAttemptLog[];
}

/**
 * Vòng lặp tự sửa tối đa N = 3 lần cho AI Sentinel (Phase 11 T5):
 * - Dừng ngay lập tức (`aborted_eval_drop`) nếu điểm `eval` tụt dưới baseline.
 * - Ghi nhận đầy đủ nhật ký vi phạm từng vòng để phản hồi cho lần sửa tiếp theo.
 */
export function runSentinelSelfHealLoop(
  options: SentinelSelfHealOptions,
): SentinelSelfHealResult {
  const maxAttempts = Math.min(3, Math.max(1, options.maxAttempts ?? 3));
  const logs: SentinelAttemptLog[] = [];
  let previousViolations: string[] = [];
  let lastGateResult: SentinelSafetyGateResult | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const proposal = options.generateProposal(attempt, previousViolations);
    const candidateEval = options.evaluateCandidate(proposal);
    const timestamp = new Date().toISOString();

    const gateResult = evaluateSentinelSafetyGate({
      proposal,
      baselineEval: options.baselineEval,
      candidateEval,
      existingAiBranches: options.existingAiBranches,
      dateIso: options.dateIso,
    });
    lastGateResult = gateResult;

    const droppedBelowBaseline =
      candidateEval.precision < options.baselineEval.precision ||
      candidateEval.recall < options.baselineEval.recall;

    if (droppedBelowBaseline) {
      logs.push({
        attempt,
        status: 'aborted_eval_drop',
        violations: gateResult.violations,
        precision: candidateEval.precision,
        recall: candidateEval.recall,
        timestamp,
      });
      return {
        status: 'aborted_eval_drop',
        attemptsUsed: attempt,
        finalGateResult: gateResult,
        logs,
      };
    }

    if (gateResult.passed) {
      logs.push({
        attempt,
        status: 'accepted',
        violations: [],
        precision: candidateEval.precision,
        recall: candidateEval.recall,
        timestamp,
      });
      return {
        status: 'accepted',
        attemptsUsed: attempt,
        acceptedProposal: proposal,
        finalGateResult: gateResult,
        logs,
      };
    }

    previousViolations = [...gateResult.violations];
    logs.push({
      attempt,
      status: 'retryable_failure',
      violations: [...gateResult.violations],
      precision: candidateEval.precision,
      recall: candidateEval.recall,
      timestamp,
    });
  }

  return {
    status: 'exhausted',
    attemptsUsed: maxAttempts,
    finalGateResult: lastGateResult,
    logs,
  };
}
