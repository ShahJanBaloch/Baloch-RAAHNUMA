-- Raah-E-Youth Portal migration 005 — Module 5B discovery & tracking
-- Existing databases: prefer `npm run db:migrate:5b` (idempotent, checks
-- information_schema, back-fills legacy applications). This file is the
-- equivalent reference script for DBAs.
--
-- Fresh databases: database/schema.sql already contains the final structure,
-- so this file is NOT needed.

-- 1. Student profile fields required for eligibility evaluation.
ALTER TABLE student_profiles
  ADD COLUMN province VARCHAR(120) NULL DEFAULT 'Balochistan' AFTER city,
  ADD COLUMN degree_programme VARCHAR(160) NULL AFTER field_of_study,
  ADD COLUMN semester TINYINT UNSIGNED NULL AFTER degree_programme,
  ADD COLUMN cgpa_scale DECIMAL(3, 2) NOT NULL DEFAULT 4.00 AFTER cgpa,
  ADD COLUMN gender ENUM('Male', 'Female') NULL AFTER date_of_birth,
  ADD COLUMN has_cnic TINYINT(1) NULL AFTER gender,
  ADD COLUMN domicile_district VARCHAR(120) NULL AFTER has_cnic,
  ADD COLUMN domicile_province VARCHAR(120) NULL AFTER domicile_district,
  ADD CONSTRAINT chk_profiles_cgpa_scale CHECK (cgpa_scale > 0 AND cgpa_scale <= 10),
  ADD CONSTRAINT chk_profiles_semester CHECK (semester IS NULL OR semester BETWEEN 1 AND 12);

UPDATE student_profiles SET province = 'Balochistan' WHERE province IS NULL OR province = '';

-- 2. Published eligibility fields the engine can evaluate.
ALTER TABLE eligibility_rules
  ADD COLUMN domicile_province VARCHAR(120) NULL AFTER domicile_district,
  ADD COLUMN eligible_provinces JSON NULL AFTER domicile_province,
  ADD COLUMN eligible_programmes JSON NULL AFTER eligible_provinces,
  ADD COLUMN semester_min TINYINT UNSIGNED NULL AFTER eligible_programmes,
  ADD COLUMN semester_max TINYINT UNSIGNED NULL AFTER semester_min,
  ADD COLUMN other_requirements JSON NULL AFTER extra_requirements,
  ADD CONSTRAINT chk_eligibility_json_5b CHECK (
    (eligible_provinces IS NULL OR JSON_VALID(eligible_provinces))
    AND (eligible_programmes IS NULL OR JSON_VALID(eligible_programmes))
    AND (other_requirements IS NULL OR JSON_VALID(other_requirements))
  ),
  ADD CONSTRAINT chk_eligibility_semester_range CHECK (
    semester_min IS NULL OR semester_max IS NULL OR semester_min <= semester_max
  );

-- 3. Province on the listing (used by Explore filters).
ALTER TABLE opportunities ADD COLUMN province VARCHAR(120) NULL AFTER location;
UPDATE opportunities SET province = 'Balochistan' WHERE province IS NULL OR province = '';

-- 4. Private student document vault (files stored outside the web root).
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
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 5. Student-recorded external application progress.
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
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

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
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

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
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 6. Back-fill legacy applications. Nothing is deleted; mapping is conservative.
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
FROM applications a;

INSERT INTO application_progress_history (progress_id, from_status, to_status, note, actor_type)
SELECT p.id, NULL, p.status, 'Migrated from the legacy applications table.', 'system'
FROM student_opportunity_progress p
WHERE NOT EXISTS (
  SELECT 1 FROM application_progress_history h
  WHERE h.progress_id = p.id
    AND h.actor_type = 'system'
    AND h.note = 'Migrated from the legacy applications table.'
);
