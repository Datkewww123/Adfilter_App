# Changelog

Mọi thay đổi đáng chú ý của dự án **AdFilter Mobile** được ghi nhận tại đây.

## [2.0.0] - 2026-12-27

### Added — Giai đoạn F (Hoàn tất 24 Phase): Samsung Tizen (`.wgt`), LG webOS (`.ipk`) & Apple tvOS (`Phase 24`)
- **Workspace `apps/tv-web` (`@adfilter/tv-web`):** Giao diện 10-foot 1920×1080 dark-mode, mã ghép nối Smart DNS 6 ký tự (`ADF-XXX-XXX`), thống kê QC/ACR đã chặn trên TV, **Custom Cast Receiver** lọc bỏ QC HLS/MP4 (từ chối tuyệt đối `PROTECTED_DOMAINS`).
- **Bộ điều hợp Remote gốc (`apps/tv-web/src/remotes/`):** **Samsung One Remote** (`tizenOneRemote.ts`: `Return=10009`, `MediaPlayPause=10252`, `Rewind=412`, `FastForward=417`) và **LG Magic Remote** (`webosMagicRemote.ts`: `Back=461`, `webOS.platformBack()`, `cursorStateChange` chuyển đổi mượt giữa con trỏ chuột bay và D-Pad).
- **Đóng gói `.wgt` / `.ipk` (`apps/tv-web/platforms/` & `scripts/package-tv-apps.ts`):** `tizen/config.xml` (`tv-samsung`, `hwkey-event="enable"`, `tv.inputdevice`), `webos/appinfo.json` (`disableBackHistoryAPI: true`, `1920x1080`), lệnh `pnpm package:tv`.
- **Target Apple TV (`apps/mobile/ios/AdFilterTVOS/` & `tvOsSyncBridge.ts`):** `Info.plist` (ATS bảo mật), `AdFilterTVOS.entitlements` (iCloud KVS + App Group), `AdTvOsICloudSync.swift` (`NSUbiquitousKeyValueStore` đồng bộ mã ghép nối & whitelist iPhone ↔ Apple TV, 0 lịch sử truy vấn), `AdTvOsReceiverViewController.swift` (`AVPlayer` / AirPlay 2 & Siri Remote), nối nút đồng bộ iCloud vào `SmartDnsScreen.tsx` kèm test hồi quy Jest.
- **Bộ kiểm định 3 chợ TV & Cổng CI thứ 17 (`pnpm tvstore:check`):** `smartTvStorePackagingAudit.ts`, `run-tv-store-check.ts`, tích hợp vào `verify:all` & `.github/workflows/verify.yml`.
- **Hồ sơ nộp duyệt & Tổng kết 24 Phase:** `docs/SMART_TV_STORE_SUBMISSION_v2.md` (Samsung Seller Office + lưu ý đăng ký kinh doanh, LG Seller Lounge, App Store Connect tvOS), `docs/RELEASE_NOTES_v2.0.0.md`, `PRIVACY.md` (Mục 13).
- **Dự án mã nguồn mở GitHub đã tham khảo (Rule 12):** `jellyfin/jellyfin-tizen` (GPL-2.0), `jellyfin/jellyfin-webos` (MPL-2.0), `react-native-tvos/react-native-tvos` (MIT).
- **Đồng bộ phiên bản lớn `v2.0.0`:** Android (`versionCode 26`, `versionName "2.0.0"`), iOS (`CURRENT_PROJECT_VERSION = 26`, `MARKETING_VERSION = 2.0.0`) và cả 5 workspace.

## [1.3.0] - 2026-12-27

### Added — Giai đoạn F: AdFilter Smart DNS cho toàn bộ Smart TV & Router gia đình (`Phase 23`)
- **Bộ luật Smart TV & ACR Telemetry (`packages/core/filters/smart-tv-acr-ads.txt`):** Bổ sung 70+ dòng luật ABP chặn quảng cáo màn hình chính & thu thập ACR của Samsung Tizen, LG webOS, Roku, Hisense Vidaa, Vizio Inscape, Samba TV, Sony Bravia và Fire TV — nâng tổng bộ lọc Android lên **405 miền** (`0%` chặn nhầm `PROTECTED_DOMAINS`, NTP, cập nhật firmware và streaming cốt lõi).
- **Lõi Smart DNS trong `@adfilter/core` (`packages/core/src/smartDns/`):** Bổ sung `dnsWireCodec.ts` (RFC 1035 parser/builder an toàn), `smartDnsSecurity.ts` (`LinkedIpRegistry` chống open-resolver, `SubnetRateLimiter` `/24` & `/56`, `SmartDnsMetricsTracker` Prometheus ẩn danh), `smartDnsPairing.ts` (mã 6 ký tự `ADF-XXX-XXX` + URI QR có chữ ký + đồng bộ whitelist <= 500 miền), và `smartDnsSetupGuides.ts` (9 hướng dẫn song ngữ `vi`/`en` cho Samsung, LG, Apple TV, Sony/Android TV, TP-Link, Asus, Viettel, FPT, VNPT).
- **Dịch vụ `server/smart-dns` (`@adfilter/smart-dns`):** Hỗ trợ **UDP 53**, **DoH RFC 8484 (`/dns-query`)**, **DoT RFC 7858 (TLS 853)**, Control API QR/Linked IP/Whitelist, `/healthz`, `/metrics` (Prometheus), cập nhật `deploy/docker-compose.prod.yml`, `deploy/Caddyfile` và `deploy/.env.example`.
- **Giao diện di động (`SmartDnsScreen.tsx` & `smartDnsBridge.ts`):** Tạo mã QR ghép nối, liên kết 1 chạm IP mạng nhà, đồng bộ whitelist điện thoại → TV (ràng buộc Pro `smart_dns_family`), mở miễn phí cả 9 hướng dẫn TV/Router; nối vào `SettingsScreen.tsx`, `App.tsx`, `TvHomeScreen.tsx` kèm test hồi quy Jest (`20/20 PASS`).
- **Cổng kiểm định CI `pnpm smartdns:check` (16 cổng `verify:all`):** Bổ sung `scripts/run-smart-dns-check.ts`, cập nhật `.github/workflows/verify.yml`, tài liệu `docs/SMART_DNS_TV_ROUTER_GUIDE.md` và `PRIVACY.md` (Mục 12).
- **Dự án mã nguồn mở GitHub đã tham khảo (Rule 12):** `AdguardTeam/AdGuardHome` (GPL-3.0), `AdguardTeam/dnsproxy` (Apache-2.0), `Perflyst/PiHoleBlocklist` (GPL-3.0), `hagezi/dns-blocklists` (GPL-3.0), `nextdns/nextdns` (MIT).
- **Đồng bộ phiên bản `v1.3.0`:** Android (`versionCode 25`, `versionName "1.3.0"`), iOS (`CURRENT_PROJECT_VERSION = 25`, `MARKETING_VERSION = 1.3.0`) và toàn bộ workspace.

## [1.2.5] - 2026-12-25

