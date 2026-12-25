-- Amplify Gen 3 Migration: Dual MPPE Grading (1-20 Quantitative + C/P/I Qualitative + A-E Literal) & Teacher Scoping
SET search_path TO school, public, extensions;

-- 1. Extend school.grades with education_level & grading_mode
ALTER TABLE school.grades
  ADD COLUMN IF NOT EXISTS education_level VARCHAR(20) NOT NULL DEFAULT 'media_general',
  ADD COLUMN IF NOT EXISTS grading_mode VARCHAR(20) NOT NULL DEFAULT 'quantitative';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_grades_education_level') THEN
    ALTER TABLE school.grades
      ADD CONSTRAINT chk_grades_education_level
      CHECK (education_level IN ('inicial', 'primaria', 'media_general'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_grades_grading_mode') THEN
    ALTER TABLE school.grades
      ADD CONSTRAINT chk_grades_grading_mode
      CHECK (grading_mode IN ('qualitative', 'quantitative'));
  END IF;
END $$;

-- Classify existing grades accurately
UPDATE school.grades
SET education_level = 'media_general', grading_mode = 'quantitative'
WHERE name ILIKE '%Año%';

UPDATE school.grades
SET education_level = 'primaria', grading_mode = 'qualitative'
WHERE name ILIKE '%Grado%';

UPDATE school.grades
SET education_level = 'inicial', grading_mode = 'qualitative'
WHERE name ILIKE '%Inicial%' OR name ILIKE '%Preescolar%';

-- 2. Extend school.grade_scales for Dual MPPE scales (quantitative_20, qualitative_cpi, literal_mppe)
ALTER TABLE school.grade_scales
  ADD COLUMN IF NOT EXISTS scale_type VARCHAR(30) NOT NULL DEFAULT 'quantitative_20',
  ADD COLUMN IF NOT EXISTS code VARCHAR(10);

UPDATE school.grade_scales
SET code = TRIM(grade_letter)
WHERE code IS NULL AND grade_letter IS NOT NULL;

-- 3. Extend evaluation & grading tables with dual qualitative/quantitative fields
ALTER TABLE school.exam_results
  ADD COLUMN IF NOT EXISTS grading_mode VARCHAR(20) NOT NULL DEFAULT 'quantitative',
  ADD COLUMN IF NOT EXISTS qualitative_code VARCHAR(5),
  ADD COLUMN IF NOT EXISTS mppe_literal VARCHAR(5),
  ADD COLUMN IF NOT EXISTS pedagogical_observation TEXT,
  ADD COLUMN IF NOT EXISTS weight_percent NUMERIC(5,2) DEFAULT 0;

ALTER TABLE school.assignment_submissions
  ADD COLUMN IF NOT EXISTS grading_mode VARCHAR(20) NOT NULL DEFAULT 'quantitative',
  ADD COLUMN IF NOT EXISTS qualitative_code VARCHAR(5),
  ADD COLUMN IF NOT EXISTS mppe_literal VARCHAR(5),
  ADD COLUMN IF NOT EXISTS pedagogical_observation TEXT;

ALTER TABLE school.report_card_subjects
  ADD COLUMN IF NOT EXISTS grading_mode VARCHAR(20) NOT NULL DEFAULT 'quantitative',
  ADD COLUMN IF NOT EXISTS qualitative_code VARCHAR(5),
  ADD COLUMN IF NOT EXISTS mppe_literal VARCHAR(5),
  ADD COLUMN IF NOT EXISTS pedagogical_observation TEXT;

ALTER TABLE school.academic_plannings
  ADD COLUMN IF NOT EXISTS class_subject_id INTEGER REFERENCES school.class_subjects(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS grading_mode VARCHAR(20) NOT NULL DEFAULT 'quantitative',
  ADD COLUMN IF NOT EXISTS education_level VARCHAR(20) NOT NULL DEFAULT 'media_general';

-- 4. Seed Inicial & Primaria grades, Dual MPPE scales, and realistic test assignments for Jose Antonio Vasquez
DO $$
DECLARE
  v_inst_id INTEGER;
  v_year_id INTEGER;
  v_term_id INTEGER;
  v_grade4_id INTEGER;
  v_class4_id INTEGER;
  v_class1_id INTEGER;
  v_teacher_id INTEGER;
  v_subj_mat_id INTEGER;
  v_subj_len_id INTEGER;
BEGIN
  SELECT id INTO v_inst_id FROM school.institutions WHERE is_deleted = false ORDER BY id LIMIT 1;
  IF v_inst_id IS NULL THEN
    RETURN;
  END IF;

  -- Seed Inicial & Primaria grades (idempotent by name)
  IF NOT EXISTS (SELECT 1 FROM school.grades WHERE institution_id = v_inst_id AND name = 'Educación Inicial' AND is_deleted = false) THEN
    INSERT INTO school.grades (institution_id, name, order_num, description, education_level, grading_mode, is_active)
    VALUES (v_inst_id, 'Educación Inicial', 0, 'Nivel de Educación Inicial (Preescolar)', 'inicial', 'qualitative', true);
  END IF;

  FOR i IN 1..6 LOOP
    DECLARE
      v_gname TEXT;
    BEGIN
      v_gname := CASE i
        WHEN 1 THEN '1er Grado'
        WHEN 2 THEN '2do Grado'
        WHEN 3 THEN '3er Grado'
        WHEN 4 THEN '4to Grado'
        WHEN 5 THEN '5to Grado'
        WHEN 6 THEN '6to Grado'
      END;
      IF NOT EXISTS (SELECT 1 FROM school.grades WHERE institution_id = v_inst_id AND name = v_gname AND is_deleted = false) THEN
        INSERT INTO school.grades (institution_id, name, order_num, description, education_level, grading_mode, is_active)
        VALUES (v_inst_id, v_gname, i, v_gname || ' de Educación Primaria (Evaluación Cualitativa C / P / I)', 'primaria', 'qualitative', true);
      END IF;
    END;
  END LOOP;

  -- Seed Qualitative C / P / I indicators in school.grade_scales
  IF NOT EXISTS (SELECT 1 FROM school.grade_scales WHERE institution_id = v_inst_id AND scale_type = 'qualitative_cpi' AND code = 'C') THEN
    INSERT INTO school.grade_scales (institution_id, name, min_percent, max_percent, grade_letter, grade_point, description, color_hex, scale_type, code)
    VALUES
      (v_inst_id, 'Consolidado (C)', 80.00, 100.00, 'C', 3.0, 'El estudiante domina y aplica el indicador esperado de manera autónoma.', '#1E3A8A', 'qualitative_cpi', 'C'),
      (v_inst_id, 'En Proceso (P)', 50.00, 79.99, 'P', 2.0, 'El estudiante avanza progresivamente en la adquisición del indicador con orientación.', '#475569', 'qualitative_cpi', 'P'),
      (v_inst_id, 'Iniciado (I)', 0.00, 49.99, 'I', 1.0, 'El estudiante inicia el acercamiento al indicador y requiere refuerzo pedagógico.', '#94A3B8', 'qualitative_cpi', 'I');
  END IF;

  -- Seed Official MPPE Primaria Closing Literals (A - E)
  IF NOT EXISTS (SELECT 1 FROM school.grade_scales WHERE institution_id = v_inst_id AND scale_type = 'literal_mppe' AND code = 'A') THEN
    INSERT INTO school.grade_scales (institution_id, name, min_percent, max_percent, grade_letter, grade_point, description, color_hex, scale_type, code)
    VALUES
      (v_inst_id, 'Literal A · Superó expectativas', 90.00, 100.00, 'A', 5.0, 'Alcanzó todas las competencias y en algunos casos superó las expectativas del grado.', '#0F1E46', 'literal_mppe', 'A'),
      (v_inst_id, 'Literal B · Alcanzó competencias', 75.00, 89.99, 'B', 4.0, 'Alcanzó todas las competencias previstas para el grado.', '#1E3A8A', 'literal_mppe', 'B'),
      (v_inst_id, 'Literal C · Alcanzó con apoyo', 60.00, 74.99, 'C', 3.0, 'Alcanzó la mayoría de las competencias previstas para el grado.', '#334155', 'literal_mppe', 'C'),
      (v_inst_id, 'Literal D · En proceso de alcance', 40.00, 59.99, 'D', 2.0, 'Alcanzó algunas competencias pero requiere proceso de nivelación.', '#64748B', 'literal_mppe', 'D'),
      (v_inst_id, 'Literal E · Requiere refuerzo integral', 0.00, 39.99, 'E', 1.0, 'No logró adquirir las competencias mínimas requeridas para ser promovido.', '#94A3B8', 'literal_mppe', 'E');
  END IF;

  -- Ensure 1-20 quantitative scale has E (01-09) properly represented
  IF NOT EXISTS (SELECT 1 FROM school.grade_scales WHERE institution_id = v_inst_id AND scale_type = 'quantitative_20' AND code = 'E') THEN
    INSERT INTO school.grade_scales (institution_id, name, min_percent, max_percent, grade_letter, grade_point, description, color_hex, scale_type, code)
    VALUES (v_inst_id, 'Aplazado (E)', 0.00, 49.99, 'E', 0.0, '01-09 Puntos / Requiere revisión', '#64748B', 'quantitative_20', 'E');
  END IF;

  -- Seed a Primaria section (4to Grado Sección A) and assign Jose Antonio Vasquez to BOTH Media General (1-20) and Primaria (C/P/I)
  SELECT id INTO v_year_id FROM school.academic_years WHERE is_deleted = false AND is_current = true ORDER BY id LIMIT 1;
  SELECT id INTO v_term_id FROM school.terms WHERE is_deleted = false AND is_current = true ORDER BY id LIMIT 1;
  SELECT id INTO v_grade4_id FROM school.grades WHERE institution_id = v_inst_id AND name = '4to Grado' AND is_deleted = false LIMIT 1;
  SELECT id INTO v_teacher_id FROM school.teachers WHERE is_deleted = false AND LOWER(email_personal) = 'jvasquez978@gmail.com' LIMIT 1;

  IF v_year_id IS NOT NULL AND v_grade4_id IS NOT NULL THEN
    SELECT id INTO v_class4_id FROM school.classes
    WHERE institution_id = v_inst_id AND grade_id = v_grade4_id AND section = 'A' AND is_deleted = false LIMIT 1;

    IF v_class4_id IS NULL THEN
      INSERT INTO school.classes (institution_id, academic_year_id, grade_id, name, section, homeroom_teacher_id, capacity, description, is_active)
      VALUES (v_inst_id, v_year_id, v_grade4_id, '4to Grado Sección A', 'A', v_teacher_id, 30, 'Educación Primaria · Evaluación Cualitativa C / P / I', true)
      RETURNING id INTO v_class4_id;
    END IF;

    -- Assign unassigned student Santiago José Vásquez Madrid (if unassigned) to 4to Grado Sección A so Primaria has real student data
    UPDATE school.students
    SET current_grade_id = v_grade4_id, current_class_id = v_class4_id
    WHERE is_deleted = false AND current_class_id IS NULL AND id = 18;
  END IF;

  -- Link Jose Antonio Vasquez (jvasquez978@gmail.com) to 1 Media General subject (1-20) + 1 Primaria subject (C/P/I)
  IF v_teacher_id IS NOT NULL AND v_term_id IS NOT NULL THEN
    SELECT id INTO v_class1_id FROM school.classes WHERE is_deleted = false AND name ILIKE '1er Año%' ORDER BY id LIMIT 1;
    SELECT id INTO v_subj_mat_id FROM school.subjects WHERE is_deleted = false AND (code = 'MAT-1' OR name ILIKE 'Matemát%') ORDER BY id LIMIT 1;
    SELECT id INTO v_subj_len_id FROM school.subjects WHERE is_deleted = false AND (code = 'CAS-1' OR name ILIKE 'Castellano%' OR name ILIKE 'Lenguaje%') ORDER BY id LIMIT 1;

    IF v_class1_id IS NOT NULL AND v_subj_mat_id IS NOT NULL THEN
      IF NOT EXISTS (SELECT 1 FROM school.class_subjects WHERE class_id = v_class1_id AND subject_id = v_subj_mat_id AND teacher_id = v_teacher_id AND is_deleted = false) THEN
        INSERT INTO school.class_subjects (class_id, subject_id, teacher_id, term_id, hours_week, is_active)
        VALUES (v_class1_id, v_subj_mat_id, v_teacher_id, v_term_id, 5, true);
      END IF;
    END IF;

    IF v_class4_id IS NOT NULL AND v_subj_len_id IS NOT NULL THEN
      IF NOT EXISTS (SELECT 1 FROM school.class_subjects WHERE class_id = v_class4_id AND subject_id = v_subj_len_id AND teacher_id = v_teacher_id AND is_deleted = false) THEN
        INSERT INTO school.class_subjects (class_id, subject_id, teacher_id, term_id, hours_week, is_active)
        VALUES (v_class4_id, v_subj_len_id, v_teacher_id, v_term_id, 6, true);
      END IF;
    END IF;
  END IF;
END $$;
