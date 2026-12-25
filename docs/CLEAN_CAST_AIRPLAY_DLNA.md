# Kiến trúc Truyền phát Video Sạch Quảng cáo (`v1.2.0` — Google Cast, AirPlay 2 & DLNA)

Tài liệu kỹ thuật và hướng dẫn bảo mật cho tính năng **Cast sạch quảng cáo (0 giây QC)** từ điện thoại lên **Samsung TV, LG TV, Apple TV, Chromecast** và Smart TV đời cũ.

---

## 1. Kiến trúc Strategy Pattern (`@adfilter/core/src/cast/`)
- **`mediaStreamExtractor.ts`:** Dò luồng `.m3u8` (HLS) / `.mp4` / `.webm`, loại bỏ các đoạn quảng cáo chèn luồng **SSAI / SCTE-35** (`#EXT-X-CUE-OUT`..`#EXT-X-CUE-IN`, `com.apple.hls.interstitial`, `doubleclick.net`, `dai.google.com`, `ctier=L`, `oad=`). Trả về `[]` tuyệt đối trên `PROTECTED_DOMAINS` (ngân hàng, ví điện tử, SSO).
- **`dlnaUpnpProtocol.ts`:** Phát hiện Smart TV cùng Wi-Fi qua **SSDP `M-SEARCH`** (`239.255.255.250:1900`, `AVTransport:1`), xây dựng lệnh SOAP XML (`SetAVTransportURI`, `Play`, `Pause`, `Stop`, `Seek`, `SetVolume`).
- **`castSessionController.ts`:** Quản lý trạng thái phát hợp nhất, danh sách phát (`Playlist`), tua `-15s/+15s`, âm lượng, tắt tiếng, phụ đề và tự động chuyển tập (`onTrackEnded`).

## 2. Native Bridges
- **Android (`AdCastModule.kt`):** Quét thiết bị DLNA nội mạng và gửi lệnh SOAP qua mạng LAN.
- **iOS (`AdAirPlayModule.swift`):** Mở **`AVRoutePickerView`** gốc của Apple để bắn luồng trực tiếp qua **AirPlay 2**.

## 3. Bảng tương thích định dạng Smart TV
| Dòng TV | Giao thức ưu tiên | HLS (`.m3u8`) | MP4 | Phụ đề (`.vtt`/`.srt`) |
|---|---|---|---|---|
| Chromecast / Android TV / Google TV | **Google Cast** | Có | Có | Có |
| Apple TV | **AirPlay 2** | Có | Có | Có |
| Samsung TV (Tizen đời mới) / LG webOS mới | **AirPlay 2** / **DLNA** | AirPlay 2: Có | Có | Có |
| TV Samsung / LG / Hisense / Toshiba đời cũ | **DLNA (`AVTransport`)** | Cảnh báo tự động | Có | Tùy model |

## 4. Cam kết Bảo mật (Chống `CVE-2025-55971` SSRF & `CVE-2025-55972` DoS)
- **RFC1918 LAN-only:** `isPrivateLanIp()` và `AdCastModule.kt` chỉ cho phép địa chỉ `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`; chặn cứng `127.0.0.1`, `169.254.169.254` (link-local/metadata) và mọi IP công cộng.
- **XML-Escape 100%:** Toàn bộ URL và tiêu đề trong SOAP envelope đi qua `escapeXml()` chống XML injection.
- **Khóa quyền Pro:** `smart_tv_cast_clean` gắn đúng với gói `AdFilter Pro` (có nút **Thử Sandbox Pro** trong `CastRemoteScreen` để kiểm thử).
- **Bảo vệ Ngân hàng:** Nút Cast trên `BrowserScreen` tự động ẩn khi mở trang thuộc `PROTECTED_DOMAINS`.
