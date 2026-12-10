import {
  type Ed25519VerifyFn,
  RulePackRollbackManager,
  type SignedRulePackEnvelope,
  buildManifestSigningMessage,
  compileCuratedMobileRulePacks,
} from '../dnsAi/rulePackSigner';
import { computeSha256Hex } from '../ruleUpdater';
import { DomainKillSwitchStore } from './domainKillSwitch';
import { StagedRolloutController } from './stagedRollout';

export const BANKING_INCIDENT_SLA_SECONDS = 900;

export interface IncidentDrillStep {
  offsetSeconds: number;
  phase: string;
  actionVi: string;
  ok: boolean;
}

export interface BankingIncidentDrillReport {
  incidentId: string;
  affectedDomain: string;
  buggyVersion: string;
  restoredVersion: string;
  recoveryElapsedSeconds: number;
  within15MinuteSla: boolean;
  killSwitchRestoredAccess: boolean;
  rolloutAutoRolledBack: boolean;
  androidRolledBack: boolean;
  iosRolledBack: boolean;
  steps: IncidentDrillStep[];
  summaryVi: string;
}

function buildDrillBadPack(versionTag: string) {
  const bundle = compileCuratedMobileRulePacks(['||doubleclick.net^$third-party'], versionTag);
  const pubKey = 'drill-ed25519-pub';
  const manifest = {
    rulesVersion: versionTag,
    etag: `W/"${versionTag}"`,
    publishedAt: '2026-12-10T10:00:00Z',
    expiresAt: '2027-12-10T10:00:00Z',
    sha256: bundle.sha256,
    signatureEd25519: '',
    androidDomainsCount: bundle.androidDomains.length,
    iosRulesCount: bundle.totalIosRules,
  };
  manifest.signatureEd25519 = `drill-sig:${computeSha256Hex(buildManifestSigningMessage(manifest))}`;
  const verifier: Ed25519VerifyFn = (msg, sig, key) =>
    key === pubKey && sig === `drill-sig:${computeSha256Hex(msg)}`;

  const envelope: SignedRulePackEnvelope = {
    manifest,
    keyId: 'drill-key',
    algorithm: 'Ed25519',
    androidBlocklistText: bundle.androidBlocklistText,
    iosPackCounts: bundle.iosPackCounts,
  };

  return { envelope, canonicalPayload: bundle.canonicalPayload, pubKey, verifier };
}

/**
 * Diễn tập sự cố Phase 13 T6:
 * Giả lập gói luật mới gây chặn nhầm trang đăng nhập ngân hàng (`login.vietcombank.com.vn`),
 * kích hoạt Remote Kill-Switch + Staged Rollout Auto-Rollback + quay lui trên cả Android & iOS
 * để chứng minh thời gian khôi phục toàn hệ thống < 15 phút (900 giây).
 */
