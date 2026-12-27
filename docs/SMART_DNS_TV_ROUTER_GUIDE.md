# Hướng dẫn AdFilter Smart DNS cho Smart TV & Router gia đình (Phase 23 — `v1.3.0`)

## 1. Tổng hợp nghiên cứu mã nguồn mở GitHub (Quy tắc 12)
Trước khi thiết kế, dự án đã đối chiếu kiến trúc từ 3 nhóm dự án mã nguồn mở uy tín và viết lại sạch chuẩn TypeScript strict:

| Dự án tham khảo | Giấy phép | Kiến trúc áp dụng | Bẫy đã tránh |
|---|---|---|---|
| `AdguardTeam/AdGuardHome` & `AdguardTeam/dnsproxy` | GPL-3.0 / Apache-2.0 | DoH (RFC 8484 `/dns-query`), DoT (RFC 7858 TLS 853), UDP 53; `allowed_clients` chống open-resolver; `refuse_any` chống khuếch đại DDoS; giới hạn tốc độ theo subnet `/24` & `/56`. | Mặc định 20 qps dễ gây nghẽn nhà nhiều thiết bị chung NAT → nâng mặc định lên **120 qps / subnet** (cấu hình qua biến môi trường). |
| `Perflyst/PiHoleBlocklist` (`SmartTV.txt`) & `hagezi/dns-blocklists` | GPL-3.0 | Phân tách bộ luật chặn ACR & quảng cáo giao diện TV (Samsung Tizen, LG webOS, Roku, Hisense Vidaa, Vizio Inscape, Samba TV, Sony, Fire TV) khỏi các miền cốt lõi. | Không chặn NTP (`time.samsungcloudsolution.com`), cập nhật firmware (`otn.samsungcloudcdn.com`, `snu.lge.com`), Netflix/YouTube/FPT Play/VieON/Spotify và 20 `PROTECTED_DOMAINS`. |
| `nextdns/nextdns` | MIT | Cơ chế **Linked IP** tạm thời (TTL 24h) ghép nối bằng mã QR / 1 chạm từ điện thoại + đồng bộ whitelist từng hồ sơ. | Không lưu nhật ký tên miền theo IP người dùng — chỉ lưu ánh xạ `IP → profileId` có thời hạn TTL và bộ đếm ẩn danh Prometheus. |

## 2. Kiến trúc triển khai
- **`packages/core/filters/smart-tv-acr-ads.txt`:** 70+ dòng luật ABP chặn quảng cáo màn hình chính & ACR telemetry trên các dòng Smart TV lớn, tự động biên dịch vào `blocklist.txt` (Android / Smart DNS) và 4 gói Safari JSON (iOS).
- **`packages/core/src/smartDns/`:**
  - `dnsWireCodec.ts`: Parser/builder DNS wire-format (RFC 1035) có kiểm tra biên & giới hạn 16 bước nhảy con trỏ nén chống vòng lặp vô hạn.
  - `smartDnsSecurity.ts`: `LinkedIpRegistry` (anti-open-resolver), `SubnetRateLimiter` (`/24` IPv4, `/56` IPv6), `SmartDnsMetricsTracker` (Prometheus metrics ẩn danh).
  - `smartDnsPairing.ts`: `SmartDnsPairingManager` tạo mã 6 ký tự `ADF-XXX-XXX` + URI QR có chữ ký và đồng bộ whitelist an toàn (`<= 500` miền/hồ sơ).
  - `smartDnsSetupGuides.ts`: 9 hướng dẫn từng bước song ngữ `vi`/`en` cho **Samsung Tizen, LG webOS, Apple TV, Sony/Android TV, TP-Link, Asus, Viettel, FPT, VNPT**.
- **`server/smart-dns/` (`@adfilter/smart-dns`):**
  - Chạy hoàn toàn bằng Node.js 22 built-in + `@adfilter/core`, không phụ thuộc thư viện bên thứ 3.
  - Hỗ trợ **UDP 53**, **DoH RFC 8484** (`GET`/`POST /dns-query`), **DoT RFC 7858** (TLS cổng `853`), `/healthz`, `/metrics` (Prometheus), `/api/v1/smart-dns/pair`, `/api/v1/smart-dns/link-ip`, `/api/v1/smart-dns/whitelist`.
  - Giới hạn body HTTP `<= 64KB`, header bảo mật `nosniff` / `DENY` / `no-referrer` / `no-store`.
- **`apps/mobile/`:** `smartDnsBridge.ts` + `SmartDnsScreen.tsx` (ràng buộc gói Pro cho Linked IP / QR / đồng bộ whitelist; mở miễn phí cả 9 hướng dẫn TV/Router).

## 3. Chạy cục bộ & Triển khai Production (Docker + Caddy)
```bash
# Chạy kiểm thử toàn diện
pnpm -F @adfilter/core exec vitest run tests/smartDns.test.ts
pnpm -F @adfilter/smart-dns test
pnpm smartdns:check

# Triển khai production
cd deploy
cp .env.example .env   # Thay toàn bộ CHANGE_ME_* bằng khóa ngẫu nhiên thật
docker compose -f docker-compose.prod.yml up -d smart-dns caddy
```

## 4. Mẹo chống TV gán cứng DNS (`8.8.8.8`)
- Nhiều dòng TV (đặc biệt Samsung Tizen & Android TV) có thể bỏ qua DHCP DNS cho một số tác vụ hệ thống. Trên Router hỗ trợ **DNS Director** (AsusWRT/Merlin) hoặc **Firewall/NAT Redirect** (TP-Link Archer/OpenWrt), hãy chuyển hướng toàn bộ lưu lượng UDP/TCP cổng `53` ra địa chỉ AdFilter Smart DNS.
- Nếu IP công cộng nhà mạng (Viettel/FPT/VNPT) thay đổi sau khi mất điện, mở app AdFilter → **Cài đặt → AdFilter Smart DNS** → bấm **"Liên kết 1 chạm IP mạng nhà"**.
