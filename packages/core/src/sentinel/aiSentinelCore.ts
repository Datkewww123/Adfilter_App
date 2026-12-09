import { isSafeCosmeticSelector } from '../cosmeticEngine';
import { isYouTubeHost, normalizeHost } from '../domainMatcher';
import type { StructureDiffReport } from '../watchers/changeDetector';
import type { AggregatedSelectorMetric } from '../watchers/selectorTelemetry';
import { PROTECTED_DOMAINS } from '../whitelist';

export interface SentinelScriptletAdjustment {
  name: string;
  targetKey: string;
  action: 'strip' | 'noop';
}

export interface SentinelGeneratedTestCase {
  description: string;
  sampleSelector?: string;
  sampleRequestUrl?: string;
  expectBlocked: boolean;
}

export interface SentinelPatchProposal {
  schemaVersion: 1;
  targetDomain: string;
  rootCauseVi: string;
  changedDomOrApi: string;
  cosmeticSelectors: string[];
  networkRules: string[];
  scriptletAdjustments: SentinelScriptletAdjustment[];
  defuserFieldsToAdd: string[];
  targetFiles: string[];
  testCases: SentinelGeneratedTestCase[];
  confidence: number;
}

export interface SentinelPromptContext {
  targetDomain: string;
  domDiff: StructureDiffReport;
  errorLogs: readonly string[];
  currentRules: readonly string[];
  deadSelectors: readonly AggregatedSelectorMetric[];
}

export interface SentinelProposalParseResult {
  valid: boolean;
  proposal?: SentinelPatchProposal;
  errors: string[];
}

/**
 * JSON Schema Draft-07 chuẩn cho đầu ra AI Sentinel (Quy tắc 7).
 */
export const SENTINEL_PATCH_JSON_SCHEMA = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'SentinelPatchProposal',
  type: 'object',
  additionalProperties: false,
  required: [
    'schemaVersion',
    'targetDomain',
    'rootCauseVi',
    'changedDomOrApi',
    'cosmeticSelectors',
    'networkRules',
    'scriptletAdjustments',
    'defuserFieldsToAdd',
    'targetFiles',
    'testCases',
    'confidence',
  ],
  properties: {
    schemaVersion: { type: 'integer', const: 1 },
    targetDomain: { type: 'string', minLength: 3 },
    rootCauseVi: { type: 'string', minLength: 15 },
    changedDomOrApi: { type: 'string', minLength: 3 },
    cosmeticSelectors: { type: 'array', items: { type: 'string' } },
    networkRules: { type: 'array', items: { type: 'string' } },
    scriptletAdjustments: {
      type: 'array',
      items: {
        type: 'object',
        required: ['name', 'targetKey', 'action'],
        properties: {
          name: { type: 'string' },
          targetKey: { type: 'string' },
          action: { type: 'string', enum: ['strip', 'noop'] },
        },
      },
    },
    defuserFieldsToAdd: { type: 'array', items: { type: 'string' } },
    targetFiles: { type: 'array', minItems: 1, items: { type: 'string' } },
    testCases: {
      type: 'array',
      minItems: 1,
      items: {
        type: 'object',
        required: ['description', 'expectBlocked'],
        properties: {
          description: { type: 'string' },
          sampleSelector: { type: 'string' },
          sampleRequestUrl: { type: 'string' },
          expectBlocked: { type: 'boolean' },
        },
      },
    },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
  },
} as const;

/**
 * Tạo prompt đầy đủ ngữ cảnh cho AI Sentinel (DOM diff, log lỗi, luật hiện tại, selector chết)
 * kèm ràng buộc cứng từ Quy tắc 7 và danh sách thư mục cho phép.
 */
