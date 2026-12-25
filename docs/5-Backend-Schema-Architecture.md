# 5. Backend & Schema Architecture — U.E. Colegio "Santa Luisa" (v2.0)

**Motor de Base de Datos:** PostgreSQL 16 (`school` schema — **73 tablas activas**)  
**Framework API:** FeathersJS 5 + Express + Knex.js  
**Actualizado:** 25 de diciembre de 2026

---

## 1. Arquitectura de Servicios Backend (`backend/src/services/`)

El servidor API expone **47 servicios RESTful y rutas Express especializadas**, agrupados en 7 dominios funcionales:

1. **Identidad, Seguridad y 2FA Telegram:** `authentication`, `two-factor`, `password-change`, `password-reset`, `security-policies`, `telegram-webhook`, `oauth-onboarding`, `users`, `audit-logs`.
2. **Comunidad Educativa:** `students`, `teachers`, `parents`, `staff`, `institutions`.
3. **Estructura Académica y Evaluación Dual MPPE:** `academic-years`, `terms`, `subjects`, `classes`, `class-subjects`, `classrooms`, `exams`, `exam-questions`, `assignments`, `grades`, `evaluation-plan-items`, `linear-gradebook`, `academic-plannings`, `report-cards`, `specialist-report-cards`.
4. **Espacio Docente Extendido:** `student-distinctions`, `disciplinary-incidents`, `academic-attachments`, `video-exams`, `help-videos`.
5. **Asistencia y Horarios con Colisiones:** `attendance`, `schedules` (con `detectScheduleConflicts` + RBAC por Profesor Guía), `schedule-templates`.
6. **Motor de Documentos Vectoriales (`PDFKit`):** `reports-pdf` (`/reports-pdf/schedule`, `/reports-pdf/sabana`, `/reports-pdf/evaluation-plan`, `/reports-pdf/commercial-proposal`), `certificates`, `id-cards`, `enrollment-pdf`.
7. **Finanzas, Comunicación y Operación:** `payments`, `fee-types`, `student-fees`, `exchange-rates`, `messages` (`/message-contacts`), `events`, `announcements`, `notifications`, `dashboard-stats`, `ai-insights`, `backups`, `data-migration`, `settings`, `uploads`.

---

## 2. Diagrama Entidad-Relación del Núcleo Académico y Horarios (v2.0)

```mermaid
erDiagram
  users ||--o| teachers : "user_id"
  users ||--o| students : "user_id"
  users ||--o| parents : "user_id"
  users ||--o{ user_sessions : "single_session"
  users ||--o{ auth_challenges : "telegram_2fa"

  grades ||--o{ classes : "grade_id"
  teachers ||--o{ classes : "homeroom_teacher_id (Profesor Guía)"
  classes ||--o{ class_subjects : "class_id"
  subjects ||--o{ class_subjects : "subject_id"
  teachers ||--o{ class_subjects : "teacher_id"

  class_subjects ||--o{ evaluation_plan_items : "C1..C10 por Momento"
  class_subjects ||--o{ linear_gradebook_entries : "celdas C1..C10"
  class_subjects ||--o{ linear_gradebook_summaries : "Acum / Final / Literal A-E"
  class_subjects ||--o{ video_exams : "evaluaciones en video"
  classes ||--o{ schedules : "class_id (Horario de Grado)"
  teachers ||--o{ schedules : "teacher_id (Media + Primaria)"
  subjects ||--o{ schedules : "subject_id"

  students ||--o{ specialist_report_cards : "boletas Preescolar-6to"
  students ||--o{ student_distinctions : "estudiantes sobresalientes"
  students ||--o{ disciplinary_incidents : "incidencias aula/alumno"
  students ||--o{ student_fees : "cobranzas USD/VES"
```

---

## 3. Reglas Críticas de Integridad y Aislamiento en Base de Datos

- **Soft Delete Uniforme:** Todas las entidades principales usan `is_deleted BOOLEAN DEFAULT FALSE` y `deleted_at` para auditoría y recuperación segura.
- **UUIDs Nativos:** Generados con `gen_random_uuid()` (PostgreSQL 16), eliminando dependencias de extensiones externas entre entornos locales Docker y AWS Amplify Managed PostgreSQL.
- **Índices Compuestos de Rendimiento:**
  - `idx_schedules_teacher_level (teacher_id, education_level, day_of_week) WHERE is_deleted = FALSE`
  - `idx_schedules_class_day (class_id, day_of_week) WHERE is_deleted = FALSE`
  - Índices únicos por `(class_subject_id, moment, student_id, slot_index)` en `school.linear_gradebook_entries`.
- **Bloqueo Advisory para Telegram (`pg_try_advisory_lock`):** Serializa el polling `getUpdates` en instancias serverless/concurrentes para evitar errores `409 Conflict` de Telegram Bot API.
- **Casting Seguro de Enums:** Toda comparación de roles multi-valor sobre `school.users.role` utiliza `role::text = ANY(?)` para evitar fallos cuando se consultan roles extendidos como `coordinator`.
