# Database Backup & Restore Runbook (`P3-15`)

## Objectives
- **RPO (Recovery Point Objective):** ≤ 24 hours (daily automated snapshots + pre-migration logical dumps).
- **RTO (Recovery Time Objective):** ≤ 60 minutes to restore into a clean PostgreSQL 15+/17 instance.

## 1. Automated Provider Backups (Supabase PostgreSQL)
- Enable daily automated backups in Supabase Project Settings → Database → Backups.
- Before any production release or schema migration (`medusa db:migrate` or `db:ascent-schema`), capture a manual logical backup first.

## 2. Creating a Verified Logical Backup
Always run against the **direct/session** Postgres connection (port `5432`, never transaction pooler `6543`):

```bash
export DATABASE_URL="postgresql://postgres.<ref>:<encoded-password>@<host>:5432/postgres?sslmode=require"
bash infrastructure/database/backup-db.sh ./backups
```

This creates a compressed custom-format dump (`ascent_db_<timestamp>.dump`) and a matching `.sha256` checksum file. Store production backups in encrypted off-site object storage (never commit dumps to Git).

## 3. Restoring & Verifying on Staging (Required Drill)
Never test restoration against production. Use a disposable staging PostgreSQL project:

```bash
export TARGET_DATABASE_URL="postgresql://postgres.<staging-ref>:<encoded-password>@<host>:5432/postgres?sslmode=require"
bash infrastructure/database/restore-db.sh ./backups/ascent_db_<timestamp>.dump --confirm-restore
```

`restore-db.sh` verifies the SHA-256 checksum, restores cleanly with `--clean --if-exists --exit-on-error`, and prints row counts across all critical `ascent_*` tables (`ascent_schema_migrations`, `ascent_garment_templates`, `ascent_exchange_rates`, `ascent_design_projects`, `ascent_inventory_levels`, `ascent_orders`, `ascent_order_design_snapshots`).

## 4. Post-Restore Smoke Checks
1. Confirm `ascent_schema_migrations` lists `001` and `002`.
2. Start `@ascent/commerce` against the restored DB and verify `GET /health`, `GET /store/ascent/catalog`, and `GET /store/ascent/regions`.
3. Verify an existing order's `ascent_order_design_snapshots` row is intact and immutable (an attempted `UPDATE` to `layers_snapshot` must raise an exception from `trg_ascent_snapshot_immutable`).
