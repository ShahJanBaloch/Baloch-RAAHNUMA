-- Raah-E-Youth Portal migration 003 — checklist metadata for the intelligence service
-- Run ONCE against a database that already applied 001 and 002.
-- Fresh databases do not need this file: database/schema.sql contains the
-- final structure.
--
-- application_documents previously stored only "submitted or not". The
-- generated checklist distinguishes documents the provider requires from
-- optional ones, so the flag is persisted alongside the submission state.

ALTER TABLE application_documents
  ADD COLUMN is_required TINYINT(1) NOT NULL DEFAULT 1 AFTER document_type;