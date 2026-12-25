-- ============================================================================
-- Migration: 20261225000004_schedules_rbac_collisions_real_load.sql
-- Purpose:
--   1. Extend school.schedules with education_level, group_code (G1/G2),
--      block_type, display_label, class_id, academic_hours
--   2. Assign Prof. José Vásquez (teacher_id = 14) as Profesor Guía exclusively
--      for 3er Año Sección U (class_id = 5)
--   3. Seed real 2026-2027 schedule blocks for:
--      - Educación Media (24 horas académicas, Computación G1/G2 + Ed. Física + Orientación + Administrativo)
--      - Educación Primaria / Inicial (10 horas académicas, Preescolar a 6to Grado)
--      - Horario de Grado 3er Año (Profesor Guía, 38 académicas + 2 Edc. de la Fe = 40h)
-- ============================================================================

ALTER TABLE school.schedules
  ADD COLUMN IF NOT EXISTS education_level VARCHAR(30) NOT NULL DEFAULT 'media_general',
  ADD COLUMN IF NOT EXISTS group_code VARCHAR(10),
  ADD COLUMN IF NOT EXISTS block_type VARCHAR(30) NOT NULL DEFAULT 'class',
  ADD COLUMN IF NOT EXISTS display_label VARCHAR(140),
  ADD COLUMN IF NOT EXISTS class_id INTEGER REFERENCES school.classes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS academic_hours SMALLINT NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS idx_schedules_teacher_level
  ON school.schedules (teacher_id, education_level, day_of_week) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_schedules_class_day
  ON school.schedules (class_id, day_of_week) WHERE is_deleted = FALSE;

-- Assign Prof. José Vásquez (teacher_id = 14) exclusively as Profesor Guía of 3er Año Sección U
UPDATE school.classes SET homeroom_teacher_id = NULL WHERE homeroom_teacher_id = 14 AND id <> 5;
UPDATE school.classes SET homeroom_teacher_id = 14 WHERE id = 5 AND EXISTS (SELECT 1 FROM school.teachers WHERE id = 14);

-- Ensure Computación & Orientación subjects exist and seed real 2026-2027 schedule cleanly
DO $$
DECLARE
  v_comp_id INTEGER;
  v_ori_id INTEGER;
  v_edfis_id INTEGER;
  v_mat_id INTEGER;
  v_bio_id INTEGER;
  v_fis_id INTEGER;
  v_qui_id INTEGER;
  v_ing_id INTEGER;
  v_cas_id INTEGER;
  v_ghc_id INTEGER;
  v_fe_id INTEGER;
  v_other_teacher_id INTEGER;
  v_teacher_exists BOOLEAN;
