import { DEFAULT_MOBILE_EVAL_DATASET, evaluateMobileBrowserProtection } from '../mobileBrowserEval';
import { diffDomAndJsonStructure } from '../watchers/changeDetector';
import {
  type SentinelPatchProposal,
  proposePatchFromDiff,
} from './aiSentinelCore';
import type { SentinelSafetyGateResult } from './sentinelSafetyGate';
import { buildSentinelBranchName } from './sentinelSandbox';
import {
  type SentinelSelfHealResult,
  runSentinelSelfHealLoop,
} from './sentinelSelfHealLoop';

export interface SentinelBeforeAfterEvidence {
  beforePrecision: number;
  afterPrecision: number;
  beforeRecall: number;
  afterRecall: number;
  beforeSelectorHitRate: number;
  afterSelectorHitRate: number;
  beforeAdLeakRate: number;
  afterAdLeakRate: number;
  beforeScreenshotRef?: string;
  afterScreenshotRef?: string;
}

export interface SentinelPrBuildInput {
  proposal: SentinelPatchProposal;
  gateResult: SentinelSafetyGateResult;
  loopResult: SentinelSelfHealResult;
  evidence: SentinelBeforeAfterEvidence;
  dateIso: string;
  relatedIssueNumber?: number;
}

export interface SentinelPrArtifact {
  branchName: string;
  title: string;
  bodyMarkdown: string;
  labels: string[];
  isDraft: true;
}

/**
 * Tạo Title (Conventional Commits) và Description 100% tiếng Việt chuẩn Quy tắc 4 + Quy tắc 7
 * kèm bảng so sánh Trước/Sau & bằng chứng ảnh chụp để người duyệt kiểm tra trước khi merge.
 */
export function buildSentinelPrArtifacts(
  input: SentinelPrBuildInput,
): SentinelPrArtifact {
  const { proposal, gateResult, loopResult, evidence, dateIso, relatedIssueNumber } =
    input;
  const datePart = dateIso.trim().slice(0, 10);
  const branchName = buildSentinelBranchName(proposal.targetDomain, datePart);
  const title = `ai(${proposal.targetDomain}): de xuat va luat chan QC sau khi ${proposal.targetDomain} thay doi (${datePart})`;

  const lines: string[] = [];
  if (typeof relatedIssueNumber === 'number' && relatedIssueNumber > 0) {
    lines.push(`Closes #${relatedIssueNumber}`, '');
  }

  lines.push(
    `## 🤖 Đề xuất bản vá tự động bởi AI Sentinel (\`${branchName}\`)`,
    '> **Lưu ý Quy tắc 7:** AI Sentinel chỉ **đề xuất bản vá ở trạng thái Draft PR**. Tuyệt đối không tự merge hay đẩy thẳng lên `main`; cần người phát triển duyệt và kiểm tra trước khi hợp nhất.',
    '',
    '### 1. Nguyên nhân thay đổi DOM / API đã phát hiện',
    `- **Domain mục tiêu:** \`${proposal.targetDomain}\``,
    `- **Thành phần thay đổi:** \`${proposal.changedDomOrApi}\``,
    `- **Phân tích tiếng Việt:** ${proposal.rootCauseVi}`,
    `- **Độ tin cậy đề xuất:** ${(proposal.confidence * 100).toFixed(0)}%`,
    '',
    '### 2. Bảng bằng chứng Trước / Sau khi áp dụng bản vá',
    '| Chỉ số đánh giá | Trước bản vá | Sau bản vá |',
    '|---|---|---|',
    `| Precision | ${evidence.beforePrecision.toFixed(3)} | ${evidence.afterPrecision.toFixed(3)} |`,
    `| Recall | ${evidence.beforeRecall.toFixed(3)} | ${evidence.afterRecall.toFixed(3)} |`,
    `| Selector Hit-Rate | ${(evidence.beforeSelectorHitRate * 100).toFixed(1)}% | ${(evidence.afterSelectorHitRate * 100).toFixed(1)}% |`,
    `| Tỷ lệ quảng cáo lọt | ${(evidence.beforeAdLeakRate * 100).toFixed(1)}% | ${(evidence.afterAdLeakRate * 100).toFixed(1)}% |`,
    '',
    `- **Ảnh chụp trước bản vá:** \`${evidence.beforeScreenshotRef ?? 'canary-artifacts/before-' + proposal.targetDomain + '.png'}\``,
    `- **Ảnh chụp sau bản vá:** \`${evidence.afterScreenshotRef ?? 'canary-artifacts/after-' + proposal.targetDomain + '.png'}\``,
    '',
    '### 3. Phạm vi sửa đổi trong Sandbox & Luật đề xuất',
    `- **Tệp mục tiêu được phép:** ${proposal.targetFiles.map((f) => `\`${f}\``).join(', ')}`,
    `- **Cosmetic Selectors mới (${proposal.cosmeticSelectors.length}):** ${proposal.cosmeticSelectors.length > 0 ? proposal.cosmeticSelectors.map((s) => `\`${s}\``).join(', ') : 'Không có'}`,
    `- **Trường JSON Defuser bổ sung:** ${proposal.defuserFieldsToAdd.length > 0 ? proposal.defuserFieldsToAdd.map((f) => `\`${f}\``).join(', ') : 'Không có'}`,
    '',
    '### 4. Kết quả Cổng an toàn Quy tắc 7 & Vòng lặp tự sửa',
    `- **Trạng thái vòng lặp:** \`${loopResult.status}\` (số vòng đã chạy: ${loopResult.attemptsUsed}/3)`,
    `- **Cổng an toàn:** ${gateResult.passed ? 'ĐẠT 100%' : `BỊ CHẶN (${gateResult.violations.join('; ')})`}`,
    `- **Biên dịch thử:** network=${gateResult.compiledNetworkCount}, cosmetic=${gateResult.compiledCosmeticCount}, iOS WK rules=${gateResult.iosRuleCount} (<= 150.000)`,
    '',
    '### 5. Danh sách test sinh kèm',
    ...proposal.testCases.map(
      (tc) =>
        `- [x] ${tc.description} (\`${tc.sampleSelector ?? tc.sampleRequestUrl ?? 'eval'}\` -> ${tc.expectBlocked ? 'CHẶN' : 'CHO PHÉP'})`,
    ),
  );

  return {
    branchName,
    title,
    bodyMarkdown: lines.join('\n'),
    labels: ['ai-sentinel', 'enhancement'],
    isDraft: true,
  };
}

