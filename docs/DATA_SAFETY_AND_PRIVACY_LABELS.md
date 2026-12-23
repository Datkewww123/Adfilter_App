# Hồ sơ Khai báo Google Play Data Safety & Apple App Privacy Labels

Tài liệu đối chiếu sẵn sàng để điền vào **Google Play Console -> App content -> Data safety** và **App Store Connect -> App Privacy** cho phiên bản **AdFilter Mobile (`v1.0.5`)**.

---

## 1. Google Play Data Safety (Android)

### Câu hỏi tổng quan (Overview)
- **Does your app collect or share any of the required user data types?** -> **Yes** (chỉ áp dụng cho `Crash logs` dạng **Opt-in tùy chọn** và `Purchase history` do **Google Play Billing** xử lý để xác minh gói Free/Pro; **không thu thập** lịch sử web, tên miền DNS, vị trí hay thông tin định danh cá nhân).
- **Is all of the user data collected by your app encrypted in transit?** -> **Yes** (mọi kết nối OTA/telemetry Opt-in/API đều bắt buộc HTTPS TLS 1.2/1.3 qua `network_security_config.xml` và tắt cleartext traffic).
- **Do you provide a way for users to request that their data is deleted?** -> **Yes** (dữ liệu cấu hình/thống kê lưu 100% cục bộ, xóa ngay bằng nút xóa thống kê hoặc gỡ app; báo cáo telemetry Opt-in không gắn ID cá nhân/IP).

### Bảng khai báo chi tiết từng loại dữ liệu
| Mục trên Play Console | Khai báo | Thu thập / Chia sẻ | Tùy chọn hay bắt buộc | Mục đích |
|---|---|---|---|---|
| **App info and performance -> Crash logs** | Thu thập (tùy chọn) | Collected: Yes (nếu user bật Opt-in) / Shared: No / Ephemeral: Yes | **User choice (Opt-in, mặc định OFF)** | App functionality, Analytics |
| **Financial info -> Purchase history** | Giao dịch qua Google Play Billing | Collected: Play Store / App đọc trạng thái entitlement ẩn danh / Shared: No | **Required cho tính năng Pro** | App functionality (xác minh gói Free/Pro) |
| **Web browsing history / DNS queries** | **Không khai báo thu thập** | Collected: No / Shared: No | N/A | 100% xử lý trong RAM thiết bị |
| **Personal info / Location / Contacts / Messages** | **Không khai báo thu thập** | Collected: No / Shared: No | N/A | Không sử dụng các quyền này |
| **Android `NotificationListenerService` (Audio Ad Muter, Opt-in)** | **Không khai báo thu thập** | Collected: No / Shared: No / Ephemeral: Yes (RAM only) | **User choice (Opt-in, mặc định OFF)** | Chỉ đọc `MediaSession` metadata cục bộ để tạm tắt tiếng quảng cáo Spotify/SoundCloud; không đọc hay lưu nội dung tin nhắn |
| **Android `ACTION_SEND` / iOS `ShareExtension`** | **Không khai báo thu thập** | Collected: No / Shared: No | **User-initiated** | Nhận liên kết YouTube/Chrome do người dùng chủ động chia sẻ để mở sạch trong Trình duyệt AdFilter |

---

## 2. Apple App Store Privacy Labels & `PrivacyInfo.xcprivacy` (iOS)

### Tóm tắt khai báo trên App Store Connect
- **Data Used to Track You:** **None** (`NSPrivacyTracking = false`, `NSPrivacyTrackingDomains = []`).
- **Data Linked to You:** **None** (ứng dụng không có tài khoản người dùng và không gắn định danh cá nhân vào dữ liệu).
- **Data Not Linked to You:**
  1. **Diagnostics -> Crash Data**
     - Mục đích: `App Functionality`
     - Điều kiện: Chỉ gửi khi người dùng chủ động bật công tắc Opt-in (`telemetryOptIn = true`).
  2. **Financial Info -> Purchase History**
     - Mục đích: `App Functionality`
     - Mô tả: Đọc trạng thái giao dịch từ **Apple StoreKit 2** (`Transaction.currentEntitlements`) để kích hoạt gói `AdFilter Pro` hoặc hạ cấp về Free khi hết hạn/hoàn tiền.

### Danh sách iOS Required Reason APIs (`PrivacyInfo.xcprivacy`)
| API Category | Reason Code | Mục đích sử dụng trong AdFilter Mobile |
|---|---|---|
| `NSPrivacyAccessedAPICategoryUserDefaults` | `CA92.1` | Lưu tùy chọn giao diện, trạng thái gói Free/Pro cached, và chia sẻ cấu hình bộ lọc giữa app chính với **Safari Content Blocker / Web Extension / PacketTunnelExtension (`NEPacketTunnelProvider`)** qua App Group `group.com.adfilter` trên cùng thiết bị |
| File Privacy Manifest | `apps/mobile/ios/AdFilterMobile/PrivacyInfo.xcprivacy` | Bắt buộc phải được gắn vào **Copy Bundle Resources** của target `AdFilterMobile` trong Xcode trước khi Archive lên App Store / TestFlight |
