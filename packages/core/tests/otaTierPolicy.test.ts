import { describe, expect, it } from 'vitest';
import { classifyOtaArtifact, validateOtaStoreCompliance } from '../src/index';

describe('OTA 3-Tier Store Compliance Policy (Google Play & Apple 2.5.2)', () => {
  it('allows Ed25519-signed Tier 1 rule packs and sandboxed Tier 2 WebView scripts', () => {
    expect(classifyOtaArtifact('blocker-general.json', 'application/json')).toBe(
      'tier1_rule_pack_json',
    );
    expect(classifyOtaArtifact('mobile-inject.js', 'application/javascript')).toBe(
      'tier2_signed_webview_script',
    );

    const tier1Ok = validateOtaStoreCompliance({
      fileName: 'blocker-vietnam.json',
      mimeType: 'application/json',
      signedEd25519: true,
      sandboxedWebViewOnly: true,
      targetPlatform: 'ios',
    });
    expect(tier1Ok.allowedViaOta).toBe(true);
    expect(tier1Ok.requiredChannel).toBe('OTA');

    const tier2Ok = validateOtaStoreCompliance({
      fileName: 'mobile-inject.js',
      mimeType: 'application/javascript',
      signedEd25519: true,
      sandboxedWebViewOnly: true,
      targetPlatform: 'both',
      containsDynamicEvalOrRemoteLoader: false,
    });
    expect(tier2Ok.allowedViaOta).toBe(true);
    expect(tier2Ok.tier).toBe('tier2_signed_webview_script');
  });

  it('blocks unsigned/unsandboxed/eval Tier 2 scripts and strictly forbids Tier 3 native binaries via OTA', () => {
    const unsignedJs = validateOtaStoreCompliance({
      fileName: 'mobile-inject.js',
      mimeType: 'application/javascript',
      tier: 'tier1_rule_pack_json',
      signedEd25519: false,
      sandboxedWebViewOnly: false,
      targetPlatform: 'android',
      containsDynamicEvalOrRemoteLoader: true,
    });
    expect(unsignedJs.allowedViaOta).toBe(false);
    expect(unsignedJs.tier).toBe('tier2_signed_webview_script');
    expect(unsignedJs.violations).toHaveLength(3);

    for (const nativeFile of ['patch.dex', 'libvpn.so', 'AdFilter.dylib', 'VpnUpdate.swift']) {
      const res = validateOtaStoreCompliance({
        fileName: nativeFile,
        mimeType: 'application/octet-stream',
        signedEd25519: true,
        sandboxedWebViewOnly: false,
        targetPlatform: 'both',
      });
      expect(res.tier).toBe('tier3_native_store_only');
      expect(res.allowedViaOta).toBe(false);
      expect(res.requiredChannel).toBe('APP_STORE_OR_PLAY_STORE');
    }
  });
});