export function buildSentinelPrompt(context: SentinelPromptContext): string {
  const host = normalizeHost(context.targetDomain);
  const deadList =
    context.deadSelectors.length > 0
      ? context.deadSelectors
          .map(
            (d) =>
              `- ${d.host} (${d.platform}): ${d.selector} [hitRate=${(d.hitRate * 100).toFixed(1)}%]`,
          )
          .join('\n')
      : '- Khong co selector chet nao duoc ghi nhan.';

  const rulesPreview =
    context.currentRules.length > 0
      ? context.currentRules.slice(0, 30).join('\n')
      : '(chua co luat cu the)';

  const logsPreview =
    context.errorLogs.length > 0
      ? context.errorLogs.slice(0, 20).join('\n')
      : '(khong co log loi bo sung)';

  return [
    'Ban la AI Sentinel cho du an AdFilter Mobile. Nhiem vu: DE XUAT ban va luat/scriptlet (KHONG tu merge, KHONG sua ngoai sandbox).',
    `Domain muc tieu: ${host}`,
    '',
    '### Ngu canh DOM / JSON Diff',
    context.domDiff.summary,
    `- Class QC bi go: ${context.domDiff.removedAdClasses.join(', ') || 'khong'}`,
    `- Class QC moi xuat hien: ${context.domDiff.addedAdClasses.join(', ') || 'khong'}`,
    `- Khoa ytInitialPlayerResponse bi go: ${context.domDiff.removedPlayerKeys.join(', ') || 'khong'}`,
    `- Khoa ytInitialPlayerResponse moi: ${context.domDiff.addedPlayerKeys.join(', ') || 'khong'}`,
    '',
    '### Selector bi chet (Opt-in Telemetry)',
    deadList,
    '',
    '### Log loi lien quan',
    logsPreview,
    '',
    '### Luat hien tai (trich doan)',
    rulesPreview,
    '',
    '### Rang buoc bat buoc (Quy tac 7)',
    '1. CAM TUYET DOI cac selector trong danh sach cam cung: #movie_player, video, body, html, head, main, #app, #root.',
    '2. Moi cosmetic rule BAT BUOC gan domain cu the (dang `domain##selector`), cam rule chung khong gan domain.',
    `3. CAM dong vao domain ngan hang / thanh toan / SSO (PROTECTED_DOMAINS: ${PROTECTED_DOMAINS.slice(0, 8).join(', ')}...).`,
    '4. Chi duoc phep de xuat sua file trong: packages/core/filters/, packages/core/src/cosmetic/, packages/core/src/stealth/scriptlets/.',
    '5. `rootCauseVi` phai viet bang tieng Viet ro rang nguyen nhan DOM/API nao da thay doi.',
    '6. Chi tra ve DUY NHAT 1 doi tuong JSON hop le tuan thu SENTINEL_PATCH_JSON_SCHEMA.',
  ].join('\n');
}

