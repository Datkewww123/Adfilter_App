# Checklist Tuân thủ Google Play & Apple App Store (`v0.16.0`)

Danh sách kiểm tra bắt buộc trước khi đẩy bản phát hành chính thức lên **Google Play Console** và **App Store Connect**.

---

## 1. Google Play Policy Checklist (Android)
| Hạng mục | Trạng thái | Ghi chú kiểm chứng |
|---|---|---|
| Chính sách `VpnService` (Local Loopback) | Đạt | `AdVpnService` chỉ lọc gói DNS cục bộ (`10.0.0.3`), khai báo rõ trong `PRIVACY.md` mục 2 |
| Foreground Service `specialUse` (Android 14+) | Đạt | Khai báo `PROPERTY_SPECIAL_USE_FGS_SUBTYPE = local_dns_ad_filter` trong `AndroidManifest.xml` |
| Data Safety & Billing disclosure | Đạt | Đã cập nhật `PRIVACY.md` mục 4, 8 và `docs/DATA_SAFETY_AND_PRIVACY_LABELS.md` |
| `android:allowBackup="false"` & `networkSecurityConfig` | Đạt | Tự động kiểm tra qua `pnpm security:audit` |
| Bật R8 Obfuscation + `shrinkResources` cho `release` | Đạt | Đã bật `enableProguardInReleaseBuilds = true` trong `apps/mobile/android/app/build.gradle` |
| **Cần hoàn tất khi phát hành thật (Store Release)** | **Chờ keystore & SPKI thật** | 1. Thay `REPLACE_WITH_PRIMARY_SPKI_SHA256_PIN_BEFORE_RELEASE=` và Backup pin trong `network_security_config.xml` bằng SHA-256 thật của chứng chỉ server OTA/API.<br>2. Thiết lập biến môi trường / Gradle property `ADFILTER_UPLOAD_STORE_FILE` trỏ tới upload keystore thật (không commit `.jks`/`.keystore`). |

---

## 2. Apple App Store Review Guidelines Checklist (iOS)
| Guideline | Hạng mục | Trạng thái | Ghi chú kiểm chứng |
|---|---|---|---|
| **2.5.2** | Không tải và thực thi code native ngoài App Store | Đạt | Kênh OTA chỉ tải rule pack/JSON và script JS hợp lệ trong `WKWebView` / Safari Extension (`STORE_OTA_POLICY.md`) |
| **3.1.1 & 3.1.2** | Thanh toán In-App Purchase qua StoreKit 2 & minh bạch điều khoản | Đạt | Dùng `AdStoreKitManager.swift` + ghi rõ chu kỳ dùng thử 7 ngày/hủy gia hạn trong `TERMS.md` & `SubscriptionScreen.tsx` |
| **5.1.1** | Không xin quyền vị trí rỗng (`NSLocationWhenInUseUsageDescription`) | Đạt | Đã xóa key rỗng khỏi `apps/mobile/ios/AdFilterMobile/Info.plist` |
| **5.1.2 & Privacy Manifest** | Không tracking & khai báo `Required Reason APIs` | Đạt | Đã tạo `apps/mobile/ios/AdFilterMobile/PrivacyInfo.xcprivacy` (`NSPrivacyTracking = false`, `UserDefaults` `CA92.1`) |
| **Cần hoàn tất trên máy Mac (Xcode)** | Thêm file Privacy Manifest vào target | **Chờ thao tác Xcode** | Mở `apps/mobile/ios/AdFilterMobile.xcworkspace` trên Mac, kéo thả `AdFilterMobile/PrivacyInfo.xcprivacy` vào target `AdFilterMobile` (đảm bảo hiện trong **Build Phases -> Copy Bundle Resources**) trước khi Archive lên TestFlight / App Store. |

---

## 3. Kiểm tra tự động trên CI
- Workflow [verify.yml](file:///../.github/workflows/verify.yml) đã bổ sung bước `pnpm security:audit` chạy ở mọi PR/Push.
- Workflow [security-codeql.yml](file:///../.github/workflows/security-codeql.yml) chạy **CodeQL** (`javascript-typescript`, `java-kotlin`, lịch tuần `swift`) và rà soát secret + pentest + store compliance.
