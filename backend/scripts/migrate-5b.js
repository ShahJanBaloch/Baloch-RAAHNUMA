#!/usr/bin/env node
// Module 5B — discovery & tracking migration.
// Idempotent: checks information_schema before adding columns or constraints,
// creates new tables with IF NOT EXISTS, and back-fills legacy applications
// into student_opportunity_progress without deleting anything.
//
// Usage: npm run db:migrate:5b
const mysql = require('mysql2/promise');
const env = require('../src/config/env');
const { sslOptions } = require('../src/config/mysqlSsl');

async function columnExists(connection, table, column) {
  const [rows] = await connection.query(
    `SELECT 1 FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
    [env.DB_NAME, table, column],
  );
  return rows.length > 0;
}

async function constraintExists(connection, table, name) {
  const [rows] = await connection.query(
    `SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
      WHERE CONSTRAINT_SCHEMA = ? AND TABLE_NAME = ? AND CONSTRAINT_NAME = ? LIMIT 1`,
    [env.DB_NAME, table, name],
  );
  return rows.length > 0;
}

async function addColumn(connection, table, column, ddl) {
  if (await columnExists(connection, table, column)) {
    console.log(`[migrate] ${table}.${column} already exists`);
    return false;
  }
  await connection.query(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
  console.log(`[migrate] added ${table}.${column}`);
  return true;
}

async function addCheck(connection, table, name, clause) {
  if (await constraintExists(connection, table, name)) return;
  await connection.query(`ALTER TABLE ${table} ADD CONSTRAINT ${name} CHECK (${clause})`);
  console.log(`[migrate] added check ${name}`);
}

async function main() {
  const connection = await mysql.createConnection({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    ssl: sslOptions(),
    multipleStatements: true,
  });

  try {
    console.log(`[migrate] connected to ${env.DB_HOST}:${env.DB_PORT}/${env.DB_NAME}`);

    // ---------------------------------------------------------------- profiles
    await addColumn(connection, 'student_profiles', 'province', 'province VARCHAR(120) NULL AFTER city');
    await addColumn(connection, 'student_profiles', 'degree_programme', 'degree_programme VARCHAR(160) NULL AFTER field_of_study');
    await addColumn(connection, 'student_profiles', 'semester', 'semester TINYINT UNSIGNED NULL AFTER degree_programme');
    await addColumn(connection, 'student_profiles', 'cgpa_scale', 'cgpa_scale DECIMAL(3, 2) NOT NULL DEFAULT 4.00 AFTER cgpa');
    await addColumn(connection, 'student_profiles', 'gender', "gender ENUM('Male', 'Female') NULL AFTER date_of_birth");
    await addColumn(connection, 'student_profiles', 'has_cnic', 'has_cnic TINYINT(1) NULL AFTER gender');
    await addColumn(connection, 'student_profiles', 'domicile_district', 'domicile_district VARCHAR(120) NULL AFTER has_cnic');
    await addColumn(connection, 'student_profiles', 'domicile_province', 'domicile_province VARCHAR(120) NULL AFTER domicile_district');
    await addCheck(connection, 'student_profiles', 'chk_profiles_semester', 'semester IS NULL OR semester BETWEEN 1 AND 12');
    await addCheck(connection, 'student_profiles', 'chk_profiles_cgpa_scale', 'cgpa_scale > 0 AND cgpa_scale <= 10');

    // Backfill the province label for the existing rows (Balochistan-only platform).
    await connection.query("UPDATE student_profiles SET province = 'Balochistan' WHERE province IS NULL OR province = ''");

    // -------------------------------------------------------------- eligibility
    await addColumn(connection, 'eligibility_rules', 'domicile_province', 'domicile_province VARCHAR(120) NULL AFTER domicile_district');
    await addColumn(connection, 'eligibility_rules', 'eligible_provinces', 'eligible_provinces JSON NULL AFTER domicile_province');
    await addColumn(connection, 'eligibility_rules', 'eligible_programmes', 'eligible_programmes JSON NULL AFTER eligible_provinces');
    await addColumn(connection, 'eligibility_rules', 'semester_min', 'semester_min TINYINT UNSIGNED NULL AFTER eligible_programmes');
    await addColumn(connection, 'eligibility_rules', 'semester_max', 'semester_max TINYINT UNSIGNED NULL AFTER semester_min');
    await addColumn(connection, 'eligibility_rules', 'other_requirements', 'other_requirements JSON NULL AFTER extra_requirements');
    await addCheck(
      connection,
      'eligibility_rules',
      'chk_eligibility_json_5b',
      `(eligible_provinces IS NULL OR JSON_VALID(eligible_provinces))
        AND (eligible_programmes IS NULL OR JSON_VALID(eligible_programmes))
        AND (other_requirements IS NULL OR JSON_VALID(other_requirements))`,
    );
    await addCheck(
      connection,
      'eligibility_rules',
      'chk_eligibility_semester_range',
      'semester_min IS NULL OR semester_max IS NULL OR semester_min <= semester_max',
    );

    // ------------------------------------------------------------ opportunities
    await addColumn(connection, 'opportunities', 'province', 'province VARCHAR(120) NULL AFTER location');
    await connection.query("UPDATE opportunities SET province = 'Balochistan' WHERE province IS NULL OR province = ''");

    // ------------------------------------------------------- private documents
    await connection.query(`
      CREATE TABLE IF NOT EXISTS student_documents (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        student_id BIGINT UNSIGNED NOT NULL,
        document_type VARCHAR(80) NOT NULL,
        file_name VARCHAR(255) NOT NULL,
        storage_key VARCHAR(255) NOT NULL,
        mime_type VARCHAR(120) NOT NULL,
        size_bytes INT UNSIGNED NOT NULL,
        checksum CHAR(64) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_student_document_type (student_id, document_type),
        KEY idx_student_documents_student (student_id),
        CONSTRAINT fk_student_documents_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE,
        CONSTRAINT chk_student_documents_size CHECK (size_bytes > 0)
      ) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci
    `);

    // ------------------------------------------------- external progress tracker
    await connection.query(`
      CREATE TABLE IF NOT EXISTS student_opportunity_progress (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        student_id BIGINT UNSIGNED NOT NULL,
        opportunity_id BIGINT UNSIGNED NOT NULL,
        status ENUM(
          'NOT_STARTED', 'PREPARING_DOCUMENTS', 'READY_TO_APPLY',
          'APPLYING_ON_OFFICIAL_PORTAL', 'APPLIED_EXTERNALLY', 'UNDER_OFFICIAL_REVIEW',
          'SHORTLISTED', 'SELECTED', 'NOT_SELECTED', 'WAITING_LIST', 'WITHDRAWN'
        ) NOT NULL DEFAULT 'NOT_STARTED',
        is_student_reported TINYINT(1) NOT NULL DEFAULT 1,
        external_reference VARCHAR(120) NULL,
        submitted_on DATE NULL,
        evidence_document_id BIGINT UNSIGNED NULL,
        notes TEXT NULL,
        redirect_count INT UNSIGNED NOT NULL DEFAULT 0,
        last_redirected_at DATETIME NULL,
        confirmed_at DATETIME NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_progress_student_opportunity (student_id, opportunity_id),
        KEY idx_progress_status (status),
        KEY idx_progress_opportunity (opportunity_id),
        CONSTRAINT fk_progress_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE,
        CONSTRAINT fk_progress_opportunity FOREIGN KEY (opportunity_id) REFERENCES opportunities (id) ON DELETE CASCADE,
        CONSTRAINT fk_progress_evidence FOREIGN KEY (evidence_document_id) REFERENCES student_documents (id) ON DELETE SET NULL
      ) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS application_progress_history (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        progress_id BIGINT UNSIGNED NOT NULL,
        from_status VARCHAR(40) NULL,
        to_status VARCHAR(40) NOT NULL,
        note VARCHAR(500) NULL,
        actor_type ENUM('student', 'admin', 'system') NOT NULL DEFAULT 'student',
        actor_id BIGINT UNSIGNED NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_progress_history_progress (progress_id, created_at),
        CONSTRAINT fk_progress_history_progress FOREIGN KEY (progress_id)
          REFERENCES student_opportunity_progress (id) ON DELETE CASCADE,
        CONSTRAINT fk_progress_history_actor FOREIGN KEY (actor_id) REFERENCES users (id) ON DELETE SET NULL
      ) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci
    `);

    // ---------------------------------------------------------- view analytics
    await connection.query(`
      CREATE TABLE IF NOT EXISTS opportunity_views (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        opportunity_id BIGINT UNSIGNED NOT NULL,
        student_id BIGINT UNSIGNED NULL,
        viewer_type ENUM('public', 'student', 'admin') NOT NULL DEFAULT 'public',
        viewed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_opportunity_views_opportunity (opportunity_id, viewed_at),
        KEY idx_opportunity_views_student (student_id, viewed_at),
        CONSTRAINT fk_views_opportunity FOREIGN KEY (opportunity_id) REFERENCES opportunities (id) ON DELETE CASCADE,
        CONSTRAINT fk_views_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE SET NULL
      ) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci
    `);

    // ------------------------------------------------------------- back-fill
    const [backfill] = await connection.query(`
      INSERT IGNORE INTO student_opportunity_progress
        (student_id, opportunity_id, status, is_student_reported, submitted_on, notes, confirmed_at, created_at, updated_at)
      SELECT a.student_id, a.opportunity_id,
        CASE a.status
          WHEN 'Draft' THEN 'PREPARING_DOCUMENTS'
          WHEN 'Submitted' THEN 'APPLIED_EXTERNALLY'
          WHEN 'Under Review' THEN 'UNDER_OFFICIAL_REVIEW'
          WHEN 'Shortlisted' THEN 'SHORTLISTED'
          WHEN 'Accepted' THEN 'SELECTED'
          WHEN 'Rejected' THEN 'NOT_SELECTED'
          WHEN 'Withdrawn' THEN 'WITHDRAWN'
          ELSE 'NOT_STARTED'
        END,
        1,
        CASE WHEN a.status IN ('Submitted', 'Under Review', 'Shortlisted', 'Accepted', 'Rejected')
          THEN a.applied_at ELSE NULL END,
        a.notes,
        CASE WHEN a.status IN ('Submitted', 'Under Review', 'Shortlisted', 'Accepted', 'Rejected')
          THEN a.created_at ELSE NULL END,
        a.created_at,
        a.updated_at
      FROM applications a
    `);
    console.log(`[migrate] legacy applications considered: ${backfill.affectedRows}`);

    const [history] = await connection.query(`
      INSERT INTO application_progress_history (progress_id, from_status, to_status, note, actor_type)
      SELECT p.id, NULL, p.status, 'Migrated from the legacy applications table.', 'system'
      FROM student_opportunity_progress p
      WHERE NOT EXISTS (
        SELECT 1 FROM application_progress_history h
        WHERE h.progress_id = p.id
          AND h.actor_type = 'system'
          AND h.note = 'Migrated from the legacy applications table.'
      )
    `);
    console.log(`[migrate] history entries added: ${history.affectedRows}`);

    const [[counts]] = await connection.query(`
      SELECT
        (SELECT COUNT(*) FROM student_documents) AS documents,
        (SELECT COUNT(*) FROM student_opportunity_progress) AS progress,
        (SELECT COUNT(*) FROM application_progress_history) AS history,
        (SELECT COUNT(*) FROM opportunity_views) AS views
    `);
    console.log('[migrate] ready:', counts);
  } finally {
    await connection.end();
  }
}

main().catch(error => {
  console.error('[migrate] failed:', error.message);
  process.exitCode = 1;
});
