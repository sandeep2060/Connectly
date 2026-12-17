import pg from 'pg';

const { Pool } = pg;

export function createDatabasePool(databaseUrl, { isProduction = false } = {}) {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required to initialize the PostgreSQL pool.');
  }

  const isLocalHost =
    databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1');

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: isLocalHost ? false : { rejectUnauthorized: isProduction ? true : false },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });

  pool.on('error', (err) => {
    console.error('Unexpected PostgreSQL pool error:', err.message);
  });

  return pool;
}

export async function verifyDatabaseConnection(pool) {
  const client = await pool.connect();
  try {
    await client.query('SELECT 1');
  } finally {
    client.release();
  }
}