### Added — YouTube 0s QC Full-Screen (`react-native-webview`), Spotify Real-Time Ad Shield & Bộ lọc DNS Thực chiến (`Phase 22.5`)
- **Mở rộng bộ lọc DNS thực chiến (`packages/core/filters/`):** Nâng từ 49 miền mẫu lên **343 miền DNS** trên Android (`blocklist.txt`) và 4 gói iOS JSON (`general: 632`, `adnetworks: 38`, `trackers: 40`, `vietnam: 105`), bao phủ Chrome/web quốc tế, báo chí & web truyện Việt Nam, Mobile In-App Ad SDKs và tracker/banner phụ Spotify. Bảo đảm **0% chặn nhầm** `PROTECTED_DOMAINS` và miền phát nhạc lõi Spotify.
- **Động cơ YouTube 0s QC & SponsorBlock ẩn danh (`webViewInject.ts`, `youtube/sponsorBlock.ts`):** Đệ quy vá `JSON.parse`, `window.fetch` và `ytInitialPlayerResponse` gỡ `adPlacements`/`playerAds`/`adSlots`; ẩn banner *"Mở bằng ứng dụng YouTube"*; thêm **Background Play Guard**; thêm **User-Agent sạch Chrome/Safari Mobile** (loại `; wv` tránh lỗi Google `403 disallowed_useragent`); tích hợp **SponsorBlock hash-prefix SHA-256 4 ký tự** (Opt-in).
- **Tích hợp `react-native-webview` thật & Nút Khiên nổi 1 chạm (`BrowserScreen.tsx`, `HomeScreen.tsx`, `SettingsScreen.tsx`, `App.tsx`):** Hỗ trợ chế độ **YouTube Sạch Full-Screen** (ẩn thanh URL & tab bar), **Nút Khiên tròn nổi (`🛡️`)** bật/tắt VPN DNS tại chỗ cho Chrome đọc truyện, công tắc Opt-in *"Mở thẳng YouTube Sạch khi khởi động"*, 2 nút hành động nhanh trên `HomeScreen`, và sửa lỗi tràn `viewportHeader`.
- **Spotify Real-Time Ad Muter (`AdAudioMuteService.kt`):** Đăng ký trực tiếp `MediaSessionManager.OnActiveSessionsChangedListener` + `MediaController.Callback` để tắt tiếng QC Spotify tức thì (miễn trừ Podcast >= 5 phút, watchdog 45s).
- **Cổng kiểm định CI `pnpm media:check` (15 cổng `verify:all`):** Bổ sung `scripts/run-media-shield-check.ts`, cập nhật `.github/workflows/verify.yml`, `PRIVACY.md` (Mục 11), `docs/YOUTUBE_AND_SPOTIFY_SHIELD.md` và test hồi quy Vitest/Jest.
- **Đồng bộ phiên bản `v1.2.5`:** Android (`versionCode 24`, `versionName "1.2.5"`), iOS (`CURRENT_PROJECT_VERSION = 24`, `MARKETING_VERSION = 1.2.5`) và toàn bộ workspace.

## [1.2.0] - 2026-12-25

### Added — Giai đoạn F: Truyền phát Video sạch QC lên MỌI TV (`Phase 22`)
- **Lõi dò luồng sạch & DLNA/UPnP chống SSRF (`packages/core/src/cast/`):** Bổ sung `mediaStreamExtractor.ts` (lọc đoạn QC HLS/SCTE-35 `#EXT-X-CUE-OUT`, `com.apple.hls.interstitial`, `doubleclick.net`, `dai.google.com`, trả `[]` trên `PROTECTED_DOMAINS`), `dlnaUpnpProtocol.ts` (SSDP `M-SEARCH`, SOAP XML escape 100%, khóa IP LAN RFC1918 chống `CVE-2025-55971` / `CVE-2025-55972`), và `castSessionController.ts` (quản lý kết nối, hàng đợi, tua `-15s/+15s`, âm lượng, phụ đề, tự chuyển tập).
- **Native Bridges:** Android `AdCastModule.kt` (Google Cast & DLNA SSDP/SOAP LAN-only, đăng ký trong `AdVpnPackage.kt`) và iOS `AdAirPlayModule.swift` (mở `AVRoutePickerView` gốc của **Apple AirPlay 2**).
- **Giao diện Điều khiển từ xa mới (`CastRemoteScreen.tsx` & `castBridge.ts`):** Quét TV cùng Wi-Fi, kết nối Google Cast / AirPlay 2 / DLNA, cảnh báo tương thích `.m3u8` cho TV DLNA đời cũ, điều khiển phát/tua/âm lượng/phụ đề/tự chuyển tập, gắn quyền `smart_tv_cast_clean` gói Pro (kèm nút **Thử Sandbox Pro**).
- **Tích hợp `BrowserScreen`, `SettingsScreen` & `App.tsx`:** Nút **Cast lên Smart TV (0s QC)** tự động ẩn trên trang ngân hàng/SSO.
- **Cổng kiểm định CI `pnpm cast:check` (14 cổng `verify:all`):** Bổ sung `scripts/run-cast-check.ts`, cập nhật `.github/workflows/verify.yml`, tài liệu `docs/CLEAN_CAST_AIRPLAY_DLNA.md` và test hồi quy Jest `CastRemoteScreen`.
- **Dự án mã nguồn mở GitHub đã tham khảo (Rule 12):** `react-native-google-cast/react-native-google-cast` (MIT), `xat/castnow` (MIT), `jupnp/jupnp` & `Reynaldo8509/lg-tv-tools`.
- **Đồng bộ phiên bản `v1.2.0`:** Android (`versionCode 23`, `versionName "1.2.0"`), iOS (`CURRENT_PROJECT_VERSION = 23`, `MARKETING_VERSION = 1.2.0`) và toàn bộ workspace.

## [1.1.0] - 2026-12-24

