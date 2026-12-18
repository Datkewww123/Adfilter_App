#!/usr/bin/env bash
set -euo pipefail

# Sao lưu PostgreSQL tự động cho AdFilter Production (nén gzip, mã hóa GPG tùy chọn, kiểm tra SHA-256)
BACKUP_DIR="${BACKUP_DIR:-/var/backups/adfilter/postgres}"
POSTGRES_CONTAINER="${POSTGRES_CONTAINER:-deploy-postgres-1}"
POSTGRES_USER="${POSTGRES_USER:-adfilter}"
POSTGRES_DB="${POSTGRES_DB:-adfilter_prod}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +"%Y%m%dT%H%M%SZ")"

mkdir -p "${BACKUP_DIR}"
RAW_DUMP="${BACKUP_DIR}/${POSTGRES_DB}_${TIMESTAMP}.sql.gz"
FINAL_ARTIFACT="${RAW_DUMP}"

echo "[backup] Dumping database '${POSTGRES_DB}' from container '${POSTGRES_CONTAINER}'..."
docker exec "${POSTGRES_CONTAINER}" pg_dump -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" --no-owner --no-acl | gzip -9 > "${RAW_DUMP}"

if [[ -n "${BACKUP_ENCRYPTION_PASSPHRASE:-}" ]]; then
  echo "[backup] Encrypting backup artifact with GPG AES-256..."
  FINAL_ARTIFACT="${RAW_DUMP}.gpg"
  gpg --batch --yes --pinentry-mode loopback --passphrase "${BACKUP_ENCRYPTION_PASSPHRASE}" \
    --symmetric --cipher-algo AES256 -o "${FINAL_ARTIFACT}" "${RAW_DUMP}"
  rm -f "${RAW_DUMP}"
fi

sha256sum "${FINAL_ARTIFACT}" > "${FINAL_ARTIFACT}.sha256"
echo "[backup] Created ${FINAL_ARTIFACT} and checksum ${FINAL_ARTIFACT}.sha256"

echo "[backup] Pruning backups older than ${RETENTION_DAYS} days..."
find "${BACKUP_DIR}" -type f \( -name "*.sql.gz*" \) -mtime "+${RETENTION_DAYS}" -delete
echo "[backup] Completed successfully."
