// src/server.js
const app = require('./app');
const env = require('./config/env');
const { testConnection, pool } = require('./config/db');

const target = `${env.DB_HOST}:${env.DB_PORT}/${env.DB_NAME}`;
const tlsState = env.DB_SSL
  ? `TLS on (verify=${env.DB_SSL_REJECT_UNAUTHORIZED}${env.DB_SSL_CA_PATH ? ', custom CA' : ''})`
  : 'TLS off';

async function start() {
  try {
    await testConnection();
    console.log(`[db] connected to ${target} — ${tlsState}`);
  } catch (error) {
    console.error(`[db] could not connect to ${target} — ${tlsState}`);
    console.error(`[db] ${error.code || error.name}: ${error.message}`);
    console.error('[db] check DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DB_SSL and DB_SSL_CA_PATH.');
    console.error('[db] Aiven requires DB_SSL=true; for timeouts see docs/AIVEN_MYSQL_INTEGRATION.md.');
    await pool.end().catch(() => {});
    process.exit(1);
  }

  const server = app.listen(env.PORT, () => {
    console.log(`[api] Raah-E-Youth Portal API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
    console.log(`[api] health check: http://localhost:${env.PORT}/api/health`);
  });

  let shuttingDown = false;
  const shutdown = signal => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[api] ${signal} received, shutting down`);

    const finish = async code => {
      try {
        await pool.end();
        console.log('[db] connection pool closed');
      } catch (error) {
        console.error('[db] failed to close pool:', error.message);
      }
      process.exit(code);
    };

    server.close(() => finish(0));
    // Do not let a hung connection keep the process alive indefinitely.
    setTimeout(() => finish(1), 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();