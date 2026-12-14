-- Raah-E-Youth Portal migration 002 — Module 4A opportunity research & verification
-- Run ONCE against a database created with schema.sql before Module 4A:
--   mysql --host <host> --port <port> --user <user> -p <database> < migrations/002_module4a.sql
-- Fresh databases do not need this file: database/schema.sql already contains
-- the final structure.

-- 1. Research and provenance columns on opportunities.
--    verification_status tracks the record's review state; it is NOT the same as
--    source_verified (which only says the linked portal is a trusted portal) and
--    NOT the same as status (draft/published/archived, a publication decision).
ALTER TABLE opportunities
  ADD COLUMN geographic_scope VARCHAR(200) NULL AFTER district,
  ADD COLUMN opens_at DATE NULL AFTER deadline,
  ADD COLUMN application_url VARCHAR(500) NULL AFTER source_url,
  ADD COLUMN application_procedure TEXT NULL AFTER application_url,
  ADD COLUMN verification_status ENUM('unverified', 'pending_review', 'verified', 'rejected', 'expired')
    NOT NULL DEFAULT 'unverified' AFTER source_verified,
  ADD COLUMN source_checked_on DATE NULL AFTER verification_status,
  ADD COLUMN research_ref VARCHAR(80) NULL AFTER is_demo,
  ADD UNIQUE KEY uq_opportunities_research_ref (research_ref),
  ADD KEY idx_opportunities_verification (verification_status);

-- 2. Numeric eligibility thresholds that Pakistani schemes publish in addition
--    to CGPA: a minimum age and a minimum percentage of marks.
ALTER TABLE eligibility_rules
  ADD COLUMN min_age SMALLINT UNSIGNED NULL AFTER opportunity_id,
  ADD COLUMN min_percentage DECIMAL(5, 2) NULL AFTER min_cgpa,
  ADD CONSTRAINT chk_eligibility_min_age CHECK (min_age IS NULL OR min_age BETWEEN 10 AND 80),
  ADD CONSTRAINT chk_eligibility_min_percentage CHECK (min_percentage IS NULL OR (min_percentage >= 0.00 AND min_percentage <= 100.00));

-- 3. Documents the applicant must prepare, as published by the provider.
CREATE TABLE IF NOT EXISTS opportunity_documents (
  opportunity_id BIGINT UNSIGNED NOT NULL,
  document_name VARCHAR(150) NOT NULL,
  is_mandatory TINYINT(1) NOT NULL DEFAULT 1,
  notes VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (opportunity_id, document_name),
  CONSTRAINT fk_opportunity_documents_opportunity FOREIGN KEY (opportunity_id) REFERENCES opportunities (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- 4. Review actions need their own audit values.
ALTER TABLE verification_logs
  MODIFY COLUMN action ENUM(
    'created', 'updated', 'verified', 'unverified', 'archived',
    'pending_review', 'rejected', 'expired'
  ) NOT NULL;