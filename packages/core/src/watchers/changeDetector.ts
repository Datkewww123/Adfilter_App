import { AD_PAGE_FIELDS, AD_PLAYER_FIELDS } from '../adFields';
import { normalizeHost } from '../domainMatcher';

export type BrowserReleaseChannel =
  | 'chrome_beta'
  | 'chrome_canary'
  | 'android_webview_beta'
  | 'ios_safari_beta';

export type ReleaseImpactLevel = 'none' | 'low' | 'medium' | 'high';

export interface ReleaseNoteSignal {
  channel: BrowserReleaseChannel;
  version: string;
  publishedAt: string;
  summary: string;
  riskKeywordsMatched: string[];
  impactLevel: ReleaseImpactLevel;
}

const RELEASE_RISK_KEYWORDS: readonly string[] = [
  'declarativeNetRequest',
  'WebView',
  'ContentBlocker',
  'ytInitialPlayerResponse',
  'ytcfg',
  'ServiceWorker',
  'User-Agent',
  'TrustedTypes',
  'ShadowDOM',
  'CSP',
  'ad_break',
];

const CRITICAL_RELEASE_KEYWORDS = new Set<string>([
  'declarativeNetRequest',
  'ContentBlocker',
  'ytInitialPlayerResponse',
  'WebView',
]);

/**
 * Phân tích ghi chú phát hành (Chrome Beta/Canary, Android WebView Beta, iOS Safari Beta)
 * để nhận diện sớm các thay đổi có nguy cơ ảnh hưởng đến cơ chế chặn quảng cáo.
 */
export function analyzeBrowserReleaseNote(
  channel: BrowserReleaseChannel,
  version: string,
  publishedAt: string,
  rawNotes: string,
): ReleaseNoteSignal {
  const normalizedNotes = rawNotes.toLowerCase();
  const matched: string[] = [];

  for (const keyword of RELEASE_RISK_KEYWORDS) {
    if (normalizedNotes.includes(keyword.toLowerCase())) {
      matched.push(keyword);
    }
  }

  let impactLevel: ReleaseImpactLevel = 'none';
  if (matched.length >= 3 || matched.some((kw) => CRITICAL_RELEASE_KEYWORDS.has(kw))) {
    impactLevel = 'high';
  } else if (matched.length === 2) {
    impactLevel = 'medium';
  } else if (matched.length === 1) {
    impactLevel = 'low';
  }

  const trimmed = rawNotes.trim();
  const summary =
    matched.length > 0
      ? `[${channel} ${version}] Phát hiện ${matched.length} từ khóa rủi ro (${matched.join(', ')}): ${trimmed.slice(0, 160)}`
      : `[${channel} ${version}] Không phát hiện từ khóa rủi ro ảnh hưởng chặn quảng cáo.`;

  return {
    channel,
    version,
    publishedAt,
    summary,
    riskKeywordsMatched: matched,
    impactLevel,
  };
}

export interface DomAndJsonSnapshot {
  host: string;
  capturedAt: string;
  adClasses: readonly string[];
  playerResponseKeys: readonly string[];
  ytcfgKeys: readonly string[];
}

export type StructureDiffSeverity = 'none' | 'warning' | 'critical';

export interface StructureDiffReport {
  host: string;
  baselineCapturedAt: string;
  currentCapturedAt: string;
  removedAdClasses: string[];
  addedAdClasses: string[];
  removedPlayerKeys: string[];
  addedPlayerKeys: string[];
  removedYtcfgKeys: string[];
  addedYtcfgKeys: string[];
  severity: StructureDiffSeverity;
  summary: string;
}

