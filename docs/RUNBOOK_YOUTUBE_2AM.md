# Runbook Vận Hành Sự Cố: "YouTube đổi lúc 2h sáng" (`RUNBOOK_YOUTUBE_2AM.md`)

**Phạm vi:** Hệ thống AI tự cập nhật & Watchers cho AdFilter Mobile (Android, iOS, Smart TV)  
**Mục tiêu SLA:** Giảm thiểu ảnh hưởng người dùng **< 15 phút**; không bao giờ đẩy lỗi sang trang ngân hàng / trình phát video chính (`#movie_player`).

## 1. Phân công trực & Quyền hạn (Quy tắc 7)
- **Primary On-Call (Kỹ sư trực chính):** Kiểm tra Issue cảnh báo tự động (`watcher-alert`), chạy lệnh chẩn đoán và kích hoạt Kill-Switch nếu có phản hồi chặn nhầm.
- **Backup Reviewer (Người duyệt PR):** Duyệt và merge Draft PR trên nhánh `ai/<domain>-<date>` do AI Sentinel đề xuất sau khi kiểm tra bảng bằng chứng Trước/Sau & diff.
- **Nguyên tắc cứng:** AI Sentinel **chỉ mở Draft PR**, tuyệt đối không tự merge, không push thẳng `main`.

## 2. Quy trình xử lý sự cố 5 bước (< 15 phút)
1. **Bước 1 — Xác nhận cảnh báo (T+0 → T+2 phút):**
   - Kiểm tra Issue có nhãn `watcher-alert` trên GitHub và bảng Grafana (`adfilter_rule_health_score`, `adfilter_golden_pages_healthy`, `adfilter_active_kill_switches`).
2. **Bước 2 — Chẩn đoán cục bộ bằng CLI (T+2 → T+5 phút):**
   ```powershell
   pnpm watcher:canary
   pnpm sentinel:dry-run
   pnpm ai:eval-ops
   ```
3. **Bước 3 — Khẩn cấp nếu gây hỏng xem video / chặn nhầm ngân hàng (T+5 phút):**
   - Kích hoạt **Remote Domain Kill-Switch** (`triggerEmergencyDomainKillSwitch()` / `DomainKillSwitchStore`) cho domain bị ảnh hưởng hoặc ép quay lui gói OTA qua `RulePackRollbackManager.forceRollback()`.
   - Kiểm chứng lại quy trình khôi phục nhanh `< 15 phút` bằng:
     ```powershell
     pnpm ota:drill
     ```
4. **Bước 4 — Duyệt bản vá AI Sentinel trên nhánh `ai/...` (T+5 → T+12 phút):**
   - Kiểm tra PR Draft từ `.github/workflows/ai-sentinel-propose.yml`:
     - Tệp sửa chỉ nằm trong `packages/core/filters/`, `packages/core/src/cosmetic/`, `packages/core/src/stealth/scriptlets/`.
     - Bảng Trước/Sau đạt `precision >= 0.90`, `recall >= 0.90`, `falsePositives === 0`.
     - Không chứa `#movie_player`, `video`, `body`, `html`, rule chung không gắn domain hay `PROTECTED_DOMAINS`.
5. **Bước 5 — Phát hành OTA Ký số Ed25519 theo Staged Rollout (T+12 → T+15 phút):**
   - Chạy `pnpm rules:sign`, triển khai `StagedRolloutController` từ **10% -> 50% -> 100%**. Nếu `crashRate` hoặc `falsePositiveRate` tăng -> tự động `AUTO_ROLLBACK`.

## 3. Mẫu ghi nhận Postmortem (Sau sự cố)
- **Thời gian phát hiện / khôi phục:** `... giờ ... phút (tổng SLA: ... phút)`
- **DOM / JSON Key thay đổi:** `...`
- **Số PR AI & Kết quả Cổng an toàn:** `#...`
- **Hành động phòng ngừa bổ sung vào bộ 20 sự kiện / Red-team:** `...`
