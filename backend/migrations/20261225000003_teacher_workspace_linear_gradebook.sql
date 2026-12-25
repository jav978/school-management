-- ============================================================================
-- Migration: 20261225000003_teacher_workspace_linear_gradebook.sql
-- Purpose:
--   1. Update official U.E. Colegio Santa Luisa DEA (S0098D0101) & RIF (J-31562801-5)
--   2. Evaluation Plan Items by Moment (1er/2do/3er Momento, C1..C10 + Ptos/%)
--   3. Linear Gradebook Matrix (C1..C10 entries + Acum/+P Acum/->P/Final Cohorte)
--   4. Classroom & Student Incidents extension on school.disciplinary_incidents
--   5. Student Distinctions (Estudiantes Sobresalientes / Cuadro de Honor)
--   6. Persistent Academic Attachments (Instruments, Specialist Boletas, Rubrics)
--   7. Specialist Report Cards (Preescolar - 6to Grado, Hybrid file + competencies)
--   8. Video Exams & Video Exam Submissions (Async + Optional Live Room)
--   9. Contextual Help Videos Library (help_videos)
-- ============================================================================

-- 1. Official institution metadata
UPDATE school.institutions
SET
  tax_id = 'J-31562801-5',
  accreditation_no = 'S0098D0101',
  updated_at = NOW()
WHERE id = 1;

