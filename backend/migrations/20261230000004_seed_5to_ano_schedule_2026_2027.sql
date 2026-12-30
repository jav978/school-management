-- Migration: Exact 5to Año Sección U Schedule (2026-2027) from official photo
-- Profesor Orientador / Guía: Jorge Hernández (40h académicas + 2h Ed. Fe = 42h totales)
-- Amplify-safe: NO BEGIN/COMMIT, natural keys, fully idempotent.

DO $$
DECLARE
  v_class_id INTEGER;
  v_jh_id INTEGER;
  v_subj_biologia INTEGER;
  v_subj_fisica INTEGER;
  v_subj_matematica INTEGER;
  v_subj_ghc INTEGER;
  v_subj_quimica INTEGER;
  v_subj_soberania INTEGER;
  v_subj_edfisica INTEGER;
  v_subj_comp INTEGER;
  v_subj_ingles INTEGER;
  v_subj_orientacion INTEGER;
  v_subj_castellano INTEGER;
  v_subj_cstierra INTEGER;
  v_subj_edfe INTEGER;
  v_comp_teacher_id INTEGER;
BEGIN
  SELECT id INTO v_class_id FROM school.classes WHERE name = '5to Año Sección U' AND is_deleted = false LIMIT 1;
  IF v_class_id IS NULL THEN
    RETURN;
  END IF;

  -- Link Jorge Hernández as homeroom_teacher_id if his teacher profile exists
  SELECT id INTO v_jh_id
  FROM school.teachers
  WHERE is_deleted = false
    AND LOWER(first_name) LIKE '%jorge%'
    AND LOWER(last_name) LIKE '%hern%'
  LIMIT 1;

  IF v_jh_id IS NOT NULL THEN
    UPDATE school.classes SET homeroom_teacher_id = v_jh_id, updated_at = NOW() WHERE id = v_class_id;
  END IF;

  -- Resolve Prof. José Vásquez for Computación blocks if present
  SELECT id INTO v_comp_teacher_id
  FROM school.teachers
  WHERE is_deleted = false
    AND (LOWER(COALESCE(email_personal, '')) = 'jvasquez978@gmail.com' OR (LOWER(first_name) LIKE '%jose%' AND LOWER(last_name) LIKE '%vasq%'))
  ORDER BY id LIMIT 1;

  -- Resolve 5to Año subject IDs by natural names
  SELECT id INTO v_subj_biologia FROM school.subjects WHERE name = 'Biología III' LIMIT 1;
  SELECT id INTO v_subj_fisica FROM school.subjects WHERE name = 'Física III' LIMIT 1;
  SELECT id INTO v_subj_matematica FROM school.subjects WHERE name = 'Matemáticas V' LIMIT 1;
  SELECT id INTO v_subj_ghc FROM school.subjects WHERE name = 'Geografía, Historia y Ciudadanía V' LIMIT 1;
  SELECT id INTO v_subj_quimica FROM school.subjects WHERE name = 'Química III' LIMIT 1;
  SELECT id INTO v_subj_soberania FROM school.subjects WHERE name = 'Formación para la Soberanía Nacional II' LIMIT 1;
  SELECT id INTO v_subj_edfisica FROM school.subjects WHERE name = 'Educación Física V' LIMIT 1;
  SELECT id INTO v_subj_comp FROM school.subjects WHERE name = 'Computación e Innovación Tecnológica V' LIMIT 1;
  SELECT id INTO v_subj_ingles FROM school.subjects WHERE name = 'Inglés V' LIMIT 1;
  SELECT id INTO v_subj_orientacion FROM school.subjects WHERE name = 'Orientación y Convivencia V' LIMIT 1;
  SELECT id INTO v_subj_castellano FROM school.subjects WHERE name = 'Castellano V' LIMIT 1;
  SELECT id INTO v_subj_cstierra FROM school.subjects WHERE name = 'Ciencias de la Tierra' LIMIT 1;
  SELECT id INTO v_subj_edfe FROM school.subjects WHERE name = 'Educación de la Fe y Metodología de Proyecto V' LIMIT 1;

  -- Replace existing 5to Año Sección U 2026-2027 class blocks cleanly
  DELETE FROM school.schedules
  WHERE class_id = v_class_id
    AND academic_year = '2026-2027'
    AND (is_deleted = false OR is_deleted = true);

  -- Helper inserts (40 academic + 2 Ed. Fe = 42 total 45-min blocks)
  INSERT INTO school.schedules (
    institution_id, class_id, subject_id, teacher_id, day_of_week,
    start_time, end_time, block_type, display_label, education_level,
    grade, section, group_code, academic_year, is_active, is_deleted
  ) VALUES
    -- LUNES (8 blocks)
    (1, v_class_id, v_subj_biologia,   NULL,              'Lunes',     '08:45', '09:30', 'class', 'BIOLOGÍA',               'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_biologia,   NULL,              'Lunes',     '09:30', '10:15', 'class', 'BIOLOGÍA',               'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_fisica,     NULL,              'Lunes',     '10:15', '11:00', 'class', 'FÍSICA',                 'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_fisica,     NULL,              'Lunes',     '11:10', '11:55', 'class', 'FÍSICA',                 'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_matematica, NULL,              'Lunes',     '11:55', '12:40', 'class', 'MATEMÁTICA',             'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_matematica, NULL,              'Lunes',     '12:40', '13:25', 'class', 'MATEMÁTICA',             'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_ghc,        NULL,              'Lunes',     '13:45', '14:30', 'class', 'GHC',                    'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_ghc,        NULL,              'Lunes',     '14:30', '15:15', 'class', 'GHC',                    'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),

    -- MARTES (8 blocks)
    (1, v_class_id, v_subj_fisica,     NULL,              'Martes',    '08:45', '09:30', 'class', 'FÍSICA',                 'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_fisica,     NULL,              'Martes',    '09:30', '10:15', 'class', 'FÍSICA',                 'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_quimica,    NULL,              'Martes',    '10:15', '11:00', 'class', 'QUÍMICA',                'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_quimica,    NULL,              'Martes',    '11:10', '11:55', 'class', 'QUÍMICA',                'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_biologia,   NULL,              'Martes',    '11:55', '12:40', 'class', 'BIOLOGÍA',               'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_biologia,   NULL,              'Martes',    '12:40', '13:25', 'class', 'BIOLOGÍA',               'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_soberania,  NULL,              'Martes',    '13:45', '14:30', 'class', 'SOBERANÍA',              'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_soberania,  NULL,              'Martes',    '14:30', '15:15', 'class', 'SOBERANÍA',              'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),

    -- MIÉRCOLES (6 blocks: Ed. Física / Computación rotativo G1-G2 + Química 2*)
    (1, v_class_id, v_subj_comp,       v_comp_teacher_id, 'Miércoles', '07:00', '07:45', 'class', 'Ed. Física / Computación G1', 'media_general', '5to Año', 'U', 'G1', '2026-2027', true, false),
    (1, v_class_id, v_subj_comp,       v_comp_teacher_id, 'Miércoles', '07:45', '08:30', 'class', 'Ed. Física / Computación G1', 'media_general', '5to Año', 'U', 'G1', '2026-2027', true, false),
    (1, v_class_id, v_subj_edfisica,   NULL,              'Miércoles', '08:45', '09:30', 'class', 'Ed. Física / Computación G2', 'media_general', '5to Año', 'U', 'G2', '2026-2027', true, false),
    (1, v_class_id, v_subj_edfisica,   NULL,              'Miércoles', '09:30', '10:15', 'class', 'Ed. Física / Computación G2', 'media_general', '5to Año', 'U', 'G2', '2026-2027', true, false),
    (1, v_class_id, v_subj_quimica,    NULL,              'Miércoles', '10:15', '11:00', 'class', 'QUÍMICA *',              'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_quimica,    NULL,              'Miércoles', '11:10', '11:55', 'class', 'QUÍMICA *',              'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),

    -- JUEVES (6 blocks)
    (1, v_class_id, v_subj_ingles,     NULL,              'Jueves',    '08:45', '09:30', 'class', 'INGLÉS',                 'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_ingles,     NULL,              'Jueves',    '09:30', '10:15', 'class', 'INGLÉS',                 'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_orientacion,NULL,              'Jueves',    '10:15', '11:00', 'class', 'ORIENTACIÓN',            'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_orientacion,NULL,              'Jueves',    '11:10', '11:55', 'class', 'ORIENTACIÓN',            'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_ingles,     NULL,              'Jueves',    '11:55', '12:40', 'class', 'INGLÉS',                 'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_castellano, NULL,              'Jueves',    '12:40', '13:25', 'class', 'CASTELLANO',             'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),

    -- VIERNES (10 blocks: 8 académicas + 2 Ed. Fe)
    (1, v_class_id, v_subj_ghc,        NULL,              'Viernes',   '07:00', '07:45', 'class', 'GHC',                    'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_ghc,        NULL,              'Viernes',   '07:45', '08:30', 'class', 'GHC',                    'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_castellano, NULL,              'Viernes',   '08:45', '09:30', 'class', 'CASTELLANO',             'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_castellano, NULL,              'Viernes',   '09:30', '10:15', 'class', 'CASTELLANO',             'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_cstierra,   NULL,              'Viernes',   '10:15', '11:00', 'class', 'CS. TIERRA',             'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_cstierra,   NULL,              'Viernes',   '11:10', '11:55', 'class', 'CS. TIERRA',             'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_edfe,       NULL,              'Viernes',   '11:55', '12:40', 'class', 'ED. FE',                 'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_edfe,       NULL,              'Viernes',   '12:40', '13:25', 'class', 'ED. FE',                 'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_matematica, NULL,              'Viernes',   '13:45', '14:30', 'class', 'MATEMÁTICA',             'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false),
    (1, v_class_id, v_subj_matematica, NULL,              'Viernes',   '14:30', '15:15', 'class', 'MATEMÁTICA',             'media_general', '5to Año', 'U', 'ALL', '2026-2027', true, false);
END $$;