function diffSets(
  baselineItems: readonly string[],
  currentItems: readonly string[],
): { removed: string[]; added: string[] } {
  const baseSet = new Set(baselineItems.map((s) => s.trim()).filter(Boolean));
  const currSet = new Set(currentItems.map((s) => s.trim()).filter(Boolean));

  const removed: string[] = [];
  for (const item of baseSet) {
    if (!currSet.has(item)) {
      removed.push(item);
    }
  }

  const added: string[] = [];
  for (const item of currSet) {
    if (!baseSet.has(item)) {
      added.push(item);
    }
  }

  return { removed, added };
}

const AD_STRUCT_FIELD_SET = new Set<string>([...AD_PLAYER_FIELDS, ...AD_PAGE_FIELDS]);

/**
 * So sánh snapshot cấu trúc DOM (adClasses) và JSON YouTube (`ytInitialPlayerResponse`, `ytcfg`)
 * giữa bản chuẩn (baseline) và bản thu thập mới theo ngày.
 */
export function diffDomAndJsonStructure(
  baseline: DomAndJsonSnapshot,
  current: DomAndJsonSnapshot,
): StructureDiffReport {
  const host = normalizeHost(current.host || baseline.host);
  const classDiff = diffSets(baseline.adClasses, current.adClasses);
  const playerDiff = diffSets(baseline.playerResponseKeys, current.playerResponseKeys);
  const ytcfgDiff = diffSets(baseline.ytcfgKeys, current.ytcfgKeys);

  const lostCriticalPlayerKey = playerDiff.removed.some((key) =>
    AD_STRUCT_FIELD_SET.has(key),
  );

  const baselineClassCount = new Set(baseline.adClasses.map((s) => s.trim()).filter(Boolean)).size;
  const lostClassRatio =
    baselineClassCount > 0 ? classDiff.removed.length / baselineClassCount : 0;
  const criticalClassLoss =
    classDiff.removed.length > 0 &&
    (lostClassRatio >= 0.3 || classDiff.removed.length >= 2);

  const hasAnyDiff =
    classDiff.removed.length > 0 ||
    classDiff.added.length > 0 ||
    playerDiff.removed.length > 0 ||
    playerDiff.added.length > 0 ||
    ytcfgDiff.removed.length > 0 ||
    ytcfgDiff.added.length > 0;

  let severity: StructureDiffSeverity = 'none';
  if (lostCriticalPlayerKey || criticalClassLoss) {
    severity = 'critical';
  } else if (hasAnyDiff) {
    severity = 'warning';
  }

  const parts: string[] = [];
  if (classDiff.removed.length > 0) {
    parts.push(`mất class QC [${classDiff.removed.join(', ')}]`);
  }
  if (classDiff.added.length > 0) {
    parts.push(`thêm class [${classDiff.added.join(', ')}]`);
  }
  if (playerDiff.removed.length > 0) {
    parts.push(`mất khóa Player JSON [${playerDiff.removed.join(', ')}]`);
  }
  if (playerDiff.added.length > 0) {
    parts.push(`thêm khóa Player JSON [${playerDiff.added.join(', ')}]`);
  }
  if (ytcfgDiff.removed.length > 0) {
    parts.push(`mất khóa ytcfg [${ytcfgDiff.removed.join(', ')}]`);
  }
  if (ytcfgDiff.added.length > 0) {
    parts.push(`thêm khóa ytcfg [${ytcfgDiff.added.join(', ')}]`);
  }

  const summary =
    parts.length > 0
      ? `[${host}] Cấu trúc thay đổi (${severity}): ${parts.join('; ')}.`
      : `[${host}] Không phát hiện thay đổi cấu trúc DOM/JSON.`;

  return {
    host,
    baselineCapturedAt: baseline.capturedAt,
    currentCapturedAt: current.capturedAt,
    removedAdClasses: classDiff.removed,
    addedAdClasses: classDiff.added,
    removedPlayerKeys: playerDiff.removed,
    addedPlayerKeys: playerDiff.added,
    removedYtcfgKeys: ytcfgDiff.removed,
    addedYtcfgKeys: ytcfgDiff.added,
    severity,
    summary,
  };
}
