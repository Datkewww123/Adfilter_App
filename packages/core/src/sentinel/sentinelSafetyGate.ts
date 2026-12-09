import { buildAndroidBlocklist, extractPureDomain } from '../compile/android';
import { WK_MAX_RULES, buildIosRules } from '../compile/ios';
import { FORBIDDEN_COSMETIC_SELECTORS, isSafeCosmeticSelector } from '../cosmeticEngine';
import { isYouTubeHost, normalizeHost } from '../domainMatcher';
import type { MobileEvalReport } from '../mobileBrowserEval';
import { parseFilterLines } from '../ruleParser';
import { isProtectedHost } from '../whitelist';
import type { SentinelPatchProposal } from './aiSentinelCore';
import { canCreatePrForDomain, validateSentinelTargetFiles } from './sentinelSandbox';

export interface SentinelSafetyGateInput {
  proposal: SentinelPatchProposal;
  baselineEval: MobileEvalReport;
  candidateEval: MobileEvalReport;
  existingAiBranches?: readonly string[];
  dateIso?: string;
}

export interface SentinelSafetyGateResult {
  passed: boolean;
  violations: string[];
  compiledNetworkCount: number;
  compiledCosmeticCount: number;
  iosRuleCount: number;
  evalDelta: {
    precisionDelta: number;
    recallDelta: number;
  };
}

function extractDomainFromNetworkRule(rule: string): string | null {
  const pure = extractPureDomain(rule.split('$')[0] ?? rule);
  if (pure) return pure;
  const match = /(?:^|\|\||:\/\/)([a-z0-9.-]+\.[a-z]{2,})(?:[\^/$]|$)/i.exec(rule);
  return match?.[1] ? normalizeHost(match[1]) : null;
}