-- 2. Persistent Academic Attachments (stored safely in Postgres for serverless Amplify)
CREATE TABLE IF NOT EXISTS school.academic_attachments (
  id SERIAL PRIMARY KEY,
  entity_type VARCHAR(50) NOT NULL, -- evaluation_instrument | specialist_boleta | video_exam_rubric | video_submission
  entity_id INTEGER,
  file_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(120) NOT NULL,
  file_size INTEGER NOT NULL DEFAULT 0,
  content_base64 TEXT,
  external_url TEXT,
  uploaded_by INTEGER REFERENCES school.users(id) ON DELETE SET NULL,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_academic_attachments_entity
  ON school.academic_attachments (entity_type, entity_id) WHERE is_deleted = FALSE;

-- 3. Evaluation Plan Items (Temas / Competencias C1..C10 por Momento)
CREATE TABLE IF NOT EXISTS school.evaluation_plan_items (
  id SERIAL PRIMARY KEY,
  class_subject_id INTEGER NOT NULL REFERENCES school.class_subjects(id) ON DELETE CASCADE,
  academic_year_id INTEGER REFERENCES school.academic_years(id) ON DELETE SET NULL,
  moment SMALLINT NOT NULL DEFAULT 1 CHECK (moment IN (1, 2, 3)),
  slot_index SMALLINT NOT NULL DEFAULT 1 CHECK (slot_index BETWEEN 1 AND 10),
  item_code VARCHAR(20),
  topic_competency TEXT NOT NULL,
  short_label VARCHAR(80),
  activity_name TEXT,
  max_points NUMERIC(5,2) NOT NULL DEFAULT 0,
  weight_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  evaluation_date DATE,
  is_active_in_calc BOOLEAN NOT NULL DEFAULT TRUE,
  instrument_attachment_id INTEGER REFERENCES school.academic_attachments(id) ON DELETE SET NULL,
  created_by INTEGER REFERENCES school.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_eval_plan_items_cs_moment
  ON school.evaluation_plan_items (class_subject_id, moment, slot_index) WHERE is_deleted = FALSE;

-- 4. Linear Gradebook Entries (C1..C10 cells per student & moment)
CREATE TABLE IF NOT EXISTS school.linear_gradebook_entries (
  id SERIAL PRIMARY KEY,
  class_subject_id INTEGER NOT NULL REFERENCES school.class_subjects(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES school.students(id) ON DELETE CASCADE,
  academic_year_id INTEGER REFERENCES school.academic_years(id) ON DELETE SET NULL,
  moment SMALLINT NOT NULL DEFAULT 1 CHECK (moment IN (1, 2, 3)),
  plan_item_id INTEGER REFERENCES school.evaluation_plan_items(id) ON DELETE SET NULL,
  slot_index SMALLINT NOT NULL CHECK (slot_index BETWEEN 1 AND 10),
  raw_value VARCHAR(20), -- C, P, I, NE, NA, NP or numeric string e.g. '18.5'
  numeric_value NUMERIC(5,2),
  updated_by INTEGER REFERENCES school.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (class_subject_id, student_id, moment, slot_index)
);

CREATE INDEX IF NOT EXISTS idx_linear_entries_cs_moment
  ON school.linear_gradebook_entries (class_subject_id, moment);

-- 5. Linear Gradebook Summaries (Acum, +P Acum, ->P, Final Cohorte, MPPE Literal)
CREATE TABLE IF NOT EXISTS school.linear_gradebook_summaries (
  id SERIAL PRIMARY KEY,
  class_subject_id INTEGER NOT NULL REFERENCES school.class_subjects(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES school.students(id) ON DELETE CASCADE,
  academic_year_id INTEGER REFERENCES school.academic_years(id) ON DELETE SET NULL,
  moment SMALLINT NOT NULL DEFAULT 1 CHECK (moment IN (1, 2, 3)),
  accumulated_score NUMERIC(5,2),
  bonus_points NUMERIC(5,2) NOT NULL DEFAULT 0,       -- +P Acum
  adjustment_points NUMERIC(5,2) NOT NULL DEFAULT 0,  -- ->P
  final_cohort_value VARCHAR(20),                      -- Final Cohorte (e.g. '19' or 'A')
  mppe_literal VARCHAR(5),                             -- A, B, C, D, E
  is_manual_override BOOLEAN NOT NULL DEFAULT FALSE,
  pedagogical_observation TEXT,
  updated_by INTEGER REFERENCES school.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (class_subject_id, student_id, moment)
);

CREATE INDEX IF NOT EXISTS idx_linear_summaries_cs_moment
  ON school.linear_gradebook_summaries (class_subject_id, moment);

-- 6. Extend disciplinary_incidents to support classroom-level incidents
ALTER TABLE school.disciplinary_incidents
  ADD COLUMN IF NOT EXISTS scope VARCHAR(20) NOT NULL DEFAULT 'student',
  ADD COLUMN IF NOT EXISTS class_id INTEGER REFERENCES school.classes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS class_subject_id INTEGER REFERENCES school.class_subjects(id) ON DELETE SET NULL;

ALTER TABLE school.disciplinary_incidents
  ALTER COLUMN student_id DROP NOT NULL;

-- 7. Student Distinctions (Estudiantes Sobresalientes / Cuadro de Honor)
CREATE TABLE IF NOT EXISTS school.student_distinctions (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES school.students(id) ON DELETE CASCADE,
  class_id INTEGER REFERENCES school.classes(id) ON DELETE SET NULL,
  class_subject_id INTEGER REFERENCES school.class_subjects(id) ON DELETE SET NULL,
  academic_year_id INTEGER REFERENCES school.academic_years(id) ON DELETE SET NULL,
  moment SMALLINT NOT NULL DEFAULT 1 CHECK (moment IN (1, 2, 3)),
  category VARCHAR(40) NOT NULL DEFAULT 'excelencia_academica',
  title VARCHAR(180) NOT NULL,
  reason TEXT,
  awarded_by INTEGER REFERENCES school.users(id) ON DELETE SET NULL,
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_student_distinctions_moment
  ON school.student_distinctions (moment, class_subject_id) WHERE is_deleted = FALSE;

-- 8. Specialist Report Cards (Boletas de Especialistas: Preescolar a 6to Grado)
CREATE TABLE IF NOT EXISTS school.specialist_report_cards (
  id SERIAL PRIMARY KEY,
  class_subject_id INTEGER REFERENCES school.class_subjects(id) ON DELETE SET NULL,
  class_id INTEGER REFERENCES school.classes(id) ON DELETE SET NULL,
  student_id INTEGER REFERENCES school.students(id) ON DELETE CASCADE,
  teacher_id INTEGER REFERENCES school.teachers(id) ON DELETE SET NULL,
  academic_year_id INTEGER REFERENCES school.academic_years(id) ON DELETE SET NULL,
  moment SMALLINT NOT NULL DEFAULT 1 CHECK (moment IN (1, 2, 3)),
  specialist_area VARCHAR(120) NOT NULL,
  mode VARCHAR(40) NOT NULL DEFAULT 'hybrid', -- file_upload | generated_from_competencies | hybrid
  attachment_id INTEGER REFERENCES school.academic_attachments(id) ON DELETE SET NULL,
  competencies_snapshot JSONB DEFAULT '[]'::jsonb,
  final_literal VARCHAR(10),
  observations TEXT,
  status VARCHAR(25) NOT NULL DEFAULT 'borrador',
  created_by INTEGER REFERENCES school.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_specialist_boletas_scope
  ON school.specialist_report_cards (class_id, moment, specialist_area) WHERE is_deleted = FALSE;

-- 9. Video Exams & Submissions
CREATE TABLE IF NOT EXISTS school.video_exams (
  id SERIAL PRIMARY KEY,
  class_subject_id INTEGER NOT NULL REFERENCES school.class_subjects(id) ON DELETE CASCADE,
  plan_item_id INTEGER REFERENCES school.evaluation_plan_items(id) ON DELETE SET NULL,
  academic_year_id INTEGER REFERENCES school.academic_years(id) ON DELETE SET NULL,
  moment SMALLINT NOT NULL DEFAULT 1 CHECK (moment IN (1, 2, 3)),
  title VARCHAR(200) NOT NULL,
  instructions TEXT,
  prompt_video_url TEXT,
  live_meeting_url TEXT,
  max_duration_seconds INTEGER NOT NULL DEFAULT 300,
  due_date TIMESTAMPTZ,
  max_points NUMERIC(5,2) NOT NULL DEFAULT 20,
  grading_mode VARCHAR(20) NOT NULL DEFAULT 'quantitative',
  status VARCHAR(25) NOT NULL DEFAULT 'publicado',
  created_by INTEGER REFERENCES school.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS school.video_exam_submissions (
  id SERIAL PRIMARY KEY,
  video_exam_id INTEGER NOT NULL REFERENCES school.video_exams(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES school.students(id) ON DELETE CASCADE,
  video_url TEXT,
  attachment_id INTEGER REFERENCES school.academic_attachments(id) ON DELETE SET NULL,
  student_notes TEXT,
  score NUMERIC(5,2),
  qualitative_code VARCHAR(10),
  teacher_feedback TEXT,
  status VARCHAR(25) NOT NULL DEFAULT 'entregado',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  graded_at TIMESTAMPTZ,
  graded_by INTEGER REFERENCES school.users(id) ON DELETE SET NULL,
  UNIQUE (video_exam_id, student_id)
);

-- 10. Help Videos Library (Videos Explicativos Contextuales)
CREATE TABLE IF NOT EXISTS school.help_videos (
  id SERIAL PRIMARY KEY,
  module_key VARCHAR(60) NOT NULL,
  target_roles TEXT[] NOT NULL DEFAULT ARRAY['admin','teacher','parent','student'],
  title VARCHAR(200) NOT NULL,
  description TEXT,
  video_url TEXT NOT NULL DEFAULT '',
  duration_label VARCHAR(20) DEFAULT '3 min',
  steps_summary JSONB DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by INTEGER REFERENCES school.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_help_videos_module
  ON school.help_videos (module_key) WHERE is_active = TRUE;

-- 11. Seed initial realistic Evaluation Plan Items (idempotent) for teacher_id=14's 2 sections
DO $$
DECLARE
  v_year_id INTEGER;
BEGIN
  SELECT id INTO v_year_id FROM school.academic_years ORDER BY is_current DESC, id ASC LIMIT 1;

  -- Media General (class_subject_id = 2, 1er Año): 4 items summing 20 Pts / 100%
  IF EXISTS (SELECT 1 FROM school.class_subjects WHERE id = 2)
     AND NOT EXISTS (SELECT 1 FROM school.evaluation_plan_items WHERE class_subject_id = 2 AND moment = 1 AND is_deleted = FALSE) THEN
    INSERT INTO school.evaluation_plan_items
      (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date)
    VALUES
      (2, v_year_id, 1, 1, '968531', 'Operaciones con números enteros, propiedades y resolución de problemas cotidianos', 'Números Enteros', 'Taller 1: Guía práctica de ejercicios resueltos', 6, 30, '2026-10-26'),
      (2, v_year_id, 1, 2, '123078', 'Ecuaciones de primer grado y modelado algebraico básico', 'Ecuaciones 1er G', 'Evaluación escrita: Resolución de ecuaciones', 6, 30, '2026-11-09'),
      (2, v_year_id, 1, 3, '816039', 'Geometría plana: perímetros, áreas y trazado con instrumentos', 'Geometría Plana', 'Proyecto práctico: Maqueta geométrica y cálculos', 6, 30, '2026-11-23'),
      (2, v_year_id, 1, 4, '496250', 'Rasgos Personales y Formativos (responsabilidad, hábitos y convivencia)', 'Rasgos Personales', 'Evaluación continua de rasgos personales en aula', 2, 10, '2026-12-04');
  END IF;

  -- Primaria (class_subject_id = 3, 4to Grado Sección A): C1..C10 competencies
  IF EXISTS (SELECT 1 FROM school.class_subjects WHERE id = 3)
     AND NOT EXISTS (SELECT 1 FROM school.evaluation_plan_items WHERE class_subject_id = 3 AND moment = 1 AND is_deleted = FALSE) THEN
    INSERT INTO school.evaluation_plan_items
      (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date)
    VALUES
      (3, v_year_id, 1, 1, '301001', 'Normas de convivencia en el aula y participación respetuosa en conversatorios', 'Normas y Conviv.', 'Conversatorio guiado y acuerdos de aula', 0, 0, '2026-10-12'),
      (3, v_year_id, 1, 2, '301002', 'Lectura comprensiva de textos narrativos e identificación de ideas principales', 'Lectura Comp.', 'Lectura dirigida y preguntas de comprensión', 0, 0, '2026-10-19'),
      (3, v_year_id, 1, 3, '301003', 'Producción escrita respetando signos de puntuación y acentuación básica', 'Producción Esc.', 'Redacción de relato corto ilustrado', 0, 0, '2026-10-26'),
      (3, v_year_id, 1, 4, '301004', 'Uso correcto de sinónimos, antónimos y ampliación de vocabulario escolar', 'Vocabulario', 'Taller práctico en cuaderno de lengua', 0, 0, '2026-11-02'),
      (3, v_year_id, 1, 5, '301005', 'Expresión oral clara, entonación y postura adecuada al exponer temas', 'Expresión Oral', 'Exposición oral individual de 3 minutos', 0, 0, '2026-11-09'),
      (3, v_year_id, 1, 6, '301006', 'Identificación de sujeto, predicado y concordancia verbal en oraciones', 'Gramática Básica', 'Práctica guiada de análisis de oraciones', 0, 0, '2026-11-16'),
      (3, v_year_id, 1, 7, '301007', 'Aplicación de reglas ortográficas básicas (uso de b/v, c/s/z y mayúsculas)', 'Ortografía', 'Dictado evaluado y autocorrección', 0, 0, '2026-11-23'),
      (3, v_year_id, 1, 8, '301008', 'Integración de elementos visuales y organizadores gráficos en mapas mentales', 'Mapas Mentales', 'Elaboración de mapa conceptual en equipo', 0, 0, '2026-11-30'),
      (3, v_year_id, 1, 9, '301009', 'Presentación ordenada, pulcritud y cierre de proyectos pedagógicos del momento', 'Cierre Proyecto', 'Socialización de proyecto pedagógico', 0, 0, '2026-12-04'),
      (3, v_year_id, 1, 10, '301010', 'Responsabilidad, entrega puntual y trabajo colaborativo en clase', 'Responsabilidad', 'Observación directa y lista de cotejo', 0, 0, '2026-12-09');
  END IF;
END $$;

-- 12. Seed Help Videos catalog (idempotent)
INSERT INTO school.help_videos (module_key, target_roles, title, description, video_url, duration_label, steps_summary, sort_order)
SELECT v.module_key, v.target_roles, v.title, v.description, v.video_url, v.duration_label, v.steps_summary::jsonb, v.sort_order
FROM (VALUES
  ('grades-linear', ARRAY['admin','coordinator','control_estudio','teacher'], 'Cómo usar el Registro de Calificaciones Lineal y Sábana PDF', 'Aprende a cargar notas C1–C10 en escala 1–20 (Media General) o C/P/I (Inicial/Primaria), aplicar +P Acum y ->P, y exportar la Sábana oficial PDF.', '', '4 min', '["Selecciona tu cátedra/sección y el Momento (1er, 2do o 3er Momento).","Ingresa notas numéricas (0–20) o acrónimos C, P, I, NE, NA en cada celda C1–C10.","Usa el checkbox superior para habilitar columnas o aplicar llenado masivo.","Haz clic en Guardar Cambios y luego en Exportar Sábana PDF."]', 1),
  ('eval-plan', ARRAY['admin','coordinator','control_estudio','teacher'], 'Cómo crear el Plan de Evaluación por Momentos y adjuntar Instrumentos', 'Configura los temas/competencias del 1er, 2do y 3er Momento, valida el total 20 Pts / 100% y adjunta rúbricas o listas de cotejo.', '', '3 min', '["Elige la materia/sección y la pestaña del Momento.","Haz clic en Nuevo Tema/Competencia y define actividad, fecha y ponderación.","Adjunta tu instrumento de evaluación (PDF, Word o imagen) directamente en la fila.","Verifica que Evaluados y Total completen 20 Pts / 100% en Media General."]', 2),
  ('specialist-boletas', ARRAY['admin','coordinator','control_estudio','teacher'], 'Cómo cargar o generar Boletas de Especialistas (Preescolar a 6to Grado)', 'Sube archivos PDF/Word de especialistas o genera boletas automáticas desde las competencias C1–C10 registradas.', '', '3 min', '["Selecciona el grado de Inicial o Primaria y el Momento.","Elige si subirás un archivo adjunto o generarás la boleta desde tus competencias C1–C10.","Agrega la observación pedagógica y el literal MPPE (A–E).","Publica la boleta o expórtala a PDF oficial."]', 3),
  ('video-exams', ARRAY['admin','coordinator','teacher','student'], 'Cómo crear y responder un Videoexamen', 'Publica evaluaciones en video asíncronas (grabación directa o enlace) o programa una sala en vivo para exámenes orales.', '', '3 min', '["Docente: crea el Videoexamen indicando consigna, tiempo máximo y fecha límite.","Opcionalmente pega un enlace de Google Meet o Jitsi si la evaluación es en vivo.","Estudiante: graba un video corto o pega su enlace de respuesta.","Docente: reproduce el video y registra la nota en la misma pantalla."]', 4),
  ('distinctions', ARRAY['admin','coordinator','teacher'], 'Cómo distinguir Estudiantes Sobresalientes', 'Registra reconocimientos al mérito académico, esfuerzo y convivencia para el Cuadro de Honor de cada momento.', '', '2 min', '["Entra a Estudiantes Sobresalientes y haz clic en Nueva Distinción.","Selecciona el estudiante, el Momento y la categoría de reconocimiento.","Describe brevemente el mérito alcanzado para incluirlo en su historial."]', 5),
  ('incidents', ARRAY['admin','coordinator','teacher'], 'Cómo reportar Incidencias de Estudiante o de Aula', 'Documenta incidencias disciplinarias, acuerdos de aula y notificaciones a representantes de forma trazable.', '', '2 min', '["Haz clic en Nuevo Reporte y selecciona si la incidencia es individual o de aula.","Indica severidad, descripción objetiva y acción pedagógica tomada.","Marca si el representante fue notificado para seguimiento de coordinación."]', 6),
  ('communication', ARRAY['admin','coordinator','teacher','parent','student'], 'Cómo comunicarte con Profesores y Representantes', 'Envía mensajes directos vinculados a tus secciones asignadas y revisa comunicados institucionales.', '', '2 min', '["Abre Comunicación y selecciona Mensajes Directos.","Elige el profesor o representante desde el selector de tu sección.","Redacta asunto y mensaje; recibirás respuesta en el mismo hilo."]', 7)
) AS v(module_key, target_roles, title, description, video_url, duration_label, steps_summary, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM school.help_videos hv WHERE hv.module_key = v.module_key);
