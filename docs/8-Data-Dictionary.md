# 8. Diccionario de Datos — Esquema `school` (PostgreSQL 16 · 73 Tablas)

**Base de Datos:** `school_management_db` (Esquema `school`)  
**Total de Tablas Verificadas en Vivo:** 73 tablas base (`information_schema.tables`)  
**Actualizado:** 25 de diciembre de 2026

> [!NOTE]
> Este diccionario documenta las **73 tablas reales** desplegadas en PostgreSQL 16 (tanto en Docker local como en AWS Amplify Gen 3 Managed PostgreSQL) e incluye los campos detallados de las tablas núcleo y de los módulos v2.0 (IAM/2FA Telegram, Evaluación Dual MPPE, Registro Lineal `C1–C10`, Horarios con Colisiones, Boletas Especialistas y Video-Exámenes).

---

## 1. Catálogo Completo de las 73 Tablas por Dominio

### A. Identidad, Seguridad, Auditoría y Configuración (8 tablas)
| Tabla | Cols | Propósito |
| :--- | :---: | :--- |
| `school.users` | 46 | Cuentas de usuario (correo obligatorio, rol, `must_change_password`, `two_factor_method`, `telegram_chat_id`, `telegram_username`, `telegram_linked_at`). |
| `school.user_sessions` | 20 | Control de sesión única activa por usuario (`token`, `ip_address`, `expires_at`, `is_active`). |
| `school.auth_challenges` | 11 | Retos efímeros de vinculación Telegram y códigos OTP 2FA de 6 dígitos con expiración y conteo de intentos. |
| `school.role_security_policies` | 7 | Políticas configurables por rol (`role`, `require_2fa`, `allowed_methods`, `max_session_hours`). |
| `school.audit_logs` | 12 | Trazabilidad forense de operaciones críticas (`user_id`, `action`, `resource`, `details`, `ip_address`). |
| `school.institutions` | 38 | Datos del plantel (Nombre, Código DEA `S0098D0101`, RIF `J-31562801-5`, autoridades firmantes). |
| `school.settings` | 20 | Parámetros operativos clave-valor del sistema. |
| `school.system_feedback` | 13 | Reportes de mejoras e incidencias técnicas enviadas por usuarios. |

### B. Comunidad Educativa y Geografía (9 tablas)
| Tabla | Cols | Propósito |
| :--- | :---: | :--- |
| `school.students` | 61 | Expediente integral del estudiante (datos personales, cédula/código, `current_class_id`, ficha médica y socioeconómica). |
| `school.student_class_history` | 18 | Historial cronológico de grados cursados por año escolar. |
| `school.parents` | 45 | Expediente de representantes legales (madre, padre, autorizado). |
| `school.student_parents` | 19 | Relación muchos-a-muchos estudiante ↔ representante con prioridad de contacto y responsabilidad financiera. |
| `school.teachers` | 56 | Expediente de docentes (datos laborales, especialidad, `user_id`, contacto). |
| `school.teacher_qualifications` | 21 | Títulos universitarios, postgrados y certificaciones docentes. |
| `school.staff` | 26 | Personal administrativo, directivo y obrero. |
| `school.countries` / `states` / `cities` | 16/15/15 | Catálogos geográficos normalizados (3 tablas). |

### C. Estructura Académica, Horarios y Asistencia (13 tablas)
| Tabla | Cols | Propósito |
| :--- | :---: | :--- |
| `school.academic_years` | 17 | Períodos escolares (`2025-2026`, `2026-2027`, `is_current`). |
| `school.terms` | 19 | Momentos / lapsos pedagógicos (`1er`, `2do`, `3er Momento`). |
| `school.grades` | 18 | Niveles y grados oficiales (Inicial, 1er–6to Grado, 1er–5to Año, `education_level`, `grading_mode`). |
| `school.classes` | 23 | Secciones concretas (`3er Año Sección U`, `homeroom_teacher_id` = Profesor Guía exclusivo). |
| `school.subject_categories` | 15 | Áreas de formación MPPE (Ciencias, Humanidades, Tecnología, Orientación). |
| `school.subjects` | 27 | Catálogo de asignaturas (`code`, `name`, `hours_per_week`, `grade_level`). |
| `school.class_subjects` | 17 | Cátedras asignadas (`class_id`, `subject_id`, `teacher_id`) — eje del aislamiento RBAC docente. |
| `school.rooms` | 23 | Aulas, laboratorios y canchas físicas. |
| `school.schedules` | 23 | Matriz semanal oficial de horarios con soporte de niveles, grupos `G1/G2`, Profesor Guía y detector de colisiones. |
| `school.schedule_templates` | 9 | Plantillas reutilizables de bloques de 45 minutos. |
| `school.timetable_slots` | 20 | Ranuras horarias normalizadas complementarias. |
| `school.attendance` | 27 | Registro diario de asistencia por estudiante/sección. |
| `school.attendance_summary` | 22 | Consolidado mensual/por momento de porcentajes de asistencia. |