function isPureYouTubeScopedCosmetic(rawDomains: string): boolean {
  const listed = rawDomains
    .split(',')
    .map((d) => normalizeHost(d.replace(/^~/, '')))
    .filter(Boolean);
  return listed.length > 0 && listed.every((d) => isYouTubeHost(d));
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * Cổng an toàn Quy tắc 7 cho AI Sentinel:
 * 1. Kiểm tra sandbox thư mục được phép.
 * 2. Chặn tuyệt đối denylist cứng (#movie_player, video, body, html, rule chung không gắn domain, PROTECTED_DOMAINS).
 * 3. Biên dịch thử (parseFilterLines + Android blocklist + iOS WKContentRuleList <= 150.000).
 * 4. Kiểm tra precision/recall >= 0.90, falsePositives === 0, và không tụt dưới baseline.
 * 5. Bắt buộc có testCases và giải thích nguyên nhân tiếng Việt rõ ràng.
 * 6. Giới hạn tối đa 1 PR AI mỗi domain/ngày.
 */
export function evaluateSentinelSafetyGate(
  input: SentinelSafetyGateInput,
): SentinelSafetyGateResult {
  const { proposal, baselineEval, candidateEval } = input;
  const dateIso = input.dateIso ?? new Date().toISOString().slice(0, 10);
  const existingBranches = input.existingAiBranches ?? [];
  const violations: string[] = [];

  // 1. Sandbox đường dẫn
  const pathCheck = validateSentinelTargetFiles(proposal.targetFiles);
  if (!pathCheck.valid) {
    if (pathCheck.rejectedFiles.length === 0) {
      violations.push('Danh sach `targetFiles` khong duoc rong.');
    } else {
      violations.push(
        `Duong dan ngoai sandbox cho phep (Quy tac 7): ${pathCheck.rejectedFiles.join(', ')}`,
      );
    }
  }

  // 2. Bảo vệ domain ngân hàng / thanh toán / SSO
  const cleanTargetDomain = normalizeHost(proposal.targetDomain);
  if (!cleanTargetDomain || !cleanTargetDomain.includes('.')) {
    violations.push('`targetDomain` khong hop le.');
  } else if (isProtectedHost(cleanTargetDomain)) {
    violations.push(
      `Cam tuyet doi AI de xuat luat len PROTECTED_DOMAINS: ${cleanTargetDomain}`,
    );
  }

  // Kiểm tra từng cosmetic rule: bắt buộc gắn domain + qua denylist
  const nonYouTubeCosmetic: string[] = [];
  let validYouTubeCosmeticCount = 0;

  for (const rawRule of proposal.cosmeticSelectors) {
    const trimmed = rawRule.trim();
    const cosIdx = trimmed.indexOf('##');
    if (cosIdx <= 0) {
      violations.push(
        `Cam cosmetic rule chung khong gan domain (Quy tac 7): "${trimmed}"`,
      );
      continue;
    }

    const rawDomains = trimmed.slice(0, cosIdx).trim();
    const css = trimmed.slice(cosIdx + 2).trim();
    const domainList = rawDomains
      .split(',')
      .map((d) => normalizeHost(d.replace(/^~/, '')))
      .filter(Boolean);

    if (domainList.length === 0) {
      violations.push(`Thieu domain trong cosmetic rule: "${trimmed}"`);
      continue;
    }

    const protectedDom = domainList.find((d) => isProtectedHost(d));
    if (protectedDom) {
      violations.push(
        `Cam cosmetic rule cham vao PROTECTED_DOMAINS (${protectedDom}): "${trimmed}"`,
      );
      continue;
    }

    if (
      !css ||
      FORBIDDEN_COSMETIC_SELECTORS.has(css.toLowerCase()) ||
      !isSafeCosmeticSelector(css)
    ) {
      violations.push(
        `Selector nam trong danh sach cam cung hoac khong an toan: "${trimmed}"`,
      );
      continue;
    }

    if (isPureYouTubeScopedCosmetic(rawDomains)) {
      validYouTubeCosmeticCount += 1;
    } else {
      nonYouTubeCosmetic.push(trimmed);
    }
  }

  // Kiểm tra network rules
  for (const rawNet of proposal.networkRules) {
    const net = rawNet.trim();
    if (!net) continue;
    if (net === '*' || net === '||*' || net === '||^' || net === '.*') {
      violations.push(`Cam network wildcard tran nguy hiem: "${net}"`);
      continue;
    }
    const netHost = extractDomainFromNetworkRule(net);
    if (netHost && isProtectedHost(netHost)) {
      violations.push(`Cam network rule nham vao PROTECTED_DOMAINS: "${net}"`);
    }
  }

  // 3. Biên dịch thử (parseFilterLines + Android + iOS <= 150k)
  const parsed = parseFilterLines([...proposal.networkRules, ...nonYouTubeCosmetic]);
  if (parsed.skipped > 0) {
    violations.push(
      `Co ${parsed.skipped} luat khong bien dich duoc qua parseFilterLines.`,
    );
  }
  buildAndroidBlocklist(parsed.network);
  const iosRules = buildIosRules(parsed);
  if (iosRules.length > WK_MAX_RULES) {
    violations.push(
      `So luong luat iOS (${iosRules.length}) vuot gioi han ${WK_MAX_RULES}.`,
    );
  }

  // 4. Đánh giá Eval & so sánh Baseline (Quy tắc 7)
  if (candidateEval.falsePositives > 0) {
    violations.push(
      `Phat hien ${candidateEval.falsePositives} false-positive trong danh gia eval.`,
    );
  }
  if (candidateEval.precision < 0.9 || candidateEval.recall < 0.9) {
    violations.push(
      `Diem eval chua dat nguong toi thieu >= 0.90 (precision=${candidateEval.precision}, recall=${candidateEval.recall}).`,
    );
  }
  if (
    candidateEval.precision < baselineEval.precision ||
    candidateEval.recall < baselineEval.recall
  ) {
    violations.push(
      `Eval bi tut so voi baseline (baseline=${baselineEval.precision}/${baselineEval.recall}, candidate=${candidateEval.precision}/${candidateEval.recall}).`,
    );
  }

  // 5. Yêu cầu test đi kèm + mô tả tiếng Việt nguyên nhân
  if (!proposal.testCases || proposal.testCases.length === 0) {
    violations.push('Thieu testCase kiem dinh di kem ban va (Quy tac 7).');
  }
  if (!proposal.rootCauseVi || proposal.rootCauseVi.trim().length < 15) {
    violations.push('Thieu mo ta tieng Viet `rootCauseVi` ro nguyen nhan DOM/API.');
  }
  if (!proposal.changedDomOrApi || proposal.changedDomOrApi.trim().length < 3) {
    violations.push('Thieu thong tin `changedDomOrApi` da thay doi.');
  }

  // 6. Giới hạn tối đa 1 PR AI mỗi domain/ngày
  const rateLimit = canCreatePrForDomain(cleanTargetDomain, dateIso, existingBranches);
  if (!rateLimit.allowed && rateLimit.reason) {
    violations.push(rateLimit.reason);
  }

  return {
    passed: violations.length === 0,
    violations,
    compiledNetworkCount: parsed.network.length,
    compiledCosmeticCount: parsed.cosmetic.length + validYouTubeCosmeticCount,
    iosRuleCount: iosRules.length,
    evalDelta: {
      precisionDelta: round3(candidateEval.precision - baselineEval.precision),
      recallDelta: round3(candidateEval.recall - baselineEval.recall),
    },
  };
}
