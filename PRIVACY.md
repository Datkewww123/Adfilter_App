# Chính sách Quyền riêng tư — AdFilter Mobile (`PRIVACY.md`)

**Cập nhật lần cuối:** 2026-12-08  
**Áp dụng cho:** AdFilter Mobile (Android, iOS & Smart TV)

## 1. Cam kết cốt lõi (Zero Data Collection)
- **100% xử lý cục bộ trên thiết bị:** Mọi truy vấn DNS, danh sách tên miền đã chặn và nhật ký Ring Buffer (tối đa 100 bản ghi gần nhất) chỉ tồn tại trong bộ nhớ cục bộ của máy và **không bao giờ được gửi về máy chủ của chúng tôi hay bất kỳ bên thứ ba nào**.
- **Không MITM / Không giải mã HTTPS:** AdFilter Mobile tuyệt đối không cài đặt chứng chỉ gốc (Root CA), không đọc nội dung trang web mã hóa HTTPS, mật khẩu hay giao dịch ngân hàng.
- **Khóa bảo vệ cứng (`PROTECTED_DOMAINS`):** Các trang ngân hàng, ví điện tử, cổng thanh toán và đăng nhập SSO luôn được bỏ qua hoàn toàn ở cả tầng DNS và Trình duyệt tích hợp.

## 2. Khai báo quyền Android `VpnService` (Google Play VpnService Policy)
- AdFilter Mobile sử dụng `android.net.VpnService` để tạo **đường hầm mạng ảo cục bộ (Local Loopback TUN)** ngay trên thiết bị, chỉ định tuyến các gói tin truy vấn DNS (`10.0.0.3/32` và `2606:4700:4700::1111/128`) nhằm chặn tên miền quảng cáo/trình theo dõi tại chỗ (`0.0.0.0` / `NXDOMAIN`).
- Lưu lượng truy cập không đi qua máy chủ VPN trung gian của AdFilter. Các truy vấn DNS hợp lệ được chuyển tiếp trực tiếp tới máy chủ DNS công cộng do người dùng tự chọn (`Cloudflare 1.1.1.1`, `Google 8.8.8.8`, hoặc `Quad9 9.9.9.9`).
- Quyền `RECEIVE_BOOT_COMPLETED` chỉ được dùng để khôi phục Khiên DNS sau khi khởi động lại máy khi người dùng chủ động bật tùy chọn **Tự khởi động cùng hệ thống**.

## 3. Báo cáo lỗi ẩn danh (Opt-in Crash Reporting)
- Tính năng gửi báo cáo lỗi kỹ thuật (Crash / ANR stack trace) **mặc định TẮT (`false`)**.
- Chỉ khi người dùng chủ động bật công tắc **Gửi báo cáo lỗi ẩn danh (Opt-in)** trong Cài đặt, ứng dụng mới gửi mã lỗi kỹ thuật ẩn danh (không kèm địa chỉ IP, không kèm URL/tên miền đã truy cập, không kèm định danh cá nhân).

## 4. Khai báo Google Play Data Safety
| Hạng mục dữ liệu | Thu thập? | Chia sẻ bên thứ ba? | Mục đích |
|---|---|---|---|
| Lịch sử duyệt web / Nhật ký DNS | **Không** | **Không** | Xử lý 100% trong RAM thiết bị |
| Thông tin cá nhân / Tài khoản | **Không** | **Không** | Không yêu cầu đăng nhập |
| Nhật ký sự cố (Crash logs) | **Tùy chọn (Opt-in)** | **Không** | Khắc phục lỗi ổn định ứng dụng (ẩn danh) |

## 5. Khai báo Apple App Privacy Labels (iOS — Chuẩn bị Phase 6 & 7)
- **Data Not Linked to You:** Diagnostics (Crash Data — chỉ khi người dùng bật Opt-in).
- **Data Used to Track You:** **Không có (None)**.
- **Safari Content Blocker & Network Extension (`NEDNSSettingsManager`):** Chỉ đọc bộ luật JSON đã biên dịch từ App Group `group.com.adfilter` trên thiết bị.

## 6. Báo cáo quảng cáo lọt / Trang lỗi (Per-report Opt-in)
- Tính năng **Báo QC lọt / Trang lỗi** chỉ hoạt động khi người dùng **chủ động bật công tắc đồng ý gửi** cho từng lần báo cáo (`userConsent = true`).
- Trước khi đưa vào hàng đợi duyệt, hệ thống tự động cắt bỏ toàn bộ tham số truy vấn (`?query`), `#hash`, thông tin xác thực và rút gọn mã định danh số dài thành `:id` để không bao giờ lưu hay gửi dữ liệu nhạy cảm.

## 7. Telemetry sức khỏe bộ lọc ẩn danh (Opt-in Selector Hit-rate)
- Tính năng thống kê hiệu quả CSS selector (`SelectorTelemetryCollector`) **mặc định luôn TẮT (`false`)**, chỉ hoạt động khi người dùng chủ động bật **Gửi báo cáo lỗi & sức khỏe bộ lọc ẩn danh (Opt-in)**.
- Dữ liệu tổng hợp chỉ ghi nhận **tên miền thuần (`host`)**, tên selector, nền tảng (`android`/`ios`) và bộ đếm `hits`/`misses`; **tuyệt đối không thu thập URL đầy đủ, đường dẫn `/path`, `?query`, `#hash`, thông tin tài khoản hay địa chỉ IP**.
- Mọi tên miền thuộc danh sách bảo vệ cứng `PROTECTED_DOMAINS` (ngân hàng, ví điện tử, cổng thanh toán, SSO) luôn bị loại trừ 100% khỏi telemetry ngay cả khi người dùng đã bật Opt-in.
