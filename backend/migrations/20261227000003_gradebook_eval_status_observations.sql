-- Migration: Dynamic Evaluation Status, Split Traceability & Gradebook Observations (Saved on Enter)

ALTER TABLE school.evaluation_plan_items
  ADD COLUMN IF NOT EXISTS eval_status VARCHAR(25) NOT NULL DEFAULT 'planificada',
  ADD COLUMN IF NOT EXISTS observation_note TEXT,
  ADD COLUMN IF NOT EXISTS parent_item_id INTEGER REFERENCES school.evaluation_plan_items(id);

CREATE TABLE IF NOT EXISTS school.gradebook_observations (
  id SERIAL PRIMARY KEY,
  class_subject_id INTEGER NOT NULL REFERENCES school.class_subjects(id) ON DELETE CASCADE,
  moment SMALLINT NOT NULL DEFAULT 1,
  plan_item_id INTEGER REFERENCES school.evaluation_plan_items(id) ON DELETE SET NULL,
  category VARCHAR(30) NOT NULL DEFAULT 'general',
  observation_text TEXT NOT NULL,
  created_by INTEGER REFERENCES school.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_gb_obs_cs_moment ON school.gradebook_observations(class_subject_id, moment, is_deleted);
