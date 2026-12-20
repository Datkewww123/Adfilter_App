# Google Play Store Listing — AdFilter Mobile (`v1.0.0-rc.1`)

Tài liệu metadata song ngữ **Tiếng Việt** và **English** sẵn sàng dán vào **Google Play Console -> Grow -> Store presence -> Main store listing**.

---

## 1. Tiếng Việt (`vi-VN`)

- **Tên ứng dụng (`<= 30` ký tự):**
  ```text
  AdFilter — Khiên DNS Riêng tư
  ```
- **Mô tả ngắn (`<= 80` ký tự):**
  ```text
  Khiên DNS cục bộ & trình duyệt bảo mật. Không giải mã HTTPS, bảo vệ ngân hàng.
  ```
- **Mô tả đầy đủ (`<= 4000` ký tự):**
  ```text
  AdFilter Mobile là ứng dụng Khiên DNS cục bộ & Trình duyệt Riêng tư (DNS Shield & Privacy Browser) giúp giảm quảng cáo gây phiền nhiễu và trình theo dõi trên thiết bị Android mà không gửi lịch sử duyệt web ra ngoài máy.

  ĐIỂM NỔI BẬT
  • Khiên VPN DNS cục bộ (Local Loopback TUN): Lọc tên miền quảng cáo và tracker ngay trên thiết bị qua android.net.VpnService. Lưu lượng không đi qua máy chủ VPN trung gian của AdFilter.
  • Không giải mã HTTPS (Không MITM): Không bao giờ cài đặt chứng chỉ gốc (Root CA) và không đọc nội dung mật khẩu hay trang web mã hóa.
  • Bảo vệ cứng Ngân hàng & SSO (PROTECTED_DOMAINS): Các ứng dụng ngân hàng, ví điện tử, cổng thanh toán và đăng nhập SSO luôn được bỏ qua hoàn toàn.
  • Trình duyệt Riêng tư tích hợp: Hỗ trợ lọc giao diện CSS, chọn phần tử cảm ứng (Element Picker) và báo lỗi ẩn danh từng lần.
  • Tùy chọn DNS công cộng minh bạch: Chọn trực tiếp Cloudflare (1.1.1.1), Google (8.8.8.8) hoặc Quad9 (9.9.9.9).
  • Hỗ trợ song ngữ Việt / Anh & trình đọc màn hình TalkBack.

  GÓI FREE & ADFILTER PRO
  • Gói Free: Khiên DNS cục bộ tiêu chuẩn, trình duyệt riêng tư và tối đa 20 dòng luật tùy chỉnh (Hosts / ABP).
  • Gói AdFilter Pro (Tháng / Năm — dùng thử 7 ngày nếu đủ điều kiện): Mở khóa không giới hạn luật tùy chỉnh, bộ lọc nâng cao theo danh mục và cập nhật gói luật ký số ưu tiên.
  • Thanh toán xử lý trực tiếp qua Google Play Billing. Tự động gia hạn có thể hủy bất kỳ lúc nào trong Google Play -> Thanh toán & gói đăng ký.

  LƯU Ý PHẠM VI
  AdFilter Mobile không cam kết chặn quảng cáo nhúng cùng tên miền gốc bên trong ứng dụng bên thứ ba khép kín. Để trải nghiệm duyệt web sạch hơn, hãy dùng kèm Trình duyệt Riêng tư tích hợp.
  ```

---

## 2. English (`en-US`)

- **App name (`<= 30` chars):**
  ```text
  AdFilter — Private DNS Shield
  ```
- **Short description (`<= 80` chars):**
  ```text
  Local DNS shield & privacy browser. Zero HTTPS decryption, keeps banking safe.
  ```
- **Full description (`<= 4000` chars):**
  ```text
  AdFilter Mobile is a local DNS Shield & Privacy Browser designed to reduce intrusive ads and trackers directly on your Android device while keeping browsing history strictly on-device.

  KEY FEATURES
  • Local Loopback DNS Shield: Filters ad and tracker domains locally using android.net.VpnService. Traffic never routes through remote AdFilter VPN servers.
  • Zero HTTPS Decryption (No MITM): Never installs root CA certificates and never reads encrypted passwords or web content.
  • Hard Allowlist for Banking & SSO (PROTECTED_DOMAINS): Banking, e-wallet, payment gateways, and SSO sign-in flows are always bypassed.
  • Built-in Privacy Browser: Cosmetic CSS filtering, touch Element Picker, and strict per-report opt-in feedback.
  • Trusted Upstream DNS Choices: Switch cleanly between Cloudflare (1.1.1.1), Google (8.8.8.8), and Quad9 (9.9.9.9).
  • Full Vietnamese & English localization with TalkBack accessibility support.

  FREE & ADFILTER PRO
  • Free tier: Local DNS Shield, privacy browser, and up to 20 custom Hosts/ABP rules.
  • AdFilter Pro (Monthly / Yearly — 7-day trial when eligible): Unlimited custom rules, categorized protection levels, and priority signed rule packs.
  • Billed securely through Google Play Billing. Cancel auto-renewal anytime in Google Play -> Payments & subscriptions.

  SCOPE NOTE
  AdFilter Mobile does not intercept first-party ads embedded inside closed third-party apps. For cleaner web browsing, use the built-in Privacy Browser.
  ```

---

## 3. Thông số tài sản đồ họa (Google Play Console)
| Tài sản | Kích thước | Định dạng | Ghi chú |
|---|---|---|---|
| App Icon | `512 × 512 px` | PNG 32-bit (<= 1 MB) | Khiên tối giản xanh ngọc trên nền xanh đen `#0B1220` |
| Feature Graphic | `1024 × 500 px` | PNG / JPG (không alpha) | Tiêu đề "AdFilter — Khiên DNS Riêng tư" + minh họa 0 thu thập |
| Phone Screenshots | `1080 × 1920 px` (tối thiểu 4, khuyên dùng 6) | PNG / JPG 9:16 | Theo kịch bản `SCREENSHOTS_AND_VIDEO_SCRIPT.md` |
| Promo Video (tùy chọn) | 30 giây, 16:9 hoặc 9:16 | YouTube URL không liệt kê | Theo kịch bản `SCREENSHOTS_AND_VIDEO_SCRIPT.md` |
