import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import { GARMENT_MODEL_REGISTRY, type GarmentTypeId } from '@ascent/garment-engine';

interface MigrationFile {
  version: string;
  filename: string;
  fullPath: string;
  sql: string;
  checksum: string;
}

function loadMigrationFiles(migrationsDir: string): MigrationFile[] {
  const entries = fs
    .readdirSync(migrationsDir)
    .filter((file) => /^\d{3}_.+\.sql$/i.test(file))
    .sort((a, b) => a.localeCompare(b));

  return entries.map((filename) => {
    const fullPath = path.join(migrationsDir, filename);
    const sql = fs.readFileSync(fullPath, 'utf8');
    const checksum = crypto.createHash('sha256').update(sql).digest('hex');
    const version = filename.slice(0, 3);
    return { version, filename, fullPath, sql, checksum };
  });
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || connectionString.includes('<project-ref>')) {
    throw new Error(
      'DATABASE_URL is not configured in apps/commerce/.env. Paste your Supabase PostgreSQL URL first.',
    );
  }

  const migrationsDir = path.resolve(process.cwd(), '../../infrastructure/database');
  const migrations = loadMigrationFiles(migrationsDir);
  if (migrations.length === 0) {
    throw new Error(`No numbered SQL migrations found in ${migrationsDir}`);
  }

  const isLocal =
    connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
  const urlObj = new URL(connectionString);
  if (!isLocal) {
    urlObj.searchParams.delete('sslmode');
  }
  const pool = new Pool({
    connectionString: urlObj.toString(),
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ascent_schema_migrations (
        version TEXT PRIMARY KEY,
        filename TEXT NOT NULL,
        checksum TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const appliedRes = await pool.query<{
      version: string;
      filename: string;
      checksum: string;
    }>(`SELECT version, filename, checksum FROM ascent_schema_migrations`);
    const appliedMap = new Map(appliedRes.rows.map((r) => [r.version, r]));

    for (const migration of migrations) {
      const existing = appliedMap.get(migration.version);
      if (existing) {
        if (existing.checksum !== migration.checksum) {
          throw new Error(
            `Migration checksum mismatch for ${migration.filename}. Never edit an already-applied migration; create a new numbered file instead.`,
          );
        }
        console.log(`[skip] ${migration.filename} (already applied)`);
        continue;
      }

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(migration.sql);
        await client.query(
          `INSERT INTO ascent_schema_migrations (version, filename, checksum)
           VALUES ($1, $2, $3)
           ON CONFLICT (version) DO NOTHING`,
          [migration.version, migration.filename, migration.checksum],
        );
        await client.query('COMMIT');
        console.log(`[applied] ${migration.filename}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    // Seed all canonical garment templates from @ascent/garment-engine (idempotent)
    const garmentIds = Object.keys(GARMENT_MODEL_REGISTRY) as GarmentTypeId[];
    for (const garmentId of garmentIds) {
      const def = GARMENT_MODEL_REGISTRY[garmentId];
      await pool.query(
        `INSERT INTO ascent_garment_templates (id, medusa_product_id, version, garment_type, printable_zones, is_active)
         VALUES ($1, $2, 1, $3, $4::jsonb, TRUE)
         ON CONFLICT (id) DO UPDATE
           SET printable_zones = EXCLUDED.printable_zones,
               is_active = TRUE,
               updated_at = NOW()`,
        [
          `tpl_${garmentId}_v1`,
          `prod_ascent_${garmentId}`,
          garmentId,
          JSON.stringify(def.printableZones),
        ],
      );
    }

    const existingRate = await pool.query(
      `SELECT id FROM ascent_exchange_rates WHERE is_active = TRUE LIMIT 1`,
    );
    if (existingRate.rowCount === 0) {
      await pool.query(
        `INSERT INTO ascent_exchange_rates (base_currency, quote_currency, iqd_per_usd, iqd_rounding_step, updated_by_admin_id, notes, is_active)
         VALUES ('USD', 'IQD', 1310, 250, 'system_seed', 'Phase 3 initial USD->IQD exchange rate', TRUE)`,
      );
    }

    console.log(
      `Ascent schema migrations complete (${migrations.length} checked) and ${garmentIds.length} garment templates synced.`,
    );
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Failed to apply Ascent schema migrations:', err);
  process.exit(1);
});
