# Hồ sơ Review Cửa hàng — Google Play & Apple App Store (`v1.0.5`)

Tài liệu sao chép trực tiếp khi nộp kiểm duyệt trên **Google Play Console** và **App Store Connect**.

---

## 1. Google Play Console — VpnService & Foreground Service Declaration

### Bản khai `VpnService` (English — dán vào Play Console)
> AdFilter Mobile uses `android.net.VpnService` strictly to create an on-device local loopback TUN interface that intercepts DNS queries (`10.0.0.3/32` and `2606:4700:4700::1111/128`) and filters known ad/tracker domains locally. **No user traffic is routed through remote VPN servers operated by AdFilter**, and the app never decrypts HTTPS or collects browsing history. Legitimate DNS queries go straight to the user's chosen public resolver (Cloudflare `1.1.1.1`, Google `8.8.8.8`, or Quad9 `9.9.9.9`). Banking, payment, and SSO domains (`PROTECTED_DOMAINS`) are always bypassed.

### Bản khai Tiếng Việt (lưu trữ nội bộ)
- AdFilter Mobile chỉ dùng `android.net.VpnService` cho đường hầm cục bộ trong máy để lọc tên miền quảng cáo/trình theo dõi ở tầng DNS. Không có máy chủ VPN trung gian, không giải mã HTTPS, không thu thập lịch sử duyệt web.

### Foreground Service `specialUse` (`local_dns_ad_filter`)
- **Subtype:** `local_dns_ad_filter`
- **Justification:** Keeps the user-initiated local DNS shield active while the user browses other apps, displaying a persistent foreground notification with immediate stop control.

### Optional `NotificationListenerService` (`AdAudioMuteService`, Opt-in OFF by default)
- **Justification:** Strictly opt-in helper for users who want to temporarily mute `STREAM_MUSIC` during detected audio ads (e.g., Spotify/SoundCloud/Tidal). Reads only active `MediaSession` metadata in volatile RAM, never reads message bodies, never stores or uploads notification data, exempts podcasts >= 5 minutes, and enforces a 45-second watchdog restore. Protected by `android.permission.BIND_NOTIFICATION_LISTENER_SERVICE`.

### Share-to-AdFilter (`ACTION_SEND`)
- **Justification:** Allows users to share a YouTube or Chrome HTTP/HTTPS link directly into AdFilter's built-in privacy browser. Rejects unsafe schemes (`javascript:`, `file:`, `data:`).

### App Access & Billing Test Instructions (Play Reviewers)
- **Login required:** No (zero account registration required).
- **Demo Video Checklist (<= 60s):**
  1. Launch app -> Onboarding -> choose Basic -> tap Start Protecting.
  2. Toggle DNS Shield ON -> show persistent local notification.
  3. Open Built-in Browser -> verify Banking site (`vcbdigibank.vietcombank.com.vn`) bypass badge.
  4. Open Settings -> AdFilter Plan -> demonstrate Play Billing subscription screen & cancellation instructions.

---

## 2. Apple App Store Connect — App Review Notes (English)

```text
Thank you for reviewing AdFilter Mobile (version 1.0.5, build 21).

Architecture & Privacy:
- AdFilter Mobile is a local DNS Shield & Privacy Browser. No user account or login is required.
- All browsing history and DNS statistics stay strictly on-device (NSPrivacyTracking = false, PrivacyInfo.xcprivacy declares CA92.1 for UserDefaults App Group sharing).
- No HTTPS decryption, no root CA certificates, and banking/payment/SSO domains (PROTECTED_DOMAINS) are hard-bypassed.

Guideline 2.5.2 (OTA Rule Packs):
- Remote updates deliver only declarative filter rule JSON packs and signed WebView/Safari JS assets. No executable native binaries are ever downloaded outside the App Store.

Guideline 3.1.1 & 3.1.2 (StoreKit 2 Subscriptions):
- Subscriptions (adfilter_pro_monthly, adfilter_pro_yearly with 7-day free trial when eligible) use Apple StoreKit 2 exclusively.
- To test Sandbox / entitlement flow: go to Settings -> AdFilter Plan (Upgrade / Restore). Auto-renewal cancellation and restore instructions are shown transparently inside SubscriptionScreen and TERMS.md.

Safari Extensions & Cross-App Protection:
- 4 modular Safari Content Blockers (General, AdNetworks, Trackers, Vietnam) each stay strictly under Apple's 150,000-rule limit.
- Optional local DNS `NEPacketTunnelProvider` (`PacketTunnelExtension`) reads the identical compiled `blocklist.txt` from App Group `group.com.adfilter` and bypasses `PROTECTED_DOMAINS` with zero remote VPN traffic.
- `ShareExtension` hands off user-shared HTTP/HTTPS links via `adfilter://open?url=...` into the built-in browser.
- Android-only Audio Ad Muter is completely excluded on iOS to respect Apple Sandbox policies.
```

---

## 3. Checklist kỹ thuật cuối cùng trước khi bấm Submit
- [ ] Chạy **`pnpm verify:all`** đạt `100%` xanh trên nhánh phát hành.
- [ ] Thay thế 2 SPKI SHA-256 placeholder trong `apps/mobile/android/app/src/main/res/xml/network_security_config.xml` bằng chứng chỉ production thật.
- [ ] Thiết lập biến môi trường / Gradle property `ADFILTER_UPLOAD_STORE_FILE` để ký `.aab` bằng upload keystore thật (không commit keystore).
- [ ] Mở Xcode trên máy Mac, gắn `apps/mobile/ios/AdFilterMobile/PrivacyInfo.xcprivacy` vào **Build Phases -> Copy Bundle Resources** của target `AdFilterMobile`.
- [ ] Thêm 2 extension target trên Xcode trên máy Mac trước khi archive iOS: `PacketTunnelExtension` (gắn `apps/mobile/ios/PacketTunnelExtension/PacketTunnelProvider.swift`, bật capability **Network Extensions -> Packet Tunnel** & **App Groups `group.com.adfilter`**) và `ShareExtension` (gắn `apps/mobile/ios/ShareExtension/ShareViewController.swift`, cấu hình `NSExtensionActivationRule` cho `URL` & `WebURL`).
- [ ] Tải lên đủ 6 ảnh màn hình (`vi`/`en`) theo `store-assets/SCREENSHOTS_AND_VIDEO_SCRIPT.md` và liên kết URL công khai cho `PRIVACY.md` / `TERMS.md` / `website/index.html`.
