import { describe, expect, it } from 'vitest';
import {
  IOS_DNS_PROFILES,
  buildIosDohMobileConfigXml,
  isValidDohUrl,
} from '../src/iosDnsProfile';

describe('iosDnsProfile (NEDNSSettingsManager DoH & .mobileconfig)', () => {
  it('validates all built-in DoH endpoints use strict HTTPS URLs', () => {
    for (const profile of Object.values(IOS_DNS_PROFILES)) {
      expect(isValidDohUrl(profile.dohServerUrl)).toBe(true);
      expect(profile.bootstrapIps.length).toBeGreaterThanOrEqual(2);
    }
    expect(isValidDohUrl('http://insecure.example/dns-query')).toBe(false);
    expect(isValidDohUrl('not-a-url')).toBe(false);
  });

  it('generates valid Apple .mobileconfig XML plist for DoH', () => {
    const xml = buildIosDohMobileConfigXml('adguard_doh');
    expect(xml).toContain('<key>DNSProtocol</key>');
    expect(xml).toContain('<string>HTTPS</string>');
    expect(xml).toContain('https://dns.adguard-dns.com/dns-query');
    expect(xml).toContain('com.apple.dnsSettings.managed');
  });
});
