# Chính sách Quyền riêng tư — AdFilter Mobile (`PRIVACY.md`)

**Cập nhật lần cuối:** 2026-12-25  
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
| Lịch sử mua hàng / Gói đăng ký Pro (`Google Play Billing`) | **Chỉ xử lý qua Google Play** | **Không** | Xác minh quyền lợi gói Free / Pro trên thiết bị; ứng dụng không lưu số thẻ tín dụng |

## 5. Khai báo Apple App Privacy Labels (`PrivacyInfo.xcprivacy`)
- **Data Not Linked to You:**
  - `Diagnostics` (Crash Data — chỉ khi người dùng bật Opt-in).
  - `Purchases` (Lịch sử giao dịch gói `AdFilter Pro` xử lý qua **Apple StoreKit 2**, chỉ đọc trạng thái entitlement trên thiết bị, không liên kết danh tính cá nhân).
- **Data Used to Track You:** **Không có (None)** (`NSPrivacyTracking = false`).
- **Safari Content Blocker & Network Extension (`NEDNSSettingsManager`):** Chỉ đọc bộ luật JSON đã biên dịch từ App Group `group.com.adfilter` trên thiết bị.
- **Required Reason API:** Khai báo `NSPrivacyAccessedAPICategoryUserDefaults` (`CA92.1`) trong `apps/mobile/ios/AdFilterMobile/PrivacyInfo.xcprivacy`.

## 6. Báo cáo quảng cáo lọt / Trang lỗi (Per-report Opt-in)
- Tính năng **Báo QC lọt / Trang lỗi** chỉ hoạt động khi người dùng **chủ động bật công tắc đồng ý gửi** cho từng lần báo cáo (`userConsent = true`).
- Trước khi đưa vào hàng đợi duyệt, hệ thống tự động cắt bỏ toàn bộ tham số truy vấn (`?query`), `#hash`, thông tin xác thực và rút gọn mã định danh số dài thành `:id` để không bao giờ lưu hay gửi dữ liệu nhạy cảm.

## 7. Telemetry sức khỏe bộ lọc ẩn danh (Opt-in Selector Hit-rate)
- Tính năng thống kê hiệu quả CSS selector (`SelectorTelemetryCollector`) **mặc định luôn TẮT (`false`)**, chỉ hoạt động khi người dùng chủ động bật **Gửi báo cáo lỗi & sức khỏe bộ lọc ẩn danh (Opt-in)**.
- Dữ liệu tổng hợp chỉ ghi nhận **tên miền thuần (`host`)**, tên selector, nền tảng (`android`/`ios`) và bộ đếm `hits`/`misses`; **tuyệt đối không thu thập URL đầy đủ, đường dẫn `/path`, `?query`, `#hash`, thông tin tài khoản hay địa chỉ IP**.
- Mọi tên miền thuộc danh sách bảo vệ cứng `PROTECTED_DOMAINS` (ngân hàng, ví điện tử, cổng thanh toán, SSO) luôn bị loại trừ 100% khỏi telemetry ngay cả khi người dùng đã bật Opt-in.

## 8. Thanh toán & Gói đăng ký Pro (Google Play Billing / Apple StoreKit 2)
- Các gói đăng ký `adfilter_pro_monthly` và `adfilter_pro_yearly` được xử lý trực tiếp bởi hệ thống thanh toán chính thức của **Google Play Billing** (Android) và **Apple StoreKit 2** (iOS).
- AdFilter Mobile chỉ đọc mã gói (`productId`), trạng thái hiệu lực (`purchased`, `renewed`, `grace_period`, `expired`, `revoked`) và thời điểm hết hạn từ cửa hàng để mở khóa hoặc thu hồi quyền lợi Pro; chúng tôi **không thu thập, không xử lý và không lưu giữ** thông tin thẻ ngân hàng hay hóa đơn thanh toán.

## 9. Quyền xóa dữ liệu & Liên hệ
- Do toàn bộ lịch sử DNS, danh sách trắng (Whitelist) và luật tùy chỉnh được lưu cục bộ trên máy, người dùng có thể xóa sạch bất cứ lúc nào bằng nút **Xóa thống kê** trong ứng dụng hoặc gỡ cài đặt ứng dụng.
- Các bản báo cáo sự cố/telemetry ẩn danh (nếu người dùng từng bật Opt-in) không gắn định danh cá nhân hay địa chỉ IP. Mọi thắc mắc về quyền riêng tư xin liên hệ qua mục **Hỗ trợ / Issues** của kho mã nguồn chính thức `Datkewww123/Adfilter_App`.

