export interface SecretFinding {
  ruleId: string;
  description: string;
  filePath: string;
  line: number;
  redactedPreview: string;
}

export interface SecretScanResult {
  scannedFiles: number;
  findings: SecretFinding[];
  passed: boolean;
}

interface SecretPatternRule {
  id: string;
  description: string;
  regex: RegExp;
}

export const SECRET_PATTERNS: readonly SecretPatternRule[] = [
  {
    id: 'aws-access-key',
    description: 'AWS Access Key ID',
    regex: /AKIA[0-9A-Z]{16}/g,
  },
  {
    id: 'github-pat-classic',
    description: 'GitHub Personal Access Token',
    regex: /ghp_[A-Za-z0-9]{36}/g,
  },
  {
    id: 'github-pat-fine-grained',
    description: 'GitHub Fine-Grained Token',
    regex: /github_pat_[A-Za-z0-9_]{22,}/g,
  },
  {
    id: 'google-api-key',
    description: 'Google / Gemini API Key',
    regex: /AIza[0-9A-Za-z\-_]{35}/g,
  },
  {
    id: 'stripe-live-key',
    description: 'Stripe Live Secret Key',
    regex: /sk_live_[0-9a-zA-Z]{24,}/g,
  },
  {
    id: 'slack-token',
    description: 'Slack Bot/User Token',
    regex: /xox[baprs]-[0-9A-Za-z-]{10,}/g,
  },
  {
    id: 'pem-private-key',
    description: 'PEM Private Key Header',
    regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g,
  },
];

const PLACEHOLDER_MARKERS = [
  'EXAMPLE',
  'REPLACE_WITH_',
  'CHANGE_ME_',
  'YOUR_API_KEY',
  'DUMMY',
];

function isPlaceholderMatch(lineText: string, matchText: string): boolean {
  const upperLine = lineText.toUpperCase();
  const upperMatch = matchText.toUpperCase();
  return PLACEHOLDER_MARKERS.some(
    (marker) => upperMatch.includes(marker) || upperLine.includes(marker),
  );
}

function redactSecret(secret: string): string {
  if (secret.length <= 10) {
    return '***REDACTED***';
  }
  return `${secret.slice(0, 4)}...${secret.slice(-4)}`;
}

/**
 * Quét một đoạn văn bản nguồn để phát hiện khóa bí mật / token bị lọt,
 * bỏ qua các mẫu placeholder rõ ràng dùng trong `.env.example` hoặc tài liệu.
 */
export function scanTextForSecrets(text: string, filePath: string): SecretFinding[] {
  const findings: SecretFinding[] = [];
  const lines = text.split(/\r?\n/);

  for (let idx = 0; idx < lines.length; idx += 1) {
    const lineText = lines[idx] ?? '';
    for (const rule of SECRET_PATTERNS) {
      const regex = new RegExp(rule.regex.source, rule.regex.flags);
      let match: RegExpExecArray | null;
      while ((match = regex.exec(lineText)) !== null) {
        const matchedValue = match[0] ?? '';
        if (!matchedValue || isPlaceholderMatch(lineText, matchedValue)) {
          continue;
        }
        findings.push({
          ruleId: rule.id,
          description: rule.description,
          filePath,
          line: idx + 1,
          redactedPreview: redactSecret(matchedValue),
        });
      }
    }
  }

  return findings;
}

/**
 * Quét danh sách nhiều tệp dự án và trả về tổng kết rà soát secret.
 */
export function scanFilesForSecrets(
  files: readonly { path: string; content: string }[],
): SecretScanResult {
  const findings: SecretFinding[] = [];
  for (const file of files) {
    findings.push(...scanTextForSecrets(file.content, file.path));
  }
  return {
    scannedFiles: files.length,
    findings,
    passed: findings.length === 0,
  };
}
