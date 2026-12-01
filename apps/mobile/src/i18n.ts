export type AppLanguage = 'vi' | 'en';

export interface AppStrings {
  tabs: {
    shield: string;
    browser: string;
    stats: string;
    settings: string;
  };
  onboarding: {
    title: string;
    subtitle: string;
    step1Title: string;
    step1Desc: string;
    step2Title: string;
    step2Desc: string;
    step3Title: string;
    step3Desc: string;
    telemetryLabel: string;
    telemetryHint: string;
    startButton: string;
  };
  settings: {
    title: string;
    subtitle: string;
    languageSection: string;
    otaSection: string;
    otaCurrentVersion: string;
    otaCheckButton: string;
    otaUpToDate: string;
    otaUpdated: string;
    privacySection: string;
    telemetryLabel: string;
    telemetryHint: string;
    replayOnboarding: string;
  };
}

const VI_STRINGS: AppStrings = {
  tabs: {
    shield: 'Khiên DNS',
    browser: 'Trình Duyệt',
    stats: 'Nhật Ký',
    settings: 'Cài Đặt',
  },
  onboarding: {
    title: 'Chào mừng đến với AdFilter Mobile',
    subtitle: 'Chặn quảng cáo toàn hệ thống, bảo vệ quyền riêng tư 100% cục bộ',
    step1Title: '🛡️ Khiên VPN DNS Cục bộ',
    step1Desc:
      'Lọc tên miền quảng cáo ngay trên máy bằng đường hầm TUN cục bộ, không qua máy chủ trung gian.',
    step2Title: '🌐 Trình duyệt Bảo vệ & YouTube Defuser',
    step2Desc:
      'Ẩn khung quảng cáo CSS, gỡ trường quảng cáo YouTube Mobile và hỗ trợ chọn phần tử cảm ứng.',
    step3Title: '🔒 Cam kết 0 thu thập dữ liệu',
    step3Desc:
      'Không MITM, không giải mã HTTPS, bảo vệ tuyệt đối các trang Ngân hàng / Thanh toán / SSO.',
    telemetryLabel: 'Gửi báo cáo lỗi ẩn danh (Opt-in)',
    telemetryHint: 'Mặc định TẮT. Chỉ gửi mã lỗi kỹ thuật ẩn danh, không kèm URL hay IP.',
    startButton: 'Bắt đầu bảo vệ',
  },
  settings: {
    title: 'Cài đặt & Whitelist',
    subtitle: 'Tùy chỉnh máy chủ DNS, ngôn ngữ, cập nhật luật OTA và danh sách ngoại lệ',
    languageSection: 'Ngôn ngữ giao diện (Language)',
    otaSection: 'Cập nhật gói luật từ xa (OTA Rule Pack)',
    otaCurrentVersion: 'Phiên bản luật hiện tại:',
    otaCheckButton: 'Kiểm tra & Xác minh SHA-256',
    otaUpToDate: 'Bộ luật đã ở phiên bản mới nhất và được xác minh toàn vẹn.',
    otaUpdated: 'Đã cập nhật & xác minh thành công gói luật mới!',
    privacySection: 'Quyền riêng tư & Báo lỗi ẩn danh',
    telemetryLabel: 'Gửi báo cáo sự cố ẩn danh (Opt-in)',
    telemetryHint: 'Tắt mặc định theo PRIVACY.md. Không thu thập lịch sử duyệt web/DNS.',
    replayOnboarding: 'Xem lại hướng dẫn khởi đầu (Onboarding)',
  },
};

const EN_STRINGS: AppStrings = {
  tabs: {
    shield: 'DNS Shield',
    browser: 'Browser',
    stats: 'DNS Log',
    settings: 'Settings',
  },
  onboarding: {
    title: 'Welcome to AdFilter Mobile',
    subtitle: 'System-wide ad blocking with 100% on-device privacy',
    step1Title: '🛡️ Local DNS VPN Shield',
    step1Desc:
      'Blocks ad & tracker domains locally via on-device TUN loopback without remote VPN servers.',
    step2Title: '🌐 Protected Browser & YouTube Defuser',
    step2Desc:
      'Cosmetic CSS filtering, YouTube Mobile ad defuser, and touch Element Picker.',
    step3Title: '🔒 Zero Data Collection Commitment',
    step3Desc:
      'No MITM, no HTTPS decryption, with hard allowlist protection for Banking / Payment / SSO.',
    telemetryLabel: 'Anonymous Crash Reporting (Opt-in)',
    telemetryHint: 'OFF by default. Sends anonymous crash traces only—never URLs or IPs.',
    startButton: 'Start Protecting',
  },
  settings: {
    title: 'Settings & Whitelist',
    subtitle: 'Configure Upstream DNS, language, OTA rule packs, and exceptions',
    languageSection: 'Interface Language',
    otaSection: 'OTA Rule Pack Updates',
    otaCurrentVersion: 'Active rules version:',
    otaCheckButton: 'Check & Verify SHA-256',
    otaUpToDate: 'Your rule pack is up to date and integrity-verified.',
    otaUpdated: 'New rule pack verified and applied safely!',
    privacySection: 'Privacy & Opt-in Diagnostics',
    telemetryLabel: 'Anonymous Crash Reporting (Opt-in)',
    telemetryHint: 'Disabled by default per PRIVACY.md. Never collects browsing/DNS history.',
    replayOnboarding: 'Show Onboarding Guide Again',
  },
};

export function getStrings(language: AppLanguage): AppStrings {
  return language === 'en' ? EN_STRINGS : VI_STRINGS;
}
