-- Raah-E-Youth Portal migration 001 — Module 3A database additions
-- Run ONCE against a database created before Module 3A:
--   mysql --host <host> --port <port> --user <user> -p <database> < migrations/001_module3a.sql
-- Fresh databases do not need this file: database/schema.sql already contains
-- the final structure.

-- 1. CGPA on student profiles (4.00 scale, nullable).
ALTER TABLE student_profiles
  ADD COLUMN cgpa DECIMAL(3, 2) NULL AFTER graduation_year,
  ADD CONSTRAINT chk_profiles_cgpa CHECK (cgpa IS NULL OR (cgpa >= 0.00 AND cgpa <= 4.00));

-- 2. Demo-data marker and a composite index for published/upcoming queries.
ALTER TABLE opportunities
  ADD COLUMN is_demo TINYINT(1) NOT NULL DEFAULT 1 AFTER status,
  ADD KEY idx_opportunities_status_deadline (status, deadline);

-- 3. Extended eligibility criteria (1:1 with opportunities).
CREATE TABLE IF NOT EXISTS eligibility_rules (
  opportunity_id BIGINT UNSIGNED NOT NULL,
  min_cgpa DECIMAL(3, 2) NULL,
  max_age SMALLINT UNSIGNED NULL,
  gender ENUM('Any', 'Male', 'Female') NOT NULL DEFAULT 'Any',
  domicile_district VARCHAR(120) NULL,
  requires_cnic TINYINT(1) NOT NULL DEFAULT 0,
  requires_domicile TINYINT(1) NOT NULL DEFAULT 0,
  extra_requirements JSON NULL,
  notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (opportunity_id),
  CONSTRAINT fk_eligibility_opportunity FOREIGN KEY (opportunity_id) REFERENCES opportunities (id) ON DELETE CASCADE,
  CONSTRAINT chk_eligibility_cgpa CHECK (min_cgpa IS NULL OR (min_cgpa >= 0.00 AND min_cgpa <= 4.00)),
  CONSTRAINT chk_eligibility_age CHECK (max_age IS NULL OR max_age BETWEEN 14 AND 80),
  CONSTRAINT chk_eligibility_extra CHECK (extra_requirements IS NULL OR JSON_VALID(extra_requirements))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 4. application_checklist becomes application_documents (document metadata,
--    verification state). Copy the existing flags, then drop the old table.
CREATE TABLE application_documents (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  application_id BIGINT UNSIGNED NOT NULL,
  document_type VARCHAR(80) NOT NULL,
  is_submitted TINYINT(1) NOT NULL DEFAULT 0,
  file_url VARCHAR(500) NULL,
  file_name VARCHAR(255) NULL,
  mime_type VARCHAR(120) NULL,
  file_size_bytes INT UNSIGNED NULL,
  verified TINYINT(1) NOT NULL DEFAULT 0,
  verified_by BIGINT UNSIGNED NULL,
  verified_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_application_document (application_id, document_type),
  KEY idx_documents_verified (verified),
  KEY idx_documents_verifier (verified_by),
  CONSTRAINT fk_documents_application FOREIGN KEY (application_id) REFERENCES applications (id) ON DELETE CASCADE,
  CONSTRAINT fk_documents_verifier FOREIGN KEY (verified_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT chk_documents_size CHECK (file_size_bytes IS NULL OR file_size_bytes > 0)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

INSERT INTO application_documents (application_id, document_type, is_submitted)
SELECT application_id, item, completed FROM application_checklist;

DROP TABLE application_checklist;

-- 5. Reminder delivery queue.
CREATE TABLE IF NOT EXISTS reminders (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  opportunity_id BIGINT UNSIGNED NULL,
  application_id BIGINT UNSIGNED NULL,
  channel ENUM('email', 'sms', 'in_app', 'push') NOT NULL DEFAULT 'email',
  remind_at DATETIME NOT NULL,
  sent_at DATETIME NULL,
  status ENUM('scheduled', 'sent', 'cancelled', 'failed') NOT NULL DEFAULT 'scheduled',
  message VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reminder_dedupe (student_id, opportunity_id, channel, remind_at),
  KEY idx_reminders_due (status, remind_at),
  KEY idx_reminders_student (student_id, status, remind_at),
  KEY idx_reminders_application (application_id),
  CONSTRAINT fk_reminders_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_reminders_opportunity FOREIGN KEY (opportunity_id) REFERENCES opportunities (id) ON DELETE CASCADE,
  CONSTRAINT fk_reminders_application FOREIGN KEY (application_id) REFERENCES applications (id) ON DELETE CASCADE,
  CONSTRAINT chk_reminders_target CHECK (opportunity_id IS NOT NULL OR application_id IS NOT NULL)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 6. Verification audit trail (append-only, polymorphic by design).
CREATE TABLE IF NOT EXISTS verification_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  entity_type ENUM('opportunity', 'source') NOT NULL,
  entity_id VARCHAR(64) NOT NULL,
  entity_label VARCHAR(200) NULL,
  actor_id BIGINT UNSIGNED NULL,
  action ENUM('created', 'updated', 'verified', 'unverified', 'archived') NOT NULL,
  previous_verified TINYINT(1) NULL,
  new_verified TINYINT(1) NULL,
  details JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_verification_entity (entity_type, entity_id, created_at),
  KEY idx_verification_actor (actor_id, created_at),
  KEY idx_verification_created (created_at),
  CONSTRAINT fk_verification_actor FOREIGN KEY (actor_id) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT chk_verification_details CHECK (details IS NULL OR JSON_VALID(details))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;