import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  type Ed25519VerifyFn,
  RulePackRollbackManager,
  type SignedRulePackEnvelope,
  buildManifestSigningMessage,
  compileCuratedMobileRulePacks,
} from '../src/index';

const nodeEd25519Verifier: Ed25519VerifyFn = (message, signatureBase64, publicKeyPem) =>
  crypto.verify(
    null,
    Buffer.from(message, 'utf8'),
    publicKeyPem,
    Buffer.from(signatureBase64, 'base64'),
  );

function createSignedBundle(rulesVersion: string, lines: string[]) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const bundle = compileCuratedMobileRulePacks(lines, rulesVersion);
  const now = Date.UTC(2026, 11, 10, 0, 0, 0);

  const manifest = {
    rulesVersion,
    etag: `W/"${rulesVersion}"`,
    publishedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 86_400_000).toISOString(),
    sha256: bundle.sha256,
    signatureEd25519: '',
    androidDomainsCount: bundle.androidDomains.length,
    iosRulesCount: bundle.totalIosRules,
  };

  manifest.signatureEd25519 = crypto
    .sign(null, Buffer.from(buildManifestSigningMessage(manifest), 'utf8'), privateKey)
    .toString('base64');

  const envelope: SignedRulePackEnvelope = {
    manifest,
    keyId: 'test-ed25519-key',
    algorithm: 'Ed25519',
    androidBlocklistText: bundle.androidBlocklistText,
    iosPackCounts: bundle.iosPackCounts,
  };

  return { publicKeyPem, bundle, envelope, now };
}

describe('Ed25519 Rule Pack Signing, Verification & Automatic Rollback', () => {
  it('verifies valid Ed25519 signature and compiles Android/iOS packs within 150k limit', () => {
    const manager = new RulePackRollbackManager('2026.12.01-1');
    const { publicKeyPem, bundle, envelope, now } = createSignedBundle('2026.12.10-1', [
      '||doubleclick.net^$third-party',
      '||ads.admicro.vn^$third-party',
      '||telemetry.mixpanel.com^$third-party',
    ]);

    expect(bundle.withinIosLimit).toBe(true);
    const applyRes = manager.applySignedPack(
      envelope,
      bundle.canonicalPayload,
      publicKeyPem,
      nodeEd25519Verifier,
      now,
    );

    expect(applyRes.applied).toBe(true);
    expect(applyRes.rolledBack).toBe(false);
    expect(applyRes.activeVersion).toBe('2026.12.10-1');
  });

  it('rejects tampered payload, forged signature, expired manifest or >150k iOS rules and rolls back automatically', () => {
    const manager = new RulePackRollbackManager('2026.12.01-1');
    const good = createSignedBundle('2026.12.10-1', ['||doubleclick.net^$third-party']);
    manager.applySignedPack(
      good.envelope,
      good.bundle.canonicalPayload,
      good.publicKeyPem,
      nodeEd25519Verifier,
      good.now,
    );

    const next = createSignedBundle('2026.12.10-2', ['||taboola.com^$third-party']);

    // 1. Payload bị sửa đổi -> HASH_MISMATCH + rollback về 2026.12.10-1
    const hashFail = manager.applySignedPack(
      next.envelope,
      next.bundle.canonicalPayload + '\nevil.example.com',
      next.publicKeyPem,
      nodeEd25519Verifier,
      next.now,
    );
    expect(hashFail.applied).toBe(false);
    expect(hashFail.rolledBack).toBe(true);
    expect(hashFail.activeVersion).toBe('2026.12.10-1');
    expect(hashFail.error).toContain('HASH_MISMATCH');

    // 2. Chữ ký giả -> INVALID_SIGNATURE + rollback
    const forgedEnvelope: SignedRulePackEnvelope = {
      ...next.envelope,
      manifest: {
        ...next.envelope.manifest,
        signatureEd25519: Buffer.from('forged-signature').toString('base64'),
      },
    };
    const sigFail = manager.applySignedPack(
      forgedEnvelope,
      next.bundle.canonicalPayload,
      next.publicKeyPem,
      nodeEd25519Verifier,
      next.now,
    );
    expect(sigFail.applied).toBe(false);
    expect(sigFail.rolledBack).toBe(true);
    expect(sigFail.error).toContain('INVALID_SIGNATURE');

    // 3. Hết hạn -> EXPIRED_MANIFEST + rollback
    const expiredFail = manager.applySignedPack(
      next.envelope,
      next.bundle.canonicalPayload,
      next.publicKeyPem,
      nodeEd25519Verifier,
      next.now + 7 * 86_400_000,
    );
    expect(expiredFail.applied).toBe(false);
    expect(expiredFail.error).toContain('EXPIRED_MANIFEST');

    // 4. Vượt quá 150.000 luật iOS -> IOS_LIMIT_EXCEEDED + rollback
    const overLimitEnvelope: SignedRulePackEnvelope = {
      ...next.envelope,
      iosPackCounts: {
        ...next.envelope.iosPackCounts,
        general: 150_001,
      },
    };
    const limitFail = manager.applySignedPack(
      overLimitEnvelope,
      next.bundle.canonicalPayload,
      next.publicKeyPem,
      nodeEd25519Verifier,
      next.now,
    );
    expect(limitFail.applied).toBe(false);
    expect(limitFail.error).toContain('IOS_LIMIT_EXCEEDED');
    expect(manager.getState().activeVersion).toBe('2026.12.10-1');
  });
});
