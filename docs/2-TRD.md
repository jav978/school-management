# 2. Technical Requirements Document (TRD) — Arquitectura Técnica v2.0

**Proyecto:** `school-management` (U.E. Colegio "Santa Luisa")  
**Repositorio:** `git@github.com:jav978/school-management.git` (Rama `main`)  
**Actualizado:** 25 de diciembre de 2026

---

## 1. Stack Tecnológico Oficial

| Capa | Tecnología | Versión / Estándar | Propósito |
| :--- | :--- | :--- | :--- |
| **Frontend SSR/SPA** | Nuxt 4 + Vue 3 + TypeScript | Nuxt `^4.3` / Vue `^3.5` | Interfaz reactiva, SSR vía Nitro y proxy transparente `/api/*`. |
| **Estilos e Iconografía** | Tailwind CSS + Lucide Icons | Tailwind v3 / `<ui-icon>` | Sistema visual limpio, modo oscuro/claro, 100% iconos monocromáticos. |
| **Estado Cliente** | Pinia + Cookies `SameSite=Lax` | Pinia `^2.2` | Manejo de sesión JWT, transiciones 2FA y cambio de clave forzado. |
| **Backend API** | Node.js 22 + FeathersJS 5 + Express | Feathers `^5.x` | Servicios RESTful homogéneos, hooks de seguridad RBAC y middlewares Express. |
| **ORM / Query Builder** | Knex.js + `pg` | Knex `^3.1` | Consultas parametrizadas SQL (prevención SQLi) y migraciones versionadas. |
| **Base de Datos** | PostgreSQL 16 (Esquema `school`) | 73 tablas normalizadas | Persistencia relacional transaccional, UUIDs `gen_random_uuid()`, índices parciales. |
| **Caché / Colas** | Redis 7 (opcional en VPS) | Redis `7-alpine` | Caché de sesiones y respaldo operativo local/VPS. |
| **Motor PDF Vectorial** | `pdfkit` (Pure JS) | `pdfkit ^0.17` | Generación nativa de PDFs vectoriales (horarios, borradores, sábanas, planes, propuesta SaaS). |
| **Mensajería 2FA** | Telegram Bot API (`@SantaLuisaAuthBot`) | HTTPS `getUpdates` + Advisory Lock | Vinculación sin webhook bloqueado y envío instantáneo de códigos OTP. |
| **Despliegue Cloud** | AWS Amplify Gen 3 | `preview` (Backend + Frontend + Managed Postgres) | Infraestructura serverless con CI/CD y TLS administrado. |
| **Despliegue Alterno** | Docker Compose + Caddy v2 | Ubuntu 24.04 VPS | Operación autogestionada de bajo costo con subdominios y HTTPS automático. |

---

## 2. Arquitectura de Red y Flujo de Solicitudes

```mermaid
flowchart LR
  User["Navegador Web (Docente / Admin / Rep.)"] -->|HTTPS| Edge["AWS CloudFront / Caddy TLS"]
  Edge --> Nuxt["Frontend Nuxt 4 SSR (Puerto 3001)"]
  Nuxt -->|"/api/* (h3 proxyRequest)"| API["Backend FeathersJS 5 (Puerto 3031)"]
  API -->|Knex Pool TLS| PG[("PostgreSQL 16\nEsquema school (73 tablas)")]
  API -->|HTTPS Bot API| TG["Telegram Bot API\n(@SantaLuisaAuthBot)"]
  API -->|PDFKit Stream| PDF["Respuesta application/pdf\n(Vectorial Nativo)"]
```

### Regla Crítica del Proxy `/api/*`
En `frontend/server/routes/api/[...path].ts`, Nuxt utiliza `proxyRequest(event, target)` de `h3`. Esto garantiza:
1. Ausencia de errores CORS entre dominios.
2. Transmisión binaria intacta (`application/pdf`) para el motor vectorial `reports-pdf.js`.
3. Reenvío automático del encabezado `Authorization: Bearer <JWT>`.

---

## 3. Seguridad, Autenticación y Hooks RBAC

### 3.1 Cadena de Autenticación (`backend/src/hooks/auth.js`)
1. `authenticateHook`: Valida JWT, rechaza tokens intermedios (`two_factor_pending`, `password_change_pending`, `two_factor_enrollment`) y verifica sesión única vigente en `school.user_sessions`.
2. `restrictToRoles(...roles)`: Impone autorización por rol a nivel de servicio antes de ejecutar cualquier consulta SQL.
3. **Aislamiento Docente (`backend/src/lib/teacher-scope.js`):**
   - Resuelve el `teacher_id` exclusivamente a partir del JWT autenticado (`req.user`), ignorando parámetros manipulados en la URL (`?teacher_id=999` o `?class_id=1`).
   - En `schedules.js`, el parámetro `view=homeroom` verifica `school.classes.homeroom_teacher_id = scopedTeacherId`.
   - En `messages.js`, las consultas de roles usan cast explícito `role::text = ANY(?)` para evitar errores de enum PostgreSQL.

