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
    betaBadge: string;
    step4Title: string;
    step4Desc: string;
    quickModeHeading: string;
    modeBasicLabel: string;
    modeStrictLabel: string;
    skipHint: string;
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
  home: {
    brandTitle: string;
    statusProtected: string;
    statusStarting: string;
    statusError: string;
    statusDisconnected: string;
    actionTurnOff: string;
    actionTurnOn: string;
    subtitleActive: string;
    subtitleInactive: string;
    statBlocked: string;
    statLoadedRules: string;
    statProtectedDomains: string;
    checkerTitle: string;
    checkerPlaceholder: string;
    checkerButton: string;
    checkerEmptyWarning: string;
    vpnToggleA11yHint: string;
    vpnToggleA11yOn: string;
    vpnToggleA11yOff: string;
  };
  stats: {
    title: string;
    clearButton: string;
    privacyBanner: string;
    summaryTotal: string;
    summaryBlocked: string;
    summaryRate: string;
    topBlockedTitle: string;
    topBlockedEmpty: string;
    countUnit: string;
    recentLogsTitle: string;
    recentLogsEmpty: string;
    badgeBlocked: string;
    badgeAllowed: string;
  };
  browser: {
    title: string;
    subtitle: string;
    urlPlaceholder: string;
    goButton: string;
    badgeProtected: string;
    badgeYoutube: string;
    badgeCosmetic: string;
    metricSelectors: string;
    metricSubRequests: string;
    metricJsonDefuser: string;
    stateOn: string;
    stateOff: string;
    pickerLabel: string;
    pickerHint: string;
    customSectionTitle: string;
    customRuleHint: string;
    customPlaceholder: string;
    saveRuleButton: string;
    customEmpty: string;
    removeButton: string;
    feedbackTitle: string;
    feedbackConsentLabel: string;
    feedbackConsentHint: string;
    reportMissedAdButton: string;
    reportBrokenPageButton: string;
    feedbackConsentRequired: string;
    feedbackDuplicate: string;
    feedbackInvalidUrl: string;
    feedbackAcceptedPrefix: string;
    feedbackAcceptedSuffix: string;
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
    betaBadge: 'BETA KÍN · 100% CỤC BỘ',
    step4Title: '🔋 Mẹo giữ Khiên ổn định 24/7 (Samsung / Xiaomi / Oppo)',
    step4Desc:
      'Tắt tối ưu pin cho AdFilter hoặc bật Always-on VPN để hệ điều hành không tắt Khiên DNS khi chạy nền.',
    quickModeHeading: 'Chọn mức bảo vệ khởi đầu',
    modeBasicLabel: 'Cơ bản (Khuyên dùng)',
    modeStrictLabel: 'Nghiêm ngặt (+Tracker)',
    skipHint: 'Bạn có thể thay đổi toàn bộ thiết lập này bất cứ lúc nào trong tab Cài đặt.',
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
  home: {
    brandTitle: 'AdFilter Shield',
    statusProtected: 'ĐANG BẢO VỆ TOÀN HỆ THỐNG',
    statusStarting: 'ĐANG KHỞI ĐỘNG KHIÊN...',
    statusError: 'LỖI KẾT NỐI VPN',
    statusDisconnected: 'ĐANG TẮT KHIÊN BẢO VỆ',
    actionTurnOff: 'CHẠM ĐỂ TẮT',
    actionTurnOn: 'BẬT KHIÊN DNS',
    subtitleActive: 'Đang lọc tên miền quảng cáo cục bộ trên thiết bị (0 thu thập dữ liệu)',
    subtitleInactive: 'Bật khiên để chặn tên miền quảng cáo & theo dõi trên toàn bộ ứng dụng',
    statBlocked: 'Đã chặn QC',
    statLoadedRules: 'Miền chặn nạp',
    statProtectedDomains: 'Miền bảo vệ cứng',
    checkerTitle: 'Kiểm tra nhanh tên miền (@adfilter/core)',
    checkerPlaceholder: 'Nhập tên miền (vd: taboola.com)',
    checkerButton: 'Kiểm tra',
    checkerEmptyWarning: 'Vui lòng nhập tên miền hợp lệ trước khi kiểm tra.',
    vpnToggleA11yHint: 'Nhấn đúp để bật hoặc tắt Khiên VPN DNS cục bộ',
    vpnToggleA11yOn: 'Tắt Khiên VPN DNS',
    vpnToggleA11yOff: 'Bật Khiên VPN DNS',
  },
  stats: {
    title: 'Nhật ký & Thống kê DNS',
    clearButton: 'Xóa nhật ký',
    privacyBanner:
      '🔒 100% thống kê xử lý trong bộ nhớ cục bộ của máy (Ring Buffer), không gửi đi bất kỳ đâu.',
    summaryTotal: 'Tổng truy vấn',
    summaryBlocked: 'Đã chặn QC',
    summaryRate: 'Tỷ lệ chặn',
    topBlockedTitle: 'Top tên miền quảng cáo bị chặn',
    topBlockedEmpty: 'Chưa có tên miền quảng cáo nào bị chặn trong phiên này.',
    countUnit: 'lần',
    recentLogsTitle: 'Dòng thời gian truy vấn gần nhất',
    recentLogsEmpty: 'Chưa có bản ghi truy vấn DNS nào.',
    badgeBlocked: 'ĐÃ CHẶN',
    badgeAllowed: 'CHO PHÉP',
  },
  browser: {
    title: 'Trình duyệt Bảo vệ (WebView Engine)',
    subtitle: 'Tích hợp Cosmetic CSS Filtering, YouTube Ad Defuser & Element Picker cảm ứng',
    urlPlaceholder: 'Nhập địa chỉ web (vd: m.youtube.com)',
    goButton: 'Mở',
    badgeProtected: 'NGÂN HÀNG / SSO (0 CAN THIỆP)',
    badgeYoutube: 'YOUTUBE DEFUSER + COSMETIC',
    badgeCosmetic: 'COSMETIC + INTERCEPTOR',
    metricSelectors: 'Selector ẩn QC',
    metricSubRequests: 'Sub-request chặn',
    metricJsonDefuser: 'Gỡ JSON Player',
    stateOn: 'BẬT',
    stateOff: 'TẮT',
    pickerLabel: 'Chế độ chạm chọn phần tử (Element Picker)',
    pickerHint: 'Chạm trực tiếp vào khung quảng cáo trên trang để ẩn vĩnh viễn',
    customSectionTitle: 'Luật ẩn phần tử tùy chỉnh',
    customRuleHint: 'Khóa an toàn Quy tắc 7: Tự động từ chối #movie_player, video, body, html',
    customPlaceholder: 'Nhập CSS selector (vd: .floating-promo-box)',
    saveRuleButton: 'Lưu luật',
    customEmpty: 'Chưa có selector tùy chỉnh nào do người dùng tạo.',
    removeButton: 'Gỡ',
    feedbackTitle: 'Báo quảng cáo lọt / Trang lỗi',
    feedbackConsentLabel: 'Đồng ý gửi URL đã cắt query/token',
    feedbackConsentHint: 'Chỉ gửi khi bạn chủ động bật cho lần báo cáo này (Per-report Opt-in)',
    reportMissedAdButton: 'Báo QC lọt',
    reportBrokenPageButton: 'Báo trang lỗi',
    feedbackConsentRequired: 'Vui lòng bật đồng ý gửi URL ẩn danh trước khi báo cáo.',
    feedbackDuplicate: 'Trang này đã có báo cáo đang chờ duyệt.',
    feedbackInvalidUrl: 'URL chưa hợp lệ để gửi báo cáo.',
    feedbackAcceptedPrefix: 'Đã gửi báo cáo',
    feedbackAcceptedSuffix: 'vào hàng đợi duyệt.',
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
    betaBadge: 'CLOSED BETA · 100% ON-DEVICE',
    step4Title: '🔋 Keep Shield Running 24/7 (Samsung / Xiaomi / Oppo)',
    step4Desc:
      'Disable battery restrictions for AdFilter or enable Always-on VPN so your OS does not kill the DNS shield in the background.',
    quickModeHeading: 'Choose your starting protection level',
    modeBasicLabel: 'Basic (Recommended)',
    modeStrictLabel: 'Strict (+Trackers)',
    skipHint: 'You can change all of these settings anytime in the Settings tab.',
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
  home: {
    brandTitle: 'AdFilter Shield',
    statusProtected: 'SHIELD ACTIVE (SYSTEM-WIDE)',
    statusStarting: 'STARTING SHIELD...',
    statusError: 'VPN CONNECTION ERROR',
    statusDisconnected: 'SHIELD DISCONNECTED',
    actionTurnOff: 'TAP TO STOP',
    actionTurnOn: 'ENABLE DNS SHIELD',
    subtitleActive: 'Filtering ad domains locally on-device (zero data collection)',
    subtitleInactive: 'Turn on the shield to block ad & tracker domains system-wide',
    statBlocked: 'Ads Blocked',
    statLoadedRules: 'Loaded Rules',
    statProtectedDomains: 'Protected Domains',
    checkerTitle: 'Quick Domain Check (@adfilter/core)',
    checkerPlaceholder: 'Enter domain (e.g. taboola.com)',
    checkerButton: 'Check',
    checkerEmptyWarning: 'Please enter a valid domain before checking.',
    vpnToggleA11yHint: 'Double-tap to toggle the local DNS VPN shield',
    vpnToggleA11yOn: 'Turn off DNS VPN shield',
    vpnToggleA11yOff: 'Turn on DNS VPN shield',
  },
  stats: {
    title: 'DNS Log & Statistics',
    clearButton: 'Clear log',
    privacyBanner:
      '🔒 100% of statistics stay in on-device memory (Ring Buffer) and are never uploaded.',
    summaryTotal: 'Total queries',
    summaryBlocked: 'Blocked ads',
    summaryRate: 'Block rate',
    topBlockedTitle: 'Top blocked ad domains',
    topBlockedEmpty: 'No ad domains have been blocked in this session yet.',
    countUnit: 'hits',
    recentLogsTitle: 'Recent query timeline',
    recentLogsEmpty: 'No DNS query records yet.',
    badgeBlocked: 'BLOCKED',
    badgeAllowed: 'ALLOWED',
  },
  browser: {
    title: 'Protected Browser (WebView Engine)',
    subtitle: 'Cosmetic CSS Filtering, YouTube Ad Defuser & touch Element Picker',
    urlPlaceholder: 'Enter URL (e.g. m.youtube.com)',
    goButton: 'Open',
    badgeProtected: 'BANKING / SSO (NO INTERVENTION)',
    badgeYoutube: 'YOUTUBE DEFUSER + COSMETIC',
    badgeCosmetic: 'COSMETIC + INTERCEPTOR',
    metricSelectors: 'Cosmetic selectors',
    metricSubRequests: 'Blocked sub-reqs',
    metricJsonDefuser: 'JSON Player Defuser',
    stateOn: 'ON',
    stateOff: 'OFF',
    pickerLabel: 'Touch Element Picker mode',
    pickerHint: 'Tap directly on an ad frame to hide it permanently',
    customSectionTitle: 'Custom cosmetic rules',
    customRuleHint: 'Rule 7 Guard: Automatically rejects #movie_player, video, body, html',
    customPlaceholder: 'Enter CSS selector (e.g. .floating-promo-box)',
    saveRuleButton: 'Save rule',
    customEmpty: 'No custom selectors created yet.',
    removeButton: 'Remove',
    feedbackTitle: 'Report Missed Ad / Broken Page',
    feedbackConsentLabel: 'Consent to send URL with query/token stripped',
    feedbackConsentHint: 'Sent only when you explicitly enable consent for this report',
    reportMissedAdButton: 'Report missed ad',
    reportBrokenPageButton: 'Report broken page',
    feedbackConsentRequired: 'Please enable anonymous URL consent before submitting a report.',
    feedbackDuplicate: 'This page already has a pending report.',
    feedbackInvalidUrl: 'URL is not valid for submitting a report.',
    feedbackAcceptedPrefix: 'Submitted report',
    feedbackAcceptedSuffix: 'to the review queue.',
  },
};

export function getStrings(language: AppLanguage): AppStrings {
  return language === 'en' ? EN_STRINGS : VI_STRINGS;
}