function unwrapJsonFence(rawText: string): string {
  const trimmed = rawText.trim();
  const fenceMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenceMatch?.[1]?.trim() ?? trimmed;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

/**
 * Phân tích & xác thực chặt chẽ JSON đầu ra của AI Sentinel theo SENTINEL_PATCH_JSON_SCHEMA.
 */
export function parseAndValidateSentinelProposal(
  rawJson: string,
): SentinelProposalParseResult {
  const errors: string[] = [];
  let parsed: unknown;

  try {
    parsed = JSON.parse(unwrapJsonFence(rawJson));
  } catch (err) {
    return {
      valid: false,
      errors: [`JSON khong hop le: ${err instanceof Error ? err.message : String(err)}`],
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, errors: ['Dau ra AI phai la mot JSON object.'] };
  }

  const obj = parsed as Record<string, unknown>;

  if (obj.schemaVersion !== 1) {
    errors.push('Truong `schemaVersion` bat buoc bang 1.');
  }
  if (typeof obj.targetDomain !== 'string' || obj.targetDomain.trim().length < 3) {
    errors.push('Truong `targetDomain` khong hop le.');
  }
  if (typeof obj.rootCauseVi !== 'string' || obj.rootCauseVi.trim().length < 15) {
    errors.push('Truong `rootCauseVi` phai mo ta tieng Viet toi thieu 15 ky tu.');
  }
  if (typeof obj.changedDomOrApi !== 'string' || obj.changedDomOrApi.trim().length < 3) {
    errors.push('Truong `changedDomOrApi` khong hop le.');
  }
  if (!isStringArray(obj.cosmeticSelectors)) {
    errors.push('Truong `cosmeticSelectors` phai la mang chuoi.');
  }
  if (!isStringArray(obj.networkRules)) {
    errors.push('Truong `networkRules` phai la mang chuoi.');
  }
  if (!isStringArray(obj.defuserFieldsToAdd)) {
    errors.push('Truong `defuserFieldsToAdd` phai la mang chuoi.');
  }
  if (!isStringArray(obj.targetFiles) || obj.targetFiles.length === 0) {
    errors.push('Truong `targetFiles` phai co it nhat 1 duong dan file.');
  }

  if (!Array.isArray(obj.scriptletAdjustments)) {
    errors.push('Truong `scriptletAdjustments` phai la mang.');
  } else {
    for (const item of obj.scriptletAdjustments) {
      if (!item || typeof item !== 'object') {
        errors.push('Phan tu `scriptletAdjustments` phai la object.');
        continue;
      }
      const adj = item as Record<string, unknown>;
      if (
        typeof adj.name !== 'string' ||
        typeof adj.targetKey !== 'string' ||
        (adj.action !== 'strip' && adj.action !== 'noop')
      ) {
        errors.push('Phan tu `scriptletAdjustments` thieu name/targetKey/action hop le.');
      }
    }
  }

  if (!Array.isArray(obj.testCases) || obj.testCases.length === 0) {
    errors.push('Truong `testCases` bat buoc co it nhat 1 test di kem.');
  } else {
    for (const tc of obj.testCases) {
      if (!tc || typeof tc !== 'object') {
        errors.push('Phan tu `testCases` phai la object.');
        continue;
      }
      const c = tc as Record<string, unknown>;
      if (typeof c.description !== 'string' || typeof c.expectBlocked !== 'boolean') {
        errors.push('Moi testCase bat buoc co `description` (string) va `expectBlocked` (boolean).');
      }
    }
  }

  if (
    typeof obj.confidence !== 'number' ||
    !Number.isFinite(obj.confidence) ||
    obj.confidence < 0 ||
    obj.confidence > 1
  ) {
    errors.push('Truong `confidence` phai nam trong khoang [0, 1].');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    proposal: obj as unknown as SentinelPatchProposal,
    errors: [],
  };
}

/**
 * Bộ đề xuất bản vá tất định từ ngữ cảnh DOM/JSON Diff (dùng cho dry-run CI và fallback).
 */
export function proposePatchFromDiff(context: SentinelPromptContext): SentinelPatchProposal {
  const host = normalizeHost(context.targetDomain);
  const cosmeticSelectors: string[] = [];
  const defuserFieldsToAdd: string[] = [];
  const scriptletAdjustments: SentinelScriptletAdjustment[] = [];
  const testCases: SentinelGeneratedTestCase[] = [];

  for (const cls of context.domDiff.addedAdClasses) {
    const cleanCls = cls.trim();
    if (!cleanCls || !isSafeCosmeticSelector(cleanCls)) continue;
    cosmeticSelectors.push(`${host}##${cleanCls}`);
    testCases.push({
      description: `An quang cao moi ${cleanCls} tren ${host}`,
      sampleSelector: cleanCls,
      expectBlocked: true,
    });
  }

  for (const key of context.domDiff.addedPlayerKeys) {
    const cleanKey = key.trim();
    if (!cleanKey) continue;
    defuserFieldsToAdd.push(cleanKey);
    scriptletAdjustments.push({
      name: isYouTubeHost(host) ? 'youtube-player-json-strip' : 'generic-json-strip',
      targetKey: cleanKey,
      action: 'strip',
    });
    testCases.push({
      description: `Go truong quang cao JSON moi "${cleanKey}" tren ${host}`,
      sampleSelector: cleanKey,
      expectBlocked: true,
    });
  }

  if (testCases.length === 0) {
    testCases.push({
      description: `Kiem tra khong gay hoi quy chan QC tren ${host}`,
      sampleSelector: '.ad-banner',
      expectBlocked: true,
    });
  }

  const isVnHost = host.endsWith('.vn');
  const targetFiles = [
    isVnHost ? 'packages/core/filters/vietnam-ads.txt' : 'packages/core/filters/global-ads.txt',
  ];
  if (scriptletAdjustments.length > 0) {
    targetFiles.push('packages/core/src/stealth/scriptlets/youtube-defuser.ts');
  }

  const changedParts: string[] = [];
  if (context.domDiff.removedAdClasses.length > 0 || context.domDiff.addedAdClasses.length > 0) {
    changedParts.push(
      `DOM class (${context.domDiff.removedAdClasses.join(', ') || 'cu'} -> ${context.domDiff.addedAdClasses.join(', ') || 'moi'})`,
    );
  }
  if (
    context.domDiff.removedPlayerKeys.length > 0 ||
    context.domDiff.addedPlayerKeys.length > 0
  ) {
    changedParts.push(
      `Player JSON (${context.domDiff.removedPlayerKeys.join(', ') || 'cu'} -> ${context.domDiff.addedPlayerKeys.join(', ') || 'moi'})`,
    );
  }

  const changedDomOrApi =
    changedParts.join('; ') || `Cap nhat selector cho ${host}`;

  const rootCauseVi = `Trang ${host} da thay doi cau truc (${changedDomOrApi}), khien luat cu bi suy giam ty le khop. De xuat bo sung selector gan domain va cap nhat scriptlet go truong JSON tuong ung.`;

  return {
    schemaVersion: 1,
    targetDomain: host,
    rootCauseVi,
    changedDomOrApi,
    cosmeticSelectors,
    networkRules: [],
    scriptletAdjustments,
    defuserFieldsToAdd,
    targetFiles,
    testCases,
    confidence: 0.92,
  };
}
