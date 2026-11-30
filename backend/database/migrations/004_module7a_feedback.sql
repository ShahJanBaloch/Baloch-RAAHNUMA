-- Module 7A: student feedback and product validation.
-- No names, emails or free-form identifiers are stored here; the optional
-- student_id exists only so a signed-in student can revisit their own entries.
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
