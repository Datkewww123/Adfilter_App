import { normalizeHost } from './domainMatcher';
import type { ProtectionLevel, ThreatCategory } from './protectionModes';
import { INITIAL_RULES_VERSION } from './ruleUpdater';

export type UpstreamDnsProvider = 'cloudflare' | 'google' | 'quad9';

export const UPSTREAM_DNS_SERVERS: Record<
  UpstreamDnsProvider,
  { label: string; primaryIp: string; description: string }
> = {
  cloudflare: {
    label: 'Cloudflare (1.1.1.1)',
    primaryIp: '1.1.1.1',
    description: 'Tốc độ phản hồi nhanh nhất, ưu tiên quyền riêng tư',
  },
  google: {
    label: 'Google Public DNS (8.8.8.8)',
    primaryIp: '8.8.8.8',
    description: 'Độ ổn định toàn cầu cao',
  },
  quad9: {
    label: 'Quad9 Security (9.9.9.9)',
    primaryIp: '9.9.9.9',
    description: 'Tích hợp chặn tên miền độc hại & lừa đảo',
  },
};

export interface ShieldPreferences {
  globalFilterEnabled: boolean;
  vietnamFilterEnabled: boolean;
  autoStartOnBoot: boolean;
  upstreamDns: UpstreamDnsProvider;
  whitelistedDomains: string[];
  whitelistedApps: string[];
  customCosmeticSelectors?: string[];
  language?: 'vi' | 'en';
  telemetryOptIn?: boolean;
  onboardingCompleted?: boolean;
  rulesVersion?: string;
  protectionLevel?: ProtectionLevel;
  customThreatCategories?: ThreatCategory[];
  customFilterLines?: string[];
  launchIntoYoutubeMode?: boolean;
  sponsorBlockEnabled?: boolean;
  backgroundPlayEnabled?: boolean;
}

export const DEFAULT_SHIELD_PREFERENCES: ShieldPreferences = {
  globalFilterEnabled: true,
  vietnamFilterEnabled: true,
  autoStartOnBoot: true,
  upstreamDns: 'cloudflare',
  whitelistedDomains: [],
  whitelistedApps: [],
  customCosmeticSelectors: [],
  language: 'vi',
  telemetryOptIn: false,
  onboardingCompleted: false,
  rulesVersion: INITIAL_RULES_VERSION,
  protectionLevel: 'basic',
  customThreatCategories: ['ads', 'trackers'],
  customFilterLines: [],
  launchIntoYoutubeMode: false,
  sponsorBlockEnabled: false,
  backgroundPlayEnabled: true,
};

export interface DnsLogEntry {
  id: number;
  timestamp: number;
  domain: string;
  blocked: boolean;
}

export interface TopBlockedDomain {
  domain: string;
  count: number;
}

export interface DnsStatsSummary {
  totalQueries: number;
  totalBlocked: number;
  totalAllowed: number;
  blockRatePercent: number;
  topBlocked: TopBlockedDomain[];
  recentLogs: DnsLogEntry[];
}

/**
 * Bộ theo dõi nhật ký và thống kê truy vấn DNS cục bộ bằng Ring Buffer giới hạn bộ nhớ.
 * Cam kết Quy tắc 8: 100% dữ liệu chỉ nằm trong bộ nhớ thiết bị, không bao giờ gửi đi.
 */
export class DnsStatsTracker {
  private readonly maxLogs: number;
  private readonly maxTrackedDomains: number;
  private readonly logs: DnsLogEntry[] = [];
  private readonly blockedCounts = new Map<string, number>();
  private nextId = 1;
  private totalBlocked = 0;
  private totalAllowed = 0;

  constructor(maxLogs: number = 100, maxTrackedDomains: number = 500) {
    this.maxLogs = Math.max(1, maxLogs);
    this.maxTrackedDomains = Math.max(10, maxTrackedDomains);
  }

  record(rawDomain: string, blocked: boolean, timestamp: number = Date.now()): DnsLogEntry {
    const domain = normalizeHost(rawDomain) || 'unknown';
    if (blocked) {
      this.totalBlocked += 1;
      const prev = this.blockedCounts.get(domain);
      if (prev !== undefined) {
        this.blockedCounts.set(domain, prev + 1);
      } else {
        if (this.blockedCounts.size >= this.maxTrackedDomains) {
          let evictKey: string | undefined;
          let minCount = Infinity;
          for (const [key, count] of this.blockedCounts.entries()) {
            if (count < minCount) {
              minCount = count;
              evictKey = key;
            }
          }
          if (evictKey !== undefined) {
            this.blockedCounts.delete(evictKey);
          }
        }
        this.blockedCounts.set(domain, 1);
      }
    } else {
      this.totalAllowed += 1;
    }

    const entry: DnsLogEntry = {
      id: this.nextId++,
      timestamp,
      domain,
      blocked,
    };

    this.logs.unshift(entry);
    if (this.logs.length > this.maxLogs) {
      this.logs.length = this.maxLogs;
    }
    return entry;
  }

  getTopBlocked(limit: number = 10): TopBlockedDomain[] {
    return [...this.blockedCounts.entries()]
      .map(([domain, count]) => ({ domain, count }))
      .sort((a, b) => b.count - a.count || a.domain.localeCompare(b.domain))
      .slice(0, Math.max(0, limit));
  }

  getRecentLogs(): DnsLogEntry[] {
    return [...this.logs];
  }

  getTrackedDomainCount(): number {
    return this.blockedCounts.size;
  }

  getSummary(topLimit: number = 5): DnsStatsSummary {
    const totalQueries = this.totalBlocked + this.totalAllowed;
    const blockRatePercent =
      totalQueries > 0 ? Math.round((this.totalBlocked / totalQueries) * 1000) / 10 : 0;

    return {
      totalQueries,
      totalBlocked: this.totalBlocked,
      totalAllowed: this.totalAllowed,
      blockRatePercent,
      topBlocked: this.getTopBlocked(topLimit),
      recentLogs: this.getRecentLogs(),
    };
  }

  clear(): void {
    this.logs.length = 0;
    this.blockedCounts.clear();
    this.totalBlocked = 0;
    this.totalAllowed = 0;
  }
}
