-- ============================================================================
-- Migration: 20261226000001_document_verifications.sql
-- Purpose:
--   Persistent tamper-evident registry for every official PDF document emitted
--   with a QR verification code (schedules, sabanas, evaluation plans, boletas,
--   diplomas, and institutional reports).
-- ============================================================================

CREATE TABLE IF NOT EXISTS school.document_verifications (
  id SERIAL PRIMARY KEY,
  verification_code VARCHAR(64) NOT NULL UNIQUE,
  doc_type VARCHAR(100) NOT NULL,
  title VARCHAR(220) NOT NULL,
  recipient_name VARCHAR(200),
  details VARCHAR(320),
  academic_year VARCHAR(20) DEFAULT '2026-2027',
  issued_by_name VARCHAR(160),
  issued_by_user_id INTEGER,
  sha256_hash VARCHAR(64),
  status VARCHAR(30) NOT NULL DEFAULT 'valido',
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_doc_verifications_code_upper
  ON school.document_verifications (UPPER(verification_code));