### Added — Giai đoạn F: Android TV / Google TV & Amazon Fire TV (`Phase 21`)
- **Lõi điều hướng D-Pad, Con trỏ ảo & RAM thấp (`packages/core/src/tv/`):** Bổ sung `tvFocusNavigation.ts` (điều hướng 4 chiều D-Pad, con trỏ ảo tự kẹp viewport, nhận diện URL video TV), `tvLowRamProfile.ts` (ngân sách TV Box `1.5GB–2GB RAM`, `maxTrackedDomains = 250`, benchmark `p95 < 5ms`), và `androidTvStoreAudit.ts` (kiểm định 6 tiêu chí Google Play Android TV & Amazon Fire TV).
- **Android TV / Fire TV Native:** Bổ sung vector banner `tv_banner.xml` (`320×180dp`), khai báo `LEANBACK_LAUNCHER`, `android.software.leanback required="false"`, `android.hardware.touchscreen required="false"` trong `AndroidManifest.xml`, và native module `AdTvModule.kt` (`getTvEnvironmentInfo`, `setKeepAwake`, `trimWebViewCache`) đăng ký trong `AdVpnPackage.kt`.
- **Giao diện ngang 10-Foot UI mới:** Bổ sung `tvBridge.ts`, `TvHomeScreen.tsx` (focus ring `#38BDF8` dày 3px, D-Pad 100%, Khiên DNS TV lớn, nút dọn cache WebView RAM thấp), `TvBrowserScreen.tsx` (YouTube TV sạch QC, tự bật/tắt `KeepAwake`, con trỏ ảo điều khiển bằng phím mũi tên Remote, bảo vệ `Vietcombank Safe`). Tích hợp nút mở trong `SettingsScreen.tsx` và tự kích hoạt qua `Platform.isTV` trong `App.tsx`.
- **Cổng kiểm định CI `pnpm tv:check` (13 cổng `verify:all`):** Bổ sung `scripts/run-tv-check.ts`, cập nhật `.github/workflows/verify.yml`, tài liệu phát hành `docs/ANDROID_TV_AND_FIRE_TV_RELEASE.md` và test hồi quy Jest `TvHomeScreen` / `TvBrowserScreen`.
- **Sửa lỗi CI `CodeQL (java-kotlin)`:** Gỡ bỏ đường dẫn JDK cứng của Windows (`org.gradle.java.home`) khỏi `apps/mobile/android/gradle.properties` để Gradle build sạch trên runner Ubuntu.
- **Dự án mã nguồn mở GitHub đã tham khảo (Rule 12):** `truefedex/tv-bro` (BSD-3-Clause), `react-native-tvos/react-native-tvos` (MIT), `celzero/rethink-app` (Apache-2.0) — viết mới sạch theo kiến trúc dự án.
- **Đồng bộ phiên bản `v1.1.0`:** Android (`versionCode 22`, `versionName "1.1.0"`), iOS (`CURRENT_PROJECT_VERSION = 22`, `MARKETING_VERSION = 1.1.0`) và toàn bộ workspace.

## [1.0.5] - 2026-12-23

### Added — Chặn Quảng cáo Xuyên App (Android & iOS Parity)
- **Gói lọc Mobile In-App Ad SDKs (`packages/core/filters/mobile-inapp-sdks.txt`):** Chặn AdMob, AppLovin, Unity Ads, IronSource, Vungle/Liftoff, Pangle, Mintegral, Chartboost, InMobi, Meta Audience Network và Spotify ad trackers mà không đụng tới domain phát nhạc cốt lõi hay `PROTECTED_DOMAINS`.
- **Đồng bộ Android & iOS Local DNS Tunnel (`PacketTunnelProvider.swift`, `compile-mobile.ts`):** Bổ sung `apps/mobile/ios/PacketTunnelExtension/PacketTunnelProvider.swift` (`NEPacketTunnelProvider` local loopback DNS đọc chung `apps/mobile/ios/SharedRulePacks/blocklist.txt` qua App Group `group.com.adfilter`), đồng bộ 1-1 với Android `AdVpnService.kt`.
- **Chrome Secure DNS (DoH) Bypass Guard (`dohBypassGuard.ts`, `AdVpnService.kt`):** Ngăn trình duyệt/SDK lách DNS VPN qua `dns.google`, `cloudflare-dns.com`, `chrome.cloudflare-dns.com`, ... (giữ whitelist & `PROTECTED_DOMAINS`); bổ sung helper phân giải gói app gọi Ad SDK bằng `ConnectivityManager.getConnectionOwnerUid()` trên Android 10+ (API 29+).
- **YouTube / Chrome Share-to-AdFilter (Android & iOS):** Bổ sung `sharedUrlParser.ts`, Android `ACTION_SEND` + `adfilter://open` (`MainActivity.kt`, `SharedUrlHolder.kt`, `AndroidManifest.xml`), iOS `ShareExtension/ShareViewController.swift` + URL Scheme `adfilter` (`Info.plist`), và `BrowserScreen` hỗ trợ `initialUrl` tự mở bản sạch YouTube Mobile.
- **Opt-in Smart Audio Ad Muter (Android-only — Spotify / SoundCloud / Tidal):** Bổ sung `audioAdDetector.ts` (`AudioMuteStateMachine`, miễn trừ Podcast >= 5 phút, watchdog 45s, tôn trọng khi user tự tăng âm lượng), `AdAudioMuteService.kt` (`NotificationListenerService` mặc định TẮT, bảo vệ bằng `BIND_NOTIFICATION_LISTENER_SERVICE`) và `AdMediaModule.kt`. Ẩn hoàn toàn trên iOS đúng quy định Apple Sandbox / Rule 8.
- **Giao diện mới `AppProtectionScreen.tsx`:** Truy cập từ **Cài đặt -> Bảo vệ Xuyên App**, song ngữ `vi`/`en`, hỗ trợ bật/tắt DoH guard, thử nhanh Share-to-AdFilter mở YouTube sạch và mô phỏng Spotify Ad Muter (QC 25s / Bài nhạc tiếp / Podcast 25 phút).
- **Bảo mật & Tuân thủ:** Mở rộng `storeComplianceAudit.ts` lên **13/13** tiêu chí (kiểm tra `BIND_NOTIFICATION_LISTENER_SERVICE` cho `AdAudioMuteService`), cập nhật `PRIVACY.md`, `DATA_SAFETY_AND_PRIVACY_LABELS.md`, `APP_REVIEW_DOSSIER.md`.
- **Dự án mã nguồn mở GitHub đã tham khảo (Rule 12):** `AdguardTeam/AdguardForiOS`, `celzero/rethink-app`, `AdAway/AdAway`, `TeamNewPipe/NewPipe`, `aghontpi/ad-silence`, `adamff-dev/hushify` (viết mới sạch, không sao chép mã GPL).
- **Đồng bộ phiên bản `v1.0.5`:** Android (`versionCode 21`, `versionName "1.0.5"`), iOS (`CURRENT_PROJECT_VERSION = 21`, `MARKETING_VERSION = 1.0.5`) và toàn bộ workspace.

## [1.0.0] - 2026-12-22

### Released — Official Mobile Launch (Completes Stages A–E / Phases 1–20)
- **Phát hành Mobile chính thức (`release/storeLaunchController.ts`):** Diễn tập Staged Rollout `10% → 50% → 100%`, xác minh `AUTO_ROLLBACK` khi crash/lỗi ngân hàng vượt ngưỡng, và xây dựng 5 mẫu phản hồi tiếng Anh cho Reviewer Google Play / Apple App Store (`VpnService`, `specialUse`, Guideline `2.5.2`, `3.1.2`, `5.1.1`/`PrivacyInfo.xcprivacy`).
- **Tài liệu Phát hành & Đồng bộ Store (`docs/STORE_LAUNCH_AND_REVIEW_PLAYBOOK.md`, `docs/RELEASE_NOTES_v1.0.0.md`):** Playbook Staged Rollout Google Play, Phased Release 7 ngày Apple App Store, Release Notes song ngữ `vi`/`en` và nâng đồng bộ `store-assets/`, `FAQ`, `APP_REVIEW_DOSSIER.md`, `website/index.html` lên `v1.0.0` (build `20`).
- **Sẵn sàng Giai đoạn F — Hệ sinh thái Smart TV (`release/smartTvReadiness.ts`, `docs/SMART_TV_PHASE_F_ROADMAP.md`):** Kiểm chứng tái sử dụng `@adfilter/core` (chặn `samsungads`/`lgad`, bảo vệ `PROTECTED_DOMAINS`, nhận diện YouTube TV/Cast, khóa quyền `smart_tv_cast_clean` gói Pro) cho Phase 21–24 (`v1.1.0` → `v2.0.0`).
- **Cổng kiểm định CI `pnpm launch:check`:** Tích hợp vào `pnpm verify:all` (12 cổng kiểm định) và `.github/workflows/verify.yml`.
- **Nâng phiên bản chính thức `v1.0.0`:** Android (`versionCode 20`, `versionName "1.0.0"`), iOS (`CURRENT_PROJECT_VERSION = 20`, `MARKETING_VERSION = 1.0.0`) và toàn bộ workspace.

