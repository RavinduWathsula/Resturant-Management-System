#!/usr/bin/env bash
# Automated MySQL Production Backup with SHA-256 Verification & 30-Day Retention
# Usage: Set MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PWD, MYSQL_DB, BACKUP_DIR in environment.
set -euo pipefail

MYSQL_HOST="${MYSQL_HOST:-127.0.0.1}"
MYSQL_PORT="${MYSQL_PORT:-3306}"
MYSQL_USER="${MYSQL_USER:?MYSQL_USER is required}"
MYSQL_DB="${MYSQL_DB:?MYSQL_DB is required}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/restrocore-rms}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/${MYSQL_DB}-${TIMESTAMP}.sql.gz"
SHA_FILE="${OUT_FILE}.sha256"

echo "[BACKUP] Starting consistent MySQL backup of ${MYSQL_DB}..."
mysqldump \
  --host="$MYSQL_HOST" \
  --port="$MYSQL_PORT" \
  --user="$MYSQL_USER" \
  --single-transaction \
  --quick \
  --routines \
  --triggers \
  --set-gtid-purged=OFF \
  "$MYSQL_DB" | gzip -9 > "$OUT_FILE"

chmod 600 "$OUT_FILE"

# Verify archive integrity and generate SHA-256 checksum
gzip -t "$OUT_FILE"
sha256sum "$OUT_FILE" > "$SHA_FILE"
chmod 600 "$SHA_FILE"

echo "[BACKUP] Verified backup created: ${OUT_FILE}"

# Prune backups older than RETENTION_DAYS
find "$BACKUP_DIR" -type f \( -name "*.sql.gz" -o -name "*.sha256" \) -mtime "+${RETENTION_DAYS}" -delete
echo "[BACKUP] Retention policy applied (${RETENTION_DAYS} days)."
