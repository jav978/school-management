-- Migration: Permanent fee exemption categories for children of staff/teachers,
-- external scholarships (becados por terceros), and special cases approved by Dirección / Hermanas.
-- Amplify-safe: no BEGIN/COMMIT, idempotent.

ALTER TABLE school.students
  ADD COLUMN IF NOT EXISTS fee_exemption_type VARCHAR(30) NOT NULL DEFAULT 'none'
    CHECK (fee_exemption_type IN ('none', 'hijo_trabajador', 'hijo_docente', 'beca_externa', 'caso_especial')),
  ADD COLUMN IF NOT EXISTS fee_exemption_notes TEXT;

ALTER TABLE school.student_solvency_overrides
  ADD COLUMN IF NOT EXISTS exemption_category VARCHAR(30);
