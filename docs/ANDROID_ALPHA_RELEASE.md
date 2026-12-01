# Hướng dẫn Phát hành Android Alpha (Google Play Internal Testing)

## 1. Yêu cầu trước khi đóng gói bản Release AAB
1. Toàn bộ kiểm thử tự động phải xanh 100%:
   ```bash
   pnpm compile:mobile
   pnpm verify
   ```
2. Không bao giờ commit file keystore (`*.jks`, `*.keystore`) hoặc mật khẩu ký vào Git. Đặt cấu hình ký trong biến môi trường CI hoặc `local.properties` (đã nằm trong `.gitignore`).
3. Đảm bảo `versionCode` đã tăng và `versionName` khớp với phiên bản phát hành trong `apps/mobile/android/app/build.gradle`.

## 2. Lệnh đóng gói Android App Bundle (`.aab`)
```powershell
cd apps/mobile/android
./gradlew bundleRelease
```
File xuất ra nằm tại: `apps/mobile/android/app/build/outputs/bundle/release/app-release.aab`.

## 3. Quy trình Staged Rollout & Kế hoạch Rollback (Quy tắc 9)
- **Alpha kín (Internal Testing):** Mời tối thiểu 10 tester trên các dòng máy phổ biến (Samsung, Xiaomi, Oppo, Pixel). Theo dõi ổn định VPN 24 giờ và tỷ lệ Crash/ANR < 0.5%.
- **Staged Rollout sản phẩm:**
  - Đợt 1: **10%** người dùng (theo dõi 48 giờ).
  - Đợt 2: **50%** người dùng (theo dõi 48 giờ).
  - Đợt 3: **100%** người dùng.
- **Kế hoạch Rollback khẩn cấp:**
  - Nếu lỗi ở gói luật lọc (chặn nhầm trang web/ngân hàng): phát hành bản cập nhật OTA `rulesVersion` mới hoặc kích hoạt rollback về gói luật trước đó thông qua `ruleUpdater.ts` (< 15 phút).
  - Nếu lỗi ở mã native Android: bấm **Halt Rollout** trên Google Play Console và phát hành bản vá `hotfix` tăng `versionCode`.
