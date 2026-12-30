-- Migration: Temporarily disable mandatory Telegram 2FA for testing accounts/roles (staff, parent, coordinator, student, control_estudio)
-- Admin and teacher (jvasquez978@gmail.com) keep their existing 2FA settings untouched.
-- Re-enable anytime from /users -> Políticas de Seguridad por Rol.
-- Amplify-safe: NO BEGIN/COMMIT, fully idempotent.

UPDATE school.role_security_policies
SET
  two_factor_required = false,
  updated_at = NOW()
WHERE role IN ('staff', 'parent', 'coordinator', 'student', 'control_estudio');

UPDATE school.users
SET
  two_factor_required = false,
  two_factor_enabled = false,
  must_change_password = false,
  updated_at = NOW()
WHERE LOWER(email) IN (
  'administracion@santaluisa.edu.ve',
  'coordinacion@santaluisa.edu.ve',
  'controlestudio@santaluisa.edu.ve',
  'priscilla0607@gmail.com'
);
