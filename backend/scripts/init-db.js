#!/usr/bin/env node
// Creates the database from database/schema.sql and loads demo data.
// Usage:
//   npm run db:init            create database + schema + seed
//   npm run db:seed            seed only (schema must already exist)
const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');
const env = require('../src/config/env');
const { sslOptions } = require('../src/config/mysqlSsl');
const { hashPassword } = require('../src/utils/password');

const args = new Set(process.argv.slice(2));
const seedOnly = args.has('--seed-only');

const readSql = name => fs.readFileSync(path.join(__dirname, '..', 'database', name), 'utf8');

const DEMO_USERS = [
  {
    id: 1,
    name: 'Ayesha Khan',
    email: 'student@raahnumah.pk',
    password: 'student123',
    role: 'student',
    profile: {
      phone: '+92 300 0000001',
      city: 'Quetta',
      district: 'Quetta',
      education_level: 'Bachelor',
      field_of_study: 'Computer Science',
      institution: 'University of Balochistan',
      graduation_year: 2026,
      cgpa: 3.42,
      experience_years: 0,
      bio: 'Final-year computer science student interested in data analysis and public-sector opportunities.',
    },
  },
  {
    id: 2,
    name: 'Bilal Ahmed',
    email: 'admin@raahnumah.pk',
    password: 'admin123',
    role: 'admin',
    profile: null,
  },
  {
    id: 3,
    name: 'Sana Baloch',
    email: 'sana@example.com',
    password: 'student123',
    role: 'student',
    profile: {
      phone: '+92 300 0000003',
      city: 'Turbat',
      district: 'Turbat',
      education_level: 'Bachelor',
      field_of_study: 'Software Engineering',
      institution: 'Balochistan University of Information Technology',
      graduation_year: 2025,
      cgpa: 3.10,
      experience_years: 1,
      bio: 'Front-end developer looking for remote internships and fellowships.',
    },
  },
];

async function seedDemoUsers(connection) {
  for (const user of DEMO_USERS) {
    const passwordHash = await hashPassword(user.password);
    await connection.query(
      `INSERT IGNORE INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)`,
      [user.id, user.name, user.email, passwordHash, user.role],
    );

    if (user.profile) {
      const p = user.profile;
      await connection.query(
        `INSERT INTO student_profiles
           (user_id, phone, city, district, education_level, field_of_study, institution, graduation_year, cgpa, experience_years, bio)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE user_id = user_id`,
        [user.id, p.phone, p.city, p.district, p.education_level, p.field_of_study, p.institution, p.graduation_year, p.cgpa, p.experience_years, p.bio],
      );
    }
  }
}

async function main() {
  const connection = await mysql.createConnection({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    ssl: sslOptions(),
    multipleStatements: true,
  });

  try {
    console.log(`[db] connected to MySQL at ${env.DB_HOST}:${env.DB_PORT}`);
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${env.DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    await connection.query(`USE \`${env.DB_NAME}\``);

    if (!seedOnly) {
      await connection.query(readSql('schema.sql'));
      console.log('[db] schema applied');
    }

    await seedDemoUsers(connection);
    await connection.query(readSql('seed.sql'));
    console.log('[db] demo data seeded');

    const [counts] = await connection.query(
      `SELECT
         (SELECT COUNT(*) FROM users) AS users,
         (SELECT COUNT(*) FROM opportunities) AS opportunities,
         (SELECT COUNT(*) FROM applications) AS applications,
         (SELECT COUNT(*) FROM opportunity_sources) AS sources`,
    );
    console.log('[db] ready:', counts[0]);
  } finally {
    await connection.end();
  }
}

main().catch(error => {
  console.error('[db] initialization failed:', error.message);
  process.exitCode = 1;
});
