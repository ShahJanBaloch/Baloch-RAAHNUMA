-- Raah-E-Youth Portal migration 006 — AI feature foundation
-- Existing databases: run scripts/migrate-006.js.
-- Fresh databases: database/schema.sql already contains the final structure.

ALTER TABLE student_profiles
  ADD COLUMN nationality VARCHAR(80) NULL AFTER domicile_province,
  ADD COLUMN graduation_status ENUM('Studying', 'Graduated', 'Not Applicable') NULL AFTER nationality;

ALTER TABLE eligibility_rules
  ADD COLUMN review_status ENUM('unreviewed', 'pending', 'approved', 'rejected', 'needs_correction')
    NOT NULL DEFAULT 'unreviewed',
  ADD COLUMN criteria_version INT UNSIGNED NOT NULL DEFAULT 1,
  ADD COLUMN reviewed_by BIGINT UNSIGNED NULL,
  ADD COLUMN reviewed_at DATETIME NULL,
  ADD CONSTRAINT fk_eligibility_reviewer FOREIGN KEY (reviewed_by) REFERENCES users (id) ON DELETE SET NULL;

ALTER TABLE opportunity_documents
  ADD COLUMN review_status ENUM('unreviewed', 'pending', 'approved', 'rejected', 'needs_correction')
    NOT NULL DEFAULT 'unreviewed',
  ADD COLUMN evidence_url VARCHAR(500) NULL,
  ADD COLUMN reviewed_by BIGINT UNSIGNED NULL,
  ADD COLUMN reviewed_at DATETIME NULL,
  ADD CONSTRAINT fk_opportunity_documents_reviewer FOREIGN KEY (reviewed_by) REFERENCES users (id) ON DELETE SET NULL;

ALTER TABLE student_documents
  ADD COLUMN status ENUM('uploaded', 'needs_review', 'confirmed', 'needs_update', 'expired', 'rejected')
    NOT NULL DEFAULT 'uploaded',
  ADD COLUMN valid_from DATE NULL,
  ADD COLUMN valid_until DATE NULL,
  ADD COLUMN confirmed_at DATETIME NULL,
  ADD COLUMN extraction_status ENUM('not_requested', 'pending', 'succeeded', 'failed', 'needs_review')
    NOT NULL DEFAULT 'not_requested';

CREATE TABLE IF NOT EXISTS opportunity_preferred_skills (
  opportunity_id BIGINT UNSIGNED NOT NULL,
  skill VARCHAR(80) NOT NULL,
  evidence_url VARCHAR(500) NULL,
  review_status ENUM('unreviewed', 'pending', 'approved', 'rejected', 'needs_correction')
    NOT NULL DEFAULT 'unreviewed',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (opportunity_id, skill),
  CONSTRAINT fk_preferred_skills_opportunity FOREIGN KEY (opportunity_id) REFERENCES opportunities (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS extracted_document_data (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  document_id BIGINT UNSIGNED NOT NULL,
  student_id BIGINT UNSIGNED NOT NULL,
  extraction_status ENUM('pending', 'succeeded', 'failed', 'needs_review', 'confirmed', 'rejected')
    NOT NULL DEFAULT 'pending',
  document_type VARCHAR(80) NULL,
  extracted_data JSON NULL,
  confidence_data JSON NULL,
  confirmed_data JSON NULL,
  student_confirmed_at DATETIME NULL,
  extractor_version VARCHAR(40) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_extracted_document (document_id),
  KEY idx_extracted_student_status (student_id, extraction_status),
  CONSTRAINT fk_extracted_document FOREIGN KEY (document_id) REFERENCES student_documents (id) ON DELETE CASCADE,
  CONSTRAINT fk_extracted_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT chk_extracted_data_json CHECK (
    (extracted_data IS NULL OR JSON_VALID(extracted_data))
    AND (confidence_data IS NULL OR JSON_VALID(confidence_data))
    AND (confirmed_data IS NULL OR JSON_VALID(confirmed_data))
  )
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS eligibility_assessments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  opportunity_id BIGINT UNSIGNED NOT NULL,
  status ENUM('ELIGIBLE', 'POTENTIALLY_ELIGIBLE', 'NEEDS_MORE_INFORMATION', 'NOT_ELIGIBLE') NOT NULL,
  summary VARCHAR(1000) NOT NULL,
  profile_version VARCHAR(64) NOT NULL,
  opportunity_version VARCHAR(64) NOT NULL,
  document_snapshot_hash CHAR(64) NULL,
  engine_version VARCHAR(40) NOT NULL,
  missing_information JSON NULL,
  manual_review JSON NULL,
  disclaimer VARCHAR(1000) NOT NULL,
  assessed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_assessment_student_opportunity (student_id, opportunity_id, assessed_at),
  CONSTRAINT fk_assessment_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_assessment_opportunity FOREIGN KEY (opportunity_id) REFERENCES opportunities (id) ON DELETE CASCADE,
  CONSTRAINT chk_assessment_json CHECK (
    (missing_information IS NULL OR JSON_VALID(missing_information))
    AND (manual_review IS NULL OR JSON_VALID(manual_review))
  )
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS eligibility_assessment_reasons (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  assessment_id BIGINT UNSIGNED NOT NULL,
  rule_key VARCHAR(120) NOT NULL,
  status ENUM('MATCHED', 'FAILED', 'MISSING_INFORMATION', 'MANUAL_REVIEW', 'NOT_APPLICABLE') NOT NULL,
  reason VARCHAR(1000) NOT NULL,
  required_value JSON NULL,
  student_value JSON NULL,
  missing_field VARCHAR(120) NULL,
  PRIMARY KEY (id),
  KEY idx_assessment_reasons_assessment (assessment_id),
  CONSTRAINT fk_assessment_reason_assessment FOREIGN KEY (assessment_id)
    REFERENCES eligibility_assessments (id) ON DELETE CASCADE,
  CONSTRAINT chk_assessment_reason_json CHECK (
    (required_value IS NULL OR JSON_VALID(required_value))
    AND (student_value IS NULL OR JSON_VALID(student_value))
  )
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS opportunity_audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  opportunity_id BIGINT UNSIGNED NULL,
  entity_label VARCHAR(200) NOT NULL,
  action VARCHAR(80) NOT NULL,
  actor_id BIGINT UNSIGNED NULL,
  field_changes JSON NULL,
  previous_values JSON NULL,
  new_values JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_opportunity_audit_opportunity (opportunity_id, created_at),
  KEY idx_opportunity_audit_actor (actor_id, created_at),
  CONSTRAINT fk_opportunity_audit_opportunity FOREIGN KEY (opportunity_id)
    REFERENCES opportunities (id) ON DELETE SET NULL,
  CONSTRAINT fk_opportunity_audit_actor FOREIGN KEY (actor_id) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT chk_opportunity_audit_json CHECK (
    (field_changes IS NULL OR JSON_VALID(field_changes))
    AND (previous_values IS NULL OR JSON_VALID(previous_values))
    AND (new_values IS NULL OR JSON_VALID(new_values))
  )
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;
