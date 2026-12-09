import { describe, expect, it } from 'vitest';
import {
  buildSentinelBranchName,
  canCreatePrForDomain,
  isAllowedSentinelPath,
  validateSentinelTargetFiles,
} from '../src/index';

describe('AI Sentinel Path Sandbox, Branch Naming & Rate Limit', () => {
  it('allows only whitelisted filter/cosmetic/scriptlet paths and blocks traversal or sensitive files', () => {
    expect(isAllowedSentinelPath('packages/core/filters/global-ads.txt')).toBe(true);
    expect(isAllowedSentinelPath('packages/core/src/cosmetic/vnexpress.ts')).toBe(true);
    expect(isAllowedSentinelPath('packages/core/src/stealth/scriptlets/youtube-defuser.ts')).toBe(
      true,
    );
    expect(isAllowedSentinelPath('filters/vietnam-ads.txt')).toBe(true);

    expect(isAllowedSentinelPath('packages/core/filters/../src/whitelist.ts')).toBe(false);
    expect(isAllowedSentinelPath('/etc/passwd')).toBe(false);
    expect(isAllowedSentinelPath('C:\\Windows\\System32\\drivers\\etc\\hosts')).toBe(false);
    expect(isAllowedSentinelPath('.github/workflows/verify.yml')).toBe(false);
    expect(isAllowedSentinelPath('apps/mobile/src/vpn/vpnBridge.ts')).toBe(false);
    expect(isAllowedSentinelPath('rule.md')).toBe(false);
    expect(isAllowedSentinelPath('packages/core/filters/')).toBe(false);

    const check = validateSentinelTargetFiles([
      'packages/core/filters/global-ads.txt',
      '.github/workflows/canary-watchers.yml',
    ]);
    expect(check.valid).toBe(false);
    expect(check.rejectedFiles).toEqual(['.github/workflows/canary-watchers.yml']);
    expect(validateSentinelTargetFiles([]).valid).toBe(false);
  });

  it('generates standard ai/<domain>-<date> branch names and enforces 1 PR per domain per day', () => {
    const branch = buildSentinelBranchName('https://m.youtube.com', '2026-12-09T10:00:00Z');
    expect(branch).toBe('ai/m-youtube-com-2026-12-09');

    const firstTry = canCreatePrForDomain('m.youtube.com', '2026-12-09', [
      'main',
      'ai/vnexpress-net-2026-12-09',
      'ai/m-youtube-com-2026-12-08',
    ]);
    expect(firstTry.allowed).toBe(true);
    expect(firstTry.branchName).toBe('ai/m-youtube-com-2026-12-09');

    const duplicateSameDay = canCreatePrForDomain('m.youtube.com', '2026-12-09', [
      'origin/ai/m-youtube-com-2026-12-09',
    ]);
    expect(duplicateSameDay.allowed).toBe(false);
    expect(duplicateSameDay.reason).toContain('1 PR AI/domain/ngay');
  });
});
