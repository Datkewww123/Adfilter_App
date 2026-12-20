import { OpsMetricsRegistry, type OpsMetricsSnapshot } from '../aiOps/opsMetrics';
import {
  type BetaTriageSummary,
  classifyBetaFeedback,
  summarizeBetaTriage,
} from './betaFeedbackTriage';
import {
  type BetaTesterRecord,
  type ClosedBetaReadinessReport,
  evaluateClosedBetaReadiness,
} from './closedBetaGate';

export interface ClosedBetaHealthReport {
  passed: boolean;
  readiness: ClosedBetaReadinessReport;
  triage: BetaTriageSummary;
  aiOpsSnapshot: OpsMetricsSnapshot;
  prometheusMetricsLines: number;
}

const DEFAULT_ANDROID_MODELS = [
  'Galaxy S24',
  'Galaxy A55',
  'Xiaomi 14',
  'Oppo Reno 12',
  'Pixel 9',
] as const;

const DEFAULT_IOS_MODELS = [
  'iPhone 12',
  'iPhone 14',
  'iPhone 15 Pro',
  'iPhone 16 Pro',
] as const;

/**
 * Mô phỏng theo dõi Dashboard AI & cổng nghiệm thu Beta kín 14 ngày
 * (14 tester Android Play Closed Testing + 6 tester iOS TestFlight).
 */
export function runClosedBetaHealthCheck(): ClosedBetaHealthReport {
  const testers: BetaTesterRecord[] = [];
  for (let i = 0; i < 14; i += 1) {
    testers.push({
      id: `play-tester-${i + 1}`,
      platform: 'android',
      deviceModel: DEFAULT_ANDROID_MODELS[i % DEFAULT_ANDROID_MODELS.length]!,
      optedInDays: 14 + (i % 3),
      activeInLast7Days: true,
      feedbackSubmitted: i < 4,
    });
  }
  for (let i = 0; i < 6; i += 1) {
    testers.push({
      id: `tf-tester-${i + 1}`,
      platform: 'ios',
      deviceModel: DEFAULT_IOS_MODELS[i % DEFAULT_IOS_MODELS.length]!,
      optedInDays: 10 + (i % 4),
      activeInLast7Days: true,
      feedbackSubmitted: i < 2,
    });
  }

  const tickets = [
    classifyBetaFeedback({
      id: 'BETA-101',
      platform: 'android',
      deviceModel: 'Galaxy S24',
      summary: 'Kiem tra chan nham trang dang nhap ngan hang sau OTA',
      rawUrl: 'https://vcbdigibank.vietcombank.com.vn/login?session=998877',
      resolved: true,
    }),
    classifyBetaFeedback({
      id: 'BETA-102',
      platform: 'android',
      deviceModel: 'Xiaomi 14',
      summary: 'HyperOS tu dong tat nen VPN khi chua bat Autostart',
      resolved: true,
    }),
    classifyBetaFeedback({
      id: 'BETA-103',
      platform: 'ios',
      deviceModel: 'iPhone 15 Pro',
      summary: 'Thu khoi phuc mua goi StoreKit 2 Sandbox khi cai lai app',
      resolved: true,
    }),
    classifyBetaFeedback({
      id: 'BETA-104',
      platform: 'android',
      deviceModel: 'Pixel 9',
      summary: 'Phat hien quang cao lot tren YouTube Shorts moi',
      rawUrl: 'https://m.youtube.com/shorts/abc123456?feature=share',
      resolved: true,
    }),
    classifyBetaFeedback({
      id: 'BETA-105',
      platform: 'android',
      deviceModel: 'Oppo Reno 12',
      summary: 'De xuat them meo giu pin nen o man hinh Onboarding',
      resolved: true,
    }),
    classifyBetaFeedback({
      id: 'BETA-106',
      platform: 'ios',
      deviceModel: 'iPhone 14',
      summary: 'Them chon che do bao ve khoi dau ngay tai Onboarding',
      resolved: true,
    }),
  ];

  const triage = summarizeBetaTriage(tickets);
  const opsRegistry = new OpsMetricsRegistry();
  opsRegistry.updateRuleHealth(0.985, 33);
  opsRegistry.recordAiPrOutcome('approved');
  opsRegistry.recordAiPrOutcome('approved');
  opsRegistry.recordAiPrOutcome('approved');
  opsRegistry.recordAiPrOutcome('approved');
  opsRegistry.updateAiSpendUsd(0.18);
  opsRegistry.updateActiveKillSwitches(0);
  opsRegistry.updateBenchmarkAccuracy(1.0);

  const aiOpsSnapshot = opsRegistry.getSnapshot();
  const promText = opsRegistry.renderPrometheusMetrics();
  const readiness = evaluateClosedBetaReadiness({
    testers,
    crashFreeRatePercent: 99.85,
    openBlockerCount: triage.openP0Blockers + triage.openP1Majors,
    aiRuleHealthScore: aiOpsSnapshot.ruleHealthScore,
  });

  return {
    passed: readiness.readyForProductionAccess && triage.blockerGateClear,
    readiness,
    triage,
    aiOpsSnapshot,
    prometheusMetricsLines: promText.split('\n').length,
  };
}