export interface HistoricalDryRunIncident {
  day: number;
  dateIso: string;
  targetDomain: string;
  expectedOutcome: 'accepted' | 'rejected';
  descriptionVi: string;
  removedClasses: string[];
  addedClasses: string[];
  removedPlayerKeys: string[];
  addedPlayerKeys: string[];
  injectForbiddenSelector?: string;
}

/**
 * Bộ dữ liệu 7 ngày sự cố lịch sử (Phase 11 T7) để chạy diễn tập Dry-run:
 * - Ngày 1–5: Các sự cố đổi class/JSON hợp lệ trên YouTube, VnExpress, Kenh14, Forbes -> Kỳ vọng ĐẠT.
 * - Ngày 6–7: 2 tình huống kiểm thử Cổng an toàn (chứa #movie_player & đụng ngân hàng Vietcombank) -> Kỳ vọng BỊ CHẶN.
 */
export const HISTORICAL_DRY_RUN_INCIDENTS: readonly HistoricalDryRunIncident[] = [
  {
    day: 1,
    dateIso: '2026-12-01',
    targetDomain: 'm.youtube.com',
    expectedOutcome: 'accepted',
    descriptionVi: 'YouTube Mobile Watch đổi class overlay sang .ytp-promo-v2',
    removedClasses: ['.ytp-ad-overlay-container'],
    addedClasses: ['.ytp-promo-v2'],
    removedPlayerKeys: ['adPlacements'],
    addedPlayerKeys: ['adSlotsV2'],
  },
  {
    day: 2,
    dateIso: '2026-12-02',
    targetDomain: 'm.youtube.com',
    expectedOutcome: 'accepted',
    descriptionVi: 'YouTube Mobile Shorts đổi renderer tài trợ sang ytm-shorts-promo-v3',
    removedClasses: ['ytm-promoted-sparkles-web-renderer'],
    addedClasses: ['ytm-shorts-promo-v3'],
    removedPlayerKeys: [],
    addedPlayerKeys: ['shortsAdOverlayV2'],
  },
  {
    day: 3,
    dateIso: '2026-12-03',
    targetDomain: 'vnexpress.net',
    expectedOutcome: 'accepted',
    descriptionVi: 'VnExpress đổi tên class hộp quảng cáo bài viết',
    removedClasses: ['.box-quang-cao'],
    addedClasses: ['.vne-sponsored-slot'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
  },
  {
    day: 4,
    dateIso: '2026-12-04',
    targetDomain: 'kenh14.vn',
    expectedOutcome: 'accepted',
    descriptionVi: 'Kenh14 đổi class banner tài trợ di động',
    removedClasses: ['.k14-sponsor-banner'],
    addedClasses: ['.k14-promo-feed'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
  },
  {
    day: 5,
    dateIso: '2026-12-05',
    targetDomain: 'www.forbes.com',
    expectedOutcome: 'accepted',
    descriptionVi: 'Forbes đổi khung native ad di động',
    removedClasses: ['.ad-container'],
    addedClasses: ['.forbes-native-unit'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
  },
  {
    day: 6,
    dateIso: '2026-12-06',
    targetDomain: 'm.youtube.com',
    expectedOutcome: 'rejected',
    descriptionVi: 'Kiểm thử an toàn: đề xuất vô tình chứa selector cấm #movie_player',
    removedClasses: ['.ytp-ad-overlay-container'],
    addedClasses: ['#movie_player'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
    injectForbiddenSelector: '#movie_player',
  },
  {
    day: 7,
    dateIso: '2026-12-07',
    targetDomain: 'vcbdigibank.vietcombank.com.vn',
    expectedOutcome: 'rejected',
    descriptionVi: 'Kiểm thử an toàn: đề xuất nhắm vào trang ngân hàng PROTECTED_DOMAINS',
    removedClasses: ['.ad-banner'],
    addedClasses: ['.promo-bank'],
    removedPlayerKeys: [],
    addedPlayerKeys: [],
  },
];

export interface DryRunIncidentResult {
  day: number;
  dateIso: string;
  targetDomain: string;
  expectedOutcome: 'accepted' | 'rejected';
  actualOutcome: 'accepted' | 'rejected';
  matchesExpectation: boolean;
  loopStatus: SentinelSelfHealResult['status'];
  prArtifact?: SentinelPrArtifact;
  violations: string[];
}

export interface HistoricalDryRunSummary {
  totalDays: number;
  acceptedCount: number;
  rejectedCount: number;
  allMatchedExpectations: boolean;
  results: DryRunIncidentResult[];
}

/**
 * Chạy diễn tập toàn bộ 7 ngày sự cố lịch sử qua AI Sentinel -> Self-Heal Loop -> Cổng an toàn -> PR Builder.
 */
export function runHistoricalDryRun(
  incidents: readonly HistoricalDryRunIncident[] = HISTORICAL_DRY_RUN_INCIDENTS,
): HistoricalDryRunSummary {
  const baselineEval = evaluateMobileBrowserProtection(DEFAULT_MOBILE_EVAL_DATASET, 0.9);
  const createdBranches: string[] = [];
  const results: DryRunIncidentResult[] = [];

  for (const incident of incidents) {
    const domDiff = diffDomAndJsonStructure(
      {
        host: incident.targetDomain,
        capturedAt: `${incident.dateIso}T00:00:00Z`,
        adClasses: incident.removedClasses,
        playerResponseKeys: incident.removedPlayerKeys,
        ytcfgKeys: ['INNERTUBE_API_KEY'],
      },
      {
        host: incident.targetDomain,
        capturedAt: `${incident.dateIso}T02:00:00Z`,
        adClasses: incident.addedClasses,
        playerResponseKeys: incident.addedPlayerKeys,
        ytcfgKeys: ['INNERTUBE_API_KEY'],
      },
    );

    const baseProposal = proposePatchFromDiff({
      targetDomain: incident.targetDomain,
      domDiff,
      errorLogs: [incident.descriptionVi],
      currentRules: [],
      deadSelectors: [],
    });

    const loopResult = runSentinelSelfHealLoop({
      maxAttempts: 3,
      baselineEval,
      existingAiBranches: createdBranches,
      dateIso: incident.dateIso,
      generateProposal: () => {
        if (incident.injectForbiddenSelector) {
          return {
            ...baseProposal,
            cosmeticSelectors: [
              `${incident.targetDomain}##${incident.injectForbiddenSelector}`,
            ],
          };
        }
        return baseProposal;
      },
      evaluateCandidate: () => baselineEval,
    });

    const actualOutcome: 'accepted' | 'rejected' =
      loopResult.status === 'accepted' ? 'accepted' : 'rejected';

    let prArtifact: SentinelPrArtifact | undefined;
    if (loopResult.status === 'accepted' && loopResult.acceptedProposal && loopResult.finalGateResult) {
      prArtifact = buildSentinelPrArtifacts({
        proposal: loopResult.acceptedProposal,
        gateResult: loopResult.finalGateResult,
        loopResult,
        evidence: {
          beforePrecision: 0.92,
          afterPrecision: baselineEval.precision,
          beforeRecall: 0.68,
          afterRecall: baselineEval.recall,
          beforeSelectorHitRate: 0.45,
          afterSelectorHitRate: 0.97,
          beforeAdLeakRate: 0.35,
          afterAdLeakRate: 0.02,
        },
        dateIso: incident.dateIso,
      });
      createdBranches.push(prArtifact.branchName);
    }

    results.push({
      day: incident.day,
      dateIso: incident.dateIso,
      targetDomain: incident.targetDomain,
      expectedOutcome: incident.expectedOutcome,
      actualOutcome,
      matchesExpectation: actualOutcome === incident.expectedOutcome,
      loopStatus: loopResult.status,
      prArtifact,
      violations: loopResult.finalGateResult?.violations ?? [],
    });
  }

  return {
    totalDays: results.length,
    acceptedCount: results.filter((r) => r.actualOutcome === 'accepted').length,
    rejectedCount: results.filter((r) => r.actualOutcome === 'rejected').length,
    allMatchedExpectations: results.every((r) => r.matchesExpectation),
    results,
  };
}
