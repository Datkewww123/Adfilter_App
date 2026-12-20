# Câu hỏi thường gặp (FAQ) & Kênh Hỗ trợ — AdFilter Mobile (`v1.0.0-rc.1`)

## 1. Tiếng Việt (`vi`)

### Khiên VPN DNS cục bộ có làm chậm mạng hoặc lộ lịch sử web không?
Không. Khiên sử dụng `android.net.VpnService` ở chế độ **Local Loopback TUN** ngay trên máy — không có máy chủ VPN trung gian của AdFilter. Truy vấn DNS hợp lệ đi thẳng tới máy chủ bạn chọn (**Cloudflare 1.1.1.1**, **Google 8.8.8.8**, hoặc **Quad9 9.9.9.9**). Ứng dụng **không giải mã HTTPS** (không cài Root CA).

### Vì sao ứng dụng ngân hàng và đăng nhập SSO không bị chặn?
Vì lý do an toàn giao dịch, toàn bộ tên miền thuộc danh sách bảo vệ cứng `PROTECTED_DOMAINS` (ngân hàng, ví điện tử, cổng thanh toán, SSO) luôn được bỏ qua hoàn toàn ở cả tầng DNS và Trình duyệt riêng tư.

### Điện thoại Samsung / Xiaomi / Oppo tự tắt Khiên DNS khi chạy nền?
- **Samsung (One UI):** *Settings → Device care → Battery → Background usage limits → Never sleeping apps → thêm AdFilter Mobile*.
- **Xiaomi (HyperOS):** *Settings → Apps → AdFilter Mobile → bật Autostart & Battery saver = No restrictions*.
- **Oppo (ColorOS):** *Settings → Battery → App battery management → Allow background activity*.
- **Pixel / Android 14+:** Bật *Always-on VPN* trong cài đặt VPN của máy.

### Cách bật 4 gói Safari Content Blocker trên iPhone / iPad?
Mở **Cài đặt → Ứng dụng → Safari → Tiện ích mở rộng (Extensions)** và bật cả 4 gói **AdFilter (General / AdNetworks / Trackers / Vietnam)**, sau đó chọn hồ sơ **DNS-over-HTTPS** nếu muốn bảo vệ toàn máy.

### Khác biệt giữa Free và AdFilter Pro? Cách hủy gia hạn?
- **Free:** Khiên DNS cục bộ, Trình duyệt riêng tư và tối đa **20 dòng luật tùy chỉnh**.
- **AdFilter Pro:** Không giới hạn luật tùy chỉnh, bộ lọc nâng cao và cập nhật ký số ưu tiên (hỗ trợ dùng thử 7 ngày nếu đủ điều kiện qua **Google Play Billing** / **Apple StoreKit 2**).
- **Hủy gia hạn:** Mở **Google Play → Thanh toán & gói đăng ký** (Android) hoặc **Cài đặt Apple ID → Đăng ký** (iOS). Khi hủy, quyền Pro vẫn còn hiệu lực tới hết chu kỳ đã trả.

### Kênh hỗ trợ & mẫu báo lỗi ẩn danh
Mở Issue hỗ trợ tại: https://github.com/Datkewww123/Adfilter_App/issues  
Khi báo lỗi, vui lòng **không gửi kèm mật khẩu, OTP, cookie hoặc URL chứa `?token=`**:
- Thiết bị & OS (vd: `Galaxy S24 / Android 15` hoặc `iPhone 15 Pro / iOS 18`).
- Phiên bản app (`1.0.0-rc.1`) & chế độ bảo vệ (`basic` / `strict`).
- Tên miền thuần (vd: `example.com`) và mô tả ngắn.

---

## 2. English (`en`)

### Does the Local DNS VPN slow down my internet or track browsing?
No. AdFilter uses Android's `VpnService` in **local loopback mode** with zero remote AdFilter VPN servers and zero HTTPS decryption. Valid DNS queries go directly to your chosen provider (`1.1.1.1`, `8.8.8.8`, or `9.9.9.9`).

### Why are banking and SSO domains never intercepted?
All banking, payment, e-wallet, and SSO domains listed in `PROTECTED_DOMAINS` are hard-bypassed across both DNS filtering and the built-in Privacy Browser.

### How do I manage or cancel an AdFilter Pro subscription?
Billing is handled exclusively through **Google Play Billing** (Android) and **Apple StoreKit 2** (iOS). You can cancel auto-renewal anytime from your store subscription settings; Pro access stays active until the end of the current paid period.

### Support Channel
Report bugs or ask questions at: https://github.com/Datkewww123/Adfilter_App/issues
