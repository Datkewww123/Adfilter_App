#!/usr/bin/env bash
set -euo pipefail

# Khôi phục PostgreSQL từ bản backup đã tạo bởi postgres-backup.sh
if [[ $# -lt 2 || "${2:-}" != "--confirm" ]]; then
  echo "Usage: $0 <path-to-backup.sql.gz[.gpg]> --confirm" >&2
  exit 1
fi

BACKUP_FILE="$1"
POSTGRES_CONTAINER="${POSTGRES_CONTAINER:-deploy-postgres-1}"
POSTGRES_USER="${POSTGRES_USER:-adfilter}"
POSTGRES_DB="${POSTGRES_DB:-adfilter_prod}"

if [[ ! -f "${BACKUP_FILE}" ]]; then
  echo "[restore] Backup file not found: ${BACKUP_FILE}" >&2
  exit 1
fi

if [[ -f "${BACKUP_FILE}.sha256" ]]; then
  echo "[restore] Verifying SHA-256 checksum..."
  sha256sum -c "${BACKUP_FILE}.sha256"
fi

TEMP_GZ=""
cleanup() {
  if [[ -n "${TEMP_GZ}" && -f "${TEMP_GZ}" ]]; then
    rm -f "${TEMP_GZ}"
  fi
}
trap cleanup EXIT

SOURCE_GZ="${BACKUP_FILE}"
if [[ "${BACKUP_FILE}" == *.gpg ]]; then
  if [[ -z "${BACKUP_ENCRYPTION_PASSPHRASE:-}" ]]; then
    echo "[restore] BACKUP_ENCRYPTION_PASSPHRASE is required for .gpg backups." >&2
    exit 1
  fi
  TEMP_GZ="$(mktemp /tmp/adfilter_restore_XXXXXX.sql.gz)"
  gpg --batch --yes --pinentry-mode loopback --passphrase "${BACKUP_ENCRYPTION_PASSPHRASE}" \
    -d -o "${TEMP_GZ}" "${BACKUP_FILE}"
  SOURCE_GZ="${TEMP_GZ}"
fi

echo "[restore] Restoring ${SOURCE_GZ} into '${POSTGRES_DB}'..."
gunzip -c "${SOURCE_GZ}" | docker exec -i "${POSTGRES_CONTAINER}" psql -v ON_ERROR_STOP=1 -U "${POSTGRES_USER}" -d "${POSTGRES_DB}"
echo "[restore] Restore completed cleanly."