### 3.2 Motor de Detección de Colisiones (`backend/src/services/schedules.js`)
`detectScheduleConflicts(db, candidate, excludeId)` evalúa solapamientos temporales con la condición matemática exacta `startA < endB && startB < endA` dentro del mismo `academic_year` y `day_of_week`:
- **Duplicado (`DUPLICATE_BLOCK`):** Mismo docente, grado, sección, grupo y hora de inicio.
- **Colisión Docente (`TEACHER_COLLISION`):** Mismo `teacher_id` en cualquier nivel educativo (`media_general` ↔ `primaria`).
- **Colisión de Sección (`SECTION_COLLISION`):** Misma clase/grado/sección salvo cuando se cumple la excepción reglamentaria de rotación paralela: `(candGroup === 'G1' && rowGroup === 'G2') || (candGroup === 'G2' && rowGroup === 'G1')`.
- **Colisión de Aula (`CLASSROOM_COLLISION`):** Mismo `classroom_id` no genérico ocupado simultáneamente por otro docente.

---

## 4. Motor Nativo de PDFs Vectoriales (`backend/src/services/reports-pdf.js`)

| Endpoint | Método | Roles Permitidos | Descripción |
| :--- | :--- | :--- | :--- |
| `/reports-pdf/schedule?view=teacher_media` | GET | Todos (filtrado por RBAC) | Horario Media General (1 pág. horizontal, bloques 45m). |
| `/reports-pdf/schedule?view=teacher_primaria` | GET | Todos (filtrado por RBAC) | Horario Inicial y Primaria (Acto Cívico, Desayuno, Receso). |
| `/reports-pdf/schedule?view=homeroom` | GET | Profesor Guía / Admin / Control | Horario semanal de grado guía (ej. 3er Año · 38 bloques). |
| `/reports-pdf/schedule?view=blank_media` | GET | Todos autenticados | Borrador en blanco Media General para llenado a lápiz. |
| `/reports-pdf/schedule?view=blank_primaria` | GET | Todos autenticados | Borrador en blanco Inicial/Primaria para llenado a lápiz. |
| `/reports-pdf/sabana?class_subject_id=X&moment=M` | GET | Docente titular / Admin / Control | Sábana de Calificaciones `C1–C10` en 1 hoja carta vertical. |
| `/reports-pdf/evaluation-plan?class_subject_id=X&moment=M` | GET | Docente titular / Admin / Control | Plan de Evaluación del momento con totales `20 Pts / 100%`. |
| `/reports-pdf/commercial-proposal` | GET | `admin`, `control_estudio`, `coordinator` | Propuesta comercial ejecutiva y análisis de costos SaaS. |

Los activos gráficos (`logocolegio.png`, `logomppe.png`) están empaquetados directamente en `backend/assets/` para garantizar disponibilidad en contenedores Docker y bundles independientes de AWS Amplify Gen 3.

---

## 5. Estrategia de Migraciones SQL

Las migraciones idempotentes se almacenan en `backend/migrations/*.sql` (con wrappers Knex en `backend/knex-migrations/`):
1. `20261224000001_school_schema.sql`: Esquema base institucional (62 tablas).
2. `20261225000001_iam_telegram_2fa.sql`: Columnas 2FA Telegram, `auth_challenges`, `role_security_policies`.
3. `20261225000002_rbac_dual_grading_mppe.sql`: Escala dual MPPE (`1–20` y `C/P/I -> A–E`), asignaciones docentes Media/Primaria.
4. `20261225000003_teacher_workspace_linear_gradebook.sql`: Tablas `evaluation_plan_items`, `linear_gradebook_entries`, `linear_gradebook_summaries`, `student_distinctions`, `academic_attachments`, `specialist_report_cards`, `video_exams`, `video_exam_submissions`, `help_videos`.
5. `20261225000004_schedules_rbac_collisions_real_load.sql`: Campos `education_level`, `group_code`, `block_type`, `display_label`, `class_id`, `academic_hours`, jefatura de 3er Año para Prof. José Vásquez y carga real 2026–2027 (24h Media, 10h Primaria, 3er Año).
6. `20261225000005_3er_ano_afternoon_quimica_recreo.sql`: Ajuste oficial de 3er Año a 40h (38 académicas + 2 Edc. de la Fe): Miércoles `10:15–11:55` Biología, `11:55–13:25` Orientación, `13:25–13:45` Recreo/Almuerzo (20 min) y `13:45–15:15` Química (manteniendo Química del Martes).

Todas las migraciones utilizan `gen_random_uuid()` nativo de PostgreSQL 16 (sin dependencia externa del esquema `extensions`).
