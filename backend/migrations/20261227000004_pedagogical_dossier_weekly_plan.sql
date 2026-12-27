-- Pedagogical Dossier: Weekly Curricular Plan (Semanas 1-14) + MPPE Metadata + Subgroups + Linked Instruments
CREATE TABLE IF NOT EXISTS school.pedagogical_plans (
  id SERIAL PRIMARY KEY,
  class_subject_id INTEGER NOT NULL REFERENCES school.class_subjects(id) ON DELETE CASCADE,
  academic_year_id INTEGER NULL REFERENCES school.academic_years(id) ON DELETE SET NULL,
  moment SMALLINT NOT NULL DEFAULT 1 CHECK (moment IN (1, 2, 3)),
  area_formacion VARCHAR(160) NULL,
  tema_indispensable TEXT NULL,
  tema_generador TEXT NULL,
  tema_proyecto TEXT NULL,
  schedule_label VARCHAR(160) NULL,
  use_subgroups BOOLEAN NOT NULL DEFAULT FALSE,
  subgroup_split_index INTEGER NULL,
  general_scale_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  traits_scheme VARCHAR(32) NOT NULL DEFAULT '4x0.5',
  traits_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by INTEGER NULL REFERENCES school.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_pedagogical_plans_cs_moment_active
  ON school.pedagogical_plans (class_subject_id, moment)
  WHERE is_deleted = FALSE;

CREATE TABLE IF NOT EXISTS school.pedagogical_plan_weeks (
  id SERIAL PRIMARY KEY,
  pedagogical_plan_id INTEGER NOT NULL REFERENCES school.pedagogical_plans(id) ON DELETE CASCADE,
  week_number SMALLINT NOT NULL,
  date_start DATE NULL,
  date_end DATE NULL,
  session_date DATE NULL,
  week_type VARCHAR(32) NOT NULL DEFAULT 'formativa',
  referente_teorico TEXT NULL,
  contenido_detallado TEXT NULL,
  actividad_aprendizaje TEXT NULL,
  actividad_evaluativa TEXT NULL,
  instrument_type VARCHAR(60) NULL,
  plan_item_id INTEGER NULL REFERENCES school.evaluation_plan_items(id) ON DELETE SET NULL,
  instrument_id INTEGER NULL REFERENCES school.evaluation_instruments(id) ON DELETE SET NULL,
  weight_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  max_points NUMERIC(5,2) NOT NULL DEFAULT 0,
  sort_order SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_pedagogical_plan_weeks_plan
  ON school.pedagogical_plan_weeks (pedagogical_plan_id, week_number, sort_order)
  WHERE is_deleted = FALSE;

ALTER TABLE school.evaluation_instruments
  ADD COLUMN IF NOT EXISTS objective TEXT NULL;
