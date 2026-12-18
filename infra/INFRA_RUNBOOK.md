# Runbook Hạ tầng Production — AdFilter Mobile (`deploy/` & `infra/`)

Tài liệu vận hành cho cụm API telemetry Opt-in, kênh phân phối Rule Pack OTA đã ký số và cơ sở dữ liệu PostgreSQL.

---

## 1. Triển khai Production ban đầu
1. Sao chép file mẫu biến môi trường và điền giá trị thực (tuyệt đối không commit file `.env`):
   ```bash
   cp deploy/.env.example deploy/.env
   chmod 600 deploy/.env
   ```
2. Đưa gói OTA đã ký số Ed25519 (tạo từ `pnpm rules:sign`) vào volume `ota_packs` để `Caddy` phân phối chỉ-đọc (`GET`/`HEAD`).
3. Khởi động cụm dịch vụ cô lập mạng (`internal` không mở cổng Postgres ra ngoài Internet):
   ```bash
   docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env up -d
   ```

---

## 2. Xoay vòng chứng chỉ TLS & SPKI Pin (Android / iOS)
- `Caddy` tự động gia hạn chứng chỉ TLS qua ACME (TLS 1.2/1.3 + HSTS `max-age=63072000`).
- Khi thay đổi chứng chỉ gốc hoặc chuyển nhà cung cấp CDN/Reverse Proxy, **bắt buộc trích xuất trước 2 mã SPKI SHA-256** (Primary + Backup) và cập nhật `apps/mobile/android/app/src/main/res/xml/network_security_config.xml` trước khi hết hạn chứng chỉ cũ:
  ```bash
  openssl s_client -servername ota.adfilter.app -connect ota.adfilter.app:443 < /dev/null 2>/dev/null \
    | openssl x509 -pubkey -noout \
    | openssl pkey -pubin -outform der \
    | openssl dgst -sha256 -binary \
    | openssl enc -base64
  ```

---

## 3. Giới hạn tốc độ (Rate Limit) & Kích thước Payload
- Caddy giới hạn body tối đa **`128KB`** cho API telemetry Opt-in (`deploy/Caddyfile`).
- Nếu chạy sau Nginx (`deploy/nginx.rate-limit.conf`), cấu hình sẵn:
  - `/v1/telemetry`: tối đa **`10 req/phút`** mỗi IP (`burst=5`).
  - `/v1/` & `/ota/`: tối đa **`60 req/phút`** mỗi IP (`burst=20`/`30`), chỉ cho phép `GET`/`HEAD` trên `/ota/`.

---

## 4. Sao lưu & Diễn tập Khôi phục PostgreSQL
- Đặt cronjob hàng đêm lúc 02:30 UTC:
  ```bash
  30 2 * * * BACKUP_ENCRYPTION_PASSPHRASE="..." /opt/adfilter/infra/postgres-backup.sh >> /var/log/adfilter-backup.log 2>&1
  ```
- Diễn tập khôi phục mỗi tháng trên staging (yêu cầu cờ `--confirm`, tự động xác minh `.sha256` trước khi nạp):
  ```bash
  BACKUP_ENCRYPTION_PASSPHRASE="..." ./infra/postgres-restore.sh /var/backups/adfilter/postgres/adfilter_prod_20261218T023000Z.sql.gz.gpg --confirm
  ```

---

## 5. Xoay vòng Secret khi nghi ngờ rò rỉ
1. Kiểm tra nhanh toàn repo bằng lệnh cục bộ `pnpm security:audit`.
2. Thu hồi ngay khóa cũ (`GEMINI_API_KEY`, `POSTGRES_PASSWORD`, khóa ký OTA nếu bị lộ), tạo khóa mới trong GitHub Secrets và `deploy/.env`.
3. Khởi động lại container `api` và `postgres`, xác minh endpoint healthcheck trước khi mở lại luồng OTA.
