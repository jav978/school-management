-- Migration: Solvency overrides table, fee_types columns + baseline catalog,
-- and operational accounts for Administrativo (staff) and Coordinación Académica (coordinator).

CREATE TABLE IF NOT EXISTS school.student_solvency_overrides (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES school.students(id) ON DELETE CASCADE,
  override_type VARCHAR(30) NOT NULL CHECK (override_type IN ('prorroga', 'exonerado', 'bloqueo_manual')),
  valid_until DATE,
  reason TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  granted_by INTEGER REFERENCES school.users(id),
  revoked_by INTEGER REFERENCES school.users(id),
  revoked_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_solvency_overrides_student_active
  ON school.student_solvency_overrides (student_id, is_active);

-- Ensure student_fees has explicit status column synced with is_paid
ALTER TABLE school.student_fees ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'pending';
UPDATE school.student_fees SET status = 'paid' WHERE is_paid = TRUE AND status = 'pending';

-- Ensure fee_types has amount, currency, frequency columns required by fee-types.js & student-fees.js
ALTER TABLE school.fee_types ADD COLUMN IF NOT EXISTS amount NUMERIC(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE school.fee_types ADD COLUMN IF NOT EXISTS currency VARCHAR(10) NOT NULL DEFAULT 'USD';
ALTER TABLE school.fee_types ADD COLUMN IF NOT EXISTS frequency VARCHAR(30) NOT NULL DEFAULT 'monthly';

-- Ensure default grace days (5) in institution settings JSON
UPDATE school.institutions
SET settings = COALESCE(settings::jsonb, '{}'::jsonb) || '{"solvency_grace_days": 5}'::jsonb
WHERE id = 1
  AND (settings IS NULL OR (settings::jsonb ->> 'solvency_grace_days') IS NULL);

-- Seed baseline fee_types catalog if empty so Administrativo can emit monthly tuition right away
INSERT INTO school.fee_types (institution_id, name, description, amount, currency, frequency, is_mandatory, is_active, is_deleted, created_at, updated_at)
SELECT 1, v.name, v.description, v.amount, 'USD', v.frequency, TRUE, TRUE, FALSE, NOW(), NOW()
FROM (
  VALUES
    ('Mensualidad Escolar', 'Cuota mensual de escolaridad regular (Año Escolar 2026-2027)', 65.00, 'monthly'),
    ('Inscripción / Matrícula', 'Derecho de inscripción y renovación de matrícula anual', 85.00, 'annual'),
    ('Seguro Escolar y Actividades', 'Cobertura de seguro escolar y actividades complementarias', 20.00, 'annual')
) AS v(name, description, amount, frequency)
WHERE NOT EXISTS (
  SELECT 1 FROM school.fee_types ft WHERE ft.is_deleted = FALSE AND LOWER(ft.name) = LOWER(v.name)
);

-- Create operational account for Administrativo / Cobranzas (role: staff)
-- Default password: SantaLuisa2026* (bcryptjs cost 10, must_change_password = true)
INSERT INTO school.users (
  institution_id, username, email, password_hash, role, status,
  is_active, is_deleted, must_change_password, email_verified_at,
  created_at, updated_at
)
SELECT
  1,
  'administracion',
  'administracion@santaluisa.edu.ve',
  '$2b$10$6KYEVf8sOiyvYFf8Y6XE1OpeuGx4rfL9mz5GnnGMp4un3kzauly/q',
  'staff',
  'active',
  TRUE, FALSE, TRUE, NOW(), NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM school.users WHERE LOWER(email) = 'administracion@santaluisa.edu.ve' AND is_deleted = FALSE
);

-- Create operational account for Coordinación Académica (role: coordinator)
INSERT INTO school.users (
  institution_id, username, email, password_hash, role, status,
  is_active, is_deleted, must_change_password, email_verified_at,
  created_at, updated_at
)
SELECT
  1,
  'coordinacion',
  'coordinacion@santaluisa.edu.ve',
  '$2b$10$6KYEVf8sOiyvYFf8Y6XE1OpeuGx4rfL9mz5GnnGMp4un3kzauly/q',
  'coordinator',
  'active',
  TRUE, FALSE, TRUE, NOW(), NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM school.users WHERE LOWER(email) = 'coordinacion@santaluisa.edu.ve' AND is_deleted = FALSE
);