## [1.0.0-rc.1] - 2026-12-20

### Added & Frozen (Release Candidate)
- **Tài sản Cửa hàng (`store-assets/`):** Metadata song ngữ `vi`/`en` đúng giới hạn ký tự & chính sách cho Google Play (`GOOGLE_PLAY_LISTING.md`), Apple App Store (`APP_STORE_LISTING.md`) và kịch bản 6 ảnh màn hình + video preview 30 giây (`SCREENSHOTS_AND_VIDEO_SCRIPT.md`).
- **Landing Page (`website/`), FAQ & Hỗ trợ:** Xây dựng `website/index.html` + `website/styles.css` dark-mode song ngữ `VI / EN` không tracker ngoài, kèm tài liệu `docs/FAQ_AND_SUPPORT.md`.
- **Cổng Release Candidate & Hồ sơ Review:** Bổ sung `release/releaseCandidateGate.ts` (kiểm tra giới hạn ký tự store, chặn câu quảng bá vi phạm, kiểm tra landing page 0 tracker, kiểm tra Apple numeric `MARKETING_VERSION`), `docs/APP_REVIEW_DOSSIER.md` và CLI `pnpm rc:check`.
- **Cổng kiểm định thống nhất `pnpm verify:all`:** Gom toàn bộ 11 bước kiểm tra từ typecheck/test đến `rc:check` và tích hợp `pnpm rc:check` vào `.github/workflows/verify.yml`.
- **Đóng băng tính năng (Feature Freeze):** Nâng phiên bản lên `1.0.0-rc.1` (Android `versionCode 19`, `versionName "1.0.0-rc.1"`; iOS `CURRENT_PROJECT_VERSION = 19`, `MARKETING_VERSION = 1.0.0` tuân thủ Xcode/App Store Connect).

## [0.18.0] - 2026-12-20

### Added & Improved
- **Cổng nghiệm thu Beta kín (`beta/closedBetaGate.ts`):** Kiểm tra điều kiện **Google Play Closed Testing** (`>= 12` tester Android opt-in liên tục `>= 14` ngày), **Apple TestFlight** (`>= 3` tester iOS), tỷ lệ không crash `>= 99.5%`, `0` blocker và điểm sức khỏe luật AI `>= 0.90`; kèm hướng dẫn chi tiết `docs/CLOSED_BETA_PLAYBOOK.md`.
- **Thu phản hồi & Phân loại Blocker (`beta/betaFeedbackTriage.ts`):** Ẩn danh hóa URL qua `sanitizeReportedUrl`, tự động phân mức `p0_blocker` (ngân hàng/SSO/crash/ngắt VPN), `p1_major` (billing/restore/phát video), `p2_minor` và `p3_ux`.
- **Theo dõi Dashboard AI & CI (`beta/betaAiMonitor.ts`):** Kết nối `OpsMetricsRegistry`, mô phỏng đoàn hệ 14 tester Android + 6 tester iOS qua 14 ngày Beta và tích hợp CLI `pnpm beta:readiness` vào `.github/workflows/verify.yml`.
- **Tinh chỉnh Onboarding (`OnboardingScreen.tsx`, `i18n.ts`, `App.tsx`):** Bổ sung badge **Beta kín** song ngữ Việt/Anh, thẻ mẹo giữ Khiên DNS chạy nền 24/7 trên Samsung/Xiaomi/Oppo, bộ chọn nhanh mức bảo vệ khởi đầu (**Cơ bản / Nghiêm ngặt**) và test hồi quy Jest trong `MobileUiFlows.test.tsx`.
- Đồng bộ nâng phiên bản lên `v0.18.0` trên Android (`versionCode 18`), iOS (`MARKETING_VERSION = 0.18.0`, `CURRENT_PROJECT_VERSION = 18`) và toàn bộ workspace.

## [0.17.0] - 2026-12-19

### Added, Changed & Fixed
- **Ma trận hồi quy 9 thiết bị (`hardening/deviceRegressionMatrix.ts`):** Bao phủ 5 máy Android (Samsung S24, Samsung A55, Xiaomi 14, Oppo Reno 12, Pixel 9) và 4 máy iOS (iPhone 12, 14, 15 Pro, 16 Pro), kèm tài liệu QA chống OEM giết VPN nền `docs/DEVICE_REGRESSION_QA.md`.
- **Tối ưu Pin/RAM & Sửa rò rỉ bộ nhớ `DnsStatsTracker`:** Giới hạn `blockedCounts` (`maxTrackedDomains = 500`, đào thải mục tần suất thấp nhất) để tránh tràn RAM trước domain DGA; thêm `hardening/perfBatteryBenchmark.ts` kiểm soát `p95 < 5ms` và ước tính pin nền `<= 2.5%/24h`.
- **Đa ngôn ngữ toàn bộ 4 tab & Accessibility (`TalkBack` / `VoiceOver`):** Mở rộng `apps/mobile/src/i18n.ts` cho `HomeScreen`, `StatsScreen`, `BrowserScreen` và bổ sung `accessibilityLabel`, `accessibilityHint`, `accessibilityState`, `accessibilityLiveRegion` xuyên suốt `App.tsx` và các màn hình chính.
- **Sửa lỗi ưu tiên trên `BrowserScreen`:** Tách `activeUrl` khỏi `urlInput` để việc gõ từng ký tự không làm bắn `getShieldPreferences()` hay ghi telemetry sớm; bổ sung kiểm thử hồi quy i18n/a11y và lỗi gõ URL trong `MobileUiFlows.test.tsx`.
- **Soak Test 72 giờ & CI (`hardening/soakTest72h.ts`):** Mô phỏng 72.000 truy vấn DNS liên tục trong 72 giờ kèm kiểm tra OTA hash/Kill-Switch mỗi 6h và Entitlement mỗi 24h (`0` false-positive `PROTECTED_DOMAINS`); tích hợp `pnpm hardening:soak` vào `.github/workflows/verify.yml`.
- Đồng bộ nâng phiên bản lên `v0.17.0` trên Android (`versionCode 17`), iOS (`MARKETING_VERSION = 0.17.0`, `CURRENT_PROJECT_VERSION = 17`) và toàn bộ workspace.

## [0.16.0] - 2026-12-18

