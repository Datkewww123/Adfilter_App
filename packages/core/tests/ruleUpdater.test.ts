import { describe, expect, it } from 'vitest';
import {
  INITIAL_RULES_VERSION,
  type RulePackManifest,
  checkRulePackUpdate,
  computeSha256Hex,
  verifyAndApplyRulePack,
} from '../src/ruleUpdater';

describe('ruleUpdater OTA integrity & rollback', () => {
  const samplePayload = 'doubleclick.net\ntaboola.com\nadmicro.vn\n';
  const validSha256 = computeSha256Hex(samplePayload);

  const validManifest: RulePackManifest = {
    rulesVersion: '2026.12.01-2',
    etag: 'W/"rules-20261201-2"',
    publishedAt: '2026-12-01T10:00:00Z',
    expiresAt: '2026-12-15T10:00:00Z',
    sha256: validSha256,
    signatureEd25519: 'sig_valid_demo_ed25519',
    androidDomainsCount: 3,
    iosRulesCount: 3,
  };

  it('computes standard SHA-256 digest accurately', () => {
    expect(computeSha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('detects new versions, up-to-date ETag, and expired manifests', () => {
    const now = Date.parse('2026-12-01T12:00:00Z');
    expect(
      checkRulePackUpdate(INITIAL_RULES_VERSION, null, validManifest, now).reason,
    ).toBe('NEW_VERSION_AVAILABLE');

    expect(
      checkRulePackUpdate('2026.12.01-2', validManifest.etag, validManifest, now).reason,
    ).toBe('UP_TO_DATE');

    const futureAfterExpiry = Date.parse('2026-12-20T12:00:00Z');
    expect(
      checkRulePackUpdate(INITIAL_RULES_VERSION, null, validManifest, futureAfterExpiry).reason,
    ).toBe('EXPIRED_MANIFEST');
  });

  it('applies verified payload and rolls back on SHA-256 or signature mismatch', () => {
    const ok = verifyAndApplyRulePack(
      samplePayload,
      validManifest,
      INITIAL_RULES_VERSION,
      (_hash, sig) => sig === 'sig_valid_demo_ed25519',
    );
    expect(ok.applied).toBe(true);
    expect(ok.activeVersion).toBe('2026.12.01-2');
    expect(ok.rolledBack).toBe(false);

    const tampered = verifyAndApplyRulePack(
      `${samplePayload}evil.example\n`,
      validManifest,
      INITIAL_RULES_VERSION,
    );
    expect(tampered.applied).toBe(false);
    expect(tampered.activeVersion).toBe(INITIAL_RULES_VERSION);
    expect(tampered.rolledBack).toBe(true);

    const badSig = verifyAndApplyRulePack(
      samplePayload,
      validManifest,
      INITIAL_RULES_VERSION,
      () => false,
    );
    expect(badSig.applied).toBe(false);
    expect(badSig.rolledBack).toBe(true);
  });
});
