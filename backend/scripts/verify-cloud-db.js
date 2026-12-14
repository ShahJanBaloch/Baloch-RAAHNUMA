#!/usr/bin/env node
// Verifies the configured MySQL connection end to end:
//   - TLS is active and the CA is trusted (when DB_SSL=true)
//   - student registration persists (users + student_profiles + welcome notification)
//   - opportunity creation persists (opportunities row)
// Records are removed again unless --keep is passed.
//
// Usage:
//   npm run db:verify
//   npm run db:verify -- --keep
const env = require('../src/config/env');
const { pool } = require('../src/config/db');
const authService = require('../src/services/authService');
const opportunityService = require('../src/services/opportunityService');

const keep = process.argv.includes('--keep');
const suffix = `${Date.now()}-${Math.floor(Math.random() * 1000)}`;

async function run() {
  console.log(`[verify] target ${env.DB_HOST}:${env.DB_PORT}/${env.DB_NAME} (ssl=${env.DB_SSL})`);

  const [[meta]] = await pool.query(
    'SELECT VERSION() AS version, DATABASE() AS db, CURRENT_USER() AS user',
  );
  const [sslRows] = await pool.query("SHOW SESSION STATUS LIKE 'Ssl_cipher'");
  const cipher = sslRows[0]?.Value || '';

  console.log(`[verify] server ${meta.version} · db=${meta.db} · user=${meta.user}`);
  console.log(`[verify] TLS cipher: ${cipher || '(none)'}`);

  if (env.DB_SSL && !cipher) {
    throw new Error('DB_SSL=true but the session is not encrypted. Check DB_SSL_CA_PATH and the server TLS settings.');
  }
  if (!env.DB_SSL) {
    console.warn('[verify] warning: DB_SSL=false — acceptable for local MySQL only, never for Aiven.');
  }

  const started = Date.now();
  await pool.query('SELECT 1');
  console.log(`[verify] ping ${Date.now() - started} ms`);

  const studentEmail = `cloudcheck.${suffix}@example.com`;
  const registration = await authService.register({
    name: 'Cloud Check Student',
    email: studentEmail,
    password: 'CloudCheck123!',
  });
  const studentId = registration.user.id;

  const [studentRows] = await pool.query(
    `SELECT u.id, u.role, p.user_id AS profile_id,
            (SELECT COUNT(*) FROM notifications n WHERE n.student_id = u.id) AS notifications
     FROM users u
     LEFT JOIN student_profiles p ON p.user_id = u.id
     WHERE u.id = ?`,
    [studentId],
  );
  const student = studentRows[0];
  if (!student || !student.profile_id || Number(student.notifications) < 1) {
    throw new Error('Student registration did not persist all expected rows.');
  }
  console.log(`[verify] PASS student registration persisted (user ${studentId}, email ${studentEmail})`);

  const [admins] = await pool.query("SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1");
  const adminId = admins[0] ? Number(admins[0].id) : null;

  const opportunity = await opportunityService.create(
    {
      title: `Cloud connectivity check ${suffix}`,
      organization: 'Raah-E-Youth Portal Verification',
      description: 'Temporary listing created by scripts/verify-cloud-db.js to prove that writes reach the configured MySQL database.',
      category: 'Training',
      location: 'Quetta',
      district: 'Quetta',
      education: 'Any',
      status: 'draft',
      postedAt: new Date().toISOString().slice(0, 10),
    },
    adminId,
  );

  const [opportunityRows] = await pool.query(
    'SELECT id, status, is_demo FROM opportunities WHERE id = ?',
    [opportunity.id],
  );
  if (!opportunityRows.length) {
    throw new Error('Opportunity creation did not persist.');
  }
  console.log(
    `[verify] PASS opportunity creation persisted (id ${opportunity.id}, status ${opportunityRows[0].status}, is_demo ${opportunityRows[0].is_demo})`,
  );

  if (keep) {
    console.log(`[verify] kept records: user ${studentId}, opportunity ${opportunity.id}`);
    return;
  }

  await pool.query(
    "DELETE FROM verification_logs WHERE entity_type = 'opportunity' AND entity_id = ?",
    [String(opportunity.id)],
  );
  await pool.query('DELETE FROM opportunities WHERE id = ?', [opportunity.id]);
  await pool.query('DELETE FROM users WHERE id = ?', [studentId]);
  console.log('[verify] temporary records removed; connection and writes are healthy.');
}

run()
  .catch(error => {
    console.error(`[verify] FAILED ${error.code || error.name}: ${error.message}`);
    console.error('[verify] see docs/AIVEN_MYSQL_INTEGRATION.md §7 for troubleshooting.');
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end().catch(() => {});
  });