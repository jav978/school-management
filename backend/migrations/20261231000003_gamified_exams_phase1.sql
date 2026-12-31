-- Phase 1: Gamified Interactive Exams (TOMi Digital-inspired)
-- Strictly idempotent, no BEGIN/COMMIT (Amplify Gen 3 compatible).

-- 1. Extend school.exams with gamified metadata & dual-mode support
ALTER TABLE school.exams
  ADD COLUMN IF NOT EXISTS cover_image_url TEXT,
  ADD COLUMN IF NOT EXISTS language VARCHAR(10) NOT NULL DEFAULT 'es',
  ADD COLUMN IF NOT EXISTS delivery_mode VARCHAR(20) NOT NULL DEFAULT 'written',
  ADD COLUMN IF NOT EXISTS gamified_settings JSONB NOT NULL DEFAULT '{"recovery_mode":false,"competition_mode":true,"shuffle_options":true,"shuffle_questions":false,"partial_credit_multiple":true,"max_duration_budget_minutes":30}'::jsonb,
  ADD COLUMN IF NOT EXISTS live_room_code VARCHAR(8);

CREATE UNIQUE INDEX IF NOT EXISTS idx_exams_live_room_code
  ON school.exams (live_room_code)
  WHERE live_room_code IS NOT NULL AND is_deleted = false;

-- 2. Extend school.exam_questions with per-question timer, media & structured payload
ALTER TABLE school.exam_questions
  ADD COLUMN IF NOT EXISTS time_limit_seconds SMALLINT NOT NULL DEFAULT 60,
  ADD COLUMN IF NOT EXISTS media_url TEXT,
  ADD COLUMN IF NOT EXISTS payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS points_speed_bonus NUMERIC(5,2) NOT NULL DEFAULT 0;

-- 3. Exam sessions (async attempts & future live rooms)
CREATE TABLE IF NOT EXISTS school.exam_sessions (
  id SERIAL PRIMARY KEY,
  exam_id INTEGER NOT NULL REFERENCES school.exams(id) ON DELETE CASCADE,
  room_code VARCHAR(8),
  mode VARCHAR(20) NOT NULL DEFAULT 'async', -- 'async' | 'live'
  status VARCHAR(20) NOT NULL DEFAULT 'active', -- 'waiting' | 'active' | 'paused' | 'finished'
  current_question_index SMALLINT NOT NULL DEFAULT 0,
  host_user_id INTEGER,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_exam_sessions_exam ON school.exam_sessions (exam_id);
CREATE INDEX IF NOT EXISTS idx_exam_sessions_room_code ON school.exam_sessions (room_code) WHERE room_code IS NOT NULL;

-- 4. Participants per exam session
CREATE TABLE IF NOT EXISTS school.exam_session_participants (
  id SERIAL PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES school.exam_sessions(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES school.students(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'in_progress', -- 'in_progress' | 'completed'
  total_score NUMERIC(8,2) NOT NULL DEFAULT 0,
  max_score NUMERIC(8,2) NOT NULL DEFAULT 0,
  accuracy_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  speed_bonus_total NUMERIC(8,2) NOT NULL DEFAULT 0,
  avg_response_ms INTEGER,
  correct_count SMALLINT NOT NULL DEFAULT 0,
  wrong_count SMALLINT NOT NULL DEFAULT 0,
  timeout_count SMALLINT NOT NULL DEFAULT 0,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ,
  UNIQUE (session_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_exam_participants_session ON school.exam_session_participants (session_id);
CREATE INDEX IF NOT EXISTS idx_exam_participants_student ON school.exam_session_participants (student_id);

-- 5. Individual answers per participant/question
CREATE TABLE IF NOT EXISTS school.exam_answers (
  id SERIAL PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES school.exam_sessions(id) ON DELETE CASCADE,
  participant_id INTEGER NOT NULL REFERENCES school.exam_session_participants(id) ON DELETE CASCADE,
  question_id INTEGER NOT NULL REFERENCES school.exam_questions(id) ON DELETE CASCADE,
  answer_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_correct BOOLEAN NOT NULL DEFAULT false,
  status VARCHAR(20) NOT NULL DEFAULT 'wrong', -- 'correct' | 'wrong' | 'timeout'
  response_time_ms INTEGER,
  points_earned NUMERIC(6,2) NOT NULL DEFAULT 0,
  speed_bonus NUMERIC(6,2) NOT NULL DEFAULT 0,
  answered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (participant_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_exam_answers_session ON school.exam_answers (session_id);
CREATE INDEX IF NOT EXISTS idx_exam_answers_question ON school.exam_answers (question_id);
