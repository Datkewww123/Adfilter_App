import { describe, expect, it } from 'vitest';
import {
  SENTINEL_PATCH_JSON_SCHEMA,
  buildSentinelPrompt,
  diffDomAndJsonStructure,
  parseAndValidateSentinelProposal,
  proposePatchFromDiff,
} from '../src/index';

describe('aiSentinelCore prompt builder, schema validator & diff proposer', () => {
  const sampleDiff = diffDomAndJsonStructure(
    {
      host: 'm.youtube.com',
      capturedAt: '2026-12-08T00:00:00Z',
      adClasses: ['.ytp-ad-overlay-container', 'ytm-promoted-sparkles-web-renderer'],
      playerResponseKeys: ['adPlacements', 'videoDetails'],
      ytcfgKeys: ['INNERTUBE_API_KEY'],
    },
    {
      host: 'm.youtube.com',
      capturedAt: '2026-12-09T02:00:00Z',
      adClasses: ['.ytp-promo-v2'],
      playerResponseKeys: ['adSlotsV2', 'videoDetails'],
      ytcfgKeys: ['INNERTUBE_API_KEY'],
    },
  );

  it('builds a context-rich Vietnamese/constrained prompt and valid deterministic proposal', () => {
    const context = {
      targetDomain: 'm.youtube.com',
      domDiff: sampleDiff,
      errorLogs: ['Miss selector .ytp-ad-overlay-container on m.youtube.com'],
      currentRules: ['m.youtube.com##ytm-promoted-sparkles-web-renderer'],
      deadSelectors: [
        {
          host: 'm.youtube.com',
          selector: '.ytp-ad-overlay-container',
          platform: 'android' as const,
          hits: 0,
          misses: 6,
          hitRate: 0,
          avgSkipLatencyMs: 620,
        },
      ],
    };

    const prompt = buildSentinelPrompt(context);
    expect(prompt).toContain('m.youtube.com');
    expect(prompt).toContain('#movie_player');
    expect(prompt).toContain('.ytp-promo-v2');
    expect(prompt).toContain('adSlotsV2');
    expect(prompt).toContain('packages/core/filters/');

    expect(SENTINEL_PATCH_JSON_SCHEMA.properties.schemaVersion.const).toBe(1);

    const proposal = proposePatchFromDiff(context);
    expect(proposal.cosmeticSelectors).toContain('m.youtube.com##.ytp-promo-v2');
    expect(proposal.defuserFieldsToAdd).toContain('adSlotsV2');
    expect(proposal.targetFiles).toContain('packages/core/filters/global-ads.txt');
    expect(proposal.targetFiles).toContain('packages/core/src/stealth/scriptlets/youtube-defuser.ts');

    const parsed = parseAndValidateSentinelProposal(
      '```json\n' + JSON.stringify(proposal) + '\n```',
    );
    expect(parsed.valid).toBe(true);
    expect(parsed.proposal?.targetDomain).toBe('m.youtube.com');
  });

  it('rejects malformed JSON or missing required schema fields', () => {
    expect(parseAndValidateSentinelProposal('{invalid').valid).toBe(false);

    const badProposal = parseAndValidateSentinelProposal(
      JSON.stringify({
        schemaVersion: 2,
        targetDomain: 'm.youtube.com',
        rootCauseVi: 'ngan',
        changedDomOrApi: 'x',
        cosmeticSelectors: [],
        networkRules: [],
        scriptletAdjustments: [],
        defuserFieldsToAdd: [],
        targetFiles: [],
        testCases: [],
        confidence: 1.5,
      }),
    );
    expect(badProposal.valid).toBe(false);
    expect(badProposal.errors.length).toBeGreaterThanOrEqual(4);
  });
});
