import { extractPureDomain } from './compile/android';
import { isSafeCosmeticSelector } from './cosmeticEngine';
import { normalizeHost } from './domainMatcher';
import { parseFilterLines } from './ruleParser';
import type { ParseResult } from './types';
import { isProtectedHost } from './whitelist';

const HOSTS_LINE = /^(?:0\.0\.0\.0|127\.0\.0\.1)\s+([a-z0-9.-]+\.[a-z]{2,})(?:\s+#.*)?$/i;
const LOCAL_HOSTS = new Set(['localhost', 'localhost.localdomain', 'broadcasthost']);

function isCommentOrEmpty(line: string): boolean {
  if (!line || line.startsWith('!') || line.startsWith('[')) return true;
  if (line.startsWith('#') && !line.startsWith('##') && !line.startsWith('#@#')) {
    return true;
  }
  return false;
}

/**
 * Chuẩn hóa 1 dòng luật người dùng nhập ở định dạng `/etc/hosts` hoặc cú pháp ABP/uBO.
 * Trả về `null` nếu là chú thích, dòng trống, hoặc cố chặn PROTECTED_DOMAINS / dùng selector cấm.
 */
export function normalizeHostsOrAbpLine(rawLine: string): string | null {
  const line = rawLine.trim();
  if (isCommentOrEmpty(line)) {
    return null;
  }

  // 1. Định dạng Hosts: `0.0.0.0 ad.example.com` hoặc `127.0.0.1 ad.example.com`
  const hostsMatch = HOSTS_LINE.exec(line);
  if (hostsMatch?.[1]) {
    const domain = normalizeHost(hostsMatch[1]);
    if (!domain || LOCAL_HOSTS.has(domain) || isProtectedHost(domain)) {
      return null;
    }
    return `||${domain}^`;
  }

  // 2. Định dạng Cosmetic ABP: `example.com##.ad-box` hoặc `##.ad-box`
  const cosIdx = line.indexOf('##');
  if (cosIdx !== -1) {
    const selector = line.slice(cosIdx + 2).trim();
    const rawDomains = line.slice(0, cosIdx).trim();
    if (!isSafeCosmeticSelector(selector)) {
      return null;
    }
    if (rawDomains) {
      const domains = rawDomains
        .split(',')
        .map((d) => normalizeHost(d))
        .filter(Boolean);
      if (domains.some((d) => isProtectedHost(d))) {
        return null;
      }
    }
    const parsed = parseFilterLines([line]);
    return parsed.cosmetic.length > 0 ? line : null;
  }

  // 3. Định dạng Network ABP: `||domain.com^`, `@@||domain.com^`...
  const parsed = parseFilterLines([line]);
  if (parsed.network.length === 0) {
    return null;
  }
  const first = parsed.network[0];
  if (first && first.action === 'block') {
    const pure = extractPureDomain(first.urlFilter);
    if (pure && isProtectedHost(pure)) {
      return null;
    }
  }
  return line;
}

export interface CustomRulesImportResult {
  rules: string[];
  acceptedCount: number;
  rejectedCount: number;
  parsed: ParseResult;
}

/**
 * Nhập danh sách luật tùy chỉnh (hỗ trợ cả Hosts và ABP), gộp với danh sách hiện có và loại trùng.
 */
export function importCustomRulesText(
  rawText: string,
  existingLines: readonly string[] = [],
): CustomRulesImportResult {
  const merged = new Set<string>(
    existingLines.map((l) => l.trim()).filter(Boolean),
  );

  let acceptedCount = 0;
  let rejectedCount = 0;

  for (const rawLine of rawText.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (isCommentOrEmpty(trimmed)) {
      continue;
    }
    const normalized = normalizeHostsOrAbpLine(trimmed);
    if (!normalized) {
      rejectedCount += 1;
      continue;
    }
    if (!merged.has(normalized)) {
      merged.add(normalized);
    }
    acceptedCount += 1;
  }

  const rules = [...merged];
  return {
    rules,
    acceptedCount,
    rejectedCount,
    parsed: parseFilterLines(rules),
  };
}

/**
 * Xuất danh sách luật tùy chỉnh thành văn bản chuẩn để sao lưu hoặc chia sẻ.
 */
export function exportCustomRulesText(
  rules: readonly string[],
  rulesVersion: string = 'custom',
): string {
  const clean = rules.map((r) => r.trim()).filter(Boolean);
  const header = [
    '# AdFilter Custom Rules',
    `# rulesVersion: ${rulesVersion}`,
    `# count: ${clean.length}`,
  ];
  return `${[...header, ...clean].join('\n')}\n`;
}
