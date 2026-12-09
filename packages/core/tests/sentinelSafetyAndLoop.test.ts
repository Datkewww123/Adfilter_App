import { describe, expect, it } from 'vitest';
import {
  type MobileEvalReport,
  type SentinelPatchProposal,
  evaluateSentinelSafetyGate,
  runSentinelSelfHealLoop,
} from '../src/index';

const BASELINE_EVAL: MobileEvalReport = {
  totalSamples: 18,
  truePositives: 10,
  falsePositives: 0,
  trueNegatives: 8,
  falseNegatives: 0,
  precision: 1,
  recall: 1,
  f1: 1,
  passesQualityGate: true,
};

function makeValidProposal(
  overrides: Partial<SentinelPatchProposal> = {},
): SentinelPatchProposal {
  return {
    schemaVersion: 1,
    targetDomain: 'm.youtube.com',
    rootCauseVi:
      'YouTube Mobile da doi ten class quang cao thanh .ytp-promo-v2 va doi truong adPlacements sang adSlotsV2.',
    changedDomOrApi: '.ytp-ad-overlay-container -> .ytp-promo-v2; adPlacements -> adSlotsV2',
    cosmeticSelectors: ['m.youtube.com##.ytp-promo-v2'],
    networkRules: [],
    scriptletAdjustments: [
      { name: 'youtube-player-json-strip', targetKey: 'adSlotsV2', action: 'strip' },
    ],
    defuserFieldsToAdd: ['adSlotsV2'],
    targetFiles: [
      'packages/core/filters/global-ads.txt',
      'packages/core/src/stealth/scriptlets/youtube-defuser.ts',
    ],
    testCases: [
      {
        description: 'An quang cao .ytp-promo-v2 tren m.youtube.com',
        sampleSelector: '.ytp-promo-v2',
        expectBlocked: true,
      },
    ],
    confidence: 0.94,
    ...overrides,
  };
}

describe('AI Sentinel Rule 7 Safety Gate & Self-Healing Loop (max 3 attempts)', () => {
  it('accepts a clean proposal and blocks denylist selectors, generic rules, banking domains, bad paths and duplicate PRs', () => {
    const clean = evaluateSentinelSafetyGate({
      proposal: makeValidProposal(),
      baselineEval: BASELINE_EVAL,
      candidateEval: BASELINE_EVAL,
      existingAiBranches: [],
      dateIso: '2026-12-09',
    });
    expect(clean.passed).toBe(true);
    expect(clean.violations).toEqual([]);
    expect(clean.compiledCosmeticCount).toBe(1);

    // Chặn #movie_player, rule chung không gắn domain, đường dẫn ngoài sandbox
    const dangerous = evaluateSentinelSafetyGate({
      proposal: makeValidProposal({
        cosmeticSelectors: ['m.youtube.com###movie_player', '##.ad-box'],
        targetFiles: ['.github/workflows/verify.yml'],
      }),
      baselineEval: BASELINE_EVAL,
      candidateEval: BASELINE_EVAL,
      existingAiBranches: [],
      dateIso: '2026-12-09',
    });
    expect(dangerous.passed).toBe(false);
    expect(dangerous.violations.length).toBeGreaterThanOrEqual(3);

    // Chặn ngân hàng & trùng PR cùng domain/ngày
    const bankAndDup = evaluateSentinelSafetyGate({
      proposal: makeValidProposal({
        targetDomain: 'vcbdigibank.vietcombank.com.vn',
        cosmeticSelectors: ['vcbdigibank.vietcombank.com.vn##.promo'],
      }),
      baselineEval: BASELINE_EVAL,
      candidateEval: BASELINE_EVAL,
      existingAiBranches: ['ai/vcbdigibank-vietcombank-com-vn-2026-12-09'],
      dateIso: '2026-12-09',
    });
    expect(bankAndDup.passed).toBe(false);
    expect(bankAndDup.violations.some((v) => v.includes('PROTECTED_DOMAINS'))).toBe(true);
    expect(bankAndDup.violations.some((v) => v.includes('1 PR AI'))).toBe(true);
  });

  it('self-heals on retry when violations are fixable, and aborts immediately if eval drops below baseline', () => {
    // 1. Lần 1 vi phạm rule chung không gắn domain -> lần 2 tự sửa thành công
    const healed = runSentinelSelfHealLoop({
      maxAttempts: 3,
      baselineEval: BASELINE_EVAL,
      dateIso: '2026-12-09',
      generateProposal: (attempt) =>
        attempt === 1
          ? makeValidProposal({ cosmeticSelectors: ['##.ytp-promo-v2'] })
          : makeValidProposal({ cosmeticSelectors: ['m.youtube.com##.ytp-promo-v2'] }),
      evaluateCandidate: () => BASELINE_EVAL,
    });
    expect(healed.status).toBe('accepted');
    expect(healed.attemptsUsed).toBe(2);
    expect(healed.logs).toHaveLength(2);
    expect(healed.logs[0]?.status).toBe('retryable_failure');
    expect(healed.logs[1]?.status).toBe('accepted');

    // 2. Eval tụt dưới baseline -> dừng ngay lập tức ở attempt 1
    const aborted = runSentinelSelfHealLoop({
      maxAttempts: 3,
      baselineEval: BASELINE_EVAL,
      dateIso: '2026-12-09',
      generateProposal: () => makeValidProposal(),
      evaluateCandidate: () => ({
        ...BASELINE_EVAL,
        recall: 0.72,
        falseNegatives: 3,
        passesQualityGate: false,
      }),
    });
    expect(aborted.status).toBe('aborted_eval_drop');
    expect(aborted.attemptsUsed).toBe(1);
    expect(aborted.logs[0]?.status).toBe('aborted_eval_drop');
  });
});
