-- ============================================================================
-- Migration: 20261225000005_3er_ano_afternoon_quimica_recreo.sql
-- Purpose:
--   Align 3er Año Sección U (class_id = 5, Profesor Guía José Vásquez)
--   with the official 2026-2027 40-hour schedule (38 académicas + 2 Edc. de la Fe):
--   - Miércoles 10:15-11:55 -> BIOLOGÍA (sin Orientación en este bloque)
--   - Miércoles 11:55-13:25 -> Orientación (Prof. José Vásquez)
--   - Miércoles 13:25-13:45 -> Recreo / Almuerzo (20 min, horario de la tarde)
--   - Miércoles 13:45-14:30 & 14:30-15:15 -> QUÍMICA (2h tarde, manteniendo QUÍMICA del Martes)
-- ============================================================================

DO $$
DECLARE
  v_bio_id INTEGER;
  v_qui_id INTEGER;
  v_ori_id INTEGER;
  v_other_teacher_id INTEGER;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM school.classes WHERE id = 5) THEN
    RETURN;
  END IF;

  SELECT id INTO v_other_teacher_id FROM school.teachers WHERE id <> 14 AND is_deleted = FALSE ORDER BY id ASC LIMIT 1;
  IF v_other_teacher_id IS NULL THEN
    v_other_teacher_id := 14;
  END IF;

  SELECT id INTO v_bio_id FROM school.subjects WHERE LOWER(name) LIKE '%biolog%' ORDER BY id ASC LIMIT 1;
  SELECT id INTO v_qui_id FROM school.subjects WHERE LOWER(name) LIKE '%qu%mica%' ORDER BY id ASC LIMIT 1;
  SELECT id INTO v_ori_id FROM school.subjects WHERE LOWER(name) LIKE '%orientaci%' ORDER BY id ASC LIMIT 1;

  IF v_qui_id IS NULL THEN
    SELECT id INTO v_qui_id FROM school.subjects ORDER BY id ASC LIMIT 1;
  END IF;
  IF v_bio_id IS NULL THEN
    v_bio_id := v_qui_id;
  END IF;
  IF v_ori_id IS NULL THEN
    v_ori_id := v_qui_id;
  END IF;

  -- 1. Asegurar que NO haya Orientación en Miércoles 10:15-11:55 de 3er Año
  UPDATE school.schedules
  SET is_deleted = TRUE, updated_at = NOW()
  WHERE class_id = 5
    AND academic_year = '2026-2027'
    AND day_of_week = 'Miércoles'
    AND start_time IN ('10:15', '11:10')
    AND (block_type = 'orientation' OR LOWER(COALESCE(display_label, '')) LIKE '%orient%')
    AND is_deleted = FALSE;

  -- 2. Asegurar BIOLOGÍA en Miércoles 10:15-11:00 y 11:10-11:55
  IF NOT EXISTS (
    SELECT 1 FROM school.schedules
    WHERE class_id = 5 AND academic_year = '2026-2027' AND day_of_week = 'Miércoles' AND start_time = '10:15' AND is_deleted = FALSE
  ) THEN
    INSERT INTO school.schedules (uuid, institution_id, subject_id, teacher_id, classroom_id, grade, section, day_of_week, start_time, end_time, semester, academic_year, education_level, group_code, block_type, display_label, class_id, academic_hours, is_active, is_deleted)
    VALUES (gen_random_uuid(), 1, v_bio_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Miércoles', '10:15', '11:00', '1', '2026-2027', 'media_general', 'ALL', 'class', 'BIOLOGÍA', 5, 1, TRUE, FALSE);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM school.schedules
    WHERE class_id = 5 AND academic_year = '2026-2027' AND day_of_week = 'Miércoles' AND start_time = '11:10' AND is_deleted = FALSE
  ) THEN
    INSERT INTO school.schedules (uuid, institution_id, subject_id, teacher_id, classroom_id, grade, section, day_of_week, start_time, end_time, semester, academic_year, education_level, group_code, block_type, display_label, class_id, academic_hours, is_active, is_deleted)
    VALUES (gen_random_uuid(), 1, v_bio_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Miércoles', '11:10', '11:55', '1', '2026-2027', 'media_general', 'ALL', 'class', 'BIOLOGÍA', 5, 1, TRUE, FALSE);
  END IF;

  -- 3. Asegurar Orientación en Miércoles 11:55-12:40 y 12:40-13:25 (Profesor Guía José Vásquez)
  IF EXISTS (SELECT 1 FROM school.teachers WHERE id = 14) THEN
    IF NOT EXISTS (
      SELECT 1 FROM school.schedules
      WHERE class_id = 5 AND academic_year = '2026-2027' AND day_of_week = 'Miércoles' AND start_time = '11:55' AND is_deleted = FALSE
    ) THEN
      INSERT INTO school.schedules (uuid, institution_id, subject_id, teacher_id, classroom_id, grade, section, day_of_week, start_time, end_time, semester, academic_year, education_level, group_code, block_type, display_label, class_id, academic_hours, is_active, is_deleted)
      VALUES (gen_random_uuid(), 1, v_ori_id, 14, 'AULA-3A', '3er Año', 'U', 'Miércoles', '11:55', '12:40', '1', '2026-2027', 'media_general', 'ALL', 'orientation', 'Orientación', 5, 1, TRUE, FALSE);
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM school.schedules
      WHERE class_id = 5 AND academic_year = '2026-2027' AND day_of_week = 'Miércoles' AND start_time = '12:40' AND is_deleted = FALSE
    ) THEN
      INSERT INTO school.schedules (uuid, institution_id, subject_id, teacher_id, classroom_id, grade, section, day_of_week, start_time, end_time, semester, academic_year, education_level, group_code, block_type, display_label, class_id, academic_hours, is_active, is_deleted)
      VALUES (gen_random_uuid(), 1, v_ori_id, 14, 'AULA-3A', '3er Año', 'U', 'Miércoles', '12:40', '13:25', '1', '2026-2027', 'media_general', 'ALL', 'orientation', 'Orientación', 5, 1, TRUE, FALSE);
    END IF;
  END IF;

  -- 4. Agregar QUÍMICA en la tarde del Miércoles (13:45-14:30 y 14:30-15:15, tras Recreo/Almuerzo 13:25-13:45)
  --    Manteniendo intacta la QUÍMICA del Martes (08:45-10:15) -> Total 3er Año = 38 Académicas + 2 Ed. Fe = 40h
  IF NOT EXISTS (
    SELECT 1 FROM school.schedules
    WHERE class_id = 5 AND academic_year = '2026-2027' AND day_of_week = 'Miércoles' AND start_time = '13:45' AND is_deleted = FALSE
  ) THEN
    INSERT INTO school.schedules (uuid, institution_id, subject_id, teacher_id, classroom_id, grade, section, day_of_week, start_time, end_time, semester, academic_year, education_level, group_code, block_type, display_label, class_id, academic_hours, is_active, is_deleted)
    VALUES (gen_random_uuid(), 1, v_qui_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Miércoles', '13:45', '14:30', '1', '2026-2027', 'media_general', 'ALL', 'class', 'QUÍMICA', 5, 1, TRUE, FALSE);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM school.schedules
    WHERE class_id = 5 AND academic_year = '2026-2027' AND day_of_week = 'Miércoles' AND start_time = '14:30' AND is_deleted = FALSE
  ) THEN
    INSERT INTO school.schedules (uuid, institution_id, subject_id, teacher_id, classroom_id, grade, section, day_of_week, start_time, end_time, semester, academic_year, education_level, group_code, block_type, display_label, class_id, academic_hours, is_active, is_deleted)
    VALUES (gen_random_uuid(), 1, v_qui_id, v_other_teacher_id, 'AULA-3A', '3er Año', 'U', 'Miércoles', '14:30', '15:15', '1', '2026-2027', 'media_general', 'ALL', 'class', 'QUÍMICA', 5, 1, TRUE, FALSE);
  END IF;
END $$;
