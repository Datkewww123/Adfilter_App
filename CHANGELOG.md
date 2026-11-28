# Changelog

Mọi thay đổi đáng chú ý của dự án **AdFilter Mobile** được ghi nhận tại đây.

## [0.2.0] - 2026-11-28

### Added
- Khởi tạo ứng dụng di động `apps/mobile` bằng **React Native 0.88.1 + TypeScript `strict`** liên kết trực tiếp với `@adfilter/core`.
- Xây dựng giao diện màn hình chính `HomeScreen.tsx` (nút Khiên Bật/Tắt VPN, thống kê số truy vấn đã chặn, công cụ kiểm tra nhanh tên miền) và cầu nối `vpnBridge.ts`.
- Xây dựng Native Module Kotlin `AdVpnModule`, `AdVpnPackage`, `VpnStateStore` và dịch vụ `AdVpnService` thiết lập đường hầm mạng ảo `TUN` (`10.0.0.2`, chỉ định tuyến máy chủ DNS ảo `10.0.0.3/32`).
- Xây dựng bộ phân tích gói tin `DnsPacketParser.kt` (chặn tại chỗ bằng `0.0.0.0`/`NXDOMAIN` và chuyển tiếp truy vấn hợp lệ qua `1.1.1.1` bằng socket `protect()`).
- Tự động đồng bộ `blocklist.txt` từ `@adfilter/core` vào `assets` Android và tích hợp bộ khớp hậu tố `BlocklistMatcher.kt` có khóa bảo vệ cứng ngân hàng/thanh toán/SSO.

## [0.1.1] - 2026-11-27

### Fixed
- Sửa đường dẫn GitHub Actions workflow và gỡ file ghi chú nội bộ khỏi Git.

## [0.1.0] - 2026-11-27

### Added
- Khởi tạo monorepo `pnpm` với TypeScript `strict` (`@adfilter/core`).
- Bộ khớp tên miền (`DomainSet`), loại trừ YouTube và danh sách bảo vệ cứng ngân hàng/thanh toán/SSO (`PROTECTED_DOMAINS`).
- Bộ phân tích luật lọc chuẩn ABP/uBO (`parseFilterLines`), khóa danh sách cấm selector nguy hiểm (`#movie_player`, `video`, `body`, `html`) và hàm `stripAdFields`.
- Máy trạng thái phát hiện & phân loại quảng cáo có debounce (`stepDetector`, `classifyAd`).
- Bộ biên dịch `compile:mobile` xuất danh sách chặn DNS cho Android (`blocklist.txt`) và JSON `WKContentRuleList` cho iOS (`blocker-*.json`).
- Luồng CI GitHub Actions `verify.yml`.