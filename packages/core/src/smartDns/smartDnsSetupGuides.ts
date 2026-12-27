export type SmartDnsGuideCategory = 'tv' | 'router';

export interface SmartDnsEndpoints {
  primaryIpv4: string;
  secondaryIpv4: string;
  dohUrl: string;
  dotHost: string;
  udpPort: number;
  dotPort: number;
}

export const SMART_DNS_ENDPOINTS: SmartDnsEndpoints = {
  primaryIpv4: '103.170.122.10',
  secondaryIpv4: '103.170.122.11',
  dohUrl: 'https://dns.adfilter.app/dns-query',
  dotHost: 'dns.adfilter.app',
  udpPort: 53,
  dotPort: 853,
};

export interface SmartDnsSetupGuide {
  id: string;
  category: SmartDnsGuideCategory;
  brand: string;
  titleVi: string;
  titleEn: string;
  menuPathVi: string;
  menuPathEn: string;
  stepsVi: readonly string[];
  stepsEn: readonly string[];
  antiBypassTipVi: string;
  antiBypassTipEn: string;
}

/**
 * 9 hướng dẫn cấu hình AdFilter Smart DNS từng bước song ngữ vi/en
 * cho các dòng Smart TV phổ biến và Router Wi-Fi gia đình tại Việt Nam.
 */
