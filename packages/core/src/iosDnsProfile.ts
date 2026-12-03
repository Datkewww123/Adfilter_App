/**
 * Cấu hình DNS-over-HTTPS (DoH) / DNS-over-TLS (DoT) cho nền tảng iOS (`NEDNSSettingsManager`)
 * và trình sinh tệp cấu hình `.mobileconfig` hợp lệ cho Safari/iOS toàn hệ thống.
 * Cam kết Quy tắc 8: Chỉ dùng HTTPS/TLS chuẩn, không MITM, không thu thập dữ liệu duyệt web.
 */

export type IosDnsProviderId = 'adguard_doh' | 'cloudflare_doh' | 'quad9_doh' | 'google_doh';

export interface IosDnsProfileConfig {
  id: IosDnsProviderId;
  label: string;
  description: string;
  dohServerUrl: string;
  dotServerName: string;
  bootstrapIps: readonly string[];
  blocksAdsAtDnsLevel: boolean;
}

export const IOS_DNS_PROFILES: Record<IosDnsProviderId, IosDnsProfileConfig> = {
  adguard_doh: {
    id: 'adguard_doh',
    label: 'AdGuard DNS (DoH Chặn QC)',
    description: 'Chặn tên miền quảng cáo & tracker cho mọi ứng dụng trên iOS qua DoH',
    dohServerUrl: 'https://dns.adguard-dns.com/dns-query',
    dotServerName: 'dns.adguard-dns.com',
    bootstrapIps: ['94.140.14.14', '94.140.15.15'],
    blocksAdsAtDnsLevel: true,
  },
  cloudflare_doh: {
    id: 'cloudflare_doh',
    label: 'Cloudflare 1.1.1.1 (DoH Nhanh)',
    description: 'Phân giải DNS mã hóa tốc độ cao, ưu tiên quyền riêng tư',
    dohServerUrl: 'https://cloudflare-dns.com/dns-query',
    dotServerName: 'one.one.one.one',
    bootstrapIps: ['1.1.1.1', '1.0.0.1'],
    blocksAdsAtDnsLevel: false,
  },
  quad9_doh: {
    id: 'quad9_doh',
    label: 'Quad9 Security (DoH Bảo mật)',
    description: 'Chặn tên miền độc hại, phishing và mã độc qua DoH',
    dohServerUrl: 'https://dns.quad9.net/dns-query',
    dotServerName: 'dns.quad9.net',
    bootstrapIps: ['9.9.9.9', '149.112.112.112'],
    blocksAdsAtDnsLevel: false,
  },
  google_doh: {
    id: 'google_doh',
    label: 'Google Public DNS (DoH)',
    description: 'Độ ổn định toàn cầu cao qua DNS-over-HTTPS',
    dohServerUrl: 'https://dns.google/dns-query',
    dotServerName: 'dns.google',
    bootstrapIps: ['8.8.8.8', '8.8.4.4'],
    blocksAdsAtDnsLevel: false,
  },
};

export function isValidDohUrl(url: string): boolean {
  const trimmed = url.trim();
  return /^https:\/\/[a-z0-9.-]+\/[^\s]*$/i.test(trimmed);
}

/**
 * Sinh nội dung Apple Configuration Profile (`.mobileconfig` XML) cho DNS-over-HTTPS.
 */
export function buildIosDohMobileConfigXml(
  providerId: IosDnsProviderId = 'adguard_doh',
): string {
  const profile = IOS_DNS_PROFILES[providerId];
  const ipsXml = profile.bootstrapIps.map((ip) => `          <string>${ip}</string>`).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>DNSSettings</key>
      <dict>
        <key>DNSProtocol</key>
        <string>HTTPS</string>
        <key>ServerAddresses</key>
        <array>
${ipsXml}
        </array>
        <key>ServerURL</key>
        <string>${profile.dohServerUrl}</string>
      </dict>
      <key>PayloadDescription</key>
      <string>${profile.description}</string>
      <key>PayloadDisplayName</key>
      <string>AdFilter DNS — ${profile.label}</string>
      <key>PayloadIdentifier</key>
      <string>com.adfilter.mobile.dns.${profile.id}</string>
      <key>PayloadType</key>
      <string>com.apple.dnsSettings.managed</string>
      <key>PayloadUUID</key>
      <string>8C4A9D1E-4A2B-4E12-A8F1-ADFILTER0001</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
    </dict>
  </array>
  <key>PayloadDisplayName</key>
  <string>AdFilter Encrypted DNS (${profile.label})</string>
  <key>PayloadIdentifier</key>
  <string>com.adfilter.mobile.profile.${profile.id}</string>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>8C4A9D1E-4A2B-4E12-A8F1-ADFILTER0000</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>`;
}
