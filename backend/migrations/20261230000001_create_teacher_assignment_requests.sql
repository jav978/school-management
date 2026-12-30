-- Migration: Hybrid Teacher Assignment Requests (Teacher suggests -> Control de Estudios / Admin approves)
-- Amplify-safe: NO BEGIN/COMMIT, fully idempotent.

CREATE TABLE IF NOT EXISTS school.teacher_assignment_requests (
  id SERIAL PRIMARY KEY,
  teacher_id INTEGER REFERENCES school.teachers(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES school.users(id) ON DELETE CASCADE,
  class_id INTEGER NOT NULL REFERENCES school.classes(id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES school.subjects(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  notes TEXT,
  reviewed_by INTEGER REFERENCES school.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tar_user_status ON school.teacher_assignment_requests(user_id, status) WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_tar_status ON school.teacher_assignment_requests(status) WHERE is_deleted = false;
