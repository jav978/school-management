-- Migration: WhatsApp-style assignment read/acceptance receipts + Computación tasks (3er Año & 5to Año)
-- Topic: Dispositivos Periféricos (Investigación, PowerPoint, Cuestionario de 20 preguntas)
-- Due date: 2027-01-22 (Enero 2027)
-- Amplify-safe: no BEGIN/COMMIT, idempotent, resolves all FKs via natural keys.

CREATE TABLE IF NOT EXISTS school.assignment_receipts (
  id                  SERIAL PRIMARY KEY,
  assignment_id       INTEGER NOT NULL REFERENCES school.assignments(id) ON DELETE CASCADE,
  student_id          INTEGER NOT NULL REFERENCES school.students(id) ON DELETE CASCADE,
  status              VARCHAR(20) NOT NULL DEFAULT 'sent'
                        CHECK (status IN ('sent', 'viewed', 'accepted')),
  viewed_at           TIMESTAMPTZ,
  accepted_at         TIMESTAMPTZ,
  viewed_by_user_id   INTEGER REFERENCES school.users(id),
  accepted_by_user_id INTEGER REFERENCES school.users(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (assignment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_assign_receipts_assignment ON school.assignment_receipts(assignment_id);
CREATE INDEX IF NOT EXISTS idx_assign_receipts_student ON school.assignment_receipts(student_id);

-- 1. Seed Computación task for 3er Año Sección U (Santiago José Vásquez Madrid)
INSERT INTO school.assignments (
  class_subject_id,
  term_id,
  title,
  description,
  assignment_type,
  assigned_date,
  due_date,
  total_marks,
  weight_percent,
  instructions,
  allow_late,
  is_published,
  status,
  created_by
)
SELECT
  cs.id,
  (SELECT id FROM school.terms WHERE is_deleted = false ORDER BY is_current DESC, start_date ASC LIMIT 1),
  'Investigación: Dispositivos Periféricos (PowerPoint + Cuestionario)',
  'Actividad de Computación sobre dispositivos periféricos: 1) Realizar una investigación completa (periféricos de entrada, salida, entrada/salida y almacenamiento). 2) Elaborar una lámina/presentación en PowerPoint con conceptos, clasificación e imágenes ilustrativas. 3) Responder un cuestionario de 20 preguntas sobre el tema.',
  'research'::school.assignment_type,
  '2026-12-30'::date,
  '2027-01-22'::date,
  20,
  20,
  E'Entregables obligatorios:\n1. Investigación escrita sobre dispositivos periféricos (definición, tipos y ejemplos reales).\n2. Presentación / lámina en PowerPoint (mínimo 6 diapositivas, con portada e imágenes).\n3. Cuestionario resuelto de 20 preguntas.\n\nAl abrir esta tarea confirma la recepción pulsando "Aceptar asignación".',
  true,
  true,
  'active',
  (SELECT id FROM school.users WHERE email = 'jvasquez978@gmail.com' LIMIT 1)
FROM school.class_subjects cs
JOIN school.classes c ON c.id = cs.class_id
JOIN school.subjects s ON s.id = cs.subject_id
WHERE c.name = '3er Año Sección U'
  AND s.name ILIKE '%Computación%'
  AND cs.is_deleted = false
  AND NOT EXISTS (
    SELECT 1 FROM school.assignments a
    WHERE a.class_subject_id = cs.id
      AND a.title = 'Investigación: Dispositivos Periféricos (PowerPoint + Cuestionario)'
      AND a.is_deleted = false
  )
LIMIT 1;

-- 2. Seed Computación task for 5to Año Sección U (José Alejandro Vásquez Madrid)
INSERT INTO school.assignments (
  class_subject_id,
  term_id,
  title,
  description,
  assignment_type,
  assigned_date,
  due_date,
  total_marks,
  weight_percent,
  instructions,
  allow_late,
  is_published,
  status,
  created_by
)
SELECT
  cs.id,
  (SELECT id FROM school.terms WHERE is_deleted = false ORDER BY is_current DESC, start_date ASC LIMIT 1),
  'Investigación: Dispositivos Periféricos (PowerPoint + Cuestionario)',
  'Actividad de Computación sobre dispositivos periféricos: 1) Realizar una investigación completa (arquitectura de periféricos de entrada, salida, entrada/salida, almacenamiento y comunicación). 2) Elaborar una lámina/presentación en PowerPoint con conceptos, clasificación e imágenes. 3) Responder un cuestionario de 20 preguntas.',
  'research'::school.assignment_type,
  '2026-12-30'::date,
  '2027-01-22'::date,
  20,
  20,
  E'Entregables obligatorios:\n1. Investigación escrita sobre dispositivos periféricos (clasificación, interfaces USB/HDMI/Bluetooth y evolución).\n2. Presentación / lámina en PowerPoint (mínimo 8 diapositivas, con portada, esquema e imágenes).\n3. Cuestionario resuelto de 20 preguntas.\n\nAl abrir esta tarea confirma la recepción pulsando "Aceptar asignación".',
  true,
  true,
  'active',
  (SELECT id FROM school.users WHERE email = 'jvasquez978@gmail.com' LIMIT 1)
FROM school.class_subjects cs
JOIN school.classes c ON c.id = cs.class_id
JOIN school.subjects s ON s.id = cs.subject_id
WHERE c.name = '5to Año Sección U'
  AND s.name ILIKE '%Computación%'
  AND cs.is_deleted = false
  AND NOT EXISTS (
    SELECT 1 FROM school.assignments a
    WHERE a.class_subject_id = cs.id
      AND a.title = 'Investigación: Dispositivos Periféricos (PowerPoint + Cuestionario)'
      AND a.is_deleted = false
  )
LIMIT 1;

-- 3. Initialize WhatsApp-style 'sent' receipt rows for active students in 3er Año & 5to Año
INSERT INTO school.assignment_receipts (assignment_id, student_id, status)
SELECT a.id, st.id, 'sent'
FROM school.assignments a
JOIN school.class_subjects cs ON cs.id = a.class_subject_id
JOIN school.classes c ON c.id = cs.class_id
JOIN school.students st ON st.current_class_id = c.id AND st.is_deleted = false
WHERE a.title = 'Investigación: Dispositivos Periféricos (PowerPoint + Cuestionario)'
  AND a.is_deleted = false
  AND c.name IN ('3er Año Sección U', '5to Año Sección U')
ON CONFLICT (assignment_id, student_id) DO NOTHING;

-- 4. Bell notifications for students with user accounts (Santiago & José Alejandro)
INSERT INTO school.notifications (user_id, title, body, type, priority, action_url, icon, data)
SELECT
  st.user_id,
  'Nueva asignación de Computación',
  'Tienes una nueva tarea: "Investigación: Dispositivos Periféricos (PowerPoint + Cuestionario)". Fecha tope: 22/01/2027. Entra a Tareas para verla y aceptarla.',
  'assignment',
  'high'::school.notif_priority,
  '/assignments',
  'assignments',
  jsonb_build_object('assignment_id', a.id, 'student_id', st.id, 'class_name', c.name)
FROM school.assignments a
JOIN school.class_subjects cs ON cs.id = a.class_subject_id
JOIN school.classes c ON c.id = cs.class_id
JOIN school.students st ON st.current_class_id = c.id AND st.is_deleted = false AND st.user_id IS NOT NULL
WHERE a.title = 'Investigación: Dispositivos Periféricos (PowerPoint + Cuestionario)'
  AND a.is_deleted = false
  AND c.name IN ('3er Año Sección U', '5to Año Sección U')
  AND NOT EXISTS (
    SELECT 1 FROM school.notifications n
    WHERE n.user_id = st.user_id
      AND n.type = 'assignment'
      AND (n.data->>'assignment_id')::text = a.id::text
      AND n.is_deleted = false
  );

-- 5. Bell notifications for linked parents with user accounts (e.g. Priscilla)
INSERT INTO school.notifications (user_id, title, body, type, priority, action_url, icon, data)
SELECT DISTINCT
  p.user_id,
  'Nueva tarea asignada — ' || initcap(st.first_name) || ' (' || c.name || ')',
  'Computación asignó "Investigación: Dispositivos Periféricos (PowerPoint + Cuestionario)". Fecha tope de entrega: 22/01/2027.',
  'assignment',
  'normal'::school.notif_priority,
  '/assignments',
  'assignments',
  jsonb_build_object('assignment_id', a.id, 'student_id', st.id, 'class_name', c.name)
FROM school.assignments a
JOIN school.class_subjects cs ON cs.id = a.class_subject_id
JOIN school.classes c ON c.id = cs.class_id
JOIN school.students st ON st.current_class_id = c.id AND st.is_deleted = false
JOIN school.student_parents sp ON sp.student_id = st.id
JOIN school.parents p ON p.id = sp.parent_id AND p.user_id IS NOT NULL
WHERE a.title = 'Investigación: Dispositivos Periféricos (PowerPoint + Cuestionario)'
  AND a.is_deleted = false
  AND c.name IN ('3er Año Sección U', '5to Año Sección U')
  AND NOT EXISTS (
    SELECT 1 FROM school.notifications n
    WHERE n.user_id = p.user_id
      AND n.type = 'assignment'
      AND (n.data->>'assignment_id')::text = a.id::text
      AND (n.data->>'student_id')::text = st.id::text
      AND n.is_deleted = false
  );
