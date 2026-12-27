import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import {
  TIZEN_ONE_REMOTE_KEYS,
  TvWebAppController,
  WEBOS_MAGIC_REMOTE_KEYS,
  createMagicRemotePointerController,
  exitTizenAppSafely,
  mapTizenKeyToAction,
  mapWebOsKeyToAction,
  registerTizenRemoteKeys,
  triggerWebOsBack,
} from '../src/index';

const testDir = dirname(fileURLToPath(import.meta.url));
const appRoot = join(testDir, '..');

describe('Phase 24 @adfilter/tv-web (Tizen .wgt & webOS .ipk)', () => {
  it('manages Smart DNS 6-char pairing code, TV stats & Custom Cast Receiver cleanly', () => {
    const ctrl = new TvWebAppController('tizen', 'tv-web-test-key');
    const initial = ctrl.getSnapshot();
    expect(initial.pairing.code).toMatch(/^ADF-[A-Z0-9]{3}-[A-Z0-9]{3}$/);
    expect(initial.playbackState).toBe('IDLE');

    ctrl.recordDnsStats(14, 30, 0.42);
    expect(ctrl.getSnapshot().blockedQueries).toBe(14);
    expect(ctrl.getSnapshot().allowedQueries).toBe(30);

    // Từ chối tuyệt đối trang ngân hàng PROTECTED_DOMAINS
    const bankRes = ctrl.receiveCleanCastPayload({
      pageUrl: 'https://vcbdigibank.vietcombank.com.vn/home',
      candidateUrls: ['https://cdn.example.com/clip.mp4'],
      title: 'Bank',
    });
    expect(bankRes.accepted).toBe(false);
    expect(bankRes.reason).toBe('PROTECTED_DOMAIN');

    // Lọc quảng cáo HLS/MP4 trước khi phát trên Custom Cast Receiver
    const okRes = ctrl.receiveCleanCastPayload({
      pageUrl: 'https://m.youtube.com/watch?v=clean200',
      candidateUrls: [
        'https://googleads.g.doubleclick.net/pagead/ad.mp4',
        'https://cdn.example.com/video/master.m3u8',
      ],
      title: 'Video Sạch 2.0',
      seekSec: 10,
    });
    expect(okRes.accepted).toBe(true);
    expect(okRes.strippedAdCount).toBe(1);
    expect(ctrl.getSnapshot().playbackState).toBe('PLAYING');
    expect(ctrl.getSnapshot().positionSec).toBe(10);

    ctrl.handleRemoteAction('FAST_FORWARD');
    expect(ctrl.getSnapshot().positionSec).toBe(25);
    ctrl.handleRemoteAction('PLAY_PAUSE');
    expect(ctrl.getSnapshot().playbackState).toBe('PAUSED');
    // Back khi đang phát -> dừng phát, chưa thoát app
    expect(ctrl.handleRemoteAction('BACK').shouldExitApp).toBe(false);
    expect(ctrl.getSnapshot().playbackState).toBe('IDLE');
    // Back khi đang IDLE -> thoát app
    expect(ctrl.handleRemoteAction('BACK').shouldExitApp).toBe(true);
  });

  it('handles Samsung One Remote (Return 10009, PlayPause 10252) and LG Magic Remote (Back 461, cursorStateChange)', () => {
    const registerKey = vi.fn();
    const exitFn = vi.fn();
    const registered = registerTizenRemoteKeys({
      tvinputdevice: { registerKey },
      application: { getCurrentApplication: () => ({ exit: exitFn }) },
    });
    expect(registered).toContain('MediaPlayPause');
    expect(registerKey).toHaveBeenCalledTimes(5);
    expect(mapTizenKeyToAction(TIZEN_ONE_REMOTE_KEYS.RETURN)).toBe('BACK');
    expect(mapTizenKeyToAction(TIZEN_ONE_REMOTE_KEYS.MEDIA_PLAY_PAUSE)).toBe('PLAY_PAUSE');
    expect(mapTizenKeyToAction(TIZEN_ONE_REMOTE_KEYS.MEDIA_REWIND)).toBe('REWIND');
    expect(exitTizenAppSafely({ application: { getCurrentApplication: () => ({ exit: exitFn }) } })).toBe(true);
    expect(exitFn).toHaveBeenCalledTimes(1);

    const platformBack = vi.fn();
    expect(mapWebOsKeyToAction(WEBOS_MAGIC_REMOTE_KEYS.BACK)).toBe('BACK');
    expect(triggerWebOsBack({ platformBack })).toBe(true);
    expect(platformBack).toHaveBeenCalledTimes(1);

    const pointer = createMagicRemotePointerController();
    expect(pointer.getState().inputMode).toBe('dpad');
    expect(pointer.handleCursorStateChange(true)).toEqual({
      cursorVisible: true,
      inputMode: 'pointer',
    });
    expect(pointer.handleDpadInput()).toEqual({
      cursorVisible: false,
      inputMode: 'dpad',
    });
  });

  it('validates Samsung Tizen config.xml and LG webOS appinfo.json manifests', () => {
    const tizenXml = readFileSync(join(appRoot, 'platforms', 'tizen', 'config.xml'), 'utf8');
    expect(tizenXml).toContain('<tizen:profile name="tv-samsung"/>');
    expect(tizenXml).toContain('hwkey-event="enable"');
    expect(tizenXml).toContain('http://tizen.org/privilege/tv.inputdevice');
    expect(tizenXml).toContain('version="2.0.0"');

    const webosInfo = JSON.parse(
      readFileSync(join(appRoot, 'platforms', 'webos', 'appinfo.json'), 'utf8'),
    ) as Record<string, unknown>;
    expect(webosInfo.id).toBe('com.adfilter.tv');
    expect(webosInfo.version).toBe('2.0.0');
    expect(webosInfo.resolution).toBe('1920x1080');
    expect(webosInfo.disableBackHistoryAPI).toBe(true);
  });
});
