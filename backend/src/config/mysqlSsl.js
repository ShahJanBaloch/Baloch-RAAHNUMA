// src/config/mysqlSsl.js
const fs = require('node:fs');
const env = require('./env');

// Returns the mysql2 `ssl` option, or undefined for plain local connections.
// Aiven supplies a CA certificate (ca.pem) in the service console; set
// DB_SSL_CA_PATH to its location. Verification is on unless explicitly disabled
// in development.
function sslOptions() {
  if (!env.DB_SSL) return undefined;

  const options = {
    rejectUnauthorized: env.DB_SSL_REJECT_UNAUTHORIZED,
    minVersion: 'TLSv1.2',
  };

  if (env.DB_SSL_CA_PATH) {
    if (!fs.existsSync(env.DB_SSL_CA_PATH)) {
      throw new Error(`DB_SSL_CA_PATH does not point to a readable file: ${env.DB_SSL_CA_PATH}`);
    }
    options.ca = fs.readFileSync(env.DB_SSL_CA_PATH, 'utf8');
  }

  return options;
}

module.exports = { sslOptions };