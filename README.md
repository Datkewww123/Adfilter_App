# AdFilter Mobile (`v0.16.0`)

![Version](https://img.shields.io/badge/version-0.16.0-blue)

Ứng dụng chặn quảng cáo đa nền tảng **Android, iOS & Smart TV** xây dựng bằng **TypeScript + React Native** (kèm Native `VpnService` trên Android, Trình duyệt tích hợp `WebView` / `WKWebView`, 4 gói **Safari Content Blocker**, **Safari Web Extension MV3** và **DNS-over-HTTPS** trên iOS).

## Trạng thái dự án
- **Phiên bản hiện tại:** `0.16.0` (Hoàn thành Phase 16 — Pháp lý `PRIVACY`/`TERMS`/`PrivacyInfo.xcprivacy`, R8 & Certificate Pinning, CodeQL & Secret Scanner, Hạ tầng Production `deploy/`/`infra/`, Pentest API/OTA & Store Compliance Audit)

## Tính năng chính
- **Khiên VPN DNS Cục bộ (Android):** Chặn quảng cáo và trình theo dõi toàn hệ thống ở tầng DNS (`0.0.0.0` / `NXDOMAIN`) Dual-Stack IPv4/IPv6 không làm chậm băng thông, hỗ trợ tự động khôi phục sau khi khởi động lại máy (`BootCompletedReceiver`).
- **Hệ sinh thái Chặn QC Toàn diện trên iOS (Phase 6 & 7):**
  - **4 Safari Content Blockers** (`General`, `AdNetworks`, `Trackers`, `Vietnam` ≤ `150.000` luật/blocker) dùng chung qua App Group `group.com.adfilter` với `SFContentBlockerManager` + `BGAppRefreshTask`.
  - **Safari Web Extension (MV3)** tiêm Cosmetic CSS & YouTube Mobile Ad Defuser ở `document_start`, tự động bỏ qua Ngân hàng/Thanh toán/SSO.
  - **DNS-over-HTTPS (`NEDNSSettingsManager` & `.mobileconfig`)** chặn tên miền quảng cáo cho mọi ứng dụng ngoài Safari mà không cần VPN MITM.
  - **In-App Browser `WKWebView`** nạp `WKUserScript` + `WKContentRuleList`.
- **Trình duyệt Bảo vệ Tích hợp (Android & iOS):** Tiêm `mobile-inject.js` ở `document-start`, gỡ `adPlacements`/`playerAds`/`adSlots` khỏi YouTube Mobile và hỗ trợ Element Picker cảm ứng.
- **Cập nhật Luật từ xa OTA An toàn (`ruleUpdater.ts`):** Xác minh mã băm toàn vẹn `SHA-256`, chữ ký `Ed25519` và tự động quay lui (`rollback`) nếu gói luật gặp lỗi.
- **Đa ngôn ngữ (`vi`/`en`), Onboarding & Quyền riêng tư (`PRIVACY.md`):** Xử lý 100% thống kê DNS bằng Ring Buffer cục bộ, báo lỗi ẩn danh Opt-in mặc định TẮT, tuân thủ Google Play Data Safety & Apple App Privacy Labels.

## Lệnh phát triển
```bash
pnpm install
pnpm verify                     # Chạy tsc --noEmit + vitest (core) + jest (mobile)
pnpm compile:mobile             # Xuất rule cho Android (assets/blocklist.txt) và 4 gói iOS (SharedRulePacks/blocker-*.json)
pnpm -F AdFilterMobile android  # Chạy ứng dụng lên máy ảo hoặc thiết bị Android
```