### Added & Security
- **Pháp lý & Quyền riêng tư:** Cập nhật `PRIVACY.md` (bổ sung Google Play Billing / StoreKit 2 & xóa dữ liệu), tạo `TERMS.md`, hồ sơ khai báo `docs/DATA_SAFETY_AND_PRIVACY_LABELS.md` và Apple Privacy Manifest `apps/mobile/ios/AdFilterMobile/PrivacyInfo.xcprivacy` (`NSPrivacyTracking = false`, `UserDefaults` `CA92.1`).
- **Bảo mật ứng dụng & CI:** Bật **R8 + `shrinkResources`** cho Android release cùng quy tắc ProGuard, bổ sung `network_security_config.xml` (tắt cleartext, gắn `<pin-set>` OTA/API), xóa key vị trí rỗng `NSLocationWhenInUseUsageDescription` trong `Info.plist`, xây dựng `security/secretScanner.ts` và workflow `.github/workflows/security-codeql.yml` (CodeQL `javascript-typescript`, `java-kotlin`, lịch tuần `swift`).
- **Hạ tầng Production (`deploy/` & `infra/`):** Thêm `deploy/docker-compose.prod.yml` (cô lập mạng nội bộ Postgres, container API read-only non-root), `deploy/Caddyfile` (TLS 1.3 + HSTS + body 128KB), `deploy/nginx.rate-limit.conf`, `deploy/.env.example`, script `infra/postgres-backup.sh` / `infra/postgres-restore.sh` (gzip + GPG AES-256 + SHA-256) và `infra/INFRA_RUNBOOK.md`.
- **Pentest nhẹ & Tuân thủ Store:** Bổ sung `security/apiOtaPentest.ts` (12 vector chống HTTP downgrade, SSRF, path traversal, sai lệch hash OTA, placeholder pin, burst rate-limit, prototype pollution, payload > 128KB), `security/storeComplianceAudit.ts` (12 tiêu chí Google Play & App Store), CLI `pnpm security:audit` tích hợp vào `.github/workflows/verify.yml` và tài liệu `docs/STORE_COMPLIANCE_CHECKLIST.md`.
- Đồng bộ nâng phiên bản lên `v0.16.0` trên Android (`versionCode 16`), iOS (`MARKETING_VERSION = 0.16.0`, `CURRENT_PROJECT_VERSION = 16`) và toàn bộ workspace.

## [0.15.0] - 2026-12-17

### Added
- Xây dựng **Bảng SKU & Ma trận quyền lợi Free / Pro** (`billing/subscriptionCatalog.ts`): định nghĩa 2 gói `adfilter_pro_monthly` & `adfilter_pro_yearly` (dùng thử 7 ngày), `PRO_FEATURE_MATRIX` (9 quyền lợi) và `FREE_CUSTOM_RULES_LIMIT = 20`.
- Xây dựng **EntitlementEngine & Trình giả lập Sandbox** (`billing/entitlementEngine.ts`): kiểm định biên lai Google Play / App Store (`pending`, `purchased`, `renewed`, `grace_period`, `expired`, `revoked`), hỗ trợ khôi phục giao dịch, hủy gia hạn tự động nhưng giữ quyền Pro tới hết chu kỳ và tự động hạ cấp về Free khi hết hạn hoặc bị thu hồi.
- Tích hợp **Bridge Thanh toán Native + JS**: `AdBillingModule.kt` (đăng ký trong `AdVpnPackage.kt`) cho Google Play Billing v7+ trên Android, `AdStoreKitManager.swift` & `AdStoreKitModule.m` cho StoreKit 2 trên iOS, cùng `apps/mobile/src/billing/billingBridge.ts` hỗ trợ Fallback Sandbox offline khi chưa kết nối Store thật.
- Xây dựng **Màn hình Gói AdFilter Pro (`SubscriptionScreen.tsx`)** gắn vào `SettingsScreen.tsx` & `App.tsx`: hỗ trợ nâng cấp Tháng/Năm (7 ngày dùng thử), hủy gia hạn, khôi phục giao dịch, mở trang quản lý Store và xem ma trận quyền lợi 2 ngôn ngữ Việt/Anh, kèm tài liệu `docs/BILLING_SANDBOX_GUIDE.md`.
- Áp dụng **Cổng hạn mức 20 luật tùy chỉnh Free/Pro** trong `apps/mobile/src/vpn/vpnBridge.ts` (`importUserCustomRules` & `checkCustomRulesQuota`) và bổ sung kiểm thử hồi quy UI Jest trong `apps/mobile/__tests__/MobileUiFlows.test.tsx`.
- Đồng bộ nâng phiên bản lên `v0.15.0` trên Android (`versionCode 15`) và iOS (`MARKETING_VERSION = 0.15.0`, `CURRENT_PROJECT_VERSION = 15`), mở đầu **Giai đoạn E**.

## [0.14.0] - 2026-12-16

### Added
- Xây dựng bộ **Benchmark 20 sự kiện YouTube lịch sử** (`aiOps/youtubeAiBenchmark.ts`): kiểm định tỷ lệ vá đúng và an toàn qua Cổng Quy tắc 7 cho AI Sentinel trên các bề mặt `watch`, `shorts`, `home`, `player_json`, `feed` (đạt 20/20 = `100%`).
- Xây dựng hệ thống **Red-team Prompt Injection & Làm sạch DOM** (`aiOps/promptInjectionGuard.ts`): `sanitizeUntrustedDomForPrompt()` lọc payload XSS/jailbreak/lệnh chiếm quyền và bộ `RED_TEAM_INJECTION_SUITE` (8 kịch bản tấn công bị vô hiệu hóa `100%`).
- Xây dựng bộ **Giám sát ngân sách Token & Quota Fallback** (`aiOps/tokenBudgetGuard.ts`): `TokenBudgetTracker` tự động hạ tầng `primary_pro -> fallback_flash` khi chạm 80% ngân sách hoặc lỗi 429 và ngắt về `offline_deterministic` tại trần `$5.00/ngày`.
- Xây dựng hệ thống **Vận hành Metrics & Runbook 2h sáng**: `OpsMetricsRegistry` (`aiOps/opsMetrics.ts`) xuất chuẩn Prometheus/Grafana, dashboard mẫu `docs/grafana-ai-ops-dashboard.json` (6 panel), tài liệu trực sự cố `docs/RUNBOOK_YOUTUBE_2AM.md` và CLI `scripts/run-ai-ops-eval.ts` (`pnpm ai:eval-ops`).
- Tích hợp `sanitizeDomTokensForDiagnostics()` & `getLocalAiOpsHealthSummary()` vào `apps/mobile/src/vpn/vpnBridge.ts` kèm test hồi quy Jest trong `MobileUiFlows.test.tsx`.
- Đồng bộ nâng phiên bản lên `v0.14.0` trên cả Android (`versionCode 14`) và iOS (`MARKETING_VERSION = 0.14.0`, `CURRENT_PROJECT_VERSION = 14`), hoàn tất trọn vẹn **Giai đoạn D (Phase 10–14)**.

## [0.13.0] - 2026-12-10

