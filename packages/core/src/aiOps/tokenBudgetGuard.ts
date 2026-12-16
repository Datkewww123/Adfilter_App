export type AiModelTier = 'primary_pro' | 'fallback_flash' | 'offline_deterministic';

export interface ModelRateCard {
  inputUsdPer1k: number;
  outputUsdPer1k: number;
}

export const DEFAULT_MODEL_RATES: Record<AiModelTier, ModelRateCard> = {
  primary_pro: { inputUsdPer1k: 0.0025, outputUsdPer1k: 0.01 },
  fallback_flash: { inputUsdPer1k: 0.0003, outputUsdPer1k: 0.0012 },
  offline_deterministic: { inputUsdPer1k: 0, outputUsdPer1k: 0 },
};

export interface DailyTokenBudgetConfig {
  maxDailyUsd: number;
  maxDailyRequests: number;
  warnThresholdRatio: number;
  softFallbackRatio: number;
}

export const DEFAULT_DAILY_TOKEN_BUDGET: DailyTokenBudgetConfig = {
  maxDailyUsd: 5.0,
  maxDailyRequests: 100,
  warnThresholdRatio: 0.7,
  softFallbackRatio: 0.8,
};

export interface ModelRouteDecision {
  model: AiModelTier;
  paidCallAllowed: boolean;
  warningActive: boolean;
  utilizationRatio: number;
  remainingUsd: number;
  reasonVi: string;
}

export interface DailyBudgetReport {
  dateKey: string;
  totalRequests: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalSpentUsd: number;
  remainingUsd: number;
  primaryQuotaExhausted: boolean;
  modelUsageCounts: Record<AiModelTier, number>;
}

interface DayState {
  totalRequests: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalSpentUsd: number;
  primaryQuotaExhausted: boolean;
  modelUsageCounts: Record<AiModelTier, number>;
}

function roundUsd(value: number): number {
  return Math.round(value * 100000) / 100000;
}

function roundRatio(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * Giám sát chi phí Token, Quota & định tuyến Fallback Model theo ngân sách ngày (Phase 14 T4).
 */
export class TokenBudgetTracker {
  private readonly config: DailyTokenBudgetConfig;
  private readonly rates: Record<AiModelTier, ModelRateCard>;
  private readonly days = new Map<string, DayState>();

  constructor(
    config: DailyTokenBudgetConfig = DEFAULT_DAILY_TOKEN_BUDGET,
    rates: Record<AiModelTier, ModelRateCard> = DEFAULT_MODEL_RATES,
  ) {
    this.config = config;
    this.rates = rates;
  }

  private getOrCreateDay(dateKey: string): DayState {
    const cleanKey = dateKey.trim().slice(0, 10) || 'unknown-date';
    let state = this.days.get(cleanKey);
    if (!state) {
      state = {
        totalRequests: 0,
        totalInputTokens: 0,
        totalOutputTokens: 0,
        totalSpentUsd: 0,
        primaryQuotaExhausted: false,
        modelUsageCounts: {
          primary_pro: 0,
          fallback_flash: 0,
          offline_deterministic: 0,
        },
      };
      this.days.set(cleanKey, state);
    }
    return state;
  }

  selectModelForRequest(dateKey: string): ModelRouteDecision {
    const state = this.getOrCreateDay(dateKey);
    const remainingUsd = roundUsd(Math.max(0, this.config.maxDailyUsd - state.totalSpentUsd));
    const spendRatio =
      this.config.maxDailyUsd > 0 ? state.totalSpentUsd / this.config.maxDailyUsd : 1;
    const reqRatio =
      this.config.maxDailyRequests > 0
        ? state.totalRequests / this.config.maxDailyRequests
        : 1;
    const utilizationRatio = roundRatio(Math.max(spendRatio, reqRatio));
    const warningActive = utilizationRatio >= this.config.warnThresholdRatio;

    if (
      state.totalSpentUsd >= this.config.maxDailyUsd ||
      state.totalRequests >= this.config.maxDailyRequests
    ) {
      return {
        model: 'offline_deterministic',
        paidCallAllowed: false,
        warningActive: true,
        utilizationRatio,
        remainingUsd: 0,
        reasonVi:
          'Da cham tran ngan sach ngay — ngat goi model tra phi va chuyen sang bo de xuat offline.',
      };
    }

    if (state.primaryQuotaExhausted || utilizationRatio >= this.config.softFallbackRatio) {
      return {
        model: 'fallback_flash',
        paidCallAllowed: true,
        warningActive: true,
        utilizationRatio,
        remainingUsd,
        reasonVi: state.primaryQuotaExhausted
          ? 'Model chinh het quota/429 — tu dong chuyen sang fallback_flash.'
          : 'Da dung >= 80% ngan sach ngay — chuyen sang fallback_flash tiet kiem chi phi.',
      };
    }

    return {
      model: 'primary_pro',
      paidCallAllowed: true,
      warningActive,
      utilizationRatio,
      remainingUsd,
      reasonVi: 'Ngan sach va quota on dinh — su dung primary_pro.',
    };
  }

  reportPrimaryQuotaError(dateKey: string): void {
    const state = this.getOrCreateDay(dateKey);
    state.primaryQuotaExhausted = true;
  }

  recordUsage(
    dateKey: string,
    model: AiModelTier,
    inputTokens: number,
    outputTokens: number,
  ): DailyBudgetReport {
    const state = this.getOrCreateDay(dateKey);
    const inTok = Math.max(0, Math.round(inputTokens));
    const outTok = Math.max(0, Math.round(outputTokens));
    const rate = this.rates[model];
    const cost =
      (inTok / 1000) * rate.inputUsdPer1k + (outTok / 1000) * rate.outputUsdPer1k;

    state.totalRequests += 1;
    state.totalInputTokens += inTok;
    state.totalOutputTokens += outTok;
    state.totalSpentUsd = roundUsd(state.totalSpentUsd + cost);
    state.modelUsageCounts[model] += 1;

    return this.getDailyReport(dateKey);
  }

  getDailyReport(dateKey: string): DailyBudgetReport {
    const cleanKey = dateKey.trim().slice(0, 10) || 'unknown-date';
    const state = this.getOrCreateDay(cleanKey);
    return {
      dateKey: cleanKey,
      totalRequests: state.totalRequests,
      totalInputTokens: state.totalInputTokens,
      totalOutputTokens: state.totalOutputTokens,
      totalSpentUsd: state.totalSpentUsd,
      remainingUsd: roundUsd(Math.max(0, this.config.maxDailyUsd - state.totalSpentUsd)),
      primaryQuotaExhausted: state.primaryQuotaExhausted,
      modelUsageCounts: { ...state.modelUsageCounts },
    };
  }
}