## 10. Chặn quảng cáo xuyên app (iOS `NEPacketTunnelProvider`, Share Extension & Android Audio Ad Muter)
- **Đường hầm DNS cục bộ iOS (`NEPacketTunnelProvider`):** Tương đương `VpnService` trên Android, extension này chạy 100% cục bộ trên thiết bị, đọc cùng file `blocklist.txt` từ App Group `group.com.adfilter`, bỏ qua hoàn toàn `PROTECTED_DOMAINS` và không chuyển lưu lượng qua máy chủ VPN trung gian.
- **Share-to-AdFilter (`ACTION_SEND` trên Android / `ShareExtension` & URL Scheme `adfilter://` trên iOS):** Chỉ trích xuất URL `http`/`https` hợp lệ trong RAM thiết bị để mở trực tiếp trong Trình duyệt AdFilter, tự động loại bỏ các scheme nguy hiểm (`javascript:`, `file:`, `data:`) và không lưu trữ hay gửi liên kết chia sẻ ra ngoài.
- **Tự động tắt tiếng quảng cáo audio tùy chọn trên Android (`NotificationListenerService` + `MediaSessionManager` real-time):** Mặc định luôn **TẮT (`false`, Opt-in)**. Khi người dùng chủ động bật và cấp quyền, dịch vụ chỉ đọc siêu dữ liệu `MediaSession` tạm thời trên RAM qua `OnActiveSessionsChangedListener` và `MediaController.Callback` để giảm âm lượng `STREAM_MUSIC` ngay khi phát quảng cáo (Spotify, SoundCloud, Tidal), miễn trừ Podcast dài >= 5 phút, tự động khôi phục âm lượng sau tối đa 45 giây và **tuyệt đối không lưu trữ, không ghi log, không gửi nội dung thông báo ra khỏi thiết bị**. Tính năng này không được bật trên iOS để tuân thủ giới hạn Sandbox của Apple.

## 11. Trình duyệt WebView tích hợp, Cookie đăng nhập & SponsorBlock ẩn danh (Phase 22.5)
- **Cookie & phiên đăng nhập WebView cục bộ:** Khi người dùng tự đăng nhập tài khoản Google/YouTube trong Trình duyệt bảo vệ của AdFilter, cookie chỉ lưu cục bộ trong sandbox WebView của chính thiết bị để đồng bộ lịch sử/kênh đăng ký trực tiếp với Google. AdFilter **không bao giờ đọc, sao chép hay gửi cookie/mật khẩu** ra ngoài. Miền `accounts.google.com` luôn nằm trong `PROTECTED_DOMAINS` (0 can thiệp JS/CSS).
- **SponsorBlock ẩn danh (Opt-in, mặc định TẮT):** Khi người dùng chủ động bật **SponsorBlock**, ứng dụng chỉ gửi **4 ký tự hex đầu tiên của mã băm `SHA-256(videoId)`** tới `sponsor.ajay.app` để lấy danh sách mốc thời gian tài trợ; nhờ giao thức hash-prefix, máy chủ không biết chính xác video người dùng đang xem.

## 12. AdFilter Smart DNS cho Smart TV & Router gia đình (Phase 23 — `v1.3.0`)
- **0 nhật ký lịch sử truy vấn tên miền:** Máy chủ `server/smart-dns` (UDP 53 / DoH / DoT) **không ghi lại tên miền người dùng hoặc Smart TV đã truy cập**; chỉ ghi bộ đếm tổng ẩn danh (số truy vấn chặn/cho qua/từ chối/latency p95) phục vụ vận hành.
- **Linked IP tạm thời & chống Open-Resolver:** Khi người dùng chủ động liên kết IP mạng nhà (bằng mã QR hoặc nút 1 chạm), hệ thống chỉ lưu ánh xạ tạm thời `IP → profileId` có thời hạn TTL (mặc định 24 giờ) và tự xóa khi hết hạn hoặc khi người dùng bấm **Gỡ IP**. Mọi IP chưa liên kết đều bị từ chối bằng `REFUSED`.
- **Đồng bộ Whitelist an toàn:** Chỉ đồng bộ danh sách tên miền ngoại lệ người dùng chủ động chọn (tối đa 500 miền/hồ sơ) và luôn bảo toàn 100% `PROTECTED_DOMAINS` (ngân hàng, thanh toán, SSO) cùng các miền cập nhật/NTP cốt lõi của TV.

## 13. Ứng dụng Smart TV gốc — Samsung Tizen, LG webOS & Apple tvOS (Phase 24 — `v2.0.0`)
- **TV Web App (`apps/tv-web` — `.wgt` / `.ipk`):** Hoạt động 100% như ứng dụng ghép nối Smart DNS & Custom Cast Receiver cục bộ; không theo dõi thói quen xem, không lưu cookie đăng nhập, từ chối mọi URL thuộc `PROTECTED_DOMAINS`.
- **Apple tvOS (`NSUbiquitousKeyValueStore` / iCloud KVS):** Chỉ đồng bộ **mã ghép nối 6 ký tự**, `profileId` và danh sách **whitelist tên miền ngoại lệ** giữa iPhone và Apple TV thuộc cùng tài khoản iCloud của người dùng (lọc bỏ `PROTECTED_DOMAINS`). Không bao giờ lưu hay đồng bộ lịch sử truy vấn DNS/web.
