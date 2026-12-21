#!/usr/bin/env bash
set -euo pipefail

# Ascent Shop PostgreSQL Backup Script (P3-15)
# Usage:
#   DATABASE_URL="postgresql://..." ./infrastructure/database/backup-db.sh [output_dir]

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "ERROR: DATABASE_URL environment variable must be set." >&2
  exit 1
fi

if ! command -v pg_dump >/dev/null 2>&1; then
  echo "ERROR: pg_dump is not installed. Install postgresql-client (v15+) first." >&2
  exit 1
fi

OUTPUT_DIR="${1:-./backups}"
mkdir -p "$OUTPUT_DIR"

TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP_FILE="${OUTPUT_DIR}/ascent_db_${TIMESTAMP}.dump"
CHECKSUM_FILE="${BACKUP_FILE}.sha256"

echo "Starting logical PostgreSQL backup to ${BACKUP_FILE}..."
pg_dump \
  --dbname="$DATABASE_URL" \
  --format=custom \
  --compress=9 \
  --no-owner \
  --no-privileges \
  --schema=public \
  --file="$BACKUP_FILE"

if command -v sha256sum >/dev/null 2>&1; then
  sha256sum "$BACKUP_FILE" > "$CHECKSUM_FILE"
elif command -v shasum >/dev/null 2>&1; then
  shasum -a 256 "$BACKUP_FILE" > "$CHECKSUM_FILE"
fi

echo "Backup complete: ${BACKUP_FILE}"
if [[ -f "$CHECKSUM_FILE" ]]; then
  echo "Checksum saved:  ${CHECKSUM_FILE}"
fi