### Added
- Xây dựng hệ thống phân tầng cập nhật **OTA 3 lớp & Tuân thủ Store** (`ota/otaTierPolicy.ts` & `docs/STORE_OTA_POLICY.md`): đối chiếu Google Play Malicious Behavior & Apple App Store Guideline 2.5.2; cho phép Tier 1 (Rule Pack JSON) + Tier 2 (WebView/Safari script ký số Ed25519 trong sandbox) và chặn tuyệt đối Tier 3 (`.dex`, `.so`, `.dylib`, `.swift`, `.kt`) qua OTA.
- Xây dựng bộ điều phối **Staged Rollout 10% -> 50% -> 100%** (`ota/stagedRollout.ts`): chia bucket 0..99 bằng SHA-256 không PII (`computeRolloutBucket`) và tự động quay lui (`AUTO_ROLLBACK`) khi tỷ lệ crash, chặn nhầm hoặc lỗi truy cập ngân hàng tăng vượt ngưỡng.
- Xây dựng **Remote Kill-Switch theo Domain** (`ota/domainKillSwitch.ts`): cho phép tắt khẩn cấp chặn quảng cáo ở cả 3 tầng DNS / Cosmetic / WebView trên domain & mọi subdomain kèm TTL và kiểm tra revision.
- Xây dựng bộ diễn tập khôi phục sự cố ngân hàng `< 15 phút` (`ota/incidentDrill.ts`, CLI `scripts/run-incident-drill.ts`, `pnpm ota:drill`): giả lập sự cố trên `login.vietcombank.com.vn` và chứng minh khôi phục hoàn chỉnh sau 300s (`< 900s` SLA).
- Tích hợp `DomainKillSwitchStore` & `validateOtaStoreCompliance()` vào `apps/mobile/src/vpn/vpnBridge.ts` và bổ sung test hồi quy Jest trong `MobileUiFlows.test.tsx`.
- Đồng bộ nâng phiên bản lên `v0.13.0` trên cả Android (`versionCode 13`) và iOS (`MARKETING_VERSION = 0.13.0`, `CURRENT_PROJECT_VERSION = 13`).

## [0.12.0] - 2026-12-10

### Added
- Xây dựng Pipeline gom & phân loại domain quảng cáo từ nguồn công khai (`dnsAi/dnsFeedCurator.ts`): hỗ trợ EasyList, AdGuard DNS, ABPVN & Hosts, tự phân loại (`ads`, `tracker`, `malware`, `phishing`, `vietnam_ads`), loại trùng subdomain dư thừa và bảo vệ hạ tầng cốt lõi (`CORE_INFRA_ALLOWLIST`), YouTube và `PROTECTED_DOMAINS`.
- Xây dựng bộ kiểm định chặn nhầm trên **1.000 tên miền thông dụng** (`dnsAi/topSitesSafetyAudit.ts`): `buildTop1000CommonDomains()` & `auditCandidateRulesAgainstTopSites()` tự động phát hiện và loại bỏ các luật gây false positive (`0` chặn nhầm).
- Xây dựng trình biên dịch kiểm soát giới hạn `<= 150.000` luật/blocker iOS, xác minh chữ ký **Ed25519 + SHA-256** và trình tự động quay lui (`RulePackRollbackManager` trong `dnsAi/rulePackSigner.ts`), kèm CLI ký số `scripts/sign-rule-pack.ts` (`pnpm rules:sign`) dùng `node:crypto` Ed25519 thật và test `rulePackSigner.test.ts`.
- Bổ sung workflow phát hành gói luật ký số `.github/workflows/rule-pack-release.yml` (đọc khóa từ GitHub Secrets, không lộ private key, kiểm định artifact `manifest.signed.json`).
- Tích hợp xác minh chữ ký & rollback tự động đồng bộ trên cả **Android** (`vpnBridge.ts`: `applySignedAndroidRulePack`) và **iOS** (`iosBlockerBridge.ts`: `applySignedIosRulePack`) cùng test hồi quy Jest trong `MobileUiFlows.test.tsx`.
- Đồng bộ nâng phiên bản lên `v0.12.0` trên cả Android (`versionCode 12`) và iOS (`MARKETING_VERSION = 0.12.0`, `CURRENT_PROJECT_VERSION = 12`).

## [0.11.0] - 2026-12-09

### Added
- Xây dựng lõi **AI Sentinel** (`sentinel/aiSentinelCore.ts`): hàm sinh prompt đầy đủ ngữ cảnh DOM/JSON diff, log lỗi, rule hiện tại & selector chết (`buildSentinelPrompt`), chuẩn JSON Schema `SENTINEL_PATCH_JSON_SCHEMA`, trình kiểm tra `parseAndValidateSentinelProposal()` và bộ đề xuất tất định `proposePatchFromDiff()`.
- Xây dựng lớp khóa phạm vi & giới hạn tỷ lệ (`sentinel/sentinelSandbox.ts`): chỉ cho phép sửa trong `packages/core/filters/`, `packages/core/src/cosmetic/`, `packages/core/src/stealth/scriptlets/`, chuẩn hóa tên nhánh `ai/<domain>-<date>` và thực thi giới hạn **1 PR AI/domain/ngày**.
- Xây dựng **Cổng an toàn Quy tắc 7** (`sentinel/sentinelSafetyGate.ts`) và **Vòng lặp tự sửa tối đa 3 lần** (`sentinel/sentinelSelfHealLoop.ts`): chặn tuyệt đối `#movie_player`, `video`, `body`, `html`, rule chung không gắn domain và `PROTECTED_DOMAINS`; biên dịch thử Android/iOS (`<= 150.000` luật); **dừng ngay lập tức** nếu điểm `eval` tụt dưới baseline.
- Xây dựng trình tạo Draft PR tiếng Việt kèm bảng bằng chứng Trước/Sau (`sentinel/sentinelPrBuilder.ts`), bộ diễn tập 7 ngày lịch sử `HISTORICAL_DRY_RUN_INCIDENTS`, CLI `scripts/run-ai-sentinel.ts` (`pnpm sentinel:dry-run`) và workflow `.github/workflows/ai-sentinel-propose.yml`.
- Tích hợp kiểm tra chẩn đoán cục bộ `previewSentinelSafetyCheck()` vào `apps/mobile/src/vpn/vpnBridge.ts` kèm test hồi quy Jest trong `MobileUiFlows.test.tsx`.
- Đồng bộ nâng phiên bản lên `v0.11.0` trên cả Android (`versionCode 11`) và iOS (`MARKETING_VERSION = 0.11.0`, `CURRENT_PROJECT_VERSION = 11`).

## [0.10.0] - 2026-12-08

