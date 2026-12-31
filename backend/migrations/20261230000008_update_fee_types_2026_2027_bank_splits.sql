-- Migration: 2026-2027 real fee catalog with two-account bank split distribution
-- Plan de Inversión (pago único por familia): $50 → Banco Banesco
-- Matrícula de Inscripción (por estudiante): $60 → Banco Banesco
-- Mensualidad Año Escolar 2026-2027: $60 ($30 Banco Banesco + $30 Banco de Venezuela)
-- Amplify-safe: no BEGIN/COMMIT, idempotent.

ALTER TABLE school.fee_types
  ADD COLUMN IF NOT EXISTS bank_splits JSONB DEFAULT '[]'::jsonb;

-- 1. Update Mensualidad Escolar to $60 (50/50 split: $30 Banesco + $30 Banco de Venezuela)
UPDATE school.fee_types
SET
  name = 'Mensualidad Año Escolar 2026–2027',
  description = 'Cuota mensual regular dividida en dos cuentas: $30 Banco Banesco (Colegio) + $30 Banco de Venezuela (Sociedad de Padres y Representantes).',
  amount = 60.00,
  currency = 'USD',
  frequency = 'monthly',
  is_mandatory = true,
  is_active = true,
  bank_splits = '[
    {"label": "Aporte Colegio (Gastos operativos)", "bank": "Banco Banesco", "amount": 30, "percent": 50},
    {"label": "Aporte Sociedad de Padres y Representantes", "bank": "Banco de Venezuela", "amount": 30, "percent": 50}
  ]'::jsonb
WHERE id = 1 OR name ILIKE 'Mensualidad%';

-- 2. Update Matrícula de Inscripción to $60 (100% Banco Banesco)
UPDATE school.fee_types
SET
  name = 'Matrícula de Inscripción',
  description = 'Derecho de inscripción y renovación de matrícula anual por estudiante (100% Banco Banesco).',
  amount = 60.00,
  currency = 'USD',
  frequency = 'annual',
  is_mandatory = true,
  is_active = true,
  bank_splits = '[
    {"label": "Aporte Colegio (Matrícula anual)", "bank": "Banco Banesco", "amount": 60, "percent": 100}
  ]'::jsonb
WHERE id = 3 OR name ILIKE '%Inscripción%';

-- 3. Insert Plan de Inversión ($50 pago único por familia → Banco Banesco) if missing
INSERT INTO school.fee_types (institution_id, name, description, amount, currency, frequency, is_mandatory, is_active, bank_splits)
SELECT
  (SELECT id FROM school.institutions ORDER BY id ASC LIMIT 1),
  'Plan de Inversión (Familia)',
  'Pago único por familia para mantenimiento e infraestructura escolar (100% Banco Banesco).',
  50.00,
  'USD',
  'one_time',
  true,
  true,
  '[
    {"label": "Plan de Inversión (Pago único familiar)", "bank": "Banco Banesco", "amount": 50, "percent": 100}
  ]'::jsonb
WHERE NOT EXISTS (
  SELECT 1 FROM school.fee_types WHERE name ILIKE 'Plan de Inversión%' AND is_deleted = false
);
