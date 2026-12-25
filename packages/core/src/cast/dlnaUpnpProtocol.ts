import type { CleanMediaStream } from './mediaStreamExtractor';

export type CastProtocol = 'google_cast' | 'airplay2' | 'dlna';

export interface CastDevice {
  id: string;
  name: string;
  manufacturer: string;
  protocol: CastProtocol;
  host: string;
  port?: number;
  controlUrl?: string;
  supportsHls: boolean;
  supportsSubtitles: boolean;
}

export type DlnaSoapAction =
  | 'SetAVTransportURI'
  | 'Play'
  | 'Pause'
  | 'Stop'
  | 'Seek'
  | 'SetVolume';

export interface ParsedSsdpResponse {
  location: string;
  server: string;
  usn: string;
  st: string;
  host: string;
  isSafeLan: boolean;
}

export const SSDP_MULTICAST_HOST = '239.255.255.250' as const;
export const SSDP_MULTICAST_PORT = 1900;
export const AV_TRANSPORT_SERVICE = 'urn:schemas-upnp-org:service:AVTransport:1' as const;
export const RENDERING_CONTROL_SERVICE =
  'urn:schemas-upnp-org:service:RenderingControl:1' as const;

/**
 * Chỉ chấp nhận địa chỉ IPv4 nội mạng riêng RFC1918 (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16).
 * Từ chối IP công cộng, loopback (127.x), link-local/metadata cloud (169.254.x.x) để chống SSRF (CVE-2025-55971).
 */
export function isPrivateLanIp(rawHost: string): boolean {
  const host = rawHost.trim().replace(/^\[|\]$/g, '');
  const parts = host.split('.');
  if (parts.length !== 4) return false;

  const octets = parts.map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : -1));
  if (octets.some((n) => n < 0 || n > 255)) return false;

  const a = octets[0] ?? -1;
  const b = octets[1] ?? -1;

  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

/**
 * Escape XML chặt chẽ cho mọi giá trị động trong SOAP envelope nhằm chống XML injection / DoS (CVE-2025-55972).
 */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Tạo gói tin SSDP M-SEARCH để phát hiện TV hỗ trợ UPnP/DLNA AVTransport trong cùng mạng Wi-Fi LAN.
 */
export function buildSsdpMSearchPayload(mxSeconds: number = 3): string {
  const mx = Math.max(1, Math.min(5, Math.round(mxSeconds)));
  return [
    'M-SEARCH * HTTP/1.1',
    `HOST: ${SSDP_MULTICAST_HOST}:${SSDP_MULTICAST_PORT}`,
    'MAN: "ssdp:discover"',
    `MX: ${mx}`,
    `ST: ${AV_TRANSPORT_SERVICE}`,
    '',
    '',
  ].join('\r\n');
}

/**
 * Phân tích phản hồi SSDP từ Smart TV và xác thực địa chỉ LOCATION nằm trong mạng LAN an toàn.
 */
export function parseSsdpResponse(rawPacket: string): ParsedSsdpResponse | null {
  const lines = rawPacket.split(/\r?\n/);
  const headers = new Map<string, string>();
  for (const line of lines) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const val = line.slice(idx + 1).trim();
    headers.set(key, val);
  }

  const location = headers.get('location') ?? '';
  if (!location) return null;

  let parsed: URL;
  try {
    parsed = new URL(location);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  return {
    location,
    server: headers.get('server') ?? 'Unknown DLNA Device',
    usn: headers.get('usn') ?? location,
    st: headers.get('st') ?? AV_TRANSPORT_SERVICE,
    host,
    isSafeLan: isPrivateLanIp(host),
  };
}

function formatSecondsToHms(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function buildDlnaSoapEnvelope(
  action: DlnaSoapAction,
  params: {
    mediaUrl?: string;
    title?: string;
    seekTargetHms?: string;
    seekSeconds?: number;
    volumePercent?: number;
  } = {},
): { soapAction: string; serviceType: string; bodyXml: string } {
  const serviceType =
    action === 'SetVolume' ? RENDERING_CONTROL_SERVICE : AV_TRANSPORT_SERVICE;
  const soapAction = `"${serviceType}#${action}"`;

  let innerBody = '';
  switch (action) {
    case 'SetAVTransportURI': {
      const safeUrl = escapeXml(params.mediaUrl ?? '');
      const safeTitle = escapeXml(params.title ?? 'AdFilter Clean Stream');
      const didlMeta = escapeXml(
        `<DIDL-Lite xmlns="urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/" xmlns:dc="http://purl.org/dc/elements/1.1/">` +
          `<item id="1" parentID="0" restricted="1"><dc:title>${safeTitle}</dc:title></item></DIDL-Lite>`,
      );
      innerBody =
        `<u:SetAVTransportURI xmlns:u="${serviceType}">` +
        `<InstanceID>0</InstanceID>` +
        `<CurrentURI>${safeUrl}</CurrentURI>` +
        `<CurrentURIMetaData>${didlMeta}</CurrentURIMetaData>` +
        `</u:SetAVTransportURI>`;
      break;
    }
    case 'Play':
      innerBody =
        `<u:Play xmlns:u="${serviceType}"><InstanceID>0</InstanceID><Speed>1</Speed></u:Play>`;
      break;
    case 'Pause':
      innerBody = `<u:Pause xmlns:u="${serviceType}"><InstanceID>0</InstanceID></u:Pause>`;
      break;
    case 'Stop':
      innerBody = `<u:Stop xmlns:u="${serviceType}"><InstanceID>0</InstanceID></u:Stop>`;
      break;
    case 'Seek': {
      const target =
        params.seekTargetHms && /^\d{2}:\d{2}:\d{2}$/.test(params.seekTargetHms)
          ? params.seekTargetHms
          : formatSecondsToHms(params.seekSeconds ?? 0);
      innerBody =
        `<u:Seek xmlns:u="${serviceType}">` +
        `<InstanceID>0</InstanceID><Unit>REL_TIME</Unit><Target>${target}</Target>` +
        `</u:Seek>`;
      break;
    }
    case 'SetVolume': {
      const vol = Math.max(0, Math.min(100, Math.round(params.volumePercent ?? 50)));
      innerBody =
        `<u:SetVolume xmlns:u="${serviceType}">` +
        `<InstanceID>0</InstanceID><Channel>Master</Channel><DesiredVolume>${vol}</DesiredVolume>` +
        `</u:SetVolume>`;
      break;
    }
  }

  const bodyXml =
    `<?xml version="1.0" encoding="utf-8"?>` +
    `<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">` +
    `<s:Body>${innerBody}</s:Body></s:Envelope>`;

  return { soapAction, serviceType, bodyXml };
}

/**
 * Kiểm tra tương thích giữa giao thức TV và định dạng luồng phát (cảnh báo khi DLNA TV đời cũ gặp .m3u8).
 */
export function checkProtocolMediaCompatibility(
  device: CastDevice,
  stream: CleanMediaStream,
): { compatible: boolean; warning?: string } {
  if (stream.format === 'hls' && !device.supportsHls) {
    return {
      compatible: false,
      warning:
        'TV DLNA đời cũ này không hỗ trợ trực tiếp định dạng HLS (.m3u8). Hãy ưu tiên luồng MP4 hoặc dùng Google Cast / AirPlay 2.',
    };
  }
  return { compatible: true };
}
