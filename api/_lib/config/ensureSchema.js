import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SCHEMA_ADVISORY_LOCK_ID = 84729103;

function resolveMigrationsDir() {
  const candidates = [
    path.resolve(__dirname, '../../../database/migrations'),
    path.resolve(process.cwd(), 'database/migrations'),
  ];
  for (const dir of candidates) {
    if (fsSync.existsSync(dir)) {
      return dir;
    }
  }
  throw new Error('Could not locate database/migrations directory.');
}

export async function runDatabaseMigrations(pool, { log = false } = {}) {
  const migrationsDir = resolveMigrationsDir();
  const files = (await fs.readdir(migrationsDir))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  const client = await pool.connect();
  try {
    // Serialize concurrent serverless cold starts on the same Neon database.
    await client.query('SELECT pg_advisory_lock($1)', [SCHEMA_ADVISORY_LOCK_ID]);

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) NOT NULL UNIQUE,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    for (const file of files) {
      const { rows } = await client.query(
        'SELECT 1 FROM schema_migrations WHERE filename = $1 LIMIT 1',
        [file]
      );
      if (rows.length > 0) {
        if (log) console.log(`Skipping already applied migration: ${file}`);
        continue;
      }

      const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(
          'INSERT INTO schema_migrations (filename) VALUES ($1)',
          [file]
        );
        await client.query('COMMIT');
        if (log) console.log(`Applied migration: ${file}`);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }

    if (log) console.log('Database migrations completed.');
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [SCHEMA_ADVISORY_LOCK_ID]).catch(() => {});
    client.release();
  }
}

/**
 * Ensures Neon PostgreSQL tables and seed catalogs exist on first cold start.
 * Runs a single fast check per warm runtime, and auto-migrates only if needed.
 */
export function ensureDatabaseSchema(pool, cacheKey = 'default') {
  if (
    globalThis.__connectlySchemaInitPromise &&
    globalThis.__connectlySchemaInitKey === cacheKey
  ) {
    return globalThis.__connectlySchemaInitPromise;
  }

  const initPromise = (async () => {
    const check = await pool.query(`
      SELECT
        to_regclass('public.users') AS users_tbl,
        to_regclass('public.user_profiles') AS profiles_tbl,
        to_regclass('public.discovery_actions') AS discovery_tbl,
        to_regclass('public.posts') AS posts_tbl,
        to_regclass('public.messages') AS messages_tbl,
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'username'
        ) AS has_username_col
    `);
    const row = check.rows[0];
    if (
      row?.users_tbl &&
      row?.profiles_tbl &&
      row?.discovery_tbl &&
      row?.posts_tbl &&
      row?.messages_tbl &&
      row?.has_username_col
    ) {
      return;
    }
    await runDatabaseMigrations(pool, { log: false });
  })().catch((error) => {
    globalThis.__connectlySchemaInitPromise = null;
    globalThis.__connectlySchemaInitKey = null;
    throw error;
  });

  globalThis.__connectlySchemaInitPromise = initPromise;
  globalThis.__connectlySchemaInitKey = cacheKey;
  return initPromise;
}
