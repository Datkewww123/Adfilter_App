# Hướng dẫn Đóng gói & Phát hành Android TV / Google TV & Amazon Fire TV (`v1.1.0`)

Tài liệu kỹ thuật & kiểm duyệt dành cho **Google Play Console (form factor Android TV)** và **Amazon Appstore (Fire TV Stick / Fire TV Cube)**.

---

## 1. Kiến trúc 1 Build Chung (Phone + Tablet + Android TV + Fire TV)
- `AndroidManifest.xml` khai báo:
  - `android.software.leanback` (`required="false"`) — cài chung được trên cả điện thoại lẫn TV Box.
  - `android.hardware.touchscreen` (`required="false"`) — bắt buộc để hiển thị trên CH Play TV & Amazon Appstore.
  - `LEANBACK_LAUNCHER` + vector banner `tv_banner.xml` (`320×180dp`).
- Khi chạy trên thiết bị TV (`Platform.isTV === true`), `App.tsx` tự động mở **giao diện ngang 10-foot UI (`TvHomeScreen.tsx`)**.
- Trên điện thoại/tablet, người dùng có thể trải nghiệm trước qua **Cài đặt -> Giao diện Android TV / Fire TV (10-foot D-Pad)**.

---

## 2. Lệnh kiểm định & Build phát hành
```powershell
# 1. Kiểm định tự động Android TV / Fire TV (manifest, banner 320x180, RAM thấp)
pnpm tv:check

# 2. Chạy toàn bộ 13 cổng kiểm định
pnpm verify:all

# 3. Đóng gói AAB (Google Play Android TV) & APK (Amazon Fire TV)
cd apps/mobile/android
./gradlew bundleRelease
./gradlew assembleRelease
```

*(Thiết lập biến môi trường `ADFILTER_UPLOAD_STORE_FILE` để ký bằng upload keystore thật. Đường dẫn `org.gradle.java.home` cứng Windows đã được gỡ khỏi `gradle.properties` để build sạch trên cả Windows, macOS và Linux CI.)*

---

## 3. Checklist Chất lượng Google Play TV & Amazon Appstore
- [x] `LEANBACK_LAUNCHER` hiển thị đúng trên màn hình chính TV.
- [x] Banner `tv_banner.xml` đúng chuẩn `320×180dp`, độ tương phản cao, không chữ cắt lề overscan.
- [x] 100% nút điều khiển chính có focus ring `#38BDF8` dày 3px và điều hướng được bằng phím mũi tên **D-Pad + OK**.
- [x] `KeepAwake` (`FLAG_KEEP_SCREEN_ON`) tự bật khi phát `youtube.com/tv` và tự tắt khi rời trang video.
- [x] Tự giới hạn bộ đếm domain `<= 250` và hỗ trợ nút **Dọn Cache WebView** cho TV Box `1.5GB–2GB RAM`.
- [x] Giữ nguyên bảo mật `allowBackup="false"`, `BIND_VPN_SERVICE`, `AdVpnService exported="false"`, không xin quyền `ACCESS_FINE_LOCATION` / `READ_CONTACTS` / `SYSTEM_ALERT_WINDOW`.

---

## 4. Ma trận kiểm thử thiết bị mục tiêu
| Thiết bị | Hệ điều hành | RAM | Trọng tâm kiểm thử |
|---|---|---|---|
| Sony Bravia | Google TV / Android TV 12+ | 2–3 GB | Focus ring, D-Pad, `VpnService` nền |
| Xiaomi Mi Box / TV | Android TV 11+ | 2 GB | Low-RAM cache trim, `KeepAwake` |
| TCL Google TV | Google TV 12+ | 2 GB | Banner `320×180`, YouTube TV Defuser |
| Casper Android TV | Android TV 11 | 1.5 GB | Áp lực RAM cảnh báo/dọn cache |
| Amazon Fire TV Stick | Fire OS 7/8 | 1.5–2 GB | `isFireTv`, APK release qua Amazon Appstore |
