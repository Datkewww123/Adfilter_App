# Playbook Phát hành Chính thức `v1.0.0` & Xử lý Phản hồi Review (Google Play & App Store)

Hướng dẫn vận hành phát hành **AdFilter Mobile `v1.0.0` (Android `versionCode 20`, iOS `1.0.0` build `20`)** theo **Staged Rollout** và phản hồi nhanh Reviewer trong 24 giờ.

---

## 1. Nộp Google Play Production (Staged Rollout `10% → 50% → 100%`)
1. Đảm bảo đã thay 2 SPKI SHA-256 pin thật trong `network_security_config.xml` và ký `.aab` bằng upload keystore (`ADFILTER_UPLOAD_STORE_FILE`).
2. Vào **Google Play Console → Production → Create new release**: tải lên `app-release.aab` (`versionCode 20`, `versionName "1.0.0"`), dán nội dung từ `docs/RELEASE_NOTES_v1.0.0.md`.
3. **Lộ trình tăng dần (bắt buộc theo Quy tắc 9):**
   - **Đợt 1 (`10%`):** Theo dõi **48 giờ** trên Android Vitals & Grafana AI Sentinel.
   - **Đợt 2 (`50%`):** Nếu ổn định, tăng lên `50%` và theo dõi thêm **48 giờ**.
   - **Đợt 3 (`100%`):** Hoàn tất phát hành toàn bộ người dùng.
4. **Ngưỡng dừng khẩn cấp (`Halt Rollout`):** Bấm dừng ngay nếu Crash/ANR > **`0.5%`**, false-positive > **`1.0%`**, hoặc có **bất kỳ lỗi chặn nhầm ngân hàng/SSO (`bankingErrorCount > 0`)**.

---

## 2. Nộp Apple App Store Review (Phased Release 7 ngày)
1. Trên máy Mac (Xcode): xác nhận `PrivacyInfo.xcprivacy` đã nằm trong **Copy Bundle Resources**, `MARKETING_VERSION = 1.0.0`, `CURRENT_PROJECT_VERSION = 20`.
2. Archive & upload lên **App Store Connect** → chọn **Phased Release for Automatic Updates** (`1% → 2% → 5% → 10% → 20% → 50% → 100%` trong 7 ngày).
3. Dán **App Review Notes** từ `docs/APP_REVIEW_DOSSIER.md`; dùng nút **Pause Release** nếu phát hiện lỗi crash trong **App Store Connect → Crashes**.

---

## 3. Mẫu phản hồi nhanh cho 5 câu hỏi Review phổ biến
*(Tự động tra cứu được trong code qua `findReviewerResponsePlaybook()` — `packages/core/src/release/storeLaunchController.ts`)*

| Chính sách | Từ khóa Reviewer hay hỏi | Phản hồi chuẩn (English) |
|---|---|---|
| **Google Play VpnService Policy** | `VpnService`, `local loopback`, `TUN` | Chỉ dùng đường hầm cục bộ trong máy để lọc DNS (`10.0.0.3/32`), không qua VPN server từ xa, không giải mã HTTPS, bỏ qua `PROTECTED_DOMAINS`. |
| **Android 14+ FGS `specialUse`** | `specialUse`, `foreground service` | `local_dns_ad_filter` giữ Khiên DNS do người dùng chủ động bật kèm thông báo tắt 1 chạm. |
| **Apple Guideline `2.5.2`** | `2.5.2`, `OTA`, `remote code` | OTA chỉ tải danh sách luật JSON và JS hợp lệ trong WebView/Safari; không tải binary native ngoài App Store. |
| **Apple Guideline `3.1.1 / 3.1.2`** | `3.1.2`, `StoreKit`, `auto-renew`, `trial` | Dùng độc quyền StoreKit 2; hiển thị rõ điều khoản dùng thử 7 ngày, hủy gia hạn & Khôi phục giao dịch trong `SubscriptionScreen` và `TERMS.md`. |
| **Apple Guideline `5.1.1 / 5.1.2`** | `PrivacyInfo.xcprivacy`, `CA92.1`, `tracking` | `NSPrivacyTracking = false`, khai báo `UserDefaults` (`CA92.1`) và đã gỡ key vị trí rỗng trong `Info.plist`. |

---

## 4. Giám sát hậu phát hành (7 ngày đầu)
- Theo dõi **Android Vitals** (Crash `< 0.5%`, ANR `< 0.47%`) và **App Store Connect Crashes**.
- Mở **Grafana Dashboard** từ `docs/grafana-ai-ops-dashboard.json` giám sát `adfilter_rule_health_score >= 0.90`, `adfilter_active_kill_switches == 0`, và ngân sách AI ngày.
- Nếu YouTube đổi DOM khẩn cấp ban đêm, làm theo `docs/RUNBOOK_YOUTUBE_2AM.md` (SLA khôi phục `< 15 phút`).
