import { loadEnv } from '../api/_lib/config/env.js';
import { createDatabasePool } from '../api/_lib/config/db.js';
import { runDatabaseMigrations } from '../api/_lib/config/ensureSchema.js';

async function main() {
  const config = loadEnv();
  if (!config.databaseUrl) {
    console.error('Missing DATABASE_URL. Configure .env before running migrations.');
    process.exit(1);
  }

  const pool = createDatabasePool(config.databaseUrl, {
    isProduction: config.isProduction,
    isServerless: false,
  });

  try {
    await runDatabaseMigrations(pool, { log: true });
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
