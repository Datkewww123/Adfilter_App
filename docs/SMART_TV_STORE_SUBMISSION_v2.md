# Hồ sơ Pháp lý & Nộp kiểm duyệt 3 Chợ Smart TV (Phase 24 — `v2.0.0`)

## 1. Tham khảo mã nguồn mở GitHub (Quy tắc 12)
- **`jellyfin/jellyfin-tizen` (GPL-2.0):** Cấu hình `config.xml` (`tv-samsung`, `hwkey-event="enable"`, `tv.inputdevice`), đăng ký phím Samsung One Remote (`Return=10009`, `MediaPlayPause=10252`, `Rewind=412`, `FastForward=417`) và đóng gói `.wgt`.
- **`jellyfin/jellyfin-webos` (MPL-2.0):** Cấu hình `appinfo.json` (`disableBackHistoryAPI: true`, `1920x1080`), xử lý LG Magic Remote (`cursorStateChange` + phím Back `461` / `webOS.platformBack()`) và đóng gói `.ipk`.
- **`react-native-tvos/react-native-tvos` (MIT):** Đồng bộ cài đặt/whitelist nhẹ giữa iPhone và Apple TV qua `NSUbiquitousKeyValueStore` (iCloud KVS).

## 2. Samsung Seller Office (Tizen OS — `.wgt`)
> **Lưu ý pháp lý bắt buộc:** Samsung Seller Office yêu cầu **hồ sơ đăng ký kinh doanh (doanh nghiệp/tổ chức)** khi phát hành ứng dụng công khai lên Samsung Apps TV Store. Cá nhân có thể sideload kiểm thử bằng chứng chỉ Developer gắn với DUID TV.

### Quy trình đóng gói & nộp duyệt
```bash
pnpm package:tv
tizen package -t wgt -s <SamsungCertProfile> -o apps/tv-web/dist -- apps/tv-web/dist/tizen
```
- **Manifest:** `apps/tv-web/platforms/tizen/config.xml` (`adfiltertv.AdFilterTV`, `version="2.0.0"`, `tv-samsung`, `hwkey-event="enable"`).
- **Kiểm thử bắt buộc trên Tizen Emulator / TV thật:** Phím `Return (10009)` dừng phát về màn hình chính rồi mới thoát app; phím `MediaPlayPause (10252)` / `Rewind (412)` / `FastForward (417)` hoạt động ổn định.

## 3. LG Seller Lounge (webOS — `.ipk`)
### Quy trình đóng gói & nộp duyệt
```bash
pnpm package:tv
ares-package apps/tv-web/dist/webos -o apps/tv-web/dist
```
- **Manifest:** `apps/tv-web/platforms/webos/appinfo.json` (`com.adfilter.tv`, `version="2.0.0"`, `resolution="1920x1080"`, `disableBackHistoryAPI: true`, `supportsAudioGuidance: true`).
- **Kiểm thử bắt buộc trên webOS Simulator / TV thật:** Chuột bay **LG Magic Remote** chuyển đổi mượt với D-Pad qua sự kiện `cursorStateChange`; phím Back `461` gọi `webOS.platformBack()` khi ở màn hình gốc.

## 4. App Store Connect (Apple TV — `tvOS`)
### Quy trình đóng gói & nộp duyệt (trên macOS + Xcode)
1. Bổ sung target **tvOS (`com.adfilter.tvos`, `v2.0.0`, build `26`)** sử dụng `apps/mobile/ios/AdFilterTVOS/`.
2. Bật Capability **iCloud → Key-value storage** khớp `AdFilterTVOS.entitlements` (`$(TeamIdentifierPrefix)com.adfilter.shared`) và **App Groups** (`group.com.adfilter`).
3. Archive & Upload qua **Xcode Organizer / App Store Connect (TestFlight tvOS → Review)**.
- **Giải trình quyền riêng tư App Review:** Không bật `NSAllowsArbitraryLoads`, không thu thập lịch sử duyệt web/DNS; iCloud KVS chỉ lưu mã ghép nối `pairingCode`, `profileId` và danh sách tên miền ngoại lệ người dùng tự thêm.

## 5. Định vị sản phẩm an toàn trên cả 3 chợ TV (Quy tắc 8)
- Định vị chính thức: **"Smart DNS Pairing Companion & Clean Local Cast Receiver"**.
- Không quảng bá "bẻ khóa dịch vụ trả phí", không MITM giải mã HTTPS, không can thiệp ứng dụng bên thứ ba trên TV.
