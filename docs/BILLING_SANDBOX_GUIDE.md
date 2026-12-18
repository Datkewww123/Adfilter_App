# Hướng Dẫn Test Thanh Toán Sandbox — AdFilter Mobile (`BILLING_SANDBOX_GUIDE.md`)

**Áp dụng từ:** `v0.15.0` (Phase 15)  
**Đối tượng:** Kiểm thử luồng gói Free / Pro, Mua hàng, Khôi phục giao dịch & Hủy tự động gia hạn trên thiết bị thật / máy ảo.

## 1. Test nhanh trên Android (Máy ảo Emulator hoặc Điện thoại Android)
1. Cắm điện thoại Android (đã bật USB Debugging) hoặc mở Android Emulator, chạy ứng dụng:
   ```powershell
   pnpm -F AdFilterMobile android
   ```
2. Trong app: hoàn thành Onboarding -> vào tab **Cài Đặt (Settings)** -> bấm **Quản lý gói Pro & Thanh toán**.
3. Kiểm tra các bước sau:
   - Ban đầu badge hiển thị `FREE` (giới hạn tối đa 20 dòng luật tùy chỉnh).
   - Chọn gói **AdFilter Pro Hàng Năm** (`adfilter_pro_yearly` — `399.000₫ / năm`) -> badge đổi thành `PRO (SANDBOX)` kèm ngày hết hạn và trạng thái tự gia hạn BẬT.
   - Bấm **Hủy tự động gia hạn (Sandbox)** -> kiểm tra trạng thái đổi thành `Tự gia hạn: TẮT` nhưng quyền Pro vẫn giữ tới hết kỳ.
   - Bấm **Khôi phục giao dịch đã mua** -> kiểm tra khôi phục thành công giao dịch Pro vừa test.
4. *(Khi đưa lên Play Console Closed Testing — Phase 18):* Thêm Gmail tester vào **Google Play Console → Settings → License Testing** và gắn dependency `com.android.billingclient:billing-ktx` vào `AdBillingModule.kt`.

## 2. Test trên iOS (Xcode & Apple StoreKit 2 Sandbox — cần máy Mac)
1. Mở workspace `apps/mobile/ios/AdFilterMobile.xcworkspace` trong Xcode.
2. Tạo hoặc gắn tệp **StoreKit Configuration** với 3 Product ID:
   - `com.adfilter.mobile.pro.monthly`
   - `com.adfilter.mobile.pro.yearly`
   - `com.adfilter.mobile.pro.lifetime`
3. Chạy trên iOS Simulator hoặc iPhone thật (bằng Sandbox Apple ID trong **Settings → App Store → Sandbox Account**), mở **Settings -> Quản lý gói Pro & Thanh toán** để kiểm tra `Product.products(for:)`, `product.purchase()` và `AppStore.sync()` qua `AdStoreKitManager.swift`.