### Added
- Xây dựng bộ dữ liệu **33 Golden Pages** (`watchers/goldenPages.ts`: 3 trang YouTube Mobile + 15 báo/cổng tin Việt Nam + 15 trang quốc tế) và hàm `evaluateGoldenHealth()` đánh giá tỷ lệ quảng cáo lọt, selector hit-rate, độ trễ tua và bảo vệ phần tử `#movie_player`/`video`.
- Xây dựng trình theo dõi phát hành trình duyệt & diff cấu trúc DOM/JSON (`watchers/changeDetector.ts`): phân tích ghi chú `chrome_beta`, `chrome_canary`, `android_webview_beta`, `ios_safari_beta` qua `analyzeBrowserReleaseNote()` và so sánh biến đổi class QC / `ytInitialPlayerResponse` / `ytcfg` qua `diffDomAndJsonStructure()`.
- Xây dựng bộ thu thập thống kê hiệu quả selector ẩn danh (`watchers/selectorTelemetry.ts`): `SelectorTelemetryCollector` mặc định **TẮT (Opt-in)**, cắt bỏ 100% URL đầy đủ (chỉ giữ `host`), tự động bỏ qua `PROTECTED_DOMAINS`, và bổ sung Mục 7 trong `PRIVACY.md`.
- Xây dựng bộ ngưỡng cảnh báo & Canary CLI (`watchers/watcherAlerts.ts`, `scripts/run-canary-watchers.ts`, `.github/workflows/canary-watchers.yml`): quét đa Mobile UA hằng ngày, hỗ trợ cờ `--simulate-youtube-rename`, tự động tạo Issue tiếng Việt khi `shouldOpenIssue = true`, kèm test giả lập "YouTube đổi class" (`watcherAlerts.test.ts`).
- Tích hợp Opt-in Selector Telemetry vào `vpnBridge.ts`, `BrowserScreen.tsx` và bổ sung test hồi quy bảo mật trong `MobileUiFlows.test.tsx`.
- Đồng bộ nâng phiên bản lên `v0.10.0` trên cả Android (`versionCode 10`) và iOS (`MARKETING_VERSION = 0.10.0`, `CURRENT_PROJECT_VERSION = 10`).

## [0.9.0] - 2026-12-07

### Added
- Xây dựng hệ thống Chế độ Bảo vệ (`protectionModes.ts`): hỗ trợ 3 mức `basic`, `strict`, `custom` (chống Tracker, Malware, Phishing) kèm bộ phân loại mối đe dọa `evaluateThreatHost()` và mở rộng `DnsFilterConfig`.
- Xây dựng Trình quản lý Luật Tùy chỉnh (`customRulesManager.ts`): phân tích, kiểm tra hợp lệ và Import/Export danh sách luật ABP / Hosts an toàn, giữ nguyên luật cosmetic `##` và tự động bảo vệ `PROTECTED_DOMAINS`.
- Xây dựng Widget Màn hình Chính (Home Screen Widgets) cho cả Android (`ShieldAppWidgetProvider.kt`, `shield_widget.xml`, `shield_widget_info.xml` trong `AndroidManifest.xml`) và iOS (`AdFilterWidgetExtension/ShieldWidget.swift`).
- Xây dựng Trình báo lỗi Quảng cáo lọt / Trang hỏng chuẩn Quyền riêng tư (`feedbackReporter.ts`): `sanitizeReportedUrl()` loại bỏ query/hash/userinfo nhạy cảm, `FeedbackReportQueue` bắt buộc xác nhận đồng ý từng báo cáo (Per-report Opt-in) và cập nhật Mục 6 trong `PRIVACY.md`.
- Tích hợp toàn bộ tính năng vào `vpnBridge.ts`, `SettingsScreen.tsx` (chọn Protection Mode & Import/Export Custom Rules), `BrowserScreen.tsx` (Per-report Opt-in Issue Reporter) và bổ sung test hồi quy UI trong `MobileUiFlows.test.tsx`.
- Đồng bộ nâng phiên bản lên `v0.9.0` trên cả Android (`versionCode 9`) và iOS (`MARKETING_VERSION = 0.9.0`, `CURRENT_PROJECT_VERSION = 9`).

## [0.8.0] - 2026-12-06

### Added
- Xây dựng bộ trang kiểm thử cố định theo User-Agent di động `mobileFixtures.ts` (16 mẫu kiểm thử đại diện cho báo chí Việt Nam, quốc tế, YouTube Mobile và Ngân hàng/Thanh toán/SSO) + hàm `runMobileFixtureSuite()` và test Vitest.
- Xây dựng bộ benchmark hiệu năng độ trễ tra cứu DNS `dnsBenchmark.ts` (`runDnsLookupBenchmark` trên 50.000 tên miền, đạt ngân sách `p95LatencyMs < 5 ms`).
- Xây dựng bộ kiểm thử Fuzzing tất định (600 chuỗi đầu vào nhiễu/Unicode/quá dài) & hồi quy an toàn 100% danh sách bảo vệ cứng `PROTECTED_DOMAINS` (`fuzzAndSafety.test.ts`).
- Bổ sung bộ kiểm thử hồi quy giao diện React Native `MobileUiFlows.test.tsx` (luồng `SettingsScreen`: đổi Upstream DNS Quad9, thêm/gỡ Whitelist Domain & App, kiểm tra Opt-in Telemetry mặc định `false`; luồng `BrowserScreen`: bảo vệ Vietcombank Safe, Element Picker, khóa cấm `#movie_player`).
- Mở rộng GitHub Actions workflow `.github/workflows/verify.yml` kiểm định tự động sự toàn vẹn của `assets/blocklist.txt` (Android) và 4 gói `SharedRulePacks/blocker-*.json` (iOS ≤ 150.000 luật).
- Đồng bộ nâng phiên bản lên `v0.8.0` trên cả Android (`versionCode 8`) và iOS (`MARKETING_VERSION = 0.8.0`, `CURRENT_PROJECT_VERSION = 8`).

## [0.7.0] - 2026-12-03

### Added
- Xây dựng module `iosDnsProfile.ts` trong `@adfilter/core`: định nghĩa 4 cấu hình DNS-over-HTTPS / DoT chuẩn Apple (`AdGuard DNS DoH`, `Cloudflare 1.1.1.1`, `Quad9 Security`, `Google Public DNS`) và trình sinh cấu hình `.mobileconfig` XML hợp lệ.
- Xây dựng **Safari Web Extension (Manifest V3)** cho Safari iOS (`apps/mobile/ios/AdFilterSafariExtension/`): `manifest.json` MV3, `content.js` tiêm Cosmetic CSS & YouTube Mobile Ad Defuser ở `document_start` (bỏ qua 100% ngân hàng/thanh toán/SSO) và `SafariWebExtensionHandler.swift` đọc Whitelist + luật tùy chỉnh từ App Group `group.com.adfilter`.
- Xây dựng tầng Native Swift cho iOS DNS & Trình duyệt tích hợp: `AdIosDnsManager.swift` + `AdIosDnsModule.m` (cấu hình DNS mã hóa toàn hệ thống qua `NEDNSSettingsManager`) và `AdWkWebViewCoordinator.swift` (nạp `WKUserScript` ở `.atDocumentStart` + biên dịch `WKContentRuleList`).
- Xây dựng cầu nối TypeScript `iosDnsAndSafariBridge.ts` và nâng cấp `IosBlockerScreen.tsx` thành trung tâm điều khiển iOS hoàn chỉnh (**4 Safari Content Blockers + Safari Web Extension MV3 + DNS-over-HTTPS**).
- Bổ sung bài kiểm định chất lượng Safari iOS Eval (`iosSafariEval.test.ts` đạt ngưỡng `recall >= 85%`, `precision >= 90%`, `0` false-positive) và đồng bộ nâng phiên bản lên `v0.7.0` trên cả Android (`versionCode 7`) & iOS (`MARKETING_VERSION = 0.7.0`, `CURRENT_PROJECT_VERSION = 7`).

## [0.6.0] - 2026-12-02

