-- 1. Official Venezuelan MPPE Certificación de Calificaciones EMG (Código 31059 — Formato Oficio)
CREATE TABLE IF NOT EXISTS school.emg_grade_certifications (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NULL REFERENCES school.students(id) ON DELETE SET NULL,
  is_external_alumni BOOLEAN NOT NULL DEFAULT FALSE,
  plan_name VARCHAR(160) NOT NULL DEFAULT 'EDUCACIÓN MEDIA GENERAL',
  plan_code VARCHAR(32) NOT NULL DEFAULT '31059',
  expedition_place VARCHAR(120) NOT NULL DEFAULT 'CARACAS',
  expedition_date DATE NOT NULL DEFAULT CURRENT_DATE,

  -- Section II: Institution / CDCEE snapshot
  institution_code VARCHAR(40) NULL,
  institution_name VARCHAR(200) NULL,
  institution_address TEXT NULL,
  institution_phone VARCHAR(60) NULL,
  institution_municipality VARCHAR(100) NULL,
  institution_state VARCHAR(100) NULL,
  cdcee_name VARCHAR(140) NULL,
  director_name VARCHAR(160) NULL,
  director_id_card VARCHAR(40) NULL,

  -- Section III: Student Identity
  national_id VARCHAR(40) NOT NULL,
  last_name VARCHAR(140) NOT NULL,
  first_name VARCHAR(140) NOT NULL,
  birth_date DATE NULL,
  birth_date_text VARCHAR(80) NULL,
  birth_country VARCHAR(100) NULL DEFAULT 'VENEZUELA',
  birth_state VARCHAR(100) NULL,
  birth_municipality VARCHAR(100) NULL,

  -- Section IV & V: Historical Schools (1-5), Years 1-5 Grades, Orientación, GCRP
  schools_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  years_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  orientacion_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  gcrp_json JSONB NOT NULL DEFAULT '{}'::jsonb,

  academic_average NUMERIC(5,2) NULL,
  observations TEXT NULL,
  verification_code VARCHAR(48) UNIQUE,
  status VARCHAR(24) NOT NULL DEFAULT 'emitido',
  source_system VARCHAR(64) NOT NULL DEFAULT 'interno',

  created_by INTEGER NULL REFERENCES school.users(id) ON DELETE SET NULL,
  updated_by INTEGER NULL REFERENCES school.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_emg_certifications_ci
  ON school.emg_grade_certifications (national_id)
  WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_emg_certifications_student
  ON school.emg_grade_certifications (student_id)
  WHERE is_deleted = FALSE;

-- 2. Extend pedagogical_plans to support Primary/Preschool Proyecto de Aprendizaje (PA) natively
ALTER TABLE school.pedagogical_plans
  ADD COLUMN IF NOT EXISTS plan_mode VARCHAR(32) NOT NULL DEFAULT 'media_general',
  ADD COLUMN IF NOT EXISTS proyecto_numero VARCHAR(20) NULL DEFAULT '1',
  ADD COLUMN IF NOT EXISTS lema_institucional TEXT NULL,
  ADD COLUMN IF NOT EXISTS proposito TEXT NULL,
  ADD COLUMN IF NOT EXISTS metas_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS objetivo_peic TEXT NULL,
  ADD COLUMN IF NOT EXISTS recursos_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS ejes_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS competencias_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS indicadores_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS tecnicas_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS instrumentos_list_json JSONB NOT NULL DEFAULT '[]'::jsonb;
