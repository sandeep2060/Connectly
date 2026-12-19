import pg from 'pg';

const { Pool } = pg;

export function createDatabasePool(
  databaseUrl,
  { isProduction = false, isServerless = true } = {}
) {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required to initialize the PostgreSQL pool.');
  }

  const isLocalHost =
    databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1');

  const rejectUnauthorizedEnv = process.env.PG_SSL_REJECT_UNAUTHORIZED;
  const rejectUnauthorized =
    rejectUnauthorizedEnv !== undefined
      ? rejectUnauthorizedEnv !== 'false'
      : isProduction || !isLocalHost;

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: isLocalHost ? false : { rejectUnauthorized },
    max: isServerless ? 3 : 10,
    idleTimeoutMillis: isServerless ? 10000 : 30000,
    // Allow Neon free-tier compute up to 15s to wake from auto-suspend.
    connectionTimeoutMillis: 15000,
    allowExitOnIdle: isServerless,
  });

  pool.on('error', (err) => {
    console.error('Unexpected PostgreSQL pool error:', err.message);
  });

  return pool;
}

/**
 * Reuses a single pg.Pool instance across warm serverless function invocations.
 */
export function getOrCreateDatabasePool(
  databaseUrl,
  { isProduction = false, isServerless = true } = {}
) {
  const existing = globalThis.__connectlyPgPool;
  if (existing && globalThis.__connectlyPgPoolUrl === databaseUrl) {
    return existing;
  }

  const pool = createDatabasePool(databaseUrl, { isProduction, isServerless });
  globalThis.__connectlyPgPool = pool;
  globalThis.__connectlyPgPoolUrl = databaseUrl;
  return pool;
}
