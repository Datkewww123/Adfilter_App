import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  type SignedRulePackEnvelope,
  auditCandidateRulesAgainstTopSites,
  buildManifestSigningMessage,
  compileCuratedMobileRulePacks,
  curatePublicDnsFeeds,
  verifySignedRulePackEnvelope,
} from '../src/index';

function loadSigningKeyPair(): {
  publicKeyPem: string;
  privateKey: crypto.KeyObject;
  ephemeral: boolean;
} {
  const envPrivatePem = process.env.ADFILTER_ED25519_PRIVATE_KEY_PEM?.trim();
  if (envPrivatePem) {
    const privateKey = crypto.createPrivateKey(envPrivatePem);
    const publicKeyPem = crypto
      .createPublicKey(privateKey)
      .export({ type: 'spki', format: 'pem' })
      .toString();
    return { publicKeyPem, privateKey, ephemeral: false };
  }

  const pair = crypto.generateKeyPairSync('ed25519');
  const publicKeyPem = pair.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  return { publicKeyPem, privateKey: pair.privateKey, ephemeral: true };
}

function main(): void {
  const coreRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  const filtersDir = path.join(coreRoot, 'filters');
  const outDir = path.join(coreRoot, 'dist', 'mobile');
  fs.mkdirSync(outDir, { recursive: true });

  const filterFiles = fs
    .readdirSync(filtersDir)
    .filter((f) => f.endsWith('.txt'))
    .sort();
  const existingLines = filterFiles.flatMap((file) =>
    fs.readFileSync(path.join(filtersDir, file), 'utf8').split(/\r?\n/),
  );

  // 1. Gom & phân loại từ nguồn công khai + filter nội bộ
  const curation = curatePublicDnsFeeds([
    { source: 'easylist', content: existingLines.join('\n') },
    {
      source: 'adguard_dns',
      content: '0.0.0.0 telemetry.example-ads.net\n0.0.0.0 pixel.adtracker.org',
    },
    { source: 'vietnam_abpvn', content: '||ads.admicro.vn^$third-party' },
  ]);

  // 2. Audit chống chặn nhầm trên 1.000 domain thông dụng
  const audit = auditCandidateRulesAgainstTopSites(
    curation.accepted.map((e) => e.domain),
  );
  if (!audit.passed) {
    console.warn(`Detected ${audit.falsePositiveHits.length} false positives — stripped automatically.`);
  }

  const safeAbpLines = [
    ...existingLines,
    ...audit.safeDomains.map((d) => `||${d}^$third-party`),
  ];

  // 3. Biên dịch Android & 4 gói iOS + kiểm tra giới hạn 150.000 luật/blocker
  const now = new Date();
  const expires = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const rulesVersion = `${now.toISOString().slice(0, 10)}-signed`;
  const bundle = compileCuratedMobileRulePacks(safeAbpLines, rulesVersion);

  if (!bundle.withinIosLimit) {
    throw new Error('One or more iOS Content Blocker packs exceeded 150,000 rules.');
  }

  // 4. Ký số Ed25519 thật bằng node:crypto (tuyệt đối không xuất private key)
  const { publicKeyPem, privateKey, ephemeral } = loadSigningKeyPair();
  const manifest = {
    rulesVersion,
    etag: `W/"rules-${rulesVersion}"`,
    publishedAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    sha256: bundle.sha256,
    signatureEd25519: '',
    androidDomainsCount: bundle.androidDomains.length,
    iosRulesCount: bundle.totalIosRules,
  };

  const signingMessage = buildManifestSigningMessage(manifest);
  manifest.signatureEd25519 = crypto
    .sign(null, Buffer.from(signingMessage, 'utf8'), privateKey)
    .toString('base64');

  const envelope: SignedRulePackEnvelope = {
    manifest,
    keyId: ephemeral ? 'ephemeral-ci-dryrun' : 'adfilter-prod-ed25519-v1',
    algorithm: 'Ed25519',
    androidBlocklistText: bundle.androidBlocklistText,
    iosPackCounts: bundle.iosPackCounts,
  };

  const verified = verifySignedRulePackEnvelope(
    envelope,
    bundle.canonicalPayload,
    publicKeyPem,
    (msg, sigBase64, pubPem) =>
      crypto.verify(null, Buffer.from(msg, 'utf8'), pubPem, Buffer.from(sigBase64, 'base64')),
    now.getTime(),
  );

  if (!verified.valid) {
    throw new Error(`Self-verification of signed manifest failed: ${verified.reason}`);
  }

  const signedManifestPath = path.join(outDir, 'manifest.signed.json');
  fs.writeFileSync(
    signedManifestPath,
    JSON.stringify(
      {
        publicKeyPem,
        envelope,
        auditSummary: {
          totalSimulatedDomains: audit.totalSimulatedDomains,
          safeDomainsCount: audit.safeDomains.length,
          falsePositiveCount: audit.falsePositiveHits.length,
        },
      },
      null,
      2,
    ),
    'utf8',
  );

  console.log(
    `Signed Rule Pack (Ed25519) -> version=${rulesVersion}, androidDomains=${bundle.androidDomains.length}, iosTotal=${bundle.totalIosRules}, withinLimit=${bundle.withinIosLimit}, top1000AuditPassed=${audit.passed}, verified=${verified.valid}`,
  );
}

main();
