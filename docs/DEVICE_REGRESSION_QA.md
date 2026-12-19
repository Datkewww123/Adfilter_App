# Hướng dẫn Kiểm thử Hồi quy 9 Thiết bị & Chống OEM giết VPN (`v0.17.0`)

Tài liệu QA thực tế cho **Phase 17 — Hardening toàn diện**, bao phủ **5 máy Android** và **4 máy iPhone (12–16)**.

---

## 1. Ma trận 9 thiết bị mục tiêu
| Hãng | Thiết bị | Hệ điều hành | RAM | Lưu ý kiểm thử đặc thù |
|---|---|---|---|---|
| Samsung | Galaxy S24 | Android 15 (One UI 7) | 8 GB | Thêm vào *Never sleeping apps* & bật *Always-on VPN* |
| Samsung | Galaxy A55 | Android 14 (One UI 6.1) | 8 GB | Tắt *Optimize battery usage* cho `AdVpnService` |
| Xiaomi | Xiaomi 14 | Android 14 (HyperOS) | 12 GB | Bật *Autostart* & đặt Battery Saver = *No restrictions* |
| Oppo | Oppo Reno 12 | Android 14 (ColorOS) | 8 GB | Bật *Allow background activity* & khóa app trong Recents |
| Google | Pixel 9 | Android 15 (Stock) | 12 GB | Mẫu chuẩn kiểm thử `specialUse` Foreground Service |
| Apple | iPhone 12 | iOS 17 | 4 GB | Kiểm tra áp lực RAM khi nạp 4 gói Safari Content Blocker |
| Apple | iPhone 14 | iOS 18 | 6 GB | Xác minh DoH `NEDNSSettingsManager` & App Group |
| Apple | iPhone 15 Pro | iOS 18 | 8 GB | Kiểm tra Safari Web Extension MV3 & VoiceOver |
| Apple | iPhone 16 Pro | iOS 18 | 8 GB | Kiểm tra safe-area, Dynamic Island & StoreKit 2 Sandbox |

---

## 2. Hướng dẫn chống OEM Android giết Khiên VPN nền
- **Samsung (One UI):** *Settings -> Device care -> Battery -> Background usage limits -> Never sleeping apps -> thêm AdFilter Mobile*.
- **Xiaomi (HyperOS):** *Settings -> Apps -> Manage apps -> AdFilter Mobile -> Autostart (ON) & Battery saver -> No restrictions*.
- **Oppo / Realme (ColorOS):** *Settings -> Battery -> App battery management -> AdFilter Mobile -> Allow background activity*.
- **Android 14/15 chuẩn (Pixel):** *Settings -> Network & internet -> VPN -> bánh răng AdFilter Mobile -> bật Always-on VPN*.

---

## 3. Checklist QA trên máy thật / máy ảo trước khi lên Beta kín (Phase 18)
- [ ] Bật/tắt Khiên DNS phản hồi tức thì, thông báo Foreground Service hiển thị rõ.
- [ ] Mở `vcbdigibank.vietcombank.com.vn` -> hiển thị huy hiệu an toàn (`0 can thiệp`).
- [ ] Chuyển ngôn ngữ **Tiếng Việt <-> English** -> toàn bộ 4 tab cập nhật đồng bộ.
- [ ] Bật **TalkBack** (Android) / **VoiceOver** (iOS) -> nút Khiên, tab bar, nút `Mở` URL, switch Opt-in đọc đúng nhãn.
- [ ] Gõ dở địa chỉ trên `BrowserScreen` -> không nhảy kế hoạch chặn hay ghi nhận telemetry sớm cho tới khi bấm `Mở`.
- [ ] Để chạy nền **72 giờ** -> `DnsStatsTracker` giữ giới hạn bộ nhớ cục bộ (`<= 500` domain thống kê, `<= 100` log gần nhất), không crash/ANR.
