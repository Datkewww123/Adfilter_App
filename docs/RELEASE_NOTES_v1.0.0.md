# Release Notes — AdFilter Mobile `v1.0.0`

**Ngày phát hành:** 2026-12-22  
**Nền tảng:** Android (`versionCode 20`, `1.0.0`) & iOS (`1.0.0`, build `20`)

---

## 1. Tiếng Việt (`vi-VN`)
Chào mừng bản phát hành chính thức đầu tiên **AdFilter Mobile `v1.0.0`**, khép lại trọn vẹn **20 Phase (Giai đoạn A–E)**:
- **Khiên VPN DNS Cục bộ (Android):** Lọc tên miền quảng cáo/tracker Dual-Stack IPv4/IPv6 ngay trên thiết bị (`android.net.VpnService`), không qua máy chủ VPN trung gian, tự khởi động lại sau khi reboot.
- **Hệ sinh thái iOS toàn diện:** 4 gói **Safari Content Blocker** (`General`, `AdNetworks`, `Trackers`, `Vietnam`), **Safari Web Extension (MV3)** và hồ sơ **DNS-over-HTTPS** (`NEDNSSettingsManager`).
- **Trình duyệt Bảo vệ tích hợp:** Lọc giao diện CSS, YouTube Ad Defuser, chọn phần tử cảm ứng (Element Picker) và báo lỗi ẩn danh từng lần.
- **Khóa bảo vệ cứng Ngân hàng & SSO (`PROTECTED_DOMAINS`):** Tuyệt đối không giải mã HTTPS (không MITM), luôn bỏ qua ứng dụng ngân hàng, ví điện tử và SSO.
- **AI Sentinel & OTA Ký số Ed25519:** Watchers theo dõi biến động hằng ngày, cổng an toàn Quy tắc 7, rollout `10% → 50% → 100%`, kill-switch và auto-rollback `< 15 phút`.
- **Gói Free & AdFilter Pro:** Hỗ trợ tối đa 20 dòng luật tùy chỉnh trên gói Free; mở khóa không giới hạn qua **Google Play Billing** / **Apple StoreKit 2** (dùng thử 7 ngày nếu đủ điều kiện).
- **Bảo mật, Đa ngôn ngữ & Độ ổn định:** R8/ProGuard, Certificate Pinning, CodeQL, `PrivacyInfo.xcprivacy`, full song ngữ Việt/Anh, TalkBack/VoiceOver và đạt **Soak Test 72 giờ** (`0` false-positive ngân hàng).

---

## 2. English (`en-US`)
Welcome to **AdFilter Mobile `v1.0.0`**, completing **20 engineering phases (Stages A–E)**:
- **Local DNS VPN Shield (Android):** On-device Dual-Stack IPv4/IPv6 DNS filtering via `android.net.VpnService` with zero remote VPN servers and boot recovery.
- **Full iOS Protection Stack:** 4 modular **Safari Content Blocker** packs, **Safari Web Extension (MV3)**, and native **DNS-over-HTTPS** (`NEDNSSettingsManager`).
- **Built-in Privacy Browser:** Cosmetic CSS filtering, YouTube Ad Defuser, touch Element Picker, and strict per-report opt-in feedback.
- **Hard Banking & SSO Allowlist (`PROTECTED_DOMAINS`):** Zero HTTPS decryption (No MITM) and complete bypass for banking, payments, and SSO flows.
- **AI Sentinel & Signed Ed25519 OTA:** Automated change watchers, Rule 7 safety gates, `10% → 50% → 100%` staged rollout, kill-switch, and `< 15 min` rollback SLA.
- **Free & AdFilter Pro:** 20 custom filter rules free; unlimited custom rules and advanced packs via **Google Play Billing** / **Apple StoreKit 2**.
- **Security, Accessibility & Hardening:** R8/ProGuard, Certificate Pinning, CodeQL, `PrivacyInfo.xcprivacy`, full Vietnamese/English UI, TalkBack/VoiceOver, and **72-hour continuous soak test** verification.