export const SMART_DNS_SETUP_GUIDES: readonly SmartDnsSetupGuide[] = [
  {
    id: 'samsung-tizen',
    category: 'tv',
    brand: 'Samsung TV (Tizen)',
    titleVi: 'Samsung Smart TV (Tizen OS)',
    titleEn: 'Samsung Smart TV (Tizen OS)',
    menuPathVi: 'Cài đặt → Chung → Mạng → Trạng thái mạng → Cài đặt IP',
    menuPathEn: 'Settings → General → Network → Network Status → IP Settings',
    stepsVi: [
      'Mở Cài đặt trên Remote Samsung và vào mục Trạng thái mạng.',
      'Chọn Cài đặt IP → Cài đặt DNS → chuyển sang "Nhập thủ công".',
      `Nhập Máy chủ DNS: ${SMART_DNS_ENDPOINTS.primaryIpv4} và bấm OK để lưu.`,
      'Khởi động lại TV để xóa cache quảng cáo Smart Hub cũ.',
    ],
    stepsEn: [
      'Open Settings on your Samsung remote and select Network Status.',
      'Go to IP Settings → DNS Setting → switch to "Enter manually".',
      `Enter DNS Server: ${SMART_DNS_ENDPOINTS.primaryIpv4} and press OK.`,
      'Restart the TV to clear cached Smart Hub ad tiles.',
    ],
    antiBypassTipVi:
      'Lưu ý: Một số TV Samsung vẫn tự gọi 8.8.8.8 cho ứng dụng hệ thống — hãy cấu hình thêm trên Router Wi-Fi nếu còn thấy banner.',
    antiBypassTipEn:
      'Tip: Some Samsung TVs hardcode 8.8.8.8 for system apps — configure Smart DNS on your router for complete coverage.',
  },
  {
    id: 'lg-webos',
    category: 'tv',
    brand: 'LG TV (webOS)',
    titleVi: 'LG Smart TV (webOS)',
    titleEn: 'LG Smart TV (webOS)',
    menuPathVi: 'Cài đặt → Tất cả cài đặt → Mạng → Kết nối Wi-Fi → Cài đặt Wi-Fi nâng cao',
    menuPathEn: 'Settings → All Settings → Network → Wi-Fi Connection → Advanced Wi-Fi Settings',
    stepsVi: [
      'Vào Cài đặt Wi-Fi nâng cao (hoặc Kết nối có dây) → chọn Chỉnh sửa.',
      'Bỏ chọn "Đặt tự động" ở mục DNS Server.',
      `Nhập DNS Server: ${SMART_DNS_ENDPOINTS.primaryIpv4} → bấm Kết nối.`,
      'Tắt nguồn TV khoảng 15 giây rồi bật lại để làm mới LG Home.',
    ],
    stepsEn: [
      'Open Advanced Wi-Fi Settings (or Wired Connection) → select Edit.',
      'Uncheck "Set Automatically" under DNS Server.',
      `Enter DNS Server: ${SMART_DNS_ENDPOINTS.primaryIpv4} and tap Connect.`,
      'Power-cycle the TV for 15 seconds to refresh LG Home.',
    ],
    antiBypassTipVi:
      'Nên tắt thêm mục "Live Plus" trong Cài đặt → Chung → Hệ thống → Cài đặt bổ sung để dừng ACR thu thập thói quen xem.',
    antiBypassTipEn:
      'Also disable "Live Plus" under Settings → General → System → Additional Settings to stop ACR viewing telemetry.',
  },
  {
    id: 'apple-tv',
    category: 'tv',
    brand: 'Apple TV (tvOS)',
    titleVi: 'Apple TV (HD / 4K — tvOS)',
    titleEn: 'Apple TV (HD / 4K — tvOS)',
    menuPathVi: 'Settings → Network → Wi-Fi / Ethernet → Configure DNS',
    menuPathEn: 'Settings → Network → Wi-Fi / Ethernet → Configure DNS',
    stepsVi: [
      'Mở Settings → Network và chọn mạng đang kết nối.',
      'Chọn Configure DNS → chuyển từ Automatic sang Manual.',
      `Nhập địa chỉ ${SMART_DNS_ENDPOINTS.primaryIpv4} và chọn Done.`,
      'Quay lại màn hình chính và xác nhận trạng thái Linked IP trên điện thoại.',
    ],
    stepsEn: [
      'Open Settings → Network and select your active connection.',
      'Select Configure DNS → change from Automatic to Manual.',
      `Enter ${SMART_DNS_ENDPOINTS.primaryIpv4} and press Done.`,
      'Return Home and confirm your Linked IP status on the mobile app.',
    ],
    antiBypassTipVi:
      'tvOS không gán cứng DNS bên thứ ba nên chỉ cần đổi 1 lần trên Apple TV hoặc trực tiếp trên Router.',
    antiBypassTipEn:
      'tvOS honors manual DNS settings consistently across system services and apps.',
  },
  {
    id: 'sony-android-tv',
    category: 'tv',
    brand: 'Sony / Android TV',
    titleVi: 'Sony Bravia / Google TV / Android TV',
    titleEn: 'Sony Bravia / Google TV / Android TV',
    menuPathVi: 'Cài đặt → Mạng & Internet → Tên Wi-Fi → Cài đặt IP → Tĩnh',
    menuPathEn: 'Settings → Network & Internet → Wi-Fi → IP settings → Static',
    stepsVi: [
      'Vào Cài đặt → Mạng & Internet → chọn mạng Wi-Fi đang dùng.',
      'Chọn Cài đặt IP → chuyển sang Tĩnh (Static) và giữ nguyên IP/Gateway hiện tại.',
      `Nhập DNS 1: ${SMART_DNS_ENDPOINTS.primaryIpv4} và DNS 2: ${SMART_DNS_ENDPOINTS.secondaryIpv4}.`,
      'Khuyến nghị kết hợp bật thêm app AdFilter TV (Phase 21) để bảo vệ cả khi ra ngoài.',
    ],
    stepsEn: [
      'Go to Settings → Network & Internet and choose your active Wi-Fi.',
      'Switch IP settings to Static while keeping your current IP and Gateway.',
      `Set DNS 1: ${SMART_DNS_ENDPOINTS.primaryIpv4} and DNS 2: ${SMART_DNS_ENDPOINTS.secondaryIpv4}.`,
      'Optionally pair with the AdFilter Android TV app (Phase 21) for full local filtering.',
    ],
    antiBypassTipVi:
      'Nếu dùng Android TV 11+, bạn có thể đặt Private DNS (DoT) thành dns.adfilter.app để mã hóa toàn bộ truy vấn.',
    antiBypassTipEn:
      'On Android TV 11+, you can also set Private DNS (DoT) to dns.adfilter.app for encrypted queries.',
  },
  {
    id: 'router-tplink',
    category: 'router',
    brand: 'TP-Link',
    titleVi: 'Router TP-Link (Archer / Deco)',
    titleEn: 'TP-Link Router (Archer / Deco)',
    menuPathVi: 'Advanced → Network → DHCP Server (hoặc Deco App → More → Advanced → DHCP)',
    menuPathEn: 'Advanced → Network → DHCP Server (or Deco App → More → Advanced → DHCP)',
    stepsVi: [
      'Đăng nhập trang quản trị Router (thường là 192.168.0.1 hoặc tplinkwifi.net).',
      'Vào Advanced → Network → DHCP Server.',
      `Nhập Primary DNS: ${SMART_DNS_ENDPOINTS.primaryIpv4} và Secondary DNS: ${SMART_DNS_ENDPOINTS.secondaryIpv4}.`,
      'Bấm Save và khởi động lại Router để mọi TV trong nhà tự nhận DNS mới.',
    ],
    stepsEn: [
      'Sign in to your router admin portal (typically 192.168.0.1 or tplinkwifi.net).',
      'Navigate to Advanced → Network → DHCP Server.',
      `Set Primary DNS: ${SMART_DNS_ENDPOINTS.primaryIpv4} and Secondary DNS: ${SMART_DNS_ENDPOINTS.secondaryIpv4}.`,
      'Save and reboot the router so all household TVs pick up the new DNS.',
    ],
    antiBypassTipVi:
      'Mẹo: Trên dòng Archer hỗ trợ Firewall/NAT, tạo quy tắc chặn hoặc chuyển hướng cổng UDP/TCP 53 đi thẳng ra 8.8.8.8.',
    antiBypassTipEn:
      'Tip: On routers with Firewall rules, redirect outbound port 53 to your Smart DNS to catch hardcoded TV queries.',
  },
  {
    id: 'router-asus',
    category: 'router',
    brand: 'Asus',
    titleVi: 'Router Asus (AsusWRT / Merlin)',
    titleEn: 'Asus Router (AsusWRT / Merlin)',
    menuPathVi: 'WAN → Internet Connection → WAN DNS Setting (hoặc DoT Profile)',
    menuPathEn: 'WAN → Internet Connection → WAN DNS Setting (or DoT Profile)',
    stepsVi: [
      'Mở 192.168.50.1 hoặc router.asus.com và đăng nhập quản trị.',
      'Vào WAN → Internet Connection → tắt "Connect to DNS Server automatically".',
      `Nhập DNS Server 1: ${SMART_DNS_ENDPOINTS.primaryIpv4}, DNS Server 2: ${SMART_DNS_ENDPOINTS.secondaryIpv4}.`,
      `Hoặc bật DNS-over-TLS (DoT) với host ${SMART_DNS_ENDPOINTS.dotHost} (cổng ${SMART_DNS_ENDPOINTS.dotPort}) rồi bấm Apply.`,
    ],
    stepsEn: [
      'Open 192.168.50.1 or router.asus.com and sign in.',
      'Go to WAN → Internet Connection and disable automatic DNS.',
      `Enter DNS Server 1: ${SMART_DNS_ENDPOINTS.primaryIpv4}, DNS Server 2: ${SMART_DNS_ENDPOINTS.secondaryIpv4}.`,
      `Or enable DNS-over-TLS (DoT) with ${SMART_DNS_ENDPOINTS.dotHost} (port ${SMART_DNS_ENDPOINTS.dotPort}) and click Apply.`,
    ],
    antiBypassTipVi:
      'AsusWRT có sẵn mục "DNS Director" — bật chế độ Router để ép toàn bộ TV gán cứng 8.8.8.8 phải đi qua AdFilter Smart DNS.',
    antiBypassTipEn:
      'Use Asus "DNS Director" in Router mode to automatically force hardcoded TV DNS queries through AdFilter.',
  },
  {
    id: 'router-viettel',
    category: 'router',
    brand: 'Viettel',
    titleVi: 'Modem / Router Viettel (ZTE / Huawei)',
    titleEn: 'Viettel Modem / Router (ZTE / Huawei)',
    menuPathVi: 'Local Network → LAN → DHCP Server → DNS Server',
    menuPathEn: 'Local Network → LAN → DHCP Server → DNS Server',
    stepsVi: [
      'Truy cập địa chỉ quản trị modem (in ở mặt sau, thường là 192.168.1.1).',
      'Vào mục Local Network → LAN → DHCP Server.',
      `Điền Primary DNS: ${SMART_DNS_ENDPOINTS.primaryIpv4} và Secondary DNS: ${SMART_DNS_ENDPOINTS.secondaryIpv4}.`,
      'Bấm Apply/Lưu, sau đó ngắt và kết nối lại Wi-Fi trên Smart TV.',
    ],
    stepsEn: [
      'Open the modem admin address printed on the back label (usually 192.168.1.1).',
      'Navigate to Local Network → LAN → DHCP Server.',
      `Enter Primary DNS: ${SMART_DNS_ENDPOINTS.primaryIpv4} and Secondary DNS: ${SMART_DNS_ENDPOINTS.secondaryIpv4}.`,
      'Click Apply/Save, then reconnect Wi-Fi on your Smart TV.',
    ],
    antiBypassTipVi:
      'Nếu IP công cộng Viettel thay đổi sau khi mất điện, chỉ cần mở app AdFilter bấm "Liên kết 1 chạm IP mạng nhà" lại.',
    antiBypassTipEn:
      'If your Viettel dynamic public IP changes after a reboot, tap "1-Tap Link Household IP" in the app to refresh.',
  },
  {
    id: 'router-fpt',
    category: 'router',
    brand: 'FPT',
    titleVi: 'Modem / Router FPT Telecom (AC1000 / AX1800)',
    titleEn: 'FPT Telecom Modem / Router (AC1000 / AX1800)',
    menuPathVi: 'Network → LAN → DHCP Server (hoặc ứng dụng Hi FPT)',
    menuPathEn: 'Network → LAN → DHCP Server (or Hi FPT app)',
    stepsVi: [
      'Truy cập 192.168.1.1 bằng tài khoản quản trị in dưới đáy modem FPT.',
      'Chọn Network → LAN → DHCP Server → bật tùy chỉnh DNS thủ công.',
      `Nhập DNS 1: ${SMART_DNS_ENDPOINTS.primaryIpv4} và DNS 2: ${SMART_DNS_ENDPOINTS.secondaryIpv4}.`,
      'Nhấn Save và khởi động lại TV để áp dụng ngay.',
    ],
    stepsEn: [
      'Access 192.168.1.1 using the admin credentials printed underneath your FPT modem.',
      'Select Network → LAN → DHCP Server → enable custom DNS.',
      `Enter DNS 1: ${SMART_DNS_ENDPOINTS.primaryIpv4} and DNS 2: ${SMART_DNS_ENDPOINTS.secondaryIpv4}.`,
      'Save and restart your Smart TV to apply immediately.',
    ],
    antiBypassTipVi:
      'Nếu modem FPT khóa phần chỉnh DNS LAN, bạn vẫn có thể nhập trực tiếp IP Smart DNS trên từng Smart TV theo tab bên cạnh.',
    antiBypassTipEn:
      'If your ISP modem locks LAN DHCP DNS, enter the Smart DNS IP directly on each Smart TV using the TV tab.',
  },
  {
    id: 'router-vnpt',
    category: 'router',
    brand: 'VNPT',
    titleVi: 'Modem / Router VNPT iGate (GW040 / GW240)',
    titleEn: 'VNPT iGate Modem / Router (GW040 / GW240)',
    menuPathVi: 'Advanced Setup → LAN → DHCP Server → Primary/Secondary DNS',
    menuPathEn: 'Advanced Setup → LAN → DHCP Server → Primary/Secondary DNS',
    stepsVi: [
      'Mở 192.168.1.1 và đăng nhập modem VNPT iGate (tài khoản in mặt sau thiết bị).',
      'Vào Advanced Setup → LAN → chọn chỉnh sửa DHCP Server.',
      `Nhập Primary DNS: ${SMART_DNS_ENDPOINTS.primaryIpv4} và Secondary DNS: ${SMART_DNS_ENDPOINTS.secondaryIpv4}.`,
      'Lưu cấu hình và khởi động lại thiết bị để hoàn tất.',
    ],
    stepsEn: [
      'Open 192.168.1.1 and sign in to your VNPT iGate modem.',
      'Go to Advanced Setup → LAN → edit DHCP Server.',
      `Enter Primary DNS: ${SMART_DNS_ENDPOINTS.primaryIpv4} and Secondary DNS: ${SMART_DNS_ENDPOINTS.secondaryIpv4}.`,
      'Save settings and reboot the router to finish.',
    ],
    antiBypassTipVi:
      'Tắt IPv6 DNS tự động của nhà mạng nếu có thể, để Smart TV không đi vòng qua kênh IPv6 mặc định.',
    antiBypassTipEn:
      'Disable ISP auto-IPv6 DNS if available so Smart TVs do not bypass filtering over IPv6.',
  },
] as const;

export function getSmartDnsGuidesByCategory(
  category?: SmartDnsGuideCategory,
): SmartDnsSetupGuide[] {
  if (!category) {
    return [...SMART_DNS_SETUP_GUIDES];
  }
  return SMART_DNS_SETUP_GUIDES.filter((g) => g.category === category);
}
