# AdFilter Mobile (`v0.2.0`)

![Version](https://img.shields.io/badge/version-0.2.0-blue)

Ứng dụng chặn quảng cáo đa nền tảng **Android, iOS & Smart TV** xây dựng bằng **TypeScript + React Native** (kèm Native `VpnService` trên Android và `Content Blocker` / `Safari Web Extension` trên iOS).

## Trạng thái dự án
- **Phiên bản hiện tại:** `0.2.0` (Hoàn thành Phase 2 — Ứng dụng React Native & Khiên VPN DNS cục bộ trên Android)

## Lệnh phát triển
```bash
pnpm install
pnpm verify                     # Chạy tsc --noEmit + vitest (core) + jest (mobile)
pnpm compile:mobile             # Xuất rule cho Android (assets/blocklist.txt) và iOS (blocker-*.json)
pnpm -F AdFilterMobile android  # Chạy ứng dụng lên máy ảo hoặc thiết bị Android
```