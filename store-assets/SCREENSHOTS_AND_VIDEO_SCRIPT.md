# Kịch bản Ảnh chụp màn hình (6 Frame) & Video Preview 30 giây (`v1.0.0-rc.1`)

Tài liệu hướng dẫn chụp **6 ảnh màn hình chuẩn cửa hàng** (`1080×1920 px` cho Google Play, `1290×2796 px` cho iPhone 6.7" App Store) và quay **video giới thiệu 30 giây** song ngữ **Tiếng Việt (`vi`)** & **English (`en`)**.

---

## 1. Storyboard 6 ảnh màn hình (Screenshots)

| Frame | Màn hình trong app | Headline Tiếng Việt | Headline English |
|---|---|---|---|
| **01** | `HomeScreen` (Khiên DNS đang BẬT) | **Khiên DNS cục bộ 1 chạm** | **One-Tap Local DNS Shield** |
| **02** | `BrowserScreen` (`m.youtube.com`) | **Trình duyệt riêng tư & Element Picker** | **Privacy Browser & Element Picker** |
| **03** | `BrowserScreen` (`vcbdigibank.vietcombank.com.vn`) | **Bảo vệ cứng Ngân hàng & SSO** | **Banking & SSO Hard Allowlist** |
| **04** | `IosBlockerScreen` (4 gói Safari) | **4 gói Safari Content Blocker (iOS)** | **4 Modular Safari Content Blockers** |
| **05** | `StatsScreen` (Nhật ký cục bộ) | **0 thu thập lịch sử duyệt web** | **Zero Browsing History Collected** |
| **06** | `SubscriptionScreen` (Free vs Pro) | **Gói Pro minh bạch · Dùng thử 7 ngày** | **Transparent Pro · 7-Day Trial** |

### Lưu ý khi chụp ảnh thật
- Bật chế độ **Demo Status Bar** (9:41, pin 100%, Wi-Fi đầy) trên máy ảo/thiết bị.
- Chụp đủ 2 bộ ngôn ngữ (`vi` và `en`) bằng công tắc **Tiếng Việt ↔ English** trong tab Cài đặt.
- Không để lộ dữ liệu cá nhân, email thật hay thông báo riêng tư.

---

## 2. Kịch bản Video Preview 30 giây (App Preview / Promo Video)

| Thời gian | Hình ảnh quay màn hình | Phụ đề Tiếng Việt | Subtitle English |
|---|---|---|---|
| `00–05s` | Mở `OnboardingScreen`, chọn **Cơ bản**, bấm **Bắt đầu bảo vệ** | Bảo vệ quyền riêng tư ngay từ bước đầu — 100% xử lý cục bộ. | On-device privacy right from launch — zero data collection. |
| `05–12s` | Chạm nút tròn **Bật Khiên DNS** trên `HomeScreen` -> chuyển xanh lá | Khiên VPN DNS cục bộ. Không qua máy chủ trung gian. | Local DNS VPN shield. No remote VPN servers. |
| `12–20s` | Mở `BrowserScreen`: xem `vnexpress.net` -> chuyển nhanh sang `Vietcombank (Safe)` | Trình duyệt riêng tư & bỏ qua hoàn toàn trang Ngân hàng / SSO. | Privacy browser that always bypasses Banking & SSO sites. |
| `20–25s` | Lướt `StatsScreen` và `SettingsScreen` (chọn `Quad9 9.9.9.9`, công tắc Opt-in TẮT) | Tùy chọn DNS công cộng & báo cáo lỗi ẩn danh mặc định TẮT. | Trusted public DNS & opt-in diagnostics OFF by default. |
| `25–30s` | Hiện `SubscriptionScreen` và màn hình kết thúc logo **AdFilter** | Tải miễn phí trên Google Play & App Store — Dùng thử Pro 7 ngày. | Free on Google Play & App Store — 7-day Pro trial available. |
