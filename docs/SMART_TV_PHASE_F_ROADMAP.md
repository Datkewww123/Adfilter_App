# Lộ trình Chuyển giao Giai đoạn F — Hệ sinh thái Smart TV (Phase 21–24)

Sau khi **AdFilter Mobile `v1.0.0`** hoàn tất phát hành trên Google Play & App Store (Phase 20), dự án mở rộng sang **100% Smart TV** bằng cách tái sử dụng trực tiếp **`@adfilter/core`** (thuần TypeScript, 0 phụ thuộc Node).

---

## 1. Kiến trúc 4 giai đoạn nối tiếp (`v1.1.0` → `v2.0.0`)

| Phase | Phiên bản đích | Hạng mục chính | Nền tảng bao phủ |
|---|---|---|---|
| **Phase 21** | `v1.1.0` | Khai báo `LEANBACK_LAUNCHER`, banner `320×180`, giao diện ngang **10-foot UI**, điều hướng `D-Pad`, `KeepAwake` & dọn cache WebView cho TV Box 1.5–2 GB RAM | Sony, Xiaomi, TCL, Casper, Amazon Fire TV |
| **Phase 22** | `v1.2.0` | Truyền phát luồng video sạch QC (**Google Cast**, **AirPlay 2**, **DLNA**) & màn hình **Remote Control** ngay trên điện thoại | Samsung TV, LG TV, Apple TV, Chromecast |
| **Phase 23** | `v1.3.0` | **AdFilter Smart DNS** (chống open-resolver, rate-limit), bộ luật chặn ACR/menu (`samsungads`, `lgad`), liên kết TV bằng **mã QR** & hướng dẫn Router | Toàn bộ TV trên thị trường + Router Wi-Fi |
| **Phase 24** | `v2.0.0` | Đóng gói `apps/tv-web` thành **Samsung Tizen (`.wgt`)**, **LG webOS (`.ipk`)** & **Apple `tvOS`** nộp 3 chợ ứng dụng TV chính thức | Samsung Apps, LG Content Store, tvOS App Store |

---

## 2. Các mô-đun `@adfilter/core` tái sử dụng 100%
- `domainMatcher.ts` & `whitelist.ts`: lọc tên miền quảng cáo/ACR TV (`ads.samsungads.com`, `ad.lgsmartad.com`) mà vẫn bảo vệ `PROTECTED_DOMAINS`.
- `adFields.ts` & `webViewInject.ts` & `cosmeticEngine.ts`: làm sạch luồng video YouTube TV (`youtube.com/tv`) và Cast.
- `billing/subscriptionCatalog.ts` & `entitlementEngine.ts`: khóa quyền **`smart_tv_cast_clean`** đúng gói **`AdFilter Pro`**.
- `dnsStats.ts`: thống kê cục bộ có giới hạn RAM (`maxTrackedDomains = 500`), lý tưởng cho TV Box cấu hình thấp.
