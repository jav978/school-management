-- ============================================================================
-- MIGRATION: Real 1er Lapso 2026-2027 Grades (Media General: 1er a 5to Año)
-- Courses: Computación (1er–5to Año) + Orientación (3er Año) — Prof. José Vásquez
-- Exact execution dates, 30%/30%/30%/10% weights, 211 summaries, 844 entries
-- Idempotent and portable across Local Docker PostgreSQL & AWS Amplify PostgreSQL
-- ============================================================================

DO $$
DECLARE
  v_ay_id INTEGER;
  v_teacher_user_id INTEGER;
  v_cs_id INTEGER;
  v_plan_id_1 INTEGER;
  v_plan_id_2 INTEGER;
  v_plan_id_3 INTEGER;
  v_plan_id_4 INTEGER;
  v_student_id INTEGER;
  rec RECORD;
BEGIN
  SELECT id INTO v_ay_id FROM school.academic_years WHERE is_current = true AND is_deleted = false ORDER BY id ASC LIMIT 1;
  IF v_ay_id IS NULL THEN
    SELECT id INTO v_ay_id FROM school.academic_years WHERE is_deleted = false ORDER BY id ASC LIMIT 1;
  END IF;

  SELECT id INTO v_teacher_user_id FROM school.users WHERE LOWER(email) = 'jvasquez978@gmail.com' LIMIT 1;

  -- --------------------------------------------------------------------------
  -- 1er Año · 1er_ano_comp (37 estudiantes)
  -- --------------------------------------------------------------------------
  SELECT cs.id INTO v_cs_id FROM school.class_subjects cs JOIN school.classes c ON c.id = cs.class_id JOIN school.subjects s ON s.id = cs.subject_id WHERE c.name = '1er Año Sección U' AND s.name ILIKE 'Computaci%' AND cs.is_deleted = false ORDER BY cs.id ASC LIMIT 1;
  IF v_cs_id IS NOT NULL THEN
    UPDATE school.evaluation_plan_items SET topic_competency = 'Evaluación 1 (Taller Word): Creación de documento digital', activity_name = 'Evaluación 1 (Taller Word): Creación de documento digital', weight_percent = 30.00, max_points = 6.00, evaluation_date = DATE '2026-10-26', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 1 AND is_deleted = false;
    SELECT id INTO v_plan_id_1 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 1 AND is_deleted = false LIMIT 1;
    IF v_plan_id_1 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 1, 'C1', 'Evaluación 1 (Taller Word): Creación de documento digital', 'Evaluación 1 (Taller Word): Creación de documento digital', 30.00, 6.00, DATE '2026-10-26', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_1; END IF;
    UPDATE school.evaluation_plan_items SET topic_competency = 'Evaluación 2 (Taller PowerPoint Básico)', activity_name = 'Evaluación 2 (Taller PowerPoint Básico)', weight_percent = 30.00, max_points = 6.00, evaluation_date = DATE '2026-11-02', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 2 AND is_deleted = false;
    SELECT id INTO v_plan_id_2 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 2 AND is_deleted = false LIMIT 1;
    IF v_plan_id_2 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 2, 'C2', 'Evaluación 2 (Taller PowerPoint Básico)', 'Evaluación 2 (Taller PowerPoint Básico)', 30.00, 6.00, DATE '2026-11-02', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_2; END IF;
    UPDATE school.evaluation_plan_items SET topic_competency = 'Evaluación 3 (Prueba Práctica PowerPoint)', activity_name = 'Evaluación 3 (Prueba Práctica PowerPoint)', weight_percent = 30.00, max_points = 6.00, evaluation_date = DATE '2026-11-23', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 3 AND is_deleted = false;
    SELECT id INTO v_plan_id_3 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 3 AND is_deleted = false LIMIT 1;
    IF v_plan_id_3 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 3, 'C3', 'Evaluación 3 (Prueba Práctica PowerPoint)', 'Evaluación 3 (Prueba Práctica PowerPoint)', 30.00, 6.00, DATE '2026-11-23', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_3; END IF;
    UPDATE school.evaluation_plan_items SET topic_competency = 'Rasgos Personales y Formativos (Ser y Convivir)', activity_name = 'Rasgos Personales y Formativos', weight_percent = 10.00, max_points = 2.00, evaluation_date = DATE '2026-11-26', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 4 AND is_deleted = false;
    SELECT id INTO v_plan_id_4 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 4 AND is_deleted = false LIMIT 1;
    IF v_plan_id_4 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 4, 'C4', 'Rasgos Personales y Formativos (Ser y Convivir)', 'Rasgos Personales y Formativos', 10.00, 2.00, DATE '2026-11-26', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_4; END IF;
    FOR rec IN
      SELECT * FROM (VALUES
      ('SL-2627-246', 17, 20, 20, 20, 19.10::numeric, '19', 'A'),
      ('SL-2627-247', 18, 20, 20, 20, 19.40::numeric, '19', 'A'),
      ('SL-2627-248', 16, 16, 16, 20, 16.40::numeric, '16', 'B'),
      ('SL-2627-249', 17, 20, 20, 20, 19.10::numeric, '19', 'A'),
      ('SL-2627-250', 18, 20, 20, 20, 19.40::numeric, '19', 'A'),
      ('SL-2627-251', 17, 1, 1, 1, 5.80::numeric, '6', 'E'),
      ('SL-2627-252', 16, 20, 20, 20, 18.80::numeric, '19', 'A'),
      ('SL-2627-253', 16, 20, 20, 20, 18.80::numeric, '19', 'A'),
      ('SL-2627-254', 18, 20, 20, 20, 19.40::numeric, '19', 'A'),
      ('SL-2627-255', 16, 20, 20, 20, 18.80::numeric, '19', 'A'),
      ('SL-2627-256', 16, 16, 16, 20, 16.40::numeric, '16', 'B'),
      ('SL-2627-257', 16, 20, 20, 20, 18.80::numeric, '19', 'A'),
      ('SL-2627-258', 17, 16, 20, 20, 17.90::numeric, '18', 'B'),
      ('SL-2627-259', 16, 1, 1, 1, 5.50::numeric, '6', 'E'),
      ('SL-2627-260', 16, 16, 16, 20, 16.40::numeric, '16', 'B'),
      ('SL-2627-261', 16, 1, 1, 1, 5.50::numeric, '6', 'E'),
      ('SL-2627-262', 16, 20, 20, 20, 18.80::numeric, '19', 'A'),
      ('SL-2627-263', 16, 20, 20, 20, 18.80::numeric, '19', 'A'),
      ('SL-2627-264', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-265', 18, 20, 20, 20, 19.40::numeric, '19', 'A'),
      ('SL-2627-266', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-267', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-268', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-269', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-270', 18, 20, 20, 1, 17.50::numeric, '18', 'B'),
      ('SL-2627-271', 16, 20, 20, 20, 18.80::numeric, '19', 'A'),
      ('SL-2627-272', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-273', 20, 20, 20, 1, 18.10::numeric, '18', 'B'),
      ('SL-2627-274', 16, 1, 1, 1, 5.50::numeric, '6', 'E'),
      ('SL-2627-275', 12, 20, 20, 20, 17.60::numeric, '18', 'B'),
      ('SL-2627-276', 16, 16, 16, 20, 16.40::numeric, '16', 'B'),
      ('SL-2627-277', 16, 20, 20, 20, 18.80::numeric, '19', 'A'),
      ('SL-2627-278', 16, 20, 20, 20, 18.80::numeric, '19', 'A'),
      ('SL-2627-279', 16, 20, 20, 20, 18.80::numeric, '19', 'A'),
      ('SL-2627-280', 16, 16, 16, 20, 16.40::numeric, '16', 'B'),
      ('SL-2627-281', 16, 20, 20, 20, 18.80::numeric, '19', 'A'),
      ('SL-2627-282', 16, 20, 20, 20, 18.80::numeric, '19', 'A')
      ) AS v(student_code, n1, n2, n3, n4, prom, def_val, lit)
    LOOP
      SELECT id INTO v_student_id FROM school.students WHERE student_id = rec.student_code AND is_deleted = false LIMIT 1;
      IF v_student_id IS NOT NULL THEN
        INSERT INTO school.linear_gradebook_entries (class_subject_id, student_id, academic_year_id, moment, plan_item_id, slot_index, raw_value, numeric_value, updated_by, updated_at) VALUES
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_1, 1, rec.n1::text, rec.n1::numeric, v_teacher_user_id, NOW()),
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_2, 2, rec.n2::text, rec.n2::numeric, v_teacher_user_id, NOW()),
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_3, 3, rec.n3::text, rec.n3::numeric, v_teacher_user_id, NOW()),
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_4, 4, rec.n4::text, rec.n4::numeric, v_teacher_user_id, NOW())
        ON CONFLICT (class_subject_id, student_id, moment, slot_index) DO UPDATE SET
          plan_item_id = EXCLUDED.plan_item_id, raw_value = EXCLUDED.raw_value, numeric_value = EXCLUDED.numeric_value, updated_by = EXCLUDED.updated_by, updated_at = NOW();
        INSERT INTO school.linear_gradebook_summaries (class_subject_id, student_id, academic_year_id, moment, accumulated_score, bonus_points, adjustment_points, final_cohort_value, mppe_literal, is_manual_override, updated_by, updated_at)
        VALUES (v_cs_id, v_student_id, v_ay_id, 1, rec.prom, 0.00, 0.00, rec.def_val, rec.lit, false, v_teacher_user_id, NOW())
        ON CONFLICT (class_subject_id, student_id, moment) DO UPDATE SET
          accumulated_score = EXCLUDED.accumulated_score, bonus_points = 0.00, adjustment_points = 0.00, final_cohort_value = EXCLUDED.final_cohort_value, mppe_literal = EXCLUDED.mppe_literal, is_manual_override = false, updated_by = EXCLUDED.updated_by, updated_at = NOW();
      END IF;
    END LOOP;
  END IF;

  -- --------------------------------------------------------------------------
  -- 2do Año · 2do_ano_comp (34 estudiantes)
  -- --------------------------------------------------------------------------
  SELECT cs.id INTO v_cs_id FROM school.class_subjects cs JOIN school.classes c ON c.id = cs.class_id JOIN school.subjects s ON s.id = cs.subject_id WHERE c.name = '2do Año Sección U' AND s.name ILIKE 'Computaci%' AND cs.is_deleted = false ORDER BY cs.id ASC LIMIT 1;
  IF v_cs_id IS NOT NULL THEN
    UPDATE school.evaluation_plan_items SET topic_competency = 'Evaluación 1 (Taller)', activity_name = 'Evaluación 1 (Taller)', weight_percent = 30.00, max_points = 6.00, evaluation_date = DATE '2026-10-20', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 1 AND is_deleted = false;
    SELECT id INTO v_plan_id_1 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 1 AND is_deleted = false LIMIT 1;
    IF v_plan_id_1 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 1, 'C1', 'Evaluación 1 (Taller)', 'Evaluación 1 (Taller)', 30.00, 6.00, DATE '2026-10-20', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_1; END IF;
    UPDATE school.evaluation_plan_items SET topic_competency = 'Evaluación 2 (Taller / Infografía)', activity_name = 'Evaluación 2 (Taller / Infografía)', weight_percent = 30.00, max_points = 6.00, evaluation_date = DATE '2026-11-03', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 2 AND is_deleted = false;
    SELECT id INTO v_plan_id_2 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 2 AND is_deleted = false LIMIT 1;
    IF v_plan_id_2 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 2, 'C2', 'Evaluación 2 (Taller / Infografía)', 'Evaluación 2 (Taller / Infografía)', 30.00, 6.00, DATE '2026-11-03', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_2; END IF;
    UPDATE school.evaluation_plan_items SET topic_competency = 'Evaluación 3 (PowerPoint)', activity_name = 'Evaluación 3 (PowerPoint)', weight_percent = 30.00, max_points = 6.00, evaluation_date = DATE '2026-11-17', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 3 AND is_deleted = false;
    SELECT id INTO v_plan_id_3 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 3 AND is_deleted = false LIMIT 1;
    IF v_plan_id_3 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 3, 'C3', 'Evaluación 3 (PowerPoint)', 'Evaluación 3 (PowerPoint)', 30.00, 6.00, DATE '2026-11-17', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_3; END IF;
    UPDATE school.evaluation_plan_items SET topic_competency = 'Rasgos Personales y Formativos (Ser y Convivir)', activity_name = 'Rasgos Personales y Formativos', weight_percent = 10.00, max_points = 2.00, evaluation_date = DATE '2026-11-24', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 4 AND is_deleted = false;
    SELECT id INTO v_plan_id_4 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 4 AND is_deleted = false LIMIT 1;
    IF v_plan_id_4 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 4, 'C4', 'Rasgos Personales y Formativos (Ser y Convivir)', 'Rasgos Personales y Formativos', 10.00, 2.00, DATE '2026-11-24', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_4; END IF;
    FOR rec IN
      SELECT * FROM (VALUES
      ('SL-2627-283', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-284', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-285', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-286', 10, 20, 20, 20, 17.00::numeric, '17', 'B'),
      ('SL-2627-287', 20, 20, 20, 1, 18.10::numeric, '18', 'B'),
      ('SL-2627-288', 10, 20, 20, 20, 17.00::numeric, '17', 'B'),
      ('SL-2627-289', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-290', 18, 20, 20, 20, 19.40::numeric, '19', 'A'),
      ('SL-2627-291', 18, 20, 20, 1, 17.50::numeric, '18', 'B'),
      ('SL-2627-292', 18, 20, 20, 20, 19.40::numeric, '19', 'A'),
      ('SL-2627-293', 10, 20, 20, 20, 17.00::numeric, '17', 'B'),
      ('SL-2627-294', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-295', 18, 20, 20, 20, 19.40::numeric, '19', 'A'),
      ('SL-2627-296', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-297', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-298', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-299', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-300', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-301', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-302', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-303', 16, 20, 20, 20, 18.80::numeric, '19', 'A'),
      ('SL-2627-304', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-305', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-306', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-307', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-308', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-309', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-310', 20, 20, 20, 1, 18.10::numeric, '18', 'B'),
      ('SL-2627-311', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-312', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-314', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-315', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-316', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-317', 20, 20, 20, 20, 20.00::numeric, '20', 'A')
      ) AS v(student_code, n1, n2, n3, n4, prom, def_val, lit)
    LOOP
      SELECT id INTO v_student_id FROM school.students WHERE student_id = rec.student_code AND is_deleted = false LIMIT 1;
      IF v_student_id IS NOT NULL THEN
        INSERT INTO school.linear_gradebook_entries (class_subject_id, student_id, academic_year_id, moment, plan_item_id, slot_index, raw_value, numeric_value, updated_by, updated_at) VALUES
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_1, 1, rec.n1::text, rec.n1::numeric, v_teacher_user_id, NOW()),
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_2, 2, rec.n2::text, rec.n2::numeric, v_teacher_user_id, NOW()),
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_3, 3, rec.n3::text, rec.n3::numeric, v_teacher_user_id, NOW()),
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_4, 4, rec.n4::text, rec.n4::numeric, v_teacher_user_id, NOW())
        ON CONFLICT (class_subject_id, student_id, moment, slot_index) DO UPDATE SET
          plan_item_id = EXCLUDED.plan_item_id, raw_value = EXCLUDED.raw_value, numeric_value = EXCLUDED.numeric_value, updated_by = EXCLUDED.updated_by, updated_at = NOW();
        INSERT INTO school.linear_gradebook_summaries (class_subject_id, student_id, academic_year_id, moment, accumulated_score, bonus_points, adjustment_points, final_cohort_value, mppe_literal, is_manual_override, updated_by, updated_at)
        VALUES (v_cs_id, v_student_id, v_ay_id, 1, rec.prom, 0.00, 0.00, rec.def_val, rec.lit, false, v_teacher_user_id, NOW())
        ON CONFLICT (class_subject_id, student_id, moment) DO UPDATE SET
          accumulated_score = EXCLUDED.accumulated_score, bonus_points = 0.00, adjustment_points = 0.00, final_cohort_value = EXCLUDED.final_cohort_value, mppe_literal = EXCLUDED.mppe_literal, is_manual_override = false, updated_by = EXCLUDED.updated_by, updated_at = NOW();
      END IF;
    END LOOP;
  END IF;

  -- --------------------------------------------------------------------------
  -- 3er Año · 3er_ano_comp (38 estudiantes)
  -- --------------------------------------------------------------------------
  SELECT cs.id INTO v_cs_id FROM school.class_subjects cs JOIN school.classes c ON c.id = cs.class_id JOIN school.subjects s ON s.id = cs.subject_id WHERE c.name = '3er Año Sección U' AND s.name ILIKE 'Computaci%' AND cs.is_deleted = false ORDER BY cs.id ASC LIMIT 1;
  IF v_cs_id IS NOT NULL THEN
    UPDATE school.evaluation_plan_items SET topic_competency = 'Evaluación 1 (Taller Canva)', activity_name = 'Evaluación 1 (Taller Canva)', weight_percent = 30.00, max_points = 6.00, evaluation_date = DATE '2026-10-22', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 1 AND is_deleted = false;
    SELECT id INTO v_plan_id_1 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 1 AND is_deleted = false LIMIT 1;
    IF v_plan_id_1 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 1, 'C1', 'Evaluación 1 (Taller Canva)', 'Evaluación 1 (Taller Canva)', 30.00, 6.00, DATE '2026-10-22', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_1; END IF;
    UPDATE school.evaluation_plan_items SET topic_competency = 'Evaluación 2 (Taller / Infografía)', activity_name = 'Evaluación 2 (Taller / Infografía)', weight_percent = 30.00, max_points = 6.00, evaluation_date = DATE '2026-11-05', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 2 AND is_deleted = false;
    SELECT id INTO v_plan_id_2 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 2 AND is_deleted = false LIMIT 1;
    IF v_plan_id_2 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 2, 'C2', 'Evaluación 2 (Taller / Infografía)', 'Evaluación 2 (Taller / Infografía)', 30.00, 6.00, DATE '2026-11-05', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_2; END IF;
    UPDATE school.evaluation_plan_items SET topic_competency = 'Evaluación 3: Exportar en Canva los archivos MP4, PDF y PPTX', activity_name = 'Evaluación 3: Exportar en Canva (MP4, PDF y PPTX)', weight_percent = 30.00, max_points = 6.00, evaluation_date = DATE '2026-11-19', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 3 AND is_deleted = false;
    SELECT id INTO v_plan_id_3 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 3 AND is_deleted = false LIMIT 1;
    IF v_plan_id_3 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 3, 'C3', 'Evaluación 3: Exportar en Canva los archivos MP4, PDF y PPTX', 'Evaluación 3: Exportar en Canva (MP4, PDF y PPTX)', 30.00, 6.00, DATE '2026-11-19', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_3; END IF;
    UPDATE school.evaluation_plan_items SET topic_competency = 'Rasgos Personales y Formativos (Ser y Convivir)', activity_name = 'Rasgos Personales y Formativos', weight_percent = 10.00, max_points = 2.00, evaluation_date = DATE '2026-11-26', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 4 AND is_deleted = false;
    SELECT id INTO v_plan_id_4 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 4 AND is_deleted = false LIMIT 1;
    IF v_plan_id_4 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 4, 'C4', 'Rasgos Personales y Formativos (Ser y Convivir)', 'Rasgos Personales y Formativos', 10.00, 2.00, DATE '2026-11-26', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_4; END IF;
    FOR rec IN
      SELECT * FROM (VALUES
      ('SL-2627-318', 17, 20, 20, 20, 19.10::numeric, '19', 'A'),
      ('SL-2627-319', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-320', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-321', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-322', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-323', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-324', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-325', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-326', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-327', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-328', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-329', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-330', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-331', 17, 20, 20, 1, 17.20::numeric, '17', 'B'),
      ('SL-2627-332', 17, 20, 20, 20, 19.10::numeric, '19', 'A'),
      ('SL-2627-333', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-334', 20, 20, 20, 1, 18.10::numeric, '18', 'B'),
      ('SL-2627-335', 17, 20, 20, 1, 17.20::numeric, '17', 'B'),
      ('SL-2627-336', 17, 20, 20, 20, 19.10::numeric, '19', 'A'),
      ('SL-2627-337', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-338', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-339', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-340', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-341', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-342', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-343', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-344', 18, 20, 20, 20, 19.40::numeric, '19', 'A'),
      ('SL-2627-345', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-346', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-347', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-348', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-349', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-350', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-351', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-352', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-353', 18, 20, 20, 1, 17.50::numeric, '18', 'B'),
      ('SL-2627-354', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-355', 20, 20, 20, 20, 20.00::numeric, '20', 'A')
      ) AS v(student_code, n1, n2, n3, n4, prom, def_val, lit)
    LOOP
      SELECT id INTO v_student_id FROM school.students WHERE student_id = rec.student_code AND is_deleted = false LIMIT 1;
      IF v_student_id IS NOT NULL THEN
        INSERT INTO school.linear_gradebook_entries (class_subject_id, student_id, academic_year_id, moment, plan_item_id, slot_index, raw_value, numeric_value, updated_by, updated_at) VALUES
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_1, 1, rec.n1::text, rec.n1::numeric, v_teacher_user_id, NOW()),
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_2, 2, rec.n2::text, rec.n2::numeric, v_teacher_user_id, NOW()),
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_3, 3, rec.n3::text, rec.n3::numeric, v_teacher_user_id, NOW()),
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_4, 4, rec.n4::text, rec.n4::numeric, v_teacher_user_id, NOW())
        ON CONFLICT (class_subject_id, student_id, moment, slot_index) DO UPDATE SET
          plan_item_id = EXCLUDED.plan_item_id, raw_value = EXCLUDED.raw_value, numeric_value = EXCLUDED.numeric_value, updated_by = EXCLUDED.updated_by, updated_at = NOW();
        INSERT INTO school.linear_gradebook_summaries (class_subject_id, student_id, academic_year_id, moment, accumulated_score, bonus_points, adjustment_points, final_cohort_value, mppe_literal, is_manual_override, updated_by, updated_at)
        VALUES (v_cs_id, v_student_id, v_ay_id, 1, rec.prom, 0.00, 0.00, rec.def_val, rec.lit, false, v_teacher_user_id, NOW())
        ON CONFLICT (class_subject_id, student_id, moment) DO UPDATE SET
          accumulated_score = EXCLUDED.accumulated_score, bonus_points = 0.00, adjustment_points = 0.00, final_cohort_value = EXCLUDED.final_cohort_value, mppe_literal = EXCLUDED.mppe_literal, is_manual_override = false, updated_by = EXCLUDED.updated_by, updated_at = NOW();
      END IF;
    END LOOP;
  END IF;

  -- --------------------------------------------------------------------------
  -- 3er Año · 3er_ano_orient (38 estudiantes)
  -- --------------------------------------------------------------------------
  SELECT cs.id INTO v_cs_id FROM school.class_subjects cs JOIN school.classes c ON c.id = cs.class_id JOIN school.subjects s ON s.id = cs.subject_id WHERE c.name = '3er Año Sección U' AND s.name ILIKE 'Orientaci%' AND cs.is_deleted = false ORDER BY cs.id ASC LIMIT 1;
  IF v_cs_id IS NOT NULL THEN
    UPDATE school.evaluation_plan_items SET topic_competency = 'Evaluación 1: Identidad (exposición, debate)', activity_name = 'Evaluación 1: Identidad (exposición, debate)', weight_percent = 30.00, max_points = 6.00, evaluation_date = DATE '2026-10-21', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 1 AND is_deleted = false;
    SELECT id INTO v_plan_id_1 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 1 AND is_deleted = false LIMIT 1;
    IF v_plan_id_1 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 1, 'C1', 'Evaluación 1: Identidad (exposición, debate)', 'Evaluación 1: Identidad (exposición, debate)', 30.00, 6.00, DATE '2026-10-21', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_1; END IF;
    UPDATE school.evaluation_plan_items SET topic_competency = 'Evaluación 2: Taller Grupal', activity_name = 'Evaluación 2: Taller Grupal', weight_percent = 30.00, max_points = 6.00, evaluation_date = DATE '2026-11-05', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 2 AND is_deleted = false;
    SELECT id INTO v_plan_id_2 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 2 AND is_deleted = false LIMIT 1;
    IF v_plan_id_2 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 2, 'C2', 'Evaluación 2: Taller Grupal', 'Evaluación 2: Taller Grupal', 30.00, 6.00, DATE '2026-11-05', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_2; END IF;
    UPDATE school.evaluation_plan_items SET topic_competency = 'Evaluación 3: Semana de la Paz y el Buen Trato', activity_name = 'Evaluación 3: Semana de la Paz y el Buen Trato', weight_percent = 30.00, max_points = 6.00, evaluation_date = DATE '2026-11-19', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 3 AND is_deleted = false;
    SELECT id INTO v_plan_id_3 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 3 AND is_deleted = false LIMIT 1;
    IF v_plan_id_3 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 3, 'C3', 'Evaluación 3: Semana de la Paz y el Buen Trato', 'Evaluación 3: Semana de la Paz y el Buen Trato', 30.00, 6.00, DATE '2026-11-19', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_3; END IF;
    UPDATE school.evaluation_plan_items SET topic_competency = 'Rasgos Personales y Formativos (Ser y Convivir)', activity_name = 'Rasgos Personales y Formativos', weight_percent = 10.00, max_points = 2.00, evaluation_date = DATE '2026-11-25', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 4 AND is_deleted = false;
    SELECT id INTO v_plan_id_4 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 4 AND is_deleted = false LIMIT 1;
    IF v_plan_id_4 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 4, 'C4', 'Rasgos Personales y Formativos (Ser y Convivir)', 'Rasgos Personales y Formativos', 10.00, 2.00, DATE '2026-11-25', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_4; END IF;
    FOR rec IN
      SELECT * FROM (VALUES
      ('SL-2627-318', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-319', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-320', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-321', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-322', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-323', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-324', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-325', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-326', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-327', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-328', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-329', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-330', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-331', 20, 20, 20, 1, 18.10::numeric, '18', 'B'),
      ('SL-2627-332', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-333', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-334', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-335', 20, 20, 20, 1, 18.10::numeric, '18', 'B'),
      ('SL-2627-336', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-337', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-338', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-339', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-340', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-341', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-342', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-343', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-344', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-345', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-346', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-347', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-348', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-349', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-350', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-351', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-352', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-353', 20, 20, 20, 1, 18.10::numeric, '18', 'B'),
      ('SL-2627-354', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-355', 20, 20, 20, 10, 19.00::numeric, '19', 'A')
      ) AS v(student_code, n1, n2, n3, n4, prom, def_val, lit)
    LOOP
      SELECT id INTO v_student_id FROM school.students WHERE student_id = rec.student_code AND is_deleted = false LIMIT 1;
      IF v_student_id IS NOT NULL THEN
        INSERT INTO school.linear_gradebook_entries (class_subject_id, student_id, academic_year_id, moment, plan_item_id, slot_index, raw_value, numeric_value, updated_by, updated_at) VALUES
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_1, 1, rec.n1::text, rec.n1::numeric, v_teacher_user_id, NOW()),
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_2, 2, rec.n2::text, rec.n2::numeric, v_teacher_user_id, NOW()),
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_3, 3, rec.n3::text, rec.n3::numeric, v_teacher_user_id, NOW()),
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_4, 4, rec.n4::text, rec.n4::numeric, v_teacher_user_id, NOW())
        ON CONFLICT (class_subject_id, student_id, moment, slot_index) DO UPDATE SET
          plan_item_id = EXCLUDED.plan_item_id, raw_value = EXCLUDED.raw_value, numeric_value = EXCLUDED.numeric_value, updated_by = EXCLUDED.updated_by, updated_at = NOW();
        INSERT INTO school.linear_gradebook_summaries (class_subject_id, student_id, academic_year_id, moment, accumulated_score, bonus_points, adjustment_points, final_cohort_value, mppe_literal, is_manual_override, updated_by, updated_at)
        VALUES (v_cs_id, v_student_id, v_ay_id, 1, rec.prom, 0.00, 0.00, rec.def_val, rec.lit, false, v_teacher_user_id, NOW())
        ON CONFLICT (class_subject_id, student_id, moment) DO UPDATE SET
          accumulated_score = EXCLUDED.accumulated_score, bonus_points = 0.00, adjustment_points = 0.00, final_cohort_value = EXCLUDED.final_cohort_value, mppe_literal = EXCLUDED.mppe_literal, is_manual_override = false, updated_by = EXCLUDED.updated_by, updated_at = NOW();
      END IF;
    END LOOP;
  END IF;

  -- --------------------------------------------------------------------------
  -- 4to Año · 4to_ano_comp (33 estudiantes)
  -- --------------------------------------------------------------------------
  SELECT cs.id INTO v_cs_id FROM school.class_subjects cs JOIN school.classes c ON c.id = cs.class_id JOIN school.subjects s ON s.id = cs.subject_id WHERE c.name = '4to Año Sección U' AND s.name ILIKE 'Computaci%' AND cs.is_deleted = false ORDER BY cs.id ASC LIMIT 1;
  IF v_cs_id IS NOT NULL THEN
    UPDATE school.evaluation_plan_items SET topic_competency = 'Evaluación 1 (Taller): Creación de documento digital', activity_name = 'Evaluación 1 (Taller): Creación de documento digital', weight_percent = 30.00, max_points = 6.00, evaluation_date = DATE '2026-10-20', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 1 AND is_deleted = false;
    SELECT id INTO v_plan_id_1 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 1 AND is_deleted = false LIMIT 1;
    IF v_plan_id_1 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 1, 'C1', 'Evaluación 1 (Taller): Creación de documento digital', 'Evaluación 1 (Taller): Creación de documento digital', 30.00, 6.00, DATE '2026-10-20', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_1; END IF;
    UPDATE school.evaluation_plan_items SET topic_competency = 'Evaluación 2 (Proyecto de Diseño en Canva)', activity_name = 'Evaluación 2 (Proyecto de Diseño en Canva)', weight_percent = 30.00, max_points = 6.00, evaluation_date = DATE '2026-11-12', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 2 AND is_deleted = false;
    SELECT id INTO v_plan_id_2 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 2 AND is_deleted = false LIMIT 1;
    IF v_plan_id_2 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 2, 'C2', 'Evaluación 2 (Proyecto de Diseño en Canva)', 'Evaluación 2 (Proyecto de Diseño en Canva)', 30.00, 6.00, DATE '2026-11-12', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_2; END IF;
    UPDATE school.evaluation_plan_items SET topic_competency = 'Evaluación 3: Exportar en Canva los archivos MP4, PDF y PPTX', activity_name = 'Evaluación 3: Exportar en Canva (MP4, PDF y PPTX)', weight_percent = 30.00, max_points = 6.00, evaluation_date = DATE '2026-11-26', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 3 AND is_deleted = false;
    SELECT id INTO v_plan_id_3 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 3 AND is_deleted = false LIMIT 1;
    IF v_plan_id_3 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 3, 'C3', 'Evaluación 3: Exportar en Canva los archivos MP4, PDF y PPTX', 'Evaluación 3: Exportar en Canva (MP4, PDF y PPTX)', 30.00, 6.00, DATE '2026-11-26', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_3; END IF;
    UPDATE school.evaluation_plan_items SET topic_competency = 'Rasgos Personales y Formativos (Ser y Convivir)', activity_name = 'Rasgos Personales y Formativos', weight_percent = 10.00, max_points = 2.00, evaluation_date = DATE '2026-12-02', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 4 AND is_deleted = false;
    SELECT id INTO v_plan_id_4 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 4 AND is_deleted = false LIMIT 1;
    IF v_plan_id_4 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 4, 'C4', 'Rasgos Personales y Formativos (Ser y Convivir)', 'Rasgos Personales y Formativos', 10.00, 2.00, DATE '2026-12-02', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_4; END IF;
    FOR rec IN
      SELECT * FROM (VALUES
      ('SL-2627-356', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-357', 19, 20, 20, 20, 19.70::numeric, '20', 'A'),
      ('SL-2627-358', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-359', 20, 20, 20, 1, 18.10::numeric, '18', 'B'),
      ('SL-2627-360', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-361', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-362', 19, 20, 20, 1, 17.80::numeric, '18', 'B'),
      ('SL-2627-363', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-364', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-365', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-366', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-367', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-368', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-369', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-370', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-371', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-372', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-373', 20, 20, 1, 1, 12.40::numeric, '12', 'D'),
      ('SL-2627-374', 19, 20, 20, 20, 19.70::numeric, '20', 'A'),
      ('SL-2627-375', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-376', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-377', 20, 20, 1, 1, 12.40::numeric, '12', 'D'),
      ('SL-2627-378', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-379', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-380', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-381', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-382', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-383', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-384', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-385', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-386', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-387', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-388', 20, 20, 20, 20, 20.00::numeric, '20', 'A')
      ) AS v(student_code, n1, n2, n3, n4, prom, def_val, lit)
    LOOP
      SELECT id INTO v_student_id FROM school.students WHERE student_id = rec.student_code AND is_deleted = false LIMIT 1;
      IF v_student_id IS NOT NULL THEN
        INSERT INTO school.linear_gradebook_entries (class_subject_id, student_id, academic_year_id, moment, plan_item_id, slot_index, raw_value, numeric_value, updated_by, updated_at) VALUES
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_1, 1, rec.n1::text, rec.n1::numeric, v_teacher_user_id, NOW()),
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_2, 2, rec.n2::text, rec.n2::numeric, v_teacher_user_id, NOW()),
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_3, 3, rec.n3::text, rec.n3::numeric, v_teacher_user_id, NOW()),
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_4, 4, rec.n4::text, rec.n4::numeric, v_teacher_user_id, NOW())
        ON CONFLICT (class_subject_id, student_id, moment, slot_index) DO UPDATE SET
          plan_item_id = EXCLUDED.plan_item_id, raw_value = EXCLUDED.raw_value, numeric_value = EXCLUDED.numeric_value, updated_by = EXCLUDED.updated_by, updated_at = NOW();
        INSERT INTO school.linear_gradebook_summaries (class_subject_id, student_id, academic_year_id, moment, accumulated_score, bonus_points, adjustment_points, final_cohort_value, mppe_literal, is_manual_override, updated_by, updated_at)
        VALUES (v_cs_id, v_student_id, v_ay_id, 1, rec.prom, 0.00, 0.00, rec.def_val, rec.lit, false, v_teacher_user_id, NOW())
        ON CONFLICT (class_subject_id, student_id, moment) DO UPDATE SET
          accumulated_score = EXCLUDED.accumulated_score, bonus_points = 0.00, adjustment_points = 0.00, final_cohort_value = EXCLUDED.final_cohort_value, mppe_literal = EXCLUDED.mppe_literal, is_manual_override = false, updated_by = EXCLUDED.updated_by, updated_at = NOW();
      END IF;
    END LOOP;
  END IF;

  -- --------------------------------------------------------------------------
  -- 5to Año · 5to_ano_comp (31 estudiantes)
  -- --------------------------------------------------------------------------
  SELECT cs.id INTO v_cs_id FROM school.class_subjects cs JOIN school.classes c ON c.id = cs.class_id JOIN school.subjects s ON s.id = cs.subject_id WHERE c.name = '5to Año Sección U' AND s.name ILIKE 'Computaci%' AND cs.is_deleted = false ORDER BY cs.id ASC LIMIT 1;
  IF v_cs_id IS NOT NULL THEN
    UPDATE school.evaluation_plan_items SET topic_competency = 'Evaluación 1: Creación de documento digital', activity_name = 'Evaluación 1: Creación de documento digital', weight_percent = 30.00, max_points = 6.00, evaluation_date = DATE '2026-10-21', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 1 AND is_deleted = false;
    SELECT id INTO v_plan_id_1 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 1 AND is_deleted = false LIMIT 1;
    IF v_plan_id_1 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 1, 'C1', 'Evaluación 1: Creación de documento digital', 'Evaluación 1: Creación de documento digital', 30.00, 6.00, DATE '2026-10-21', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_1; END IF;
    UPDATE school.evaluation_plan_items SET topic_competency = 'Evaluación 2: Elaboración y descarga de Infografía Digital en Canva', activity_name = 'Evaluación 2: Infografía Digital en Canva', weight_percent = 30.00, max_points = 6.00, evaluation_date = DATE '2026-11-11', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 2 AND is_deleted = false;
    SELECT id INTO v_plan_id_2 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 2 AND is_deleted = false LIMIT 1;
    IF v_plan_id_2 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 2, 'C2', 'Evaluación 2: Elaboración y descarga de Infografía Digital en Canva', 'Evaluación 2: Infografía Digital en Canva', 30.00, 6.00, DATE '2026-11-11', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_2; END IF;
    UPDATE school.evaluation_plan_items SET topic_competency = 'Evaluación 3: Exportar en Canva los archivos MP4, PDF y PPTX', activity_name = 'Evaluación 3: Exportar en Canva (MP4, PDF y PPTX)', weight_percent = 30.00, max_points = 6.00, evaluation_date = DATE '2026-11-25', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 3 AND is_deleted = false;
    SELECT id INTO v_plan_id_3 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 3 AND is_deleted = false LIMIT 1;
    IF v_plan_id_3 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 3, 'C3', 'Evaluación 3: Exportar en Canva los archivos MP4, PDF y PPTX', 'Evaluación 3: Exportar en Canva (MP4, PDF y PPTX)', 30.00, 6.00, DATE '2026-11-25', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_3; END IF;
    UPDATE school.evaluation_plan_items SET topic_competency = 'Rasgos Personales y Formativos (Ser y Convivir)', activity_name = 'Rasgos Personales y Formativos', weight_percent = 10.00, max_points = 2.00, evaluation_date = DATE '2026-12-02', eval_status = 'aplicada', is_active_in_calc = true, updated_at = NOW() WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 4 AND is_deleted = false;
    SELECT id INTO v_plan_id_4 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs_id AND moment = 1 AND slot_index = 4 AND is_deleted = false LIMIT 1;
    IF v_plan_id_4 IS NULL THEN INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, activity_name, weight_percent, max_points, evaluation_date, eval_status, is_active_in_calc, created_by) VALUES (v_cs_id, v_ay_id, 1, 4, 'C4', 'Rasgos Personales y Formativos (Ser y Convivir)', 'Rasgos Personales y Formativos', 10.00, 2.00, DATE '2026-12-02', 'aplicada', true, v_teacher_user_id) RETURNING id INTO v_plan_id_4; END IF;
    FOR rec IN
      SELECT * FROM (VALUES
      ('SL-2627-389', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-390', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-391', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-392', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-393', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-394', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-395', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-396', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-397', 18, 20, 20, 20, 19.40::numeric, '19', 'A'),
      ('SL-2627-398', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-399', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-400', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-401', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-402', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-403', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-404', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-405', 18, 20, 20, 20, 19.40::numeric, '19', 'A'),
      ('SL-2627-406', 18, 20, 20, 20, 19.40::numeric, '19', 'A'),
      ('SL-2627-407', 18, 20, 20, 20, 19.40::numeric, '19', 'A'),
      ('SL-2627-408', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-409', 20, 20, 20, 1, 18.10::numeric, '18', 'B'),
      ('SL-2627-410', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-411', 18, 20, 20, 1, 17.50::numeric, '18', 'B'),
      ('SL-2627-412', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-413', 18, 20, 20, 1, 17.50::numeric, '18', 'B'),
      ('SL-2627-414', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-415', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-416', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-417', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-418', 20, 20, 20, 20, 20.00::numeric, '20', 'A'),
      ('SL-2627-419', 20, 20, 20, 20, 20.00::numeric, '20', 'A')
      ) AS v(student_code, n1, n2, n3, n4, prom, def_val, lit)
    LOOP
      SELECT id INTO v_student_id FROM school.students WHERE student_id = rec.student_code AND is_deleted = false LIMIT 1;
      IF v_student_id IS NOT NULL THEN
        INSERT INTO school.linear_gradebook_entries (class_subject_id, student_id, academic_year_id, moment, plan_item_id, slot_index, raw_value, numeric_value, updated_by, updated_at) VALUES
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_1, 1, rec.n1::text, rec.n1::numeric, v_teacher_user_id, NOW()),
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_2, 2, rec.n2::text, rec.n2::numeric, v_teacher_user_id, NOW()),
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_3, 3, rec.n3::text, rec.n3::numeric, v_teacher_user_id, NOW()),
          (v_cs_id, v_student_id, v_ay_id, 1, v_plan_id_4, 4, rec.n4::text, rec.n4::numeric, v_teacher_user_id, NOW())
        ON CONFLICT (class_subject_id, student_id, moment, slot_index) DO UPDATE SET
          plan_item_id = EXCLUDED.plan_item_id, raw_value = EXCLUDED.raw_value, numeric_value = EXCLUDED.numeric_value, updated_by = EXCLUDED.updated_by, updated_at = NOW();
        INSERT INTO school.linear_gradebook_summaries (class_subject_id, student_id, academic_year_id, moment, accumulated_score, bonus_points, adjustment_points, final_cohort_value, mppe_literal, is_manual_override, updated_by, updated_at)
        VALUES (v_cs_id, v_student_id, v_ay_id, 1, rec.prom, 0.00, 0.00, rec.def_val, rec.lit, false, v_teacher_user_id, NOW())
        ON CONFLICT (class_subject_id, student_id, moment) DO UPDATE SET
          accumulated_score = EXCLUDED.accumulated_score, bonus_points = 0.00, adjustment_points = 0.00, final_cohort_value = EXCLUDED.final_cohort_value, mppe_literal = EXCLUDED.mppe_literal, is_manual_override = false, updated_by = EXCLUDED.updated_by, updated_at = NOW();
      END IF;
    END LOOP;
  END IF;

END $$;
