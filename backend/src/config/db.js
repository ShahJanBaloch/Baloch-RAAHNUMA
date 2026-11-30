// src/config/db.js
const mysql = require('mysql2/promise');
const env = require('./env');
const { sslOptions } = require('./mysqlSsl');

const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  ssl: sslOptions(),
  waitForConnections: true,
  connectionLimit: env.DB_CONNECTION_LIMIT,
  connectTimeout: env.DB_CONNECT_TIMEOUT_MS,
  queueLimit: 0,
  charset: 'utf8mb4',
  dateStrings: true,
  decimalNumbers: true,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

async function testConnection() {
  const connection = await pool.getConnection();
  try {
    await connection.query('SELECT 1');
  } finally {
    connection.release();
  }
}

// Round-trip used by the health endpoint. Throws when the database is unreachable.
async function pingDatabase() {
  const started = process.hrtime.bigint();
  await pool.query('SELECT 1');
  return { latencyMs: Math.round(Number(process.hrtime.bigint() - started) / 1e6) };
}

async function withTransaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      /* rollback is best-effort */
    }
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = { pool, testConnection, pingDatabase, withTransaction };
