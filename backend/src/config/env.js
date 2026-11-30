// src/config/env.js
const path = require('path');
const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().max(65535).default(5000),
  // Development origins for the Vite dev server. Vite may fall back to the
  // next free port (for example 5102 when 5101 is occupied), so list both.
  CORS_ORIGIN: z.string().default('http://localhost:5101,http://localhost:5102'),
  DB_HOST: z.string().min(1).default('127.0.0.1'),
  DB_PORT: z.coerce.number().int().positive().max(65535).default(3306),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().default(''),
  DB_NAME: z
    .string()
    .min(1)
    .regex(/^[A-Za-z0-9_]+$/, 'DB_NAME may only contain letters, numbers and underscores'),
  DB_CONNECTION_LIMIT: z.coerce.number().int().positive().max(100).default(10),
  DB_CONNECT_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(10000),
  // Aiven (and most managed MySQL providers) require TLS. Leave off for local MySQL.
  DB_SSL: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform(value => value === true || value === 'true')
    .default(false),
  DB_SSL_CA_PATH: z.string().optional(),
  // Deprecated alias kept so existing .env files keep working.
  DB_SSL_CA: z.string().optional(),
  DB_SSL_REJECT_UNAUTHORIZED: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform(value => value === true || value === 'true')
    .default(true),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  AUTH_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),
  // Python intelligence service. It is internal-only; browsers talk to the
  // Express proxy instead of calling this URL directly.
  INTELLIGENCE_URL: z.string().url().default('http://127.0.0.1:8001'),
  INTELLIGENCE_API_KEY: z.string().optional(),
  INTELLIGENCE_TIMEOUT_MS: z.coerce.number().int().min(500).max(60000).default(8000),
  // Private student-document vault. Files are written outside the web root and
  // streamed only after an ownership check; never served statically.
  DOCUMENT_STORAGE_DIR: z.string().optional(),
  DOCUMENT_MAX_BYTES: z.coerce.number().int().positive().max(20 * 1024 * 1024).default(5 * 1024 * 1024),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const fields = parsed.error.flatten().fieldErrors;
  // Never print the values, only the missing/invalid keys.
  console.error('Invalid environment configuration:');
  for (const [key, messages] of Object.entries(fields)) {
    console.error(`  - ${key}: ${messages.join(', ')}`);
  }
  console.error('Copy .env.example to .env and provide real values.');
  process.exit(1);
}

const env = parsed.data;
env.CORS_ORIGINS = env.CORS_ORIGIN.split(',')
  .map(origin => origin.trim())
  .filter(Boolean);
env.AUTH_RATE_LIMIT_WINDOW_MS = env.AUTH_RATE_LIMIT_WINDOW_MINUTES * 60 * 1000;
env.IS_PRODUCTION = env.NODE_ENV === 'production';
env.DB_SSL_CA_PATH = env.DB_SSL_CA_PATH || env.DB_SSL_CA;

if (env.IS_PRODUCTION && env.DB_SSL && env.DB_SSL_REJECT_UNAUTHORIZED === false) {
  // TLS without certificate verification is not acceptable for a cloud database.
  console.error('DB_SSL_REJECT_UNAUTHORIZED=false is not allowed when NODE_ENV=production.');
  process.exit(1);
}

module.exports = env;
