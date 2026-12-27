# AdFilter Ecosystem (`v2.0.0`)

![Version](https://img.shields.io/badge/version-2.0.0-emerald)

Ứng dụng chặn quảng cáo đa nền tảng **Android, iOS & Smart TV** xây dựng bằng **TypeScript + React Native** (kèm Native `VpnService` trên Android, Trình duyệt tích hợp `WebView` / `WKWebView`, 4 gói **Safari Content Blocker**, **Safari Web Extension MV3** và **DNS-over-HTTPS** trên iOS).

## Trạng thái dự án
- **Phiên bản hiện tại:** `2.0.0` (**Hoàn tất 24/24 Phase — Mobile Android/iOS + Hệ sinh thái Smart TV: Android TV, Fire TV, Cast/AirPlay/DLNA, Smart DNS, Samsung Tizen `.wgt`, LG webOS `.ipk` & Apple tvOS**)

## Tính năng chính
- **Khiên VPN DNS Cục bộ (Android):** Chặn quảng cáo và trình theo dõi toàn hệ thống ở tầng DNS (`0.0.0.0` / `NXDOMAIN`) Dual-Stack IPv4/IPv6 không làm chậm băng thông, hỗ trợ tự động khôi phục sau khi khởi động lại máy (`BootCompletedReceiver`).
- **Hệ sinh thái Chặn QC Toàn diện trên iOS (Phase 6 & 7):**
  - **4 Safari Content Blockers** (`General`, `AdNetworks`, `Trackers`, `Vietnam` ≤ `150.000` luật/blocker) dùng chung qua App Group `group.com.adfilter` với `SFContentBlockerManager` + `BGAppRefreshTask`.
  - **Safari Web Extension (MV3)** tiêm Cosmetic CSS & YouTube Mobile Ad Defuser ở `document_start`, tự động bỏ qua Ngân hàng/Thanh toán/SSO.
  - **DNS-over-HTTPS (`NEDNSSettingsManager` & `.mobileconfig`)** chặn tên miền quảng cáo cho mọi ứng dụng ngoài Safari mà không cần VPN MITM.
  - **In-App Browser `WKWebView`** nạp `WKUserScript` + `WKContentRuleList`.
- **Đóng gói App gốc Samsung Tizen, LG webOS & Apple tvOS (Phase 24 — `v2.0.0`):**
  - `apps/tv-web`: 10-foot UI 1920×1080, mã ghép nối Smart DNS 6 ký tự, thống kê QC đã chặn, **Custom Cast Receiver**, **Samsung One Remote** (`10009`/`10252`) & **LG Magic Remote** (`461`/`cursorStateChange`), staging đóng gói `.wgt`/`.ipk` (`pnpm package:tv`).
  - `apps/mobile/ios/AdFilterTVOS`: Đồng bộ iCloud KVS (`NSUbiquitousKeyValueStore`) giữa iPhone & Apple TV + `AVPlayer` / AirPlay 2 receiver.
  - Hồ sơ nộp 3 chợ TV: `docs/SMART_TV_STORE_SUBMISSION_v2.md` & tổng kết phát hành `docs/RELEASE_NOTES_v2.0.0.md`.
- **AdFilter Smart DNS cho Smart TV & Router gia đình (Phase 23 — `v1.3.0`):**
  - Mở rộng `smart-tv-acr-ads.txt` (nâng bộ lọc Android lên **405 miền**, `0%` chặn nhầm `PROTECTED_DOMAINS`, NTP, cập nhật firmware và streaming).
  - Dịch vụ `server/smart-dns` (Node.js 22 built-in): UDP 53, DoH `/dns-query`, DoT 853, chống open-resolver (`LinkedIpRegistry`), chống khuếch đại `ANY`, giới hạn tốc độ `120 qps / subnet` (`/24` & `/56`), Prometheus `/metrics`, 0 lưu nhật ký truy vấn.
  - Màn hình `SmartDnsScreen.tsx`: Liên kết QR / 1 chạm IP mạng nhà, đồng bộ whitelist điện thoại → TV và 9 hướng dẫn từng bước song ngữ `vi`/`en` cho Samsung, LG, Apple TV, Sony/Android TV, TP-Link, Asus, Viettel, FPT, VNPT.
- **YouTube 0s QC Full-Screen, Spotify Real-Time & DNS 343+ miền (Phase 22.5 — `v1.2.5`):**
  - Chạy **`react-native-webview` thật** tải trực tiếp `m.youtube.com` Full-Screen (User-Agent sạch không `; wv`, bypass 0 can thiệp `accounts.google.com`, đồng bộ 100% tài khoản Google), diệt QC 3 lớp, **SponsorBlock hash-prefix ẩn danh** (Opt-in), phát nền và **Nút Khiên tròn nổi (`🛡️`)** bật/tắt DNS tại chỗ cho Chrome đọc truyện.
  - Mở rộng bộ lọc lên **343 miền DNS Android** & 4 gói iOS JSON (giữ mở miền phát nhạc lõi Spotify và 20 miền ngân hàng).
  - Nâng cấp `AdAudioMuteService.kt` lắng nghe `MediaSessionManager` **real-time** trên Android.
- **Truyền phát Video sạch QC lên MỌI TV (Phase 22 — `v1.2.0`):**
  - Dò luồng `.m3u8` / `.mp4` sạch (lọc chèn QC SCTE-35/HLS), bắn trực tiếp qua **Google Cast**, **Apple AirPlay 2 (`AVRoutePickerView`)** và **DLNA/UPnP** (khóa IP LAN RFC1918 chống SSRF).
  - Giao diện **Remote Control (`CastRemoteScreen.tsx`)**: tua `-15s/+15s`, âm lượng, phụ đề, tự chuyển tập và tự ẩn nút Cast trên trang ngân hàng/SSO.
- **Android TV / Google TV & Amazon Fire TV (Phase 21 — `v1.1.0`):**
  - **10-Foot UI & Remote D-Pad 100%:** `TvHomeScreen.tsx` & `TvBrowserScreen.tsx` (focus ring `#38BDF8`, `LEANBACK_LAUNCHER`, banner `320×180dp`).
  - **YouTube TV sạch QC, `KeepAwake` & Con trỏ ảo:** Tự giữ sáng màn hình khi phát video, tự dọn cache WebView tối ưu cho TV Box `1.5GB–2GB RAM`.
- **Bảo vệ Xuyên Ứng dụng — Android & iOS Parity (Phase 20.5):**
  - Chặn **Mobile In-App Ad SDKs** (AdMob, AppLovin, Unity Ads, IronSource, Vungle, Pangle, Mintegral, Chartboost, InMobi, Meta AN, Spotify ad trackers) qua `Android VpnService` & `iOS NEPacketTunnelProvider` dùng chung `blocklist.txt`.
  - **Chrome Secure DNS (DoH) Bypass Guard** + hướng dẫn 1 bước tắt Secure DNS trên Chrome.
  - **Share-to-AdFilter** cho YouTube/Chrome trên cả Android (`ACTION_SEND`) và iOS (`ShareExtension` + URL Scheme `adfilter://open`).
  - **Opt-in Smart Audio Ad Muter (Android-only)** cho Spotify/SoundCloud/Tidal (mặc định TẮT, miễn trừ Podcast >= 5 phút, watchdog 45s, ẩn trên iOS theo Apple Sandbox).
- **Trình duyệt Bảo vệ Tích hợp (Android & iOS):** Tiêm `mobile-inject.js` ở `document-start`, gỡ `adPlacements`/`playerAds`/`adSlots` khỏi YouTube Mobile và hỗ trợ Element Picker cảm ứng.
- **Cập nhật Luật từ xa OTA An toàn (`ruleUpdater.ts`):** Xác minh mã băm toàn vẹn `SHA-256`, chữ ký `Ed25519` và tự động quay lui (`rollback`) nếu gói luật gặp lỗi.
- **Đa ngôn ngữ (`vi`/`en`), Onboarding & Quyền riêng tư (`PRIVACY.md`):** Xử lý 100% thống kê DNS bằng Ring Buffer cục bộ, báo lỗi ẩn danh Opt-in mặc định TẮT, tuân thủ Google Play Data Safety & Apple App Privacy Labels.

## Lệnh phát triển
```bash
pnpm install
pnpm verify                     # Chạy tsc --noEmit + vitest (core) + jest (mobile)
pnpm tv:check                   # Kiểm định Android TV / Fire TV (manifest, banner 320x180, RAM thấp)
pnpm cast:check                 # Kiểm định Clean Cast / AirPlay 2 / DLNA & chống SSRF
pnpm media:check                # Kiểm định bộ lọc DNS >= 300 miền, YouTube WebView Pro & Spotify real-time
pnpm smartdns:check             # Kiểm định Smart TV/ACR filter, anti-open-resolver, DoH/DoT/UDP & 9 hướng dẫn
pnpm package:tv                 # Đóng gói staging Samsung Tizen (.wgt) & LG webOS (.ipk)
pnpm tvstore:check              # Kiểm định hồ sơ đóng gói 3 chợ TV (Tizen, webOS, Apple tvOS)
pnpm verify:all                 # Chạy đủ 17 cổng kiểm định chất lượng & bảo mật
pnpm compile:mobile             # Xuất rule cho Android (assets/blocklist.txt) và 4 gói iOS (SharedRulePacks/blocker-*.json)
pnpm -F AdFilterMobile android  # Chạy ứng dụng lên máy ảo hoặc thiết bị Android
```
