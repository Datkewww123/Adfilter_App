import { describe, expect, test } from 'vitest';
import {
  runApiOtaPentestSuite,
  scanFilesForSecrets,
  scanTextForSecrets,
} from '../src/index';

describe('Phase 16 Security: Secret Scanner & API/OTA Pentest', () => {
  test('scanFilesForSecrets detects synthetic secrets and ignores EXAMPLE/REPLACE_WITH placeholders', () => {
    const syntheticAws = ['AKIA', '1234567890ABCDEF'].join('');
    const syntheticGh = ['ghp', 'a'.repeat(36)].join('_');
    const syntheticPem = ['-----BEGIN ', 'RSA PRIVATE KEY-----'].join('');
    const placeholderAws = ['AKIA', 'IOSFODNN7EXAMPLE'].join('');

    const cleanPlaceholderScan = scanTextForSecrets(
      `AWS_KEY=${placeholderAws}\nPIN=REPLACE_WITH_PRIMARY_SPKI_SHA256_PIN_BEFORE_RELEASE=`,
      'deploy/.env.example',
    );
    expect(cleanPlaceholderScan).toHaveLength(0);

    const leakedResult = scanFilesForSecrets([
      {
        path: 'src/leaked.ts',
        content: `const a = "${syntheticAws}";\nconst b = "${syntheticGh}";\nconst c = "${syntheticPem}";`,
      },
      {
        path: 'src/clean.ts',
        content: 'export const ok = true;',
      },
    ]);

    expect(leakedResult.passed).toBe(false);
    expect(leakedResult.scannedFiles).toBe(2);
    expect(leakedResult.findings).toHaveLength(3);
    expect(leakedResult.findings.map((f) => f.ruleId)).toEqual([
      'aws-access-key',
      'github-pat-classic',
      'pem-private-key',
    ]);
  });

  test('runApiOtaPentestSuite passes all 12 API/OTA security vectors', () => {
    const report = runApiOtaPentestSuite('2026-12-18T00:00:00.000Z');
    expect(report.total).toBe(12);
    expect(report.passedCount).toBe(12);
    expect(report.passed).toBe(true);
  });
});
