-- Raah-E-Youth Portal database schema (MySQL 8.0+)
-- Executed by `npm run db:init`. Safe to re-run: every object is IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(191) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student', 'admin') NOT NULL DEFAULT 'student',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role (role)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_profiles (
  user_id BIGINT UNSIGNED NOT NULL,
  phone VARCHAR(30) NULL,
  city VARCHAR(120) NULL,
  province VARCHAR(120) NULL DEFAULT 'Balochistan',
  district VARCHAR(120) NULL,
  education_level ENUM('Matric', 'Intermediate', 'Bachelor', 'Master', 'Any') NOT NULL DEFAULT 'Intermediate',
  field_of_study VARCHAR(160) NULL,
  degree_programme VARCHAR(160) NULL,
  semester TINYINT UNSIGNED NULL,
  institution VARCHAR(160) NULL,
  graduation_year SMALLINT UNSIGNED NULL,
  cgpa DECIMAL(3, 2) NULL,
  cgpa_scale DECIMAL(3, 2) NOT NULL DEFAULT 4.00,
  date_of_birth DATE NULL,
  gender ENUM('Male', 'Female') NULL,
  has_cnic TINYINT(1) NULL,
  domicile_district VARCHAR(120) NULL,
  domicile_province VARCHAR(120) NULL,
  nationality VARCHAR(80) NULL,
  graduation_status ENUM('Studying', 'Graduated', 'Not Applicable') NULL,
  experience_years SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  bio TEXT NULL,
  email_updates TINYINT(1) NOT NULL DEFAULT 1,
  deadline_reminders TINYINT(1) NOT NULL DEFAULT 1,
  weekly_digest TINYINT(1) NOT NULL DEFAULT 0,
  sms_alerts TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_profiles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT chk_profiles_cgpa CHECK (cgpa IS NULL OR (cgpa >= 0.00 AND cgpa <= 4.00)),
  CONSTRAINT chk_profiles_cgpa_scale CHECK (cgpa_scale > 0 AND cgpa_scale <= 10),
  CONSTRAINT chk_profiles_semester CHECK (semester IS NULL OR semester BETWEEN 1 AND 12)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS skills (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_skills_name (name)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_skills (
  student_id BIGINT UNSIGNED NOT NULL,
  skill_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (student_id, skill_id),
  KEY idx_student_skills_skill (skill_id),
  CONSTRAINT fk_student_skills_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_student_skills_skill FOREIGN KEY (skill_id) REFERENCES skills (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_interests (
  student_id BIGINT UNSIGNED NOT NULL,
  interest VARCHAR(80) NOT NULL,
  PRIMARY KEY (student_id, interest),
  CONSTRAINT fk_student_interests_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS opportunity_sources (
  id VARCHAR(40) NOT NULL,
  name VARCHAR(160) NOT NULL,
  operator VARCHAR(160) NOT NULL,
  url VARCHAR(500) NOT NULL,
  category ENUM('Scholarship', 'Internship', 'Fellowship', 'Training', 'Job', 'Competition') NOT NULL DEFAULT 'Job',
  region VARCHAR(120) NOT NULL DEFAULT 'Pakistan',
  description TEXT NULL,
  verified TINYINT(1) NOT NULL DEFAULT 0,
  last_verified_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_sources_verified (verified)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS opportunities (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(200) NOT NULL,
  organization VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  category ENUM('Scholarship', 'Internship', 'Fellowship', 'Training', 'Job', 'Competition') NOT NULL,
  location VARCHAR(200) NOT NULL,
  province VARCHAR(120) NULL,
  district VARCHAR(120) NULL,
  geographic_scope VARCHAR(200) NULL,
  deadline DATE NULL,
  opens_at DATE NULL,
  education_level ENUM('Matric', 'Intermediate', 'Bachelor', 'Master', 'Any') NOT NULL DEFAULT 'Any',
  min_experience_years SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  source_id VARCHAR(40) NULL,
  source_url VARCHAR(500) NULL,
  application_url VARCHAR(500) NULL,
  application_procedure TEXT NULL,
  source_verified TINYINT(1) NOT NULL DEFAULT 0,
  verification_status ENUM('unverified', 'pending_review', 'verified', 'rejected', 'expired')
    NOT NULL DEFAULT 'unverified',
  source_checked_on DATE NULL,
  last_verified_at DATETIME NULL,
  featured TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'draft',
  is_demo TINYINT(1) NOT NULL DEFAULT 1,
  research_ref VARCHAR(80) NULL,
  posted_at DATE NOT NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_opportunities_status (status),
  KEY idx_opportunities_category (category),
  KEY idx_opportunities_district (district),
  KEY idx_opportunities_deadline (deadline),
  KEY idx_opportunities_posted (posted_at),
  KEY idx_opportunities_status_deadline (status, deadline),
  KEY idx_opportunities_verification (verification_status),
  UNIQUE KEY uq_opportunities_research_ref (research_ref),
  CONSTRAINT fk_opportunities_source FOREIGN KEY (source_id) REFERENCES opportunity_sources (id) ON DELETE SET NULL,
  CONSTRAINT fk_opportunities_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- Extended eligibility criteria for a listing.
-- The three criteria used for fast list filtering (education, experience, skills)
-- stay on opportunities/opportunity_skills; this 1:1 table adds the slower checks
-- evaluated by the intelligence service (CGPA, age, domicile, extra JSON rules).
CREATE TABLE IF NOT EXISTS eligibility_rules (
  opportunity_id BIGINT UNSIGNED NOT NULL,
  min_age SMALLINT UNSIGNED NULL,
  min_cgpa DECIMAL(3, 2) NULL,
  min_percentage DECIMAL(5, 2) NULL,
  max_age SMALLINT UNSIGNED NULL,
  gender ENUM('Any', 'Male', 'Female') NOT NULL DEFAULT 'Any',
  domicile_district VARCHAR(120) NULL,
  domicile_province VARCHAR(120) NULL,
  eligible_provinces JSON NULL,
  eligible_programmes JSON NULL,
  semester_min TINYINT UNSIGNED NULL,
  semester_max TINYINT UNSIGNED NULL,
  requires_cnic TINYINT(1) NOT NULL DEFAULT 0,
  requires_domicile TINYINT(1) NOT NULL DEFAULT 0,
  extra_requirements JSON NULL,
  other_requirements JSON NULL,
  notes TEXT NULL,
  review_status ENUM('unreviewed', 'pending', 'approved', 'rejected', 'needs_correction')
    NOT NULL DEFAULT 'unreviewed',
  criteria_version INT UNSIGNED NOT NULL DEFAULT 1,
  reviewed_by BIGINT UNSIGNED NULL,
  reviewed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (opportunity_id),
  CONSTRAINT fk_eligibility_opportunity FOREIGN KEY (opportunity_id) REFERENCES opportunities (id) ON DELETE CASCADE,
  CONSTRAINT chk_eligibility_cgpa CHECK (min_cgpa IS NULL OR (min_cgpa >= 0.00 AND min_cgpa <= 4.00)),
  CONSTRAINT chk_eligibility_min_percentage CHECK (min_percentage IS NULL OR (min_percentage >= 0.00 AND min_percentage <= 100.00)),
  CONSTRAINT chk_eligibility_min_age CHECK (min_age IS NULL OR min_age BETWEEN 10 AND 80),
  CONSTRAINT chk_eligibility_age CHECK (max_age IS NULL OR max_age BETWEEN 14 AND 80),
  CONSTRAINT chk_eligibility_extra CHECK (extra_requirements IS NULL OR JSON_VALID(extra_requirements)),
  CONSTRAINT chk_eligibility_json_5b CHECK (
    (eligible_provinces IS NULL OR JSON_VALID(eligible_provinces))
    AND (eligible_programmes IS NULL OR JSON_VALID(eligible_programmes))
    AND (other_requirements IS NULL OR JSON_VALID(other_requirements))
  ),
  CONSTRAINT chk_eligibility_semester_range CHECK (semester_min IS NULL OR semester_max IS NULL OR semester_min <= semester_max),
  CONSTRAINT fk_eligibility_reviewer FOREIGN KEY (reviewed_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- Documents the applicant must prepare, as published by the provider.
CREATE TABLE IF NOT EXISTS opportunity_documents (
  opportunity_id BIGINT UNSIGNED NOT NULL,
  document_name VARCHAR(150) NOT NULL,
  is_mandatory TINYINT(1) NOT NULL DEFAULT 1,
  notes VARCHAR(255) NULL,
  review_status ENUM('unreviewed', 'pending', 'approved', 'rejected', 'needs_correction')
    NOT NULL DEFAULT 'unreviewed',
  evidence_url VARCHAR(500) NULL,
  reviewed_by BIGINT UNSIGNED NULL,
  reviewed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (opportunity_id, document_name),
  CONSTRAINT fk_opportunity_documents_opportunity FOREIGN KEY (opportunity_id) REFERENCES opportunities (id) ON DELETE CASCADE,
  CONSTRAINT fk_opportunity_documents_reviewer FOREIGN KEY (reviewed_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS opportunity_skills (
  opportunity_id BIGINT UNSIGNED NOT NULL,
  skill VARCHAR(80) NOT NULL,
  PRIMARY KEY (opportunity_id, skill),
  CONSTRAINT fk_opportunity_skills_opportunity FOREIGN KEY (opportunity_id) REFERENCES opportunities (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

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

CREATE TABLE IF NOT EXISTS opportunity_tags (
  opportunity_id BIGINT UNSIGNED NOT NULL,
  tag VARCHAR(60) NOT NULL,
  PRIMARY KEY (opportunity_id, tag),
  CONSTRAINT fk_opportunity_tags_opportunity FOREIGN KEY (opportunity_id) REFERENCES opportunities (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS saved_opportunities (
  student_id BIGINT UNSIGNED NOT NULL,
  opportunity_id BIGINT UNSIGNED NOT NULL,
  saved_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (student_id, opportunity_id),
  KEY idx_saved_opportunity (opportunity_id),
  CONSTRAINT fk_saved_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_saved_opportunity FOREIGN KEY (opportunity_id) REFERENCES opportunities (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS applications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  opportunity_id BIGINT UNSIGNED NOT NULL,
  status ENUM('Draft', 'Submitted', 'Under Review', 'Shortlisted', 'Accepted', 'Rejected', 'Withdrawn') NOT NULL DEFAULT 'Submitted',
  notes TEXT NULL,
  applied_at DATE NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_applications_student_opportunity (student_id, opportunity_id),
  KEY idx_applications_status (status),
  KEY idx_applications_opportunity (opportunity_id),
  CONSTRAINT fk_applications_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_applications_opportunity FOREIGN KEY (opportunity_id) REFERENCES opportunities (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS application_documents (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  application_id BIGINT UNSIGNED NOT NULL,
  document_type VARCHAR(80) NOT NULL,
  is_required TINYINT(1) NOT NULL DEFAULT 1,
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

-- Private document vault. Files live outside the web root and are streamed by
-- Express after an ownership check; a student can hold one file per document
-- type and reuse it across opportunities.
CREATE TABLE IF NOT EXISTS student_documents (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  document_type VARCHAR(80) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  storage_key VARCHAR(255) NOT NULL,
  mime_type VARCHAR(120) NOT NULL,
  size_bytes INT UNSIGNED NOT NULL,
  checksum CHAR(64) NULL,
  status ENUM('uploaded', 'needs_review', 'confirmed', 'needs_update', 'expired', 'rejected')
    NOT NULL DEFAULT 'uploaded',
  valid_from DATE NULL,
  valid_until DATE NULL,
  confirmed_at DATETIME NULL,
  extraction_status ENUM('not_requested', 'pending', 'succeeded', 'failed', 'needs_review')
    NOT NULL DEFAULT 'not_requested',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_student_document_type (student_id, document_type),
  KEY idx_student_documents_student (student_id),
  CONSTRAINT fk_student_documents_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT chk_student_documents_size CHECK (size_bytes > 0)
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
  status ENUM('ELIGIBLE', 'POTENTIALLY_ELIGIBLE', 'NEEDS_MORE_INFORMATION', 'NOT_ELIGIBLE')
    NOT NULL,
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
  status ENUM('MATCHED', 'FAILED', 'MISSING_INFORMATION', 'MANUAL_REVIEW', 'NOT_APPLICABLE')
    NOT NULL,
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

-- Student-recorded external application progress. These statuses are reported
-- by the student unless the platform has a verified official integration.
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

-- Anonymous/student view log for opportunity analytics.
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

CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(160) NOT NULL,
  body TEXT NOT NULL,
  type ENUM('info', 'deadline', 'success', 'document', 'warning') NOT NULL DEFAULT 'info',
  link VARCHAR(255) NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notifications_student (student_id, is_read),
  CONSTRAINT fk_notifications_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- Scheduled deadline/application reminders, delivered by the intelligence service.
-- In-app notifications stay in `notifications`; this table is the delivery queue.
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

-- Append-only audit trail for source/listing verification.
-- entity_type/entity_id are polymorphic on purpose: a log must survive the
-- deletion of the source or opportunity it describes, so no FK is declared.
CREATE TABLE IF NOT EXISTS verification_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  entity_type ENUM('opportunity', 'source') NOT NULL,
  entity_id VARCHAR(64) NOT NULL,
  entity_label VARCHAR(200) NULL,
  actor_id BIGINT UNSIGNED NULL,
  action ENUM(
    'created', 'updated', 'verified', 'unverified', 'archived',
    'pending_review', 'rejected', 'expired'
  ) NOT NULL,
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

CREATE TABLE IF NOT EXISTS feedback_submissions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NULL,
  overall_rating TINYINT UNSIGNED NOT NULL,
  finding_ease TINYINT UNSIGNED NOT NULL,
  eligibility_clarity TINYINT UNSIGNED NOT NULL,
  checklist_usefulness TINYINT UNSIGNED NOT NULL,
  most_useful_feature VARCHAR(120) NOT NULL,
  main_difficulty VARCHAR(1000) NULL,
  suggestions VARCHAR(1000) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_feedback_created (created_at),
  KEY idx_feedback_student (student_id),
  CONSTRAINT fk_feedback_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT chk_feedback_overall CHECK (overall_rating BETWEEN 1 AND 5),
  CONSTRAINT chk_feedback_finding CHECK (finding_ease BETWEEN 1 AND 5),
  CONSTRAINT chk_feedback_clarity CHECK (eligibility_clarity BETWEEN 1 AND 5),
  CONSTRAINT chk_feedback_checklist CHECK (checklist_usefulness BETWEEN 1 AND 5)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;
