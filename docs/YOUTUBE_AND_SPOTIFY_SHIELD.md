# YouTube 0s QC Full-Screen, Spotify Real-Time Ad Shield & Bộ lọc DNS Thực chiến (`v1.2.5`)

Tài liệu kỹ thuật cho **Phase 22.5 (`v1.2.5`)** — giải pháp **100% miễn phí (0đ server)**, hoạt động đồng bộ trên **cả Android & iOS**, tuân thủ **Quy tắc 8** (không MITM HTTPS, không mod APK/IPA, bảo vệ cứng `PROTECTED_DOMAINS`).

## 1. Kiến trúc 3 lớp thực chiến

| Lớp | Áp dụng cho | Cách hoạt động |
| :--- | :--- | :--- |
| **1. Khiên DNS mở rộng (`343+` miền)** | Chrome, Game, App báo chí, Tracker/Banner phụ Spotify | Biên dịch từ `packages/core/filters/` (`global-ads.txt`, `vietnam-ads.txt`, `mobile-inapp-sdks.txt`) ra Android `assets/blocklist.txt` và 4 gói iOS JSON (`SharedRulePacks/`). Giữ mở miền phát nhạc lõi Spotify (`apresolve.spotify.com`, `spclient.wg.spotify.com`, `audio-ak-spotify-com.akamaized.net`) và 20 miền `PROTECTED_DOMAINS`. |
| **2. YouTube 0s QC Full-Screen (`react-native-webview`)** | YouTube Mobile (`m.youtube.com`) | Chặn request QC (`onShouldStartLoadWithRequest`), đệ quy vá `JSON.parse`/`window.fetch`/`ytInitialPlayerResponse` gỡ `adPlacements`/`playerAds`/`adSlots`, ẩn popup *"Mở bằng ứng dụng YouTube"*, Background Play Guard và **SponsorBlock hash-prefix SHA-256 (4 hex, Opt-in)**. |
| **3. Spotify Real-Time Ad Muter (Android Opt-in)** | Spotify, Spotify Lite, SoundCloud, Tidal | `AdAudioMuteService.kt` đăng ký trực tiếp `MediaSessionManager.OnActiveSessionsChangedListener` + `MediaController.Callback` để tắt tiếng quảng cáo tức thì, miễn trừ Podcast ≥ 5 phút, watchdog 45s. |

## 2. Đăng nhập & Đồng bộ YouTube thật
- Sử dụng `CLEAN_MOBILE_USER_AGENTS` (Chrome/Safari Mobile, **loại bỏ `; wv`** trên Android WebView) để tránh lỗi Google `403 disallowed_useragent`.
- Giữ cứng `accounts.google.com` trong `PROTECTED_DOMAINS`: **0 dòng JS/CSS can thiệp** vào màn hình đăng nhập.
- Cookie chỉ lưu cục bộ trên máy, tự động đồng bộ Lịch sử xem, Shorts, Kênh đăng ký, Playlist với app YouTube gốc và TV.

## 3. Chuyển đổi nhanh giữa YouTube & Chrome đọc truyện
- **Nút Khiên tròn nổi (`🛡️`)** ở góc trên phải khi xem YouTube Full-Screen: đổi màu xanh lá (`CONNECTED`) / xám (`DISCONNECTED`).
- Chạm 1 lần để:
  1. **Bật/Tắt Khiên DNS tại chỗ** (trước khi mở Chrome đọc truyện).
  2. Bật/tắt **Phát nền** & **SponsorBlock**.
  3. Mở thanh địa chỉ đọc truyện/báo ngay trong AdFilter.
  4. Quay về bảng điều khiển 4 tab (Khiên / Trình duyệt / Nhật ký / Spotify & Cài đặt).
- Tùy chọn **Mở thẳng YouTube Sạch Full-Screen khi khởi động** trong `Cài đặt` mặc định TẮT (`false`).

## 4. Tự động cập nhật khi YouTube đổi
- Giao diện/tính năng YouTube tự cập nhật 100% theo `m.youtube.com` của Google.
- Nếu Google đổi class/field quảng cáo, hệ thống **Watchers `< 24h` (Phase 10) + AI Sentinel (Phase 11) + OTA ký số Ed25519 (Phase 12–13)** sẽ tự phát hiện, đề xuất PR và đẩy luật JSON mới về máy mà không cần tải lại APK/IPA.

## 5. Dự án mã nguồn mở tham khảo (Rule 12)
- `VanitasCaesar1/velvet` (MIT): mô hình bọc `m.youtube.com` trong WebView + chặn QC + phát nền.
- `ajayyy/SponsorBlock` (GPL-3.0): chỉ gọi Public Hash-Prefix REST API ẩn danh.
- `aghontpi/ad-silence` (GPL-3.0): kiến trúc `MediaSession` theo dõi âm thanh quảng cáo trên Android (viết mới sạch bằng Kotlin).