### D. Planificación, Registro Lineal C1–C10, Evaluaciones y Boletas (19 tablas)
| Tabla | Cols | Propósito |
| :--- | :---: | :--- |
| `school.academic_plannings` | 22 | Planificaciones pedagógicas globales por lapso y tema indispensable. |
| `school.lesson_plans` / `lessons` | 19/35 | Guiones de clase y unidades didácticas (2 tablas). |
| `school.evaluation_plan_items` | 18 | Ítems `C1–C10` del Plan de Evaluación por Momento (`slot_index`, `item_code`, `topic_competency`, `activity_name`, `max_points`, `weight_percent`, `instrument_attachment_id`). |
| `school.linear_gradebook_entries` | 11 | Notas individuales de cada celda `C1–C10` (`class_subject_id`, `moment`, `student_id`, `slot_index`, `raw_value` — número `0–20` o acrónimo `C/P/I/NE/NA/NP`). |
| `school.linear_gradebook_summaries` | 14 | Resumen calculado por alumno/momento (`accumulated_score`, `bonus_points`, `adjustment_points`, `final_cohort_value`, `mppe_literal`, `is_manual_override`). |
| `school.grade_scales` | 21 | Escalas oficiales MPPE (`1–20`, `C/P/I`, literales `A–E`). |
| `school.exams` / `exam_questions` / `exam_results` | 35/19/30 | Banco de exámenes, preguntas y calificaciones duales (3 tablas). |
| `school.assignments` / `assignment_submissions` | 33/31 | Tareas académicas y entregas de estudiantes (2 tablas). |
| `school.video_exams` / `video_exam_submissions` | 18/13 | Evaluaciones en video (asíncronas o en vivo) y entregas calificadas (2 tablas). |
| `school.specialist_report_cards` | 18 | Boletas de docentes especialistas (Preescolar–6to Grado: competencias + adjunto PDF). |
| `school.academic_attachments` | 11 | Almacenamiento de instrumentos de evaluación, guías y boletas PDF en base64/URL. |
| `school.report_cards` / `term_report_cards` / `report_card_subjects` | 21/28/28 | Boletines oficiales de calificaciones por momento y detalle por materia (3 tablas). |

### E. Convivencia, Distinciones, Ayuda y Útiles (7 tablas)
| Tabla | Cols | Propósito |
| :--- | :---: | :--- |
| `school.student_distinctions` | 12 | Reconocimientos a estudiantes sobresalientes por momento y categoría. |
| `school.disciplinary_incidents` | 21 | Reporte de incidencias de aula y estudiante con seguimiento de citación. |
| `school.help_videos` | 13 | Catálogo de videos tutoriales de ayuda integrados por `module_key`. |
| `school.supply_lists` / `supply_items` / `supply_suggestions` | 18/13/15 | Listas escolares de útiles por grado y sugerencias de docentes (3 tablas). |
| `school.certificates` / `id_cards` | 24/20 | Constancias con QR público y carnets estudiantiles/docentes (2 tablas). |

### F. Finanzas Bimoneda y Comunicación Institucional (15 tablas)
| Tabla | Cols | Propósito |
| :--- | :---: | :--- |
| `school.fee_types` / `student_fees` / `payments` / `exchange_rates` | 16/28/25/11 | Aranceles, cargos por alumno, pagos USD/VES y tasas BCV (4 tablas — **estrictamente bloqueadas `403` para docentes**). |
| `school.conversations` / `conversation_participants` / `messages` / `message_receipts` | 16/18/21/15 | Mensajería directa interna entre docentes, representantes y coordinación (4 tablas). |
| `school.announcements` / `announcement_targets` / `announcement_reads` | 29/14/14 | Circulares institucionales segmentadas y confirmación de lectura (3 tablas). |
| `school.events` / `event_targets` / `event_attendees` / `notifications` | 38/14/17/22 | Calendario escolar, convocatorias y notificaciones en tiempo real (4 tablas). |

---

## 2. Detalle de Columnas Clave — `school.schedules` (Migración `004`)

| Columna | Tipo | Restricción | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | PK | Identificador del bloque horario. |
| `uuid` | `UUID` | `DEFAULT gen_random_uuid()` | Identificador único universal. |
| `teacher_id` | `INTEGER` | FK `school.teachers(id)` | Docente asignado (validado contra colisiones Media ↔ Primaria). |
| `subject_id` | `INTEGER` | FK `school.subjects(id)` | Asignatura del bloque. |
| `class_id` | `INTEGER` | FK `school.classes(id)` | Sección asociada (habilita la vista exclusiva de Profesor Guía). |
| `education_level` | `VARCHAR(30)` | NOT NULL (`media_general` \| `primaria` \| `inicial`) | Separa la matriz de bloques de Media General (7:00–15:15) de Primaria (7:00–12:10). |
| `group_code` | `VARCHAR(10)` | `ALL` \| `G1` \| `G2` | Permite la rotación paralela legal `G1` + `G2` en Computación y Educación Física. |
| `block_type` | `VARCHAR(30)` | `class` \| `orientation` \| `administrative` \| `ed_fe` | Clasificación del bloque para totales y PDF oficial. |
| `display_label` | `VARCHAR(140)` | Nullable | Etiqueta concisa renderizada en matriz y PDF (ej. `3ER Computación G1`). |
| `day_of_week` | `VARCHAR(20)` | `Lunes`..`Viernes` | Día de la semana normalizado en español. |
| `start_time` / `end_time` | `VARCHAR(10)` | `HH:MM` | Rango del bloque académico (45 min). |
| `academic_hours` | `SMALLINT` | `DEFAULT 1` | Peso en horas académicas del bloque. |
| `academic_year` | `VARCHAR(20)` | `2026-2027` | Año escolar activo. |
