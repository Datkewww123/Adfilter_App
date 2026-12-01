# AdFilter Mobile (`v0.5.0`)

![Version](https://img.shields.io/badge/version-0.5.0-blue)

Ứng dụng chặn quảng cáo đa nền tảng **Android, iOS & Smart TV** xây dựng bằng **TypeScript + React Native** (kèm Native `VpnService` trên Android, Trình duyệt tích hợp `WebView` tiêm Cosmetic CSS / YouTube Defuser và `Content Blocker` / `Safari Web Extension` trên iOS).

## Trạng thái dự án
- **Phiên bản hiện tại:** `0.5.0` (Hoàn thành Phase 5 — Bản Android Alpha hoàn thiện: Cập nhật Rule Pack OTA có xác minh SHA-256 & Rollback, Onboarding + Đa ngôn ngữ `vi`/`en`, `PRIVACY.md` Data Safety / App Privacy Labels & Chuẩn bị kiến trúc 4 target iOS)

## Tính năng chính
- **Khiên VPN DNS Cục bộ (Android):** Chặn quảng cáo và trình theo dõi toàn hệ thống ở tầng DNS (`0.0.0.0` / `NXDOMAIN`) Dual-Stack IPv4/IPv6 không làm chậm băng thông, hỗ trợ tự động khôi phục sau khi khởi động lại máy (`BootCompletedReceiver`).
- **Trình duyệt Bảo vệ Tích hợp (Cosmetic + YouTube Defuser):** Tiêm script `mobile-inject.js` ở thời điểm `document-start` để ẩn phần tử quảng cáo bằng CSS, gỡ bỏ `adPlacements`/`playerAds`/`adSlots` khỏi JSON player của YouTube Mobile (`m.youtube.com`), chặn sub-request quảng cáo và hỗ trợ chế độ chạm chọn phần tử (Element Picker) kèm khóa cấm cứng các selector nguy hiểm (`#movie_player`, `video`, `body`, `html`).
- **Cập nhật Luật từ xa OTA An toàn (`ruleUpdater.ts`):** Xác minh mã băm toàn vẹn `SHA-256`, chữ ký `Ed25519` và tự động quay lui (`rollback`) nếu gói luật gặp lỗi.
- **Đa ngôn ngữ (`vi`/`en`), Onboarding & Quyền riêng tư (`PRIVACY.md`):** Xử lý 100% thống kê DNS bằng Ring Buffer cục bộ, báo lỗi ẩn danh Opt-in mặc định TẮT, tuân thủ Google Play Data Safety & Apple App Privacy Labels.
- **Kiến trúc chuẩn bị iOS (`iosPackManifest.ts`):** Sẵn sàng App Group `group.com.adfilter` và bộ kiểm định phân mảnh 4 Safari Content Blocker (≤ `150.000` luật/blocker) cho Phase 6 & 7.

## Lệnh phát triển
```bash
pnpm install
pnpm verify                     # Chạy tsc --noEmit + vitest (core) + jest (mobile)
pnpm compile:mobile             # Xuất rule cho Android (assets/blocklist.txt) và iOS (blocker-*.json)
pnpm -F AdFilterMobile android  # Chạy ứng dụng lên máy ảo hoặc thiết bị Android
```
