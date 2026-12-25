import { describe, expect, test } from 'vitest';
import {
  CastSessionController,
  buildDlnaSoapEnvelope,
  buildSsdpMSearchPayload,
  checkProtocolMediaCompatibility,
  escapeXml,
  extractCleanMediaStreams,
  isPrivateLanIp,
  parseSsdpResponse,
  sanitizeHlsManifest,
} from '../src/index';

describe('Phase 22 Clean Cast / AirPlay 2 / DLNA Core', () => {
  test('sanitizeHlsManifest strips SCTE-35/CUE-OUT blocks and ad domains while keeping main video segments', () => {
    const manifest = [
      '#EXTM3U',
      '#EXT-X-VERSION:3',
      '#EXTINF:6.0,',
      'https://cdn.example.com/main/seg1.ts',
      '#EXT-X-CUE-OUT:30.0',
      '#EXTINF:15.0,',
      'https://dai.google.com/ads/preroll1.ts',
      '#EXT-X-CUE-IN',
      '#EXT-X-DATERANGE:ID="ad1",CLASS="com.apple.hls.interstitial",SCTE35-OUT=0xFC',
      '#EXTINF:6.0,',
      'https://googleads.g.doubleclick.net/video/ad_seg.ts',
      '#EXTINF:6.0,',
      'https://cdn.example.com/main/seg2.ts',
      '#EXT-X-ENDLIST',
    ].join('\n');

    const result = sanitizeHlsManifest(manifest);
    expect(result.strippedAdSegments).toBeGreaterThanOrEqual(3);
    expect(result.cleanedManifest).toContain('https://cdn.example.com/main/seg1.ts');
    expect(result.cleanedManifest).toContain('https://cdn.example.com/main/seg2.ts');
    expect(result.cleanedManifest).not.toContain('doubleclick.net');
    expect(result.cleanedManifest).not.toContain('preroll1.ts');
    expect(result.cleanedManifest).not.toContain('SCTE35-OUT');
  });

  test('extractCleanMediaStreams strips ad URLs and strictly ignores PROTECTED_DOMAINS', () => {
    const bankingStreams = extractCleanMediaStreams(
      'https://vcbdigibank.vietcombank.com.vn/home',
      ['https://cdn.example.com/promo.mp4'],
      'Vietcombank',
    );
    expect(bankingStreams).toEqual([]);

    const streams = extractCleanMediaStreams(
      'https://m.youtube.com/watch?v=demo123',
      [
        'https://googleads.g.doubleclick.net/pagead/ad.mp4',
        'https://rr2---sn-demo.googlevideo.com/videoplayback?ctier=L&mime=video/mp4',
        'https://cdn.example.com/movie/master.m3u8',
        'https://cdn.example.com/movie/ep1.mp4',
        'javascript:alert(1)',
      ],
      'Phim Tập 1',
      ['https://cdn.example.com/sub/vi.vtt'],
    );

    expect(streams).toHaveLength(2);
    expect(streams[0]?.format).toBe('hls');
    expect(streams[0]?.adSegmentsStripped).toBe(2);
    expect(streams[0]?.subtitleUrls).toEqual(['https://cdn.example.com/sub/vi.vtt']);
    expect(streams[1]?.format).toBe('mp4');
  });

  test('dlnaUpnpProtocol enforces RFC1918 LAN-only SSRF guard and XML escapes SOAP payloads', () => {
    expect(isPrivateLanIp('192.168.1.55')).toBe(true);
    expect(isPrivateLanIp('10.0.0.12')).toBe(true);
    expect(isPrivateLanIp('172.16.5.2')).toBe(true);
    expect(isPrivateLanIp('169.254.169.254')).toBe(false);
    expect(isPrivateLanIp('127.0.0.1')).toBe(false);
    expect(isPrivateLanIp('8.8.8.8')).toBe(false);

    expect(escapeXml('<tag attr="1">&\'x\'</tag>')).toBe(
      '&lt;tag attr=&quot;1&quot;&gt;&amp;&apos;x&apos;&lt;/tag&gt;',
    );

    const msearch = buildSsdpMSearchPayload(3);
    expect(msearch).toContain('239.255.255.250:1900');
    expect(msearch).toContain('urn:schemas-upnp-org:service:AVTransport:1');

    const safeSsdp = parseSsdpResponse(
      'HTTP/1.1 200 OK\r\nLOCATION: http://192.168.1.55:7676/desc.xml\r\nSERVER: Samsung-TV\r\nUSN: uuid:1\r\n',
    );
    expect(safeSsdp?.isSafeLan).toBe(true);

    const evilSsdp = parseSsdpResponse(
      'HTTP/1.1 200 OK\r\nLOCATION: http://169.254.169.254/latest/meta-data\r\n',
    );
    expect(evilSsdp?.isSafeLan).toBe(false);

    const soap = buildDlnaSoapEnvelope('SetAVTransportURI', {
      mediaUrl: 'https://cdn.example.com/v.mp4?a=1&b=2',
      title: 'Test <Title>',
    });
    expect(soap.soapAction).toContain('AVTransport:1#SetAVTransportURI');
    expect(soap.bodyXml).toContain('https://cdn.example.com/v.mp4?a=1&amp;b=2');
    expect(soap.bodyXml).not.toContain('<Title>');

    const seekSoap = buildDlnaSoapEnvelope('Seek', { seekSeconds: 3665 });
    expect(seekSoap.bodyXml).toContain('<Target>01:01:05</Target>');

    const compat = checkProtocolMediaCompatibility(
      {
        id: 'dlna-old',
        name: 'Old TV',
        manufacturer: 'LG',
        protocol: 'dlna',
        host: '192.168.1.60',
        supportsHls: false,
        supportsSubtitles: true,
      },
      {
        url: 'https://cdn.example.com/m.m3u8',
        format: 'hls',
        title: 'Demo',
        host: 'cdn.example.com',
        mimeType: 'application/vnd.apple.mpegurl',
        subtitleUrls: [],
        adSegmentsStripped: 0,
        isClean: true,
      },
    );
    expect(compat.compatible).toBe(false);
    expect(compat.warning).toBeDefined();
  });

  test('CastSessionController enforces LAN check for DLNA, controls playback/subtitles, and auto-advances queue', () => {
    const controller = new CastSessionController();

    const rejected = controller.connect({
      id: 'bad-dlna',
      name: 'Public Host',
      manufacturer: 'Unknown',
      protocol: 'dlna',
      host: '203.0.113.10',
      supportsHls: true,
      supportsSubtitles: true,
    });
    expect(rejected.ok).toBe(false);
    expect(rejected.reason).toBe('DLNA_NON_LAN_HOST_REJECTED');

    const ok = controller.connect({
      id: 'chromecast-living',
      name: 'Chromecast Phòng Khách',
      manufacturer: 'Google',
      protocol: 'google_cast',
      host: '192.168.1.40',
      supportsHls: true,
      supportsSubtitles: true,
    });
    expect(ok.ok).toBe(true);

    controller.loadQueue([
      {
        id: 'ep1',
        durationSec: 120,
        stream: {
          url: 'https://cdn.example.com/ep1.m3u8',
          format: 'hls',
          title: 'Tập 1',
          host: 'cdn.example.com',
          mimeType: 'application/vnd.apple.mpegurl',
          subtitleUrls: [],
          adSegmentsStripped: 3,
          isClean: true,
        },
        subtitles: [
          { id: 'vi', label: 'Tiếng Việt', language: 'vi', url: 'https://cdn.example.com/ep1.vi.vtt' },
        ],
      },
      {
        id: 'ep2',
        durationSec: 150,
        stream: {
          url: 'https://cdn.example.com/ep2.m3u8',
          format: 'hls',
          title: 'Tập 2',
          host: 'cdn.example.com',
          mimeType: 'application/vnd.apple.mpegurl',
          subtitleUrls: [],
          adSegmentsStripped: 2,
          isClean: true,
        },
        subtitles: [],
      },
    ]);

    expect(controller.getSnapshot().playbackState).toBe('PLAYING');
    expect(controller.getSnapshot().adSegmentsPrevented).toBe(5);
    controller.seekBy(15);
    expect(controller.getSnapshot().positionSec).toBe(15);
    controller.setVolume(85);
    expect(controller.getSnapshot().volumePercent).toBe(85);
    controller.toggleMute();
    expect(controller.getSnapshot().muted).toBe(true);
    controller.selectSubtitle('vi');
    expect(controller.getSnapshot().activeSubtitleId).toBe('vi');

    const next = controller.onTrackEnded();
    expect(next.currentIndex).toBe(1);
    expect(next.positionSec).toBe(0);
    expect(next.playbackState).toBe('PLAYING');
  });
});
