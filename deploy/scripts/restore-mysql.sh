#!/usr/bin/env bash
# Verified MySQL Restore Script
# Usage: ./restore-mysql.sh /var/backups/restrocore-rms/rms_production-20261214T020000Z.sql.gz
set -euo pipefail

BACKUP_FILE="${1:?Provide path to .sql.gz backup file}"
SHA_FILE="${BACKUP_FILE}.sha256"
MYSQL_HOST="${MYSQL_HOST:-127.0.0.1}"
MYSQL_PORT="${MYSQL_PORT:-3306}"
MYSQL_USER="${MYSQL_USER:?MYSQL_USER is required}"
MYSQL_DB="${MYSQL_DB:?MYSQL_DB is required}"

if [ -f "$SHA_FILE" ]; then
  echo "[RESTORE] Verifying SHA-256 checksum..."
  sha256sum -c "$SHA_FILE"
else
  echo "[RESTORE] Verifying gzip archive integrity..."
  gzip -t "$BACKUP_FILE"
fi

echo "[RESTORE] Restoring ${BACKUP_FILE} into ${MYSQL_DB}..."
gunzip -c "$BACKUP_FILE" | mysql --host="$MYSQL_HOST" --port="$MYSQL_PORT" --user="$MYSQL_USER" "$MYSQL_DB"
echo "[RESTORE] Database restore completed successfully."
