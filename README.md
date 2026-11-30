# AdFilter Mobile (`v0.4.0`)

![Version](https://img.shields.io/badge/version-0.4.0-blue)

Ứng dụng chặn quảng cáo đa nền tảng **Android, iOS & Smart TV** xây dựng bằng **TypeScript + React Native** (kèm Native `VpnService` trên Android, Trình duyệt tích hợp `WebView` tiêm Cosmetic CSS / YouTube Defuser và `Content Blocker` / `Safari Web Extension` trên iOS).

## Trạng thái dự án
- **Phiên bản hiện tại:** `0.4.0` (Hoàn thành Phase 4 — Trình duyệt tích hợp In-App Browser với Cosmetic CSS Filtering, YouTube Ad Defuser, Element Picker cảm ứng & Cổng đánh giá Eval `>= 90%`)

## Tính năng chính
- **Khiên VPN DNS Cục bộ (Android):** Chặn quảng cáo và trình theo dõi toàn hệ thống ở tầng DNS (`0.0.0.0` / `NXDOMAIN`) Dual-Stack IPv4/IPv6 không làm chậm băng thông, hỗ trợ tự động khôi phục sau khi khởi động lại máy (`BootCompletedReceiver`).
- **Trình duyệt Bảo vệ Tích hợp (Cosmetic + YouTube Defuser):** Tiêm script `mobile-inject.js` ở thời điểm `document-start` để ẩn phần tử quảng cáo bằng CSS, gỡ bỏ `adPlacements`/`playerAds`/`adSlots` khỏi JSON player của YouTube Mobile (`m.youtube.com`), chặn sub-request quảng cáo và hỗ trợ chế độ chạm chọn phần tử (Element Picker) kèm khóa cấm cứng các selector nguy hiểm (`#movie_player`, `video`, `body`, `html`).
- **Thống kê & Nhật ký DNS Thời gian thực:** Lưu trữ cục bộ 100 truy vấn gần nhất bằng cấu trúc Ring Buffer tiết kiệm RAM, xếp hạng Top tên miền quảng cáo bị chặn nhiều nhất (không gửi bất kỳ dữ liệu nào ra khỏi thiết bị).
- **Tùy chỉnh Upstream DNS & Whitelist:** Hỗ trợ chuyển đổi linh hoạt giữa Cloudflare (`1.1.1.1`), Google (`8.8.8.8`) và Quad9 (`9.9.9.9`), quản lý Whitelist tên miền, Whitelist ứng dụng (`addDisallowedApplication`) và khóa bảo vệ cứng tuyệt đối cho các trang ngân hàng, ví điện tử và cổng đăng nhập (`PROTECTED_DOMAINS`).

## Lệnh phát triển
```bash
pnpm install
pnpm verify                     # Chạy tsc --noEmit + vitest (core) + jest (mobile)
pnpm compile:mobile             # Xuất rule cho Android (assets/blocklist.txt) và iOS (blocker-*.json)
pnpm -F AdFilterMobile android  # Chạy ứng dụng lên máy ảo hoặc thiết bị Android
```
