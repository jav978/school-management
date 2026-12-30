-- Migration: Create demo student accounts for Santiago José (SL-2627-354) and José Alejandro (SL-2627-419)
-- Policy: student role NEVER requires Telegram 2FA (minors / read-only portal, Media General only).
-- Amplify-safe: NO BEGIN/COMMIT, natural keys, fully idempotent.

-- Ensure student role policy never enforces Telegram 2FA
UPDATE school.role_security_policies
SET two_factor_required = false, updated_at = NOW()
WHERE role = 'student';

DO $$
DECLARE
  v_santiago_id INTEGER;
  v_jose_id INTEGER;
  v_santiago_user INTEGER;
  v_jose_user INTEGER;
  v_hash CONSTANT TEXT := '$2b$10$Ij32KKWHnjPz3w5avwOqdOxkiPvxqm/Vd4vNvZVdNrcbXyF2gv7M2'; -- Estudiante2026*
BEGIN
  -- 1. Santiago José Vásquez Madrid (3er Año · SL-2627-354)
  SELECT id INTO v_santiago_id FROM school.students WHERE student_id = 'SL-2627-354' AND is_deleted = false LIMIT 1;
  IF v_santiago_id IS NOT NULL THEN
    SELECT id INTO v_santiago_user FROM school.users WHERE LOWER(email) = 'santiago.demo@santaluisa.edu.ve' LIMIT 1;
    IF v_santiago_user IS NULL THEN
      INSERT INTO school.users (
        institution_id, username, email, password_hash, role, status,
        is_active, is_deleted, auth_provider, must_change_password,
        two_factor_required, two_factor_enabled, two_factor_method,
        preferences, email_verified_at, created_at, updated_at
      )
      VALUES (
        1, 'santiago_vasquez', 'santiago.demo@santaluisa.edu.ve', v_hash,
        'student'::school.user_role, 'active'::school.user_status,
        true, false, 'local', false,
        false, false, 'none',
        '{"full_name":"Santiago José Vásquez Madrid","demo":true}'::jsonb,
        NOW(), NOW(), NOW()
      )
      RETURNING id INTO v_santiago_user;
    ELSE
      UPDATE school.users
      SET password_hash = v_hash, role = 'student'::school.user_role, status = 'active'::school.user_status,
          is_active = true, is_deleted = false, deleted_at = NULL,
          must_change_password = false, two_factor_required = false, two_factor_enabled = false,
          updated_at = NOW()
      WHERE id = v_santiago_user;
    END IF;
    UPDATE school.students SET user_id = v_santiago_user, updated_at = NOW() WHERE id = v_santiago_id;
  END IF;

  -- 2. José Alejandro Vásquez Madrid (5to Año · SL-2627-419)
  SELECT id INTO v_jose_id FROM school.students WHERE student_id = 'SL-2627-419' AND is_deleted = false LIMIT 1;
  IF v_jose_id IS NOT NULL THEN
    SELECT id INTO v_jose_user FROM school.users WHERE LOWER(email) = 'jose.demo@santaluisa.edu.ve' LIMIT 1;
    IF v_jose_user IS NULL THEN
      INSERT INTO school.users (
        institution_id, username, email, password_hash, role, status,
        is_active, is_deleted, auth_provider, must_change_password,
        two_factor_required, two_factor_enabled, two_factor_method,
        preferences, email_verified_at, created_at, updated_at
      )
      VALUES (
        1, 'jose_vasquez', 'jose.demo@santaluisa.edu.ve', v_hash,
        'student'::school.user_role, 'active'::school.user_status,
        true, false, 'local', false,
        false, false, 'none',
        '{"full_name":"José Alejandro Vásquez Madrid","demo":true}'::jsonb,
        NOW(), NOW(), NOW()
      )
      RETURNING id INTO v_jose_user;
    ELSE
      UPDATE school.users
      SET password_hash = v_hash, role = 'student'::school.user_role, status = 'active'::school.user_status,
          is_active = true, is_deleted = false, deleted_at = NULL,
          must_change_password = false, two_factor_required = false, two_factor_enabled = false,
          updated_at = NOW()
      WHERE id = v_jose_user;
    END IF;
    UPDATE school.students SET user_id = v_jose_user, updated_at = NOW() WHERE id = v_jose_id;
  END IF;
END $$;
