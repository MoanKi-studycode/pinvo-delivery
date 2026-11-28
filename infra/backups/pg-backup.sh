#!/usr/bin/env bash
# ==============================================================================
# Daily PostgreSQL + PostGIS Backup Script for SME Delivery Platform (VPS 2GB)
#
# Cronjob setup example (run daily at 02:00 Asia/Ho_Chi_Minh):
#   chmod +x /opt/sme-delivery-platform/infra/backups/pg-backup.sh
#   crontab -e
#   0 2 * * * /opt/sme-delivery-platform/infra/backups/pg-backup.sh >> /var/log/sme-pg-backup.log 2>&1
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"

# Load optional .env from project root without overwriting already-exported variables
if [[ -f "${PROJECT_ROOT}/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${PROJECT_ROOT}/.env"
  set +a
fi

POSTGRES_CONTAINER="${POSTGRES_CONTAINER:-sme_postgres}"
POSTGRES_DB="${POSTGRES_DB:-sme_delivery}"
POSTGRES_USER="${POSTGRES_USER:-postgres}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/sme-delivery}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
BACKUP_TOOL="${BACKUP_TOOL:-aws}" # aws | rclone | none
BACKUP_S3_BUCKET="${BACKUP_S3_BUCKET:-}"
S3_ENDPOINT="${S3_ENDPOINT:-}"
S3_REGION="${S3_REGION:-auto}"
RCLONE_REMOTE="${RCLONE_REMOTE:-r2}"

TIMESTAMP="$(date -u +%Y%m%d_%H%M%S)"
BACKUP_FILE="${BACKUP_DIR}/${POSTGRES_DB}_${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"

echo "[$(date -u +%FT%TZ)] Starting PostgreSQL backup for database '${POSTGRES_DB}'..."

if command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' | grep -qx "${POSTGRES_CONTAINER}"; then
  docker exec "${POSTGRES_CONTAINER}" \
    pg_dump -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" --no-owner --no-privileges --clean --if-exists \
    | gzip -9 > "${BACKUP_FILE}"
elif [[ -n "${DATABASE_ADMIN_URL:-}" ]] && command -v pg_dump >/dev/null 2>&1; then
  pg_dump "${DATABASE_ADMIN_URL}" --no-owner --no-privileges --clean --if-exists \
    | gzip -9 > "${BACKUP_FILE}"
else
  echo "[$(date -u +%FT%TZ)] ERROR: Neither running container '${POSTGRES_CONTAINER}' nor pg_dump + DATABASE_ADMIN_URL available." >&2
  exit 1
fi

# Verify archive integrity before uploading or pruning older backups
if [[ ! -s "${BACKUP_FILE}" ]] || ! gzip -t "${BACKUP_FILE}"; then
  echo "[$(date -u +%FT%TZ)] ERROR: Backup archive '${BACKUP_FILE}' is empty or corrupted." >&2
  rm -f "${BACKUP_FILE}"
  exit 1
fi

FILE_SIZE="$(du -h "${BACKUP_FILE}" | awk '{print $1}')"
echo "[$(date -u +%FT%TZ)] Created verified archive: ${BACKUP_FILE} (${FILE_SIZE})"

# Optional off-site upload to Cloudflare R2 / AWS S3
if [[ -n "${BACKUP_S3_BUCKET}" && "${BACKUP_TOOL}" != "none" ]]; then
  if [[ "${BACKUP_TOOL}" == "aws" ]] && command -v aws >/dev/null 2>&1; then
    export AWS_ACCESS_KEY_ID="${S3_ACCESS_KEY_ID:-${AWS_ACCESS_KEY_ID:-}}"
    export AWS_SECRET_ACCESS_KEY="${S3_SECRET_ACCESS_KEY:-${AWS_SECRET_ACCESS_KEY:-}}"
    export AWS_DEFAULT_REGION="${S3_REGION}"

    AWS_ARGS=()
    if [[ -n "${S3_ENDPOINT}" ]]; then
      AWS_ARGS+=(--endpoint-url "${S3_ENDPOINT}")
    fi

    aws "${AWS_ARGS[@]}" s3 cp "${BACKUP_FILE}" "s3://${BACKUP_S3_BUCKET}/postgres/$(basename "${BACKUP_FILE}")"
    echo "[$(date -u +%FT%TZ)] Uploaded backup via AWS CLI to s3://${BACKUP_S3_BUCKET}/postgres/"
  elif [[ "${BACKUP_TOOL}" == "rclone" ]] && command -v rclone >/dev/null 2>&1; then
    rclone copy "${BACKUP_FILE}" "${RCLONE_REMOTE}:${BACKUP_S3_BUCKET}/postgres/"
    echo "[$(date -u +%FT%TZ)] Uploaded backup via rclone to ${RCLONE_REMOTE}:${BACKUP_S3_BUCKET}/postgres/"
  else
    echo "[$(date -u +%FT%TZ)] WARN: BACKUP_S3_BUCKET is set but '${BACKUP_TOOL}' CLI is not installed; keeping local copy only."
  fi
fi

# Enforce local retention policy
find "${BACKUP_DIR}" -type f -name "${POSTGRES_DB}_*.sql.gz" -mtime +"${RETENTION_DAYS}" -delete
echo "[$(date -u +%FT%TZ)] Pruned local backups older than ${RETENTION_DAYS} days. Backup complete."
