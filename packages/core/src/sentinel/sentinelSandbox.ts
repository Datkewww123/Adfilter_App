import { normalizeHost } from '../domainMatcher';

export const ALLOWED_SENTINEL_PATH_PREFIXES: readonly string[] = [
  'packages/core/filters/',
  'packages/core/src/cosmetic/',
  'packages/core/src/stealth/scriptlets/',
  'filters/',
  'src/cosmetic/',
  'src/stealth/scriptlets/',
];

const WINDOWS_DRIVE_PATTERN = /^[a-zA-Z]:/;
const CONTROL_CHAR_PATTERN = /[\x00-\x1f\x7f]/;
const DATE_PREFIX_PATTERN = /^\d{4}-\d{2}-\d{2}/;

export function normalizeRepoRelativePath(rawPath: string): string {
  return rawPath.trim().replace(/\\/g, '/').replace(/^\.\//, '');
}

/**
 * Kiểm tra đường dẫn file mà AI Sentinel đề xuất sửa có nằm trong danh sách thư mục
 * được phép (Quy tắc 7 / Phase 11 T3) hay không. Chặn tuyệt đối path traversal & đường dẫn tuyệt đối.
 */
export function isAllowedSentinelPath(rawPath: string): boolean {
  if (!rawPath || CONTROL_CHAR_PATTERN.test(rawPath)) {
    return false;
  }
  const normalized = normalizeRepoRelativePath(rawPath);
  if (
    !normalized ||
    normalized.startsWith('/') ||
    WINDOWS_DRIVE_PATTERN.test(normalized) ||
    normalized.includes('..') ||
    normalized.includes('//') ||
    normalized.endsWith('/')
  ) {
    return false;
  }

  for (const prefix of ALLOWED_SENTINEL_PATH_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      const rest = normalized.slice(prefix.length);
      return rest.length > 0 && !rest.startsWith('/');
    }
  }
  return false;
}

export function validateSentinelTargetFiles(files: readonly string[]): {
  valid: boolean;
  rejectedFiles: string[];
} {
  if (files.length === 0) {
    return { valid: false, rejectedFiles: [] };
  }

  const rejectedFiles: string[] = [];
  for (const file of files) {
    if (!isAllowedSentinelPath(file)) {
      rejectedFiles.push(file);
    }
  }

  return {
    valid: rejectedFiles.length === 0,
    rejectedFiles,
  };
}

/**
 * Tạo tên nhánh chuẩn `ai/<domain>-<YYYY-MM-DD>` cho PR đề xuất của AI Sentinel.
 */
export function buildSentinelBranchName(domain: string, dateIso: string): string {
  const withoutProtocol = domain.trim().replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  const hostOnly = (withoutProtocol.split(/[/?#]/)[0] ?? '').split(':')[0] ?? '';
  const host = normalizeHost(hostOnly) || 'unknown-domain';
  const slug = host
    .replace(/\./g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  const trimmedDate = dateIso.trim();
  const datePart = DATE_PREFIX_PATTERN.test(trimmedDate)
    ? trimmedDate.slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  return `ai/${slug || 'unknown-domain'}-${datePart}`;
}

export interface PrRateLimitCheckResult {
  allowed: boolean;
  branchName: string;
  reason?: string;
}

/**
 * Thực thi giới hạn Quy tắc 7: tối đa 1 PR AI mỗi domain mỗi ngày.
 */
export function canCreatePrForDomain(
  domain: string,
  dateIso: string,
  existingBranches: readonly string[],
): PrRateLimitCheckResult {
  const branchName = buildSentinelBranchName(domain, dateIso);
  const alreadyExists = existingBranches.some((rawBranch) => {
    const clean = rawBranch
      .trim()
      .replace(/^refs\/heads\//i, '')
      .replace(/^origin\//i, '');
    return clean === branchName;
  });

  if (alreadyExists) {
    return {
      allowed: false,
      branchName,
      reason: `Da ton tai PR/nhanh AI "${branchName}" trong cung ngay cho domain nay (gioi han toi da 1 PR AI/domain/ngay theo Quy tac 7).`,
    };
  }

  return { allowed: true, branchName };
}
