#!/usr/bin/env bash
set -euo pipefail

# Ascent Shop PostgreSQL Restore & Verification Script (P3-15)
# Usage:
#   TARGET_DATABASE_URL="postgresql://..." ./infrastructure/database/restore-db.sh <backup.dump> --confirm-restore

BACKUP_FILE="${1:-}"
CONFIRM_FLAG="${2:-}"

if [[ -z "$BACKUP_FILE" || ! -f "$BACKUP_FILE" ]]; then
  echo "ERROR: Provide an existing .dump backup file path as argument 1." >&2
  exit 1
fi

if [[ "$CONFIRM_FLAG" != "--confirm-restore" ]]; then
  echo "ERROR: Safety guard — pass --confirm-restore as argument 2 to overwrite TARGET_DATABASE_URL." >&2
  exit 1
fi

if [[ -z "${TARGET_DATABASE_URL:-}" ]]; then
  echo "ERROR: TARGET_DATABASE_URL environment variable must be set (point to staging/disposable DB)." >&2
  exit 1
fi

if ! command -v pg_restore >/dev/null 2>&1 || ! command -v psql >/dev/null 2>&1; then
  echo "ERROR: pg_restore and psql are required. Install postgresql-client (v15+) first." >&2
  exit 1
fi

CHECKSUM_FILE="${BACKUP_FILE}.sha256"
if [[ -f "$CHECKSUM_FILE" ]]; then
  echo "Verifying backup SHA-256 checksum..."
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum -c "$CHECKSUM_FILE"
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 -c "$CHECKSUM_FILE"
  fi
fi

echo "Restoring ${BACKUP_FILE} into TARGET_DATABASE_URL..."
pg_restore \
  --dbname="$TARGET_DATABASE_URL" \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges \
  --exit-on-error \
  "$BACKUP_FILE"

echo "Running post-restore integrity verification..."
psql "$TARGET_DATABASE_URL" -v ON_ERROR_STOP=1 -c "
  SELECT 'ascent_schema_migrations' AS table_name, COUNT(*) AS rows FROM ascent_schema_migrations
  UNION ALL SELECT 'ascent_garment_templates', COUNT(*) FROM ascent_garment_templates
  UNION ALL SELECT 'ascent_exchange_rates', COUNT(*) FROM ascent_exchange_rates
  UNION ALL SELECT 'ascent_design_projects', COUNT(*) FROM ascent_design_projects
  UNION ALL SELECT 'ascent_inventory_levels', COUNT(*) FROM ascent_inventory_levels
  UNION ALL SELECT 'ascent_orders', COUNT(*) FROM ascent_orders
  UNION ALL SELECT 'ascent_order_design_snapshots', COUNT(*) FROM ascent_order_design_snapshots;
"

echo "Restore and integrity check succeeded."
