-- ============================================================================
-- Migration 007: Add control_estudio & coordinator to school.user_role enum
-- and teacher_type classification on school.teachers
-- ============================================================================
ALTER TYPE school.user_role ADD VALUE IF NOT EXISTS 'control_estudio';
ALTER TYPE school.user_role ADD VALUE IF NOT EXISTS 'coordinator';

ALTER TABLE school.teachers
  ADD COLUMN IF NOT EXISTS teacher_type VARCHAR(30) DEFAULT 'specialist';

UPDATE school.teachers
SET teacher_type = 'homeroom_specialist',
    updated_at = NOW()
WHERE id = 14 OR LOWER(email_personal) = 'jvasquez978@gmail.com';

ALTER TABLE school.role_security_policies
  DROP CONSTRAINT IF EXISTS role_security_policies_role_check;

ALTER TABLE school.role_security_policies
  ADD CONSTRAINT role_security_policies_role_check
  CHECK (role IN ('admin', 'control_estudio', 'coordinator', 'teacher', 'parent', 'student', 'staff'));