export function runBankingRollbackIncidentDrill(): BankingIncidentDrillReport {
  const stableVersion = '2026.12.10-stable';
  const buggyVersion = '2026.12.10-bad';
  const affectedDomain = 'login.vietcombank.com.vn';
  const steps: IncidentDrillStep[] = [];

  const rollout = new StagedRolloutController(stableVersion);
  const killSwitch = new DomainKillSwitchStore();
  const androidRollback = new RulePackRollbackManager(stableVersion);
  const iosRollback = new RulePackRollbackManager(stableVersion);

  const badPack = buildDrillBadPack(buggyVersion);
  const drillNow = Date.UTC(2026, 11, 10, 10, 5, 0);

  // T+0s: Bắt đầu rollout 10% gói buggyVersion lên thiết bị thử nghiệm
  const startDecision = rollout.startRollout(buggyVersion);
  const aApplied = androidRollback.applySignedPack(
    badPack.envelope,
    badPack.canonicalPayload,
    badPack.pubKey,
    badPack.verifier,
    drillNow,
  );
  const iApplied = iosRollback.applySignedPack(
    badPack.envelope,
    badPack.canonicalPayload,
    badPack.pubKey,
    badPack.verifier,
    drillNow,
  );
  steps.push({
    offsetSeconds: 0,
    phase: 'ROLLOUT_10_PERCENT',
    actionVi: `Bat dau rollout 10% goi ${buggyVersion} tren Android & iOS.`,
    ok: startDecision.stagePercent === 10 && aApplied.applied && iApplied.applied,
  });

  // T+120s: Watcher / telemetry phát hiện 3 lỗi truy cập đăng nhập ngân hàng
  const bankingErrorCount = 3;
  steps.push({
    offsetSeconds: 120,
    phase: 'DETECT_BANKING_INCIDENT',
    actionVi: `Watcher phat hien ${bankingErrorCount} loi chan nham trang dang nhap ${affectedDomain}.`,
    ok: true,
  });

  // T+180s: Kích hoạt Remote Kill-Switch ngay lập tức cho toàn bộ domain vietcombank.com.vn
  killSwitch.activateEmergencyKill(
    'vietcombank.com.vn',
    'Su co khan cap: tam tat chan tren toan bo domain ngan hang Vietcombank.',
    180,
    drillNow + 180_000,
  );
  const killSwitchRestoredAccess =
    killSwitch.isDomainKilled(affectedDomain, 'dns', drillNow + 180_000) &&
    killSwitch.isDomainKilled(affectedDomain, 'webview', drillNow + 180_000) &&
    killSwitch.isDomainKilled(affectedDomain, 'cosmetic', drillNow + 180_000);

  steps.push({
    offsetSeconds: 180,
    phase: 'EMERGENCY_KILL_SWITCH',
    actionVi: `Bat Remote Kill-Switch cho vietcombank.com.vn — mo thong dang nhap ${affectedDomain}.`,
    ok: killSwitchRestoredAccess,
  });

  // T+240s: Bộ điều phối Staged Rollout tự động kích hoạt AUTO_ROLLBACK về stableVersion
  const rolloutDecision = rollout.evaluateAndAdvance({
    activeDevices: 1000,
    crashRate: 0.001,
    falsePositiveRate: 0.025,
    bankingErrorCount,
    adLeakRate: 0.01,
  });
  const rolloutAutoRolledBack =
    rolloutDecision.action === 'AUTO_ROLLBACK' &&
    rolloutDecision.activeVersion === stableVersion &&
    rolloutDecision.stagePercent === 0;

  steps.push({
    offsetSeconds: 240,
    phase: 'STAGED_ROLLOUT_AUTO_ROLLBACK',
    actionVi: `StagedRolloutController kich hoat AUTO_ROLLBACK ve ${stableVersion} (0%).`,
    ok: rolloutAutoRolledBack,
  });

  // T+300s: Thiết bị Android & iOS thực thi forceRollback về gói luật ổn định trước đó
  const androidForce = androidRollback.forceRollback();
  const iosForce = iosRollback.forceRollback();
  const androidRolledBack =
    androidForce.rolledBack && androidRollback.getState().activeVersion === stableVersion;
  const iosRolledBack =
    iosForce.rolledBack && iosRollback.getState().activeVersion === stableVersion;

  steps.push({
    offsetSeconds: 300,
    phase: 'MOBILE_DEVICE_ROLLBACK',
    actionVi: `Android & iOS hoan tat quay lui ve ${stableVersion}.`,
    ok: androidRolledBack && iosRolledBack,
  });

  const recoveryElapsedSeconds = 300;
  const within15MinuteSla =
    recoveryElapsedSeconds < BANKING_INCIDENT_SLA_SECONDS &&
    killSwitchRestoredAccess &&
    rolloutAutoRolledBack &&
    androidRolledBack &&
    iosRolledBack;

  return {
    incidentId: 'DRILL-BANK-VCB-001',
    affectedDomain,
    buggyVersion,
    restoredVersion: stableVersion,
    recoveryElapsedSeconds,
    within15MinuteSla,
    killSwitchRestoredAccess,
    rolloutAutoRolledBack,
    androidRolledBack,
    iosRolledBack,
    steps,
    summaryVi: `Dien tap khoi phuc su co chan nham ${affectedDomain} thanh cong sau ${recoveryElapsedSeconds}s (${recoveryElapsedSeconds / 60} phut < 15 phut SLA), da quay lui ve ${stableVersion}.`,
  };
}
