# AdFilter Mobile (`v0.6.0`)

![Version](https://img.shields.io/badge/version-0.6.0-blue)

Ứng dụng chặn quảng cáo đa nền tảng **Android, iOS & Smart TV** xây dựng bằng **TypeScript + React Native** (kèm Native `VpnService` trên Android, Trình duyệt tích hợp `WebView` tiêm Cosmetic CSS / YouTube Defuser và 4 gói **Safari Content Blocker** trên iOS).

## Trạng thái dự án
- **Phiên bản hiện tại:** `0.6.0` (Hoàn thành Phase 6 — iOS Safari Content Blocker 4 gói chuyên biệt, App Group `group.com.adfilter`, Native Module `SFContentBlockerManager` + `BGAppRefreshTask` & Màn hình quản lý `IosBlockerScreen`)

## Tính năng chính
- **Khiên VPN DNS Cục bộ (Android):** Chặn quảng cáo và trình theo dõi toàn hệ thống ở tầng DNS (`0.0.0.0` / `NXDOMAIN`) Dual-Stack IPv4/IPv6 không làm chậm băng thông, hỗ trợ tự động khôi phục sau khi khởi động lại máy (`BootCompletedReceiver`).
- **Safari Content Blocker (iOS — 4 gói độc lập):** Chia tự động thành 4 bộ chặn (`General`, `AdNetworks`, `Trackers`, `Vietnam`) dùng chung qua App Group `group.com.adfilter`, tuân thủ giới hạn `150.000` luật/blocker của Apple, hỗ trợ nạp lại qua `SFContentBlockerManager` và làm mới nền `BGAppRefreshTask`.
- **Trình duyệt Bảo vệ Tích hợp (Cosmetic + YouTube Defuser):** Tiêm script `mobile-inject.js` ở thời điểm `document-start` để ẩn phần tử quảng cáo bằng CSS, gỡ bỏ `adPlacements`/`playerAds`/`adSlots` khỏi JSON player của YouTube Mobile (`m.youtube.com`), chặn sub-request quảng cáo và hỗ trợ chế độ chạm chọn phần tử (Element Picker).
- **Cập nhật Luật từ xa OTA An toàn (`ruleUpdater.ts`):** Xác minh mã băm toàn vẹn `SHA-256`, chữ ký `Ed25519` và tự động quay lui (`rollback`) nếu gói luật gặp lỗi.
- **Đa ngôn ngữ (`vi`/`en`), Onboarding & Quyền riêng tư (`PRIVACY.md`):** Xử lý 100% thống kê DNS bằng Ring Buffer cục bộ, báo lỗi ẩn danh Opt-in mặc định TẮT, tuân thủ Google Play Data Safety & Apple App Privacy Labels.

## Lệnh phát triển
```bash
pnpm install
pnpm verify                     # Chạy tsc --noEmit + vitest (core) + jest (mobile)
pnpm compile:mobile             # Xuất rule cho Android (assets/blocklist.txt) và 4 gói iOS (SharedRulePacks/blocker-*.json)
pnpm -F AdFilterMobile android  # Chạy ứng dụng lên máy ảo hoặc thiết bị Android
```
