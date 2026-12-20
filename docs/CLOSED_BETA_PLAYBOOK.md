# Playbook Beta Kín — Google Play Closed Testing & Apple TestFlight (`v0.18.0`)

Hướng dẫn vận hành trọn vẹn giai đoạn **Phase 18 (14 ngày Beta kín)** để đạt chuẩn xét duyệt Production trên cả **Google Play Console** và **App Store Connect**.

---

## 1. Google Play Closed Testing (Android — ≥ 12 tester / 14 ngày liên tục)
Với tài khoản Google Play cá nhân tạo sau 11/2023, Google bắt buộc có ít nhất **12 người kiểm thử opt-in liên tục đủ 14 ngày** trên track Closed Testing trước khi mở nút **Apply for production**.

1. **Đóng gói AAB phát hành thử nghiệm:**
   ```powershell
   pnpm compile:mobile
   pnpm verify
   pnpm hardening:soak
   cd apps/mobile/android
   ./gradlew bundleRelease
   ```
2. **Tạo Track trên Play Console:**
   - Vào **Testing -> Closed testing -> Create track (`closed-beta-v1`)**.
   - Tải lên `app-release.aab` (tăng `versionCode` cho mỗi bản vá).
   - Tạo danh sách Email **≥ 15 tester** (dự phòng 3 người rời nhóm để luôn giữ `>= 12` người opt-in đủ 14 ngày) phủ các hãng **Samsung, Xiaomi, Oppo, Pixel**.
3. **Kỷ luật theo dõi 14 ngày:**
   - Ngày 1: Xác nhận tối thiểu 12 người đã bấm **Become a tester** và cài app từ Play Store.
   - Ngày 3–5: Nhắc tester bật Khiên DNS chạy nền qua đêm + mở app ngân hàng kiểm tra `0` chặn nhầm + thử màn hình `SubscriptionScreen` Sandbox.
   - Ngày 7–10: Phát hành bản vá Beta `.1` nếu có lỗi P0/P1, theo dõi **Android Vitals (Crash/ANR < 0.5%)** và Dashboard AI.
   - Ngày 14: Chạy `pnpm beta:readiness` kiểm tra đạt toàn bộ cổng trước khi bấm **Apply for production**.

---

## 2. Apple TestFlight (iOS — Internal & External Beta)
1. **Chuẩn bị trên máy Mac (Xcode):**
   - Gắn `PrivacyInfo.xcprivacy` vào **Build Phases -> Copy Bundle Resources** của target `AdFilterMobile`.
   - Đảm bảo **App Group** `group.com.adfilter` đồng bộ giữa app chính và 4 extension Safari Content Blocker.
2. **Upload Archive lên App Store Connect -> TestFlight:**
   - **Internal Testing:** Tối đa 100 thành viên đội nhóm, phát hành tức thì không chờ Apple duyệt.
   - **External Testing:** Mời tối thiểu **3–10 tester** (iPhone 12–16) kiểm thử Safari Content Blocker, DoH profile và **StoreKit 2 Sandbox**.
3. **Ghi chú cho Beta App Review (tiếng Anh ngắn gọn):**
   - *Local on-device DNS & Safari content blocker. Zero browsing history collected. Test StoreKit 2 sandbox via Settings -> AdFilter Plan.*

---

## 3. Mẫu tin nhắn mời Tester (Tiếng Việt)
> Chào bạn! Mình đang mở **Beta kín 14 ngày** cho ứng dụng **AdFilter Mobile** (Khiên DNS cục bộ + Trình duyệt chặn QC + bảo vệ an toàn ngân hàng).
> Nhờ bạn:
> 1. Bấm link tham gia Closed Testing / TestFlight và cài ứng dụng (giữ cài đặt tối thiểu 14 ngày giúp mình nhé!).
> 2. Ở màn hình **Onboarding**, chọn **Cơ bản** hoặc **Nghiêm ngặt** và làm theo mẹo tắt tiết kiệm pin (nếu dùng Samsung/Xiaomi/Oppo).
> 3. Thử bật Khiên DNS, mở YouTube / báo Việt Nam / app ngân hàng và gửi lại góp ý nếu gặp lỗi hoặc quảng cáo lọt. Cảm ơn bạn rất nhiều!