BEGIN
  SELECT EXISTS (SELECT 1 FROM school.teachers WHERE id = 14) INTO v_teacher_exists;
  IF NOT v_teacher_exists THEN
    RETURN;
  END IF;

  SELECT id INTO v_other_teacher_id FROM school.teachers WHERE id <> 14 AND is_deleted = FALSE ORDER BY id ASC LIMIT 1;
  IF v_other_teacher_id IS NULL THEN
    v_other_teacher_id := 14;
  END IF;

  -- Lookup or create key subjects
  SELECT id INTO v_comp_id FROM school.subjects WHERE LOWER(name) LIKE '%comput%' OR LOWER(name) LIKE '%inform%' ORDER BY id ASC LIMIT 1;
  IF v_comp_id IS NULL THEN
    INSERT INTO school.subjects (institution_id, code, name, short_name, grade_level, hours_per_week, is_active, is_deleted)
    VALUES (1, 'COMP-SL', 'Computación', 'Comp', 'Media General', 2, TRUE, FALSE) RETURNING id INTO v_comp_id;
  END IF;

  SELECT id INTO v_ori_id FROM school.subjects WHERE LOWER(name) LIKE '%orientaci%' ORDER BY id ASC LIMIT 1;
  IF v_ori_id IS NULL THEN
    INSERT INTO school.subjects (institution_id, code, name, short_name, grade_level, hours_per_week, is_active, is_deleted)
    VALUES (1, 'ORI-SL', 'Orientación', 'Ori', '3er Año', 2, TRUE, FALSE) RETURNING id INTO v_ori_id;
  END IF;

  SELECT id INTO v_edfis_id FROM school.subjects WHERE LOWER(name) LIKE '%educaci%f%s%' ORDER BY id ASC LIMIT 1;
  IF v_edfis_id IS NULL THEN
    INSERT INTO school.subjects (institution_id, code, name, short_name, grade_level, hours_per_week, is_active, is_deleted)
    VALUES (1, 'EDFIS-SL', 'Educación Física', 'Ed.Fís', 'Media General', 2, TRUE, FALSE) RETURNING id INTO v_edfis_id;
  END IF;

  SELECT id INTO v_mat_id FROM school.subjects WHERE LOWER(name) LIKE '%matem%' ORDER BY id ASC LIMIT 1;
  SELECT id INTO v_bio_id FROM school.subjects WHERE LOWER(name) LIKE '%biolog%' ORDER BY id ASC LIMIT 1;
  SELECT id INTO v_fis_id FROM school.subjects WHERE LOWER(name) LIKE '%f%sica%' AND id <> v_edfis_id ORDER BY id ASC LIMIT 1;
  SELECT id INTO v_qui_id FROM school.subjects WHERE LOWER(name) LIKE '%qu%mica%' ORDER BY id ASC LIMIT 1;
  SELECT id INTO v_ing_id FROM school.subjects WHERE LOWER(name) LIKE '%ingl%' ORDER BY id ASC LIMIT 1;
  SELECT id INTO v_cas_id FROM school.subjects WHERE LOWER(name) LIKE '%castell%' ORDER BY id ASC LIMIT 1;
  SELECT id INTO v_ghc_id FROM school.subjects WHERE LOWER(name) LIKE '%ghc%' OR LOWER(name) LIKE '%geograf%' ORDER BY id ASC LIMIT 1;
  SELECT id INTO v_fe_id FROM school.subjects WHERE LOWER(name) LIKE '%fe%' OR LOWER(name) LIKE '%religi%' OR LOWER(name) LIKE '%valores%' ORDER BY id ASC LIMIT 1;

  v_mat_id := COALESCE(v_mat_id, v_comp_id);
  v_bio_id := COALESCE(v_bio_id, v_comp_id);
  v_fis_id := COALESCE(v_fis_id, v_comp_id);
  v_qui_id := COALESCE(v_qui_id, v_comp_id);
  v_ing_id := COALESCE(v_ing_id, v_comp_id);
  v_cas_id := COALESCE(v_cas_id, v_comp_id);
  v_ghc_id := COALESCE(v_ghc_id, v_comp_id);
  v_fe_id := COALESCE(v_fe_id, v_ori_id);

  -- Clean legacy unlabelled English-day dummy rows for teacher 14 so the real 2026-2027 load is authoritative
  UPDATE school.schedules
  SET is_deleted = TRUE, updated_at = NOW()
  WHERE teacher_id = 14
    AND academic_year = '2026-2027'
    AND display_label IS NULL
    AND is_deleted = FALSE;

  -- 1. Seed Prof. José Vásquez Media General workload (24 horas académicas, 2026-2027) if not yet seeded
  IF NOT EXISTS (SELECT 1 FROM school.schedules WHERE teacher_id = 14 AND academic_year = '2026-2027' AND education_level = 'media_general' AND display_label IS NOT NULL AND is_deleted = FALSE) THEN
    INSERT INTO school.schedules (uuid, institution_id, subject_id, teacher_id, classroom_id, grade, section, day_of_week, start_time, end_time, semester, academic_year, education_level, group_code, block_type, display_label, class_id, academic_hours, is_active, is_deleted)
    VALUES
      -- LUNES (6h: Administrativo 2h + 1ER Comp G1/G2 + Ed.Fís G2/G1)
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', 'Administrativo', 'U', 'Lunes', '08:45', '09:30', '1', '2026-2027', 'media_general', 'ALL', 'administrative', 'Administrativo', NULL, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', 'Administrativo', 'U', 'Lunes', '09:30', '10:15', '1', '2026-2027', 'media_general', 'ALL', 'administrative', 'Administrativo', NULL, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '1er Año', 'U', 'Lunes', '10:15', '11:00', '1', '2026-2027', 'media_general', 'G1', 'class', '1ER Computación G1', 1, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_edfis_id, 14, 'CANCHA', '1er Año', 'U', 'Lunes', '11:10', '11:55', '1', '2026-2027', 'media_general', 'G2', 'class', 'Educación Fís. G2', 1, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '1er Año', 'U', 'Lunes', '11:55', '12:40', '1', '2026-2027', 'media_general', 'G2', 'class', '1ER Computación G2', 1, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_edfis_id, 14, 'CANCHA', '1er Año', 'U', 'Lunes', '12:40', '13:25', '1', '2026-2027', 'media_general', 'G1', 'class', 'Educación Fís. G1', 1, 1, TRUE, FALSE),
      -- MARTES (4h: 2DO Comp G1/G2 + Ed.Fís G2/G1)
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '2do Año', 'U', 'Martes', '10:15', '11:00', '1', '2026-2027', 'media_general', 'G1', 'class', '2DO Computación G1', 4, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_edfis_id, 14, 'CANCHA', '2do Año', 'U', 'Martes', '11:10', '11:55', '1', '2026-2027', 'media_general', 'G2', 'class', 'Educación Fís. G2', 4, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '2do Año', 'U', 'Martes', '11:55', '12:40', '1', '2026-2027', 'media_general', 'G2', 'class', '2DO Computación G2', 4, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_edfis_id, 14, 'CANCHA', '2do Año', 'U', 'Martes', '12:40', '13:25', '1', '2026-2027', 'media_general', 'G1', 'class', 'Educación Fís. G1', 4, 1, TRUE, FALSE),
      -- MIÉRCOLES (10h: 5TO G1/G2 + Ed.Fís + 4TO G1/G2 + Ed.Fís + Orientación 2h)
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '5to Año', 'A', 'Miércoles', '07:00', '07:45', '1', '2026-2027', 'media_general', 'G1', 'class', '5TO Computación G1', 3, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_edfis_id, 14, 'CANCHA', '5to Año', 'A', 'Miércoles', '07:45', '08:30', '1', '2026-2027', 'media_general', 'G1', 'class', 'Educación Fís. G1', 3, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '5to Año', 'A', 'Miércoles', '08:45', '09:30', '1', '2026-2027', 'media_general', 'G2', 'class', '5TO Computación G2', 3, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_edfis_id, 14, 'CANCHA', '5to Año', 'A', 'Miércoles', '09:30', '10:15', '1', '2026-2027', 'media_general', 'G2', 'class', 'Educación Fís. G2', 3, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '4to Año', 'U', 'Miércoles', '10:15', '11:00', '1', '2026-2027', 'media_general', 'G1', 'class', '4TO Computación G1', 6, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_edfis_id, 14, 'CANCHA', '4to Año', 'U', 'Miércoles', '11:10', '11:55', '1', '2026-2027', 'media_general', 'G1', 'class', 'Educación Fís. G1', 6, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_ori_id, 14, 'AULA-3A', '3er Año', 'U', 'Miércoles', '11:55', '12:40', '1', '2026-2027', 'media_general', 'ALL', 'orientation', 'Orientación', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_ori_id, 14, 'AULA-3A', '3er Año', 'U', 'Miércoles', '12:40', '13:25', '1', '2026-2027', 'media_general', 'ALL', 'orientation', 'Orientación', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '4to Año', 'U', 'Miércoles', '13:45', '14:30', '1', '2026-2027', 'media_general', 'G2', 'class', '4TO Computación G2', 6, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_edfis_id, 14, 'CANCHA', '4to Año', 'U', 'Miércoles', '14:30', '15:15', '1', '2026-2027', 'media_general', 'G2', 'class', 'Educación Fís. G2', 6, 1, TRUE, FALSE),
      -- JUEVES (4h: 3ER Comp G1/G2 + Ed.Fís G1/G2)
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '3er Año', 'U', 'Jueves', '10:15', '11:00', '1', '2026-2027', 'media_general', 'G1', 'class', '3ER Computación G1', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_edfis_id, 14, 'CANCHA', '3er Año', 'U', 'Jueves', '11:10', '11:55', '1', '2026-2027', 'media_general', 'G1', 'class', 'Educación Fís. G1', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '3er Año', 'U', 'Jueves', '11:55', '12:40', '1', '2026-2027', 'media_general', 'G2', 'class', '3ER Computación G2', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_edfis_id, 14, 'CANCHA', '3er Año', 'U', 'Jueves', '12:40', '13:25', '1', '2026-2027', 'media_general', 'G2', 'class', 'Educación Fís. G2', 5, 1, TRUE, FALSE);
  END IF;

  -- 2. Seed Prof. José Vásquez Primaria / Inicial workload (10 horas académicas, 2026-2027)
  IF NOT EXISTS (SELECT 1 FROM school.schedules WHERE teacher_id = 14 AND academic_year = '2026-2027' AND education_level = 'primaria' AND is_deleted = FALSE) THEN
    INSERT INTO school.schedules (uuid, institution_id, subject_id, teacher_id, classroom_id, grade, section, day_of_week, start_time, end_time, semester, academic_year, education_level, group_code, block_type, display_label, class_id, academic_hours, is_active, is_deleted)
    VALUES
      -- LUNES (3h: Preescolar, 1er Grado, 2do Grado)
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', 'Preescolar', 'U', 'Lunes', '07:10', '07:55', '1', '2026-2027', 'primaria', 'ALL', 'class', 'Preescolar', NULL, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '1er Grado', 'U', 'Lunes', '07:55', '08:40', '1', '2026-2027', 'primaria', 'ALL', 'class', '1er Grado', NULL, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '2do Grado', 'U', 'Lunes', '08:55', '09:40', '1', '2026-2027', 'primaria', 'ALL', 'class', '2do Grado', NULL, 1, TRUE, FALSE),
      -- MARTES (3h: 6to Grado G1/G2, 3er Grado)
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '6to Grado', 'U', 'Martes', '07:10', '07:55', '1', '2026-2027', 'primaria', 'G1', 'class', '6to Grado G 1', NULL, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '6to Grado', 'U', 'Martes', '07:55', '08:40', '1', '2026-2027', 'primaria', 'G2', 'class', '6to Grado G 2', NULL, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '3er Grado', 'U', 'Martes', '08:55', '09:40', '1', '2026-2027', 'primaria', 'ALL', 'class', '3er Grado', NULL, 1, TRUE, FALSE),
      -- JUEVES (4h: 5to Grado G1/G2, 4to Grado G1/G2)
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '5to Grado', 'U', 'Jueves', '07:10', '07:55', '1', '2026-2027', 'primaria', 'G1', 'class', '5to Grado G 1', NULL, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '5to Grado', 'U', 'Jueves', '07:55', '08:40', '1', '2026-2027', 'primaria', 'G2', 'class', '5to Grado G 2', NULL, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '4to Grado', 'A', 'Jueves', '08:55', '09:40', '1', '2026-2027', 'primaria', 'G1', 'class', '4to Grado G 1', 7, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_comp_id, 14, 'LAB-COMP', '4to Grado', 'A', 'Jueves', '09:40', '10:25', '1', '2026-2027', 'primaria', 'G2', 'class', '4to Grado G 2', 7, 1, TRUE, FALSE);
  END IF;

  -- 3. Seed Full 3er Año Grade Schedule (Homeroom view for Profesor Guía José Vásquez, class_id = 5)
  IF EXISTS (SELECT 1 FROM school.classes WHERE id = 5)
     AND NOT EXISTS (SELECT 1 FROM school.schedules WHERE class_id = 5 AND academic_year = '2026-2027' AND day_of_week = 'Lunes' AND start_time = '07:00' AND is_deleted = FALSE) THEN
    INSERT INTO school.schedules (uuid, institution_id, subject_id, teacher_id, classroom_id, grade, section, day_of_week, start_time, end_time, semester, academic_year, education_level, group_code, block_type, display_label, class_id, academic_hours, is_active, is_deleted)
    VALUES
      -- LUNES 3er Año
      (gen_random_uuid(), 1, v_mat_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Lunes', '07:00', '07:45', '1', '2026-2027', 'media_general', 'ALL', 'class', 'MATEMÁTICAS', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_mat_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Lunes', '07:45', '08:30', '1', '2026-2027', 'media_general', 'ALL', 'class', 'MATEMÁTICAS', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_fis_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Lunes', '08:45', '09:30', '1', '2026-2027', 'media_general', 'ALL', 'class', 'FÍSICA', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_fis_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Lunes', '09:30', '10:15', '1', '2026-2027', 'media_general', 'ALL', 'class', 'FÍSICA', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_ghc_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Lunes', '10:15', '11:00', '1', '2026-2027', 'media_general', 'ALL', 'class', 'GHC', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_ghc_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Lunes', '11:10', '11:55', '1', '2026-2027', 'media_general', 'ALL', 'class', 'GHC', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_bio_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Lunes', '11:55', '12:40', '1', '2026-2027', 'media_general', 'ALL', 'class', 'BIOLOGÍA', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_bio_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Lunes', '12:40', '13:25', '1', '2026-2027', 'media_general', 'ALL', 'class', 'BIOLOGÍA', 5, 1, TRUE, FALSE),
      -- MARTES 3er Año
      (gen_random_uuid(), 1, v_bio_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Martes', '07:00', '07:45', '1', '2026-2027', 'media_general', 'ALL', 'class', 'BIOLOGÍA', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_bio_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Martes', '07:45', '08:30', '1', '2026-2027', 'media_general', 'ALL', 'class', 'BIOLOGÍA', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_qui_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Martes', '08:45', '09:30', '1', '2026-2027', 'media_general', 'ALL', 'class', 'QUÍMICA', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_qui_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Martes', '09:30', '10:15', '1', '2026-2027', 'media_general', 'ALL', 'class', 'QUÍMICA', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_ing_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Martes', '10:15', '11:00', '1', '2026-2027', 'media_general', 'ALL', 'class', 'INGLÉS', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_ing_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Martes', '11:10', '11:55', '1', '2026-2027', 'media_general', 'ALL', 'class', 'INGLÉS', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_fis_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Martes', '11:55', '12:40', '1', '2026-2027', 'media_general', 'ALL', 'class', 'FÍSICA', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_fis_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Martes', '12:40', '13:25', '1', '2026-2027', 'media_general', 'ALL', 'class', 'FÍSICA', 5, 1, TRUE, FALSE),
      -- MIÉRCOLES 3er Año (Orientación 11:55-13:25 ya fue insertada en el bloque docente de José Vásquez!)
      (gen_random_uuid(), 1, v_mat_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Miércoles', '07:00', '07:45', '1', '2026-2027', 'media_general', 'ALL', 'class', 'MATEMÁTICAS', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_mat_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Miércoles', '07:45', '08:30', '1', '2026-2027', 'media_general', 'ALL', 'class', 'MATEMÁTICAS', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_ing_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Miércoles', '08:45', '09:30', '1', '2026-2027', 'media_general', 'ALL', 'class', 'INGLÉS', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_ing_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Miércoles', '09:30', '10:15', '1', '2026-2027', 'media_general', 'ALL', 'class', 'INGLÉS', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_bio_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Miércoles', '10:15', '11:00', '1', '2026-2027', 'media_general', 'ALL', 'class', 'BIOLOGÍA', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_bio_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Miércoles', '11:10', '11:55', '1', '2026-2027', 'media_general', 'ALL', 'class', 'BIOLOGÍA', 5, 1, TRUE, FALSE),
      -- JUEVES 3er Año (Computación G1/G2 + Ed.Fís G1/G2 10:15-13:25 ya fueron insertadas en el bloque docente!)
      (gen_random_uuid(), 1, v_cas_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Jueves', '07:00', '07:45', '1', '2026-2027', 'media_general', 'ALL', 'class', 'CASTELLANO', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_cas_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Jueves', '07:45', '08:30', '1', '2026-2027', 'media_general', 'ALL', 'class', 'CASTELLANO', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_ghc_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Jueves', '08:45', '09:30', '1', '2026-2027', 'media_general', 'ALL', 'class', 'GHC', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_ghc_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Jueves', '09:30', '10:15', '1', '2026-2027', 'media_general', 'ALL', 'class', 'GHC', 5, 1, TRUE, FALSE),
      -- VIERNES 3er Año
      (gen_random_uuid(), 1, v_fis_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Viernes', '07:00', '07:45', '1', '2026-2027', 'media_general', 'ALL', 'class', 'FÍSICA', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_fis_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Viernes', '07:45', '08:30', '1', '2026-2027', 'media_general', 'ALL', 'class', 'FÍSICA', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_cas_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Viernes', '08:45', '09:30', '1', '2026-2027', 'media_general', 'ALL', 'class', 'CASTELLANO', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_cas_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Viernes', '09:30', '10:15', '1', '2026-2027', 'media_general', 'ALL', 'class', 'CASTELLANO', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_fe_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Viernes', '10:15', '11:00', '1', '2026-2027', 'media_general', 'ALL', 'ed_fe', 'EDC. DE LA FE', 5, 1, TRUE, FALSE),
      (gen_random_uuid(), 1, v_fe_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Viernes', '11:10', '11:55', '1', '2026-2027', 'media_general', 'ALL', 'ed_fe', 'EDC. DE LA FE', 5, 1, TRUE, FALSE);
  END IF;
END $$;
