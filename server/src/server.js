import { loadEnv, validateRequiredEnv } from './config/env.js';
import { createDatabasePool, verifyDatabaseConnection } from './config/db.js';
import { createAuthRepository } from './repositories/authRepository.js';
import { createApp } from './app.js';

async function startServer() {
  const config = loadEnv();
  validateRequiredEnv(config);

  const pool = createDatabasePool(config.databaseUrl, {
    isProduction: config.isProduction,
  });

  await verifyDatabaseConnection(pool);
  console.log('Connected to PostgreSQL database.');

  const authRepo = createAuthRepository(pool);
  const app = createApp({ config, authRepo });

  const server = app.listen(config.port, () => {
    console.log(`Connectly API server listening on http://localhost:${config.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`Received ${signal}. Closing server...`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((error) => {
  console.error('Failed to start Connectly API server:', error.message);
  process.exit(1);
});
