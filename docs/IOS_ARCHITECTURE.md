# Kiến trúc Chuẩn bị Nền tảng iOS (Phase 6 & Phase 7)

## 1. Cấu trúc App Group & 4 Target chính
Toàn bộ các target iOS chia sẻ chung bộ luật đã biên dịch (`blocker-*.json`, danh sách Whitelist, `rulesVersion`) thông qua **App Group:** `group.com.adfilter`.

| STT | Target Xcode | Bundle ID | Vai trò |
|---|---|---|---|
| 1 | `AdFilterMobile` (Main App) | `com.adfilter.mobile` | Giao diện React Native + cầu nối Swift quản lý cấu hình & tải OTA rule pack |
| 2 | `AdFilterBlocker*` (4 Content Blockers) | `com.adfilter.mobile.blocker-{general,adnetworks,trackers,vietnam}` | Chặn quảng cáo & tracker trong Safari qua `SFContentBlockerManager` (mỗi blocker ≤ `150.000` luật theo giới hạn Apple) |
| 3 | `AdFilterSafariExtension` | `com.adfilter.mobile.safari-ext` | Tiêm Cosmetic CSS & YouTube Defuser trong Safari iOS |
| 4 | `AdFilterDnsProvider` | `com.adfilter.mobile.dns-settings` | Cấu hình DNS-over-HTTPS (`NEDNSSettingsManager`) chặn tên miền quảng cáo cho các ứng dụng ngoài Safari |

## 2. Yêu cầu môi trường build iOS (từ Phase 6)
- Máy macOS (hoặc macOS CI runner) cài **Xcode 16+** và **CocoaPods**.
- Tài khoản **Apple Developer Program** để tạo App ID, bật capability `App Groups (group.com.adfilter)` và `Network Extensions`.
- Tham chiếu kiểm tra giới hạn 150.000 luật tự động đã tích hợp tại `packages/core/src/iosPackManifest.ts`.