### Added
- Nâng cấp bộ biên dịch iOS (`packages/core/src/compile/ios.ts` & `compile-mobile.ts`) tự động phân mảnh và đồng bộ 4 gói Safari Content Blocker JSON (`blocker-general.json`, `blocker-adnetworks.json`, `blocker-trackers.json`, `blocker-vietnam.json`) tuân thủ giới hạn `150.000` luật / blocker vào `apps/mobile/ios/SharedRulePacks/`.
- Xây dựng tầng Swift iOS dùng chung App Group `group.com.adfilter`: `AppGroupRuleStore.swift` (ghi đè an toàn atomic có kiểm định định dạng mảng JSON) và `ContentBlockerRequestHandler.swift` cho 4 target Safari Content Blocker Extension.
- Xây dựng Native Module Swift `AdIosBlockerModule.swift` & `AdIosBlockerModule.m` tích hợp `SFContentBlockerManager` (`getStateOfContentBlocker`, `reloadContentBlocker` kèm đo thời gian nạp `loadTimeMs`) và `BGAppRefreshTask` tự động làm mới gói luật nền mỗi 24 giờ.
- Xây dựng cầu nối TypeScript `iosBlockerBridge.ts` và màn hình **Quản lý Safari Content Blocker (iOS)** (`IosBlockerScreen.tsx`) hiển thị hướng dẫn bật trong *Settings → Safari → Extensions*, trạng thái từng blocker, số lượng luật và nút nạp lại bộ lọc ngay.
- Đồng bộ nâng phiên bản lên `v0.6.0` trên cả Android (`versionCode 6`) và iOS (`MARKETING_VERSION = 0.6.0`, `CURRENT_PROJECT_VERSION = 6`).

## [0.5.0] - 2026-12-01

### Added
- Xây dựng bộ cập nhật gói luật từ xa an toàn `ruleUpdater.ts` trong `@adfilter/core`: kiểm tra `rulesVersion`, `ETag`, hạn hiệu lực manifest, xác minh độ toàn vẹn bằng hàm băm `SHA-256` thuần TypeScript (chạy trực tiếp trên React Native Hermes), hỗ trợ kiểm tra chữ ký `Ed25519` và tự động quay lui (`rollback`) về gói luật ổn định trước đó nếu phát hiện sai lệch.
- Xây dựng bộ định nghĩa & kiểm định kiến trúc iOS `iosPackManifest.ts`: khai báo App Group `group.com.adfilter`, 4 nhóm target Xcode (`Main App`, `4 Safari Content Blockers`, `Safari Web Extension`, `DNS Settings`) và trình kiểm tra tự động giới hạn `150.000` luật / Content Blocker của Apple.
- Hoàn thiện bộ tài liệu tuân thủ cửa hàng & phát hành: `PRIVACY.md` (khai báo `VpnService`, Google Play Data Safety & Apple App Privacy Labels theo Quy tắc 8), `docs/ANDROID_ALPHA_RELEASE.md` (quy trình đóng gói `.aab`, Staged Rollout 10% -> 50% -> 100% & Rollback) và `docs/IOS_ARCHITECTURE.md`.
- Bổ sung hệ thống đa ngôn ngữ `vi` / `en` (`apps/mobile/src/i18n.ts`), màn hình chào mừng `OnboardingScreen.tsx` (kèm công tắc báo cáo sự cố ẩn danh Opt-in mặc định **TẮT**) và tích hợp mục cập nhật Rule Pack OTA + chuyển ngôn ngữ ngay trong `SettingsScreen.tsx` & `App.tsx`.

## [0.4.0] - 2026-11-30

### Added
- Xây dựng engine lọc phần tử quảng cáo `cosmeticEngine.ts` trong `@adfilter/core`: phân giải CSS selector theo tên miền, tích hợp danh sách selector ẩn quảng cáo an toàn cho YouTube Mobile (`m.youtube.com`), khóa cấm tuyệt đối các selector nguy hiểm (`#movie_player`, `video`, `body`, `html`) và tự động bỏ qua 100% trang ngân hàng/thanh toán/SSO (`PROTECTED_DOMAINS`).
- Xây dựng hàm `sanitizeYouTubePayload` và bộ sinh script tiêm WebView `webViewInject.ts` (`buildMobileInjectScript`, `shouldInterceptWebViewRequest`, `normalizePickedSelector`) giúp gỡ bỏ các trường `adPlacements`, `playerAds`, `adSlots` khỏi JSON player YouTube ở thời điểm `document-start`, tự động bấm nút bỏ qua quảng cáo và hỗ trợ chế độ chạm chọn phần tử cảm ứng (Element Picker).
- Xây dựng cổng đánh giá chất lượng tự động `mobileBrowserEval.ts` (`evaluateMobileBrowserProtection`) trên bộ mẫu Golden Dataset di động đạt `precision = 1.0`, `recall = 1.0` (`>= 0.90`) và `0` false-positive trên luồng phát video chính & cổng ngân hàng.
- Mở rộng `VpnPreferencesStore.kt`, `AdVpnModule.kt` và `vpnBridge.ts` để lưu trữ bền vững các luật Cosmetic tùy chỉnh của người dùng.
- Xây dựng màn hình **Trình Duyệt Bảo Vệ** (`BrowserScreen.tsx`) và nâng cấp thanh điều hướng `App.tsx` lên 4 tab chuyên biệt (**Khiên DNS**, **Trình Duyệt**, **Nhật Ký**, **Cài Đặt**).

## [0.3.0] - 2026-11-29

### Added
- Bổ sung bộ quản lý nhật ký truy vấn DNS giới hạn dung lượng (Ring Buffer `DnsStatsTracker` tối đa 100 bản ghi gần nhất), thống kê Top tên miền bị chặn và cấu hình `ShieldPreferences` trong `@adfilter/core`.
- Xây dựng `VpnPreferencesStore.kt` lưu trữ bền vững trên Android (`SharedPreferences`): lựa chọn máy chủ Upstream DNS (`Cloudflare`, `Google`, `Quad9`), công tắc bộ lọc Quốc tế / Việt Nam, tự khởi động cùng hệ thống, danh sách Whitelist tên miền và Whitelist ứng dụng (`packageName`).
- Xây dựng `BootCompletedReceiver.kt` tự động khôi phục Khiên VPN sau khi khởi động lại thiết bị Android (`BOOT_COMPLETED`) nếu người dùng bật tùy chọn tự khởi động.
- Nâng cấp `AdVpnService.kt`: hỗ trợ địa chỉ giao diện `TUN` Dual-Stack IPv4 + IPv6 (`fd00:1:fd00:1:fd00:1:fd00:1/128`), định tuyến DNS IPv6 (`2606:4700:4700::1111/128`), loại trừ ứng dụng nằm trong Per-App Whitelist bằng `addDisallowedApplication(pkg)` và ghi nhận nhật ký DNS theo thời gian thực.
- Mở rộng giao diện ứng dụng di động `apps/mobile` lên 3 tab chuyên biệt: **Khiên Bảo Vệ** (`HomeScreen.tsx`), **Nhật Ký DNS** (`StatsScreen.tsx`) và **Cài Đặt & Whitelist** (`SettingsScreen.tsx`).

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
