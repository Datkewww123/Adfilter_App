# Release Notes — AdFilter Ecosystem `v2.0.0` (Hoàn tất Lộ trình 24 Phase)

**AdFilter `v2.0.0`** đánh dấu cột mốc hoàn thành trọn vẹn cả **6 Giai đoạn (24 Phase)**: từ lõi lọc `@adfilter/core`, ứng dụng di động **Android & iOS**, hệ thống **AI Sentinel OTA ký số Ed25519**, đến **hệ sinh thái toàn bộ Smart TV** (**Android TV / Fire TV / Google Cast / AirPlay 2 / DLNA / Smart DNS / Samsung Tizen / LG webOS / Apple tvOS**).

## Điểm nổi bật theo từng giai đoạn
- **Phase 1–5 (`@adfilter/core` & Android MVP):** Khiên VPN DNS cục bộ Dual-Stack, Ring Buffer thống kê, trình duyệt tích hợp `mobile-inject.js` + YouTube Mobile Defuser, OTA SHA-256 & rollback, song ngữ `vi`/`en` & `PRIVACY.md`.
- **Phase 6–8 (iOS Safari Parity & Testing):** 4 gói Safari Content Blocker (`<= 150k` luật/gói), Safari Web Extension MV3, DoH `NEDNSSettingsManager`, benchmark DNS `< 5ms`, fuzzing & Mobile CI.
- **Phase 9–14 (OTA AI Sentinel & Ops):** Watchers canary, AI Sentinel tự vá luật qua sandbox/safety gate/PR, ký số Ed25519, staged rollout + kill-switch `< 15 phút`, benchmark 20 sự kiện YouTube, Red-team Prompt Injection, Prometheus/Grafana metrics.
- **Phase 15–20 (Monetization, Security & Store Launch `v1.0.0`):** Gói Free/Pro (Play Billing & StoreKit 2), quét secret & pentest 12 vector, soak test 72h, beta kín, hồ sơ CH Play & App Store.
- **Phase 20.5 (`v1.0.5`):** Chặn xuyên app Android & iOS (`mobile-inapp-sdks.txt`, `NEPacketTunnelProvider`, chặn Chrome DoH bypass, Share-to-AdFilter, Spotify Ad Muter Android).
- **Phase 21 (`v1.1.0`):** **Android TV / Google TV & Amazon Fire TV** — 10-foot UI, D-Pad 100%, `KeepAwake`, tối ưu TV Box RAM thấp.
- **Phase 22 (`v1.2.0`):** **Clean Cast lên MỌI TV** — lọc QC HLS/MP4, Google Cast, Apple AirPlay 2, DLNA/UPnP chống SSRF & Remote Control.
- **Phase 22.5 (`v1.2.5`):** **YouTube 0s QC Full-Screen (`react-native-webview`)**, nút Khiên AssistiveTouch kéo thả, SponsorBlock ẩn danh Opt-in, Spotify Real-Time Ad Muter & **tối ưu VPN `0.0%` CPU** (`.setBlocking(true)`).
- **Phase 23 (`v1.3.0`):** **AdFilter Smart DNS (`server/smart-dns`)** — 63 miền TV/ACR (**405 miền Android**), DoH/DoT/UDP 53, Linked IP QR chống open-resolver, rate limit `120 qps/subnet`, 9 hướng dẫn TV & Router Việt Nam.
- **Phase 24 (`v2.0.0`):** **Samsung Tizen (`.wgt`), LG webOS (`.ipk`) & Apple tvOS** — `apps/tv-web` (Custom Cast Receiver, Samsung One Remote `10009`/`10252`, LG Magic Remote `461`/`cursorStateChange`), `AdFilterTVOS` (iCloud KVS sync & `AVPlayer`), cổng CI thứ 17 `pnpm tvstore:check` & hồ sơ nộp 3 chợ TV.

## Kiểm định chất lượng phát hành `v2.0.0`
- **17/17 cổng `pnpm verify:all` PASS 100%** (5 workspace: `@adfilter/core`, `@adfilter/smart-dns`, `@adfilter/tv-web`, `AdFilterMobile`).
- **0 secrets**, **0 MITM**, **0 nhật ký lịch sử truy vấn**, **0% chặn nhầm `PROTECTED_DOMAINS`**.
