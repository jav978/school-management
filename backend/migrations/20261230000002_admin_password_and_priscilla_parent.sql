-- Migration: Update administracion@santaluisa.edu.ve password and create Priscilla Madrid Tovar parent account linked to both active students
-- Amplify-safe: NO BEGIN/COMMIT, natural keys, fully idempotent.

-- 1. Update password for administracion@santaluisa.edu.ve -> #Administracion2027*
UPDATE school.users
SET
  password_hash = '$2b$10$ry95mLJGR482rceX5vemyO9bBUn6aIH49othDoFfWexNXpDKH8/LO',
  must_change_password = false,
  is_active = true,
  is_deleted = false,
  status = 'active',
  updated_at = NOW()
WHERE LOWER(email) = 'administracion@santaluisa.edu.ve';

-- 2. Create or update parent user for Priscilla Alejandra Madrid Tovar (priscilla0607@gmail.com)
-- Temporary password for testing: Priscilla2026* (two_factor_required = false for immediate portal preview)
DO $$
DECLARE
  v_user_id INTEGER;
  v_parent_id INTEGER;
  v_santiago_id INTEGER;
  v_jose_id INTEGER;
BEGIN
  SELECT id INTO v_user_id FROM school.users WHERE LOWER(email) = 'priscilla0607@gmail.com' LIMIT 1;

  IF v_user_id IS NULL THEN
    INSERT INTO school.users (
      institution_id, username, email, password_hash, role, status,
      is_active, is_deleted, auth_provider, must_change_password,
      two_factor_required, two_factor_enabled, two_factor_method,
      preferences, email_verified_at, created_at, updated_at
    )
    VALUES (
      1,
      'priscilla_madrid',
      'priscilla0607@gmail.com',
      '$2b$10$HWIe6JnSIWXvIK9EPvr8eeG7OnhFydM/Jt0d3im1BI5kSPcNG9Qsy',
      'parent'::school.user_role,
      'active'::school.user_status,
      true, false, 'local', false,
      false, false, 'none',
      '{"full_name":"Priscilla Alejandra Madrid Tovar"}'::jsonb,
      NOW(), NOW(), NOW()
    )
    RETURNING id INTO v_user_id;
  ELSE
    UPDATE school.users
    SET
      password_hash = '$2b$10$HWIe6JnSIWXvIK9EPvr8eeG7OnhFydM/Jt0d3im1BI5kSPcNG9Qsy',
      role = 'parent'::school.user_role,
      status = 'active'::school.user_status,
      is_active = true,
      is_deleted = false,
      deleted_at = NULL,
      must_change_password = false,
      two_factor_required = false,
      updated_at = NOW()
    WHERE id = v_user_id;
  END IF;

  -- Locate active parent record for Priscilla Madrid in 2026-2027 roster
  SELECT id INTO v_parent_id
  FROM school.parents
  WHERE is_deleted = false
    AND (
      LOWER(COALESCE(email_primary, '')) IN ('priscilla0607@gmail.com', 'priscilla_0607@hotmail.com')
      OR UPPER(COALESCE(last_name, '')) LIKE '%MADRID%'
         AND UPPER(COALESCE(first_name, '')) LIKE '%PRISCILL%'
    )
  ORDER BY id DESC
  LIMIT 1;

  IF v_parent_id IS NOT NULL THEN
    UPDATE school.parents
    SET
      user_id = v_user_id,
      email_primary = 'priscilla0607@gmail.com',
      updated_at = NOW()
    WHERE id = v_parent_id;

    -- Ensure BOTH active children are linked to this parent record
    SELECT id INTO v_santiago_id FROM school.students WHERE student_id = 'SL-2627-354' AND is_deleted = false LIMIT 1;
    SELECT id INTO v_jose_id FROM school.students WHERE student_id = 'SL-2627-419' AND is_deleted = false LIMIT 1;

    IF v_santiago_id IS NOT NULL THEN
      INSERT INTO school.student_parents (student_id, parent_id, relationship, is_primary, can_pickup, is_emergency, has_custody, is_deleted)
      VALUES (v_santiago_id, v_parent_id, 'Madre', true, true, true, true, false)
      ON CONFLICT (student_id, parent_id) DO UPDATE SET is_deleted = false, relationship = 'Madre', is_primary = true, can_pickup = true, is_emergency = true;
    END IF;

    IF v_jose_id IS NOT NULL THEN
      INSERT INTO school.student_parents (student_id, parent_id, relationship, is_primary, can_pickup, is_emergency, has_custody, is_deleted)
      VALUES (v_jose_id, v_parent_id, 'Madre', true, true, true, true, false)
      ON CONFLICT (student_id, parent_id) DO UPDATE SET is_deleted = false, relationship = 'Madre', is_primary = true, can_pickup = true, is_emergency = true;
    END IF;
  END IF;
END $$;
