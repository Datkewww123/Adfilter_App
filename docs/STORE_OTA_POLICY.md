# Chính sách Cập nhật OTA 3 Tầng & Tuân thủ Store (`STORE_OTA_POLICY.md`)

**Phiên bản áp dụng:** `v0.13.0` (Phase 13)  
**Đối tượng:** AdFilter Mobile (Android Google Play & iOS App Store)

## 1. Bảng phân tầng cập nhật (3 Tiers)

| Tầng | Nội dung cập nhật | Kênh phát hành | Điều kiện bảo mật bắt buộc |
|---|---|---|---|
| **Tier 1 — Dữ liệu luật tĩnh** | `blocklist.txt`, `blocker-*.json`, cosmetic JSON, `manifest.signed.json` | **OTA an toàn** | Bắt buộc kiểm tra `SHA-256` + chữ ký số **Ed25519** + giới hạn `<= 150.000` luật/blocker iOS |
| **Tier 2 — Script trong WebView/Safari** | `mobile-inject.js`, scriptlet gỡ QC YouTube Mobile | **OTA có sandbox** | Ký số **Ed25519**, chỉ chạy trong sandbox `WebView`/`WKWebView`/Safari Extension, **cấm** `eval()`/tải mã động ngoài danh mục |
| **Tier 3 — Mã Native & Hệ thống** | `.kt`, `.swift`, `.dex`, `.so`, `.dylib`, `.aab`, `.ipa`, quyền `VpnService`/Entitlement | **BẮT BUỘC qua Store** | Tuyệt đối không cập nhật qua OTA; mọi bản sửa phải qua Google Play / App Store Review |

## 2. Đối chiếu chính sách Apple App Store & Google Play
- **Apple App Store Review Guideline 2.5.2:** Cho phép tải xuống dữ liệu bộ lọc tĩnh (`WKContentRuleList` JSON) và script Web đã được hệ thống kiểm soát trong `WKWebView` / Safari Web Extension mà không làm thay đổi nhị phân ứng dụng hay tải mã thực thi ngoài sandbox (`eval` tùy ý hoặc dynamic library `.dylib`).
- **Google Play Malicious & Deceptive Behavior / Device and Network Abuse:** Cấm mọi ứng dụng tải `.dex`, `.so`, `.apk` từ xa để tự cập nhật ngoài Google Play Store. Hàm `validateOtaStoreCompliance()` trong `packages/core/src/ota/otaTierPolicy.ts` chặn tự động mọi tệp Tier 3 ở cả bước đóng gói và bước kiểm tra trên thiết bị.

## 3. Ghi chú giải trình mẫu cho Store Review (App Review Notes)
> AdFilter Mobile only fetches **Tier 1 static filter definitions** (signed with Ed25519 + SHA-256) and **Tier 2 sandboxed WebView/Safari cosmetic definitions** strictly bounded to content-filtering inside the built-in browser/Safari extension. No executable native binaries (`.dex`, `.so`, `.dylib`, `.framework`) or dynamic code loaders are ever downloaded or executed outside Google Play / App Store releases.
