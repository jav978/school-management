# 8. Casos de Uso, Ciclos de Vida de Sesión y Matriz CRUD por Módulo
## Sistema de Gestión Escolar Integral — U.E. Colegio "Santa Luisa" v2.1

**Última actualización:** 2026-12-23  
**Cobertura verificada en código:** 47 servicios Backend (`Feathers.js 5 + PostgreSQL`) · 45 páginas Frontend (`Nuxt 4 + Vue 3`) · 7 roles (`admin`, `control_estudio`, `coordinator`, `teacher`, `parent`, `student`, `staff`).

---

## 1. Ciclo de Vida Universal de Sesión (Inicio → Operación → Cierre)

Todos los usuarios atraviesan el mismo flujo de autenticación y protección de sesión antes de operar sus módulos:

1. **Acceso Inicial (`/auth/login`):**
   - El usuario ingresa correo institucional y contraseña.
   - Se activa el **loader institucional animado** (`Verificando credenciales` → `Acceso concedido`) con barra superior de progreso.
   - `POST /authentication` valida credenciales con Bcrypt, crea registro único activo en `school.user_sessions` (sesión única: invalida sesiones previas en otros dispositivos) y emite token JWT `HS256` (expiración 1 día).
2. **Bifurcaciones de Seguridad Post-Login:**
   - **Si `two_factor_enabled === true`:** redirige a `/auth/2fa-challenge` (el token lleva `two_factor_pending: true` y el backend rechaza cualquier otro servicio con `403` hasta verificar el código TOTP).
   - **Si `status === 'pending'`:** bloquea el ingreso y muestra aviso de verificación pendiente por Dirección.
   - **Si ingresa por OAuth Google (primera vez):** redirige a `/auth/onboarding`.
   - **Recuperación de clave:** `/auth/forgot-password` → correo SMTP (`Nodemailer`/Mailpit) → `/auth/reset-password`.
3. **Operación Autenticada (Layout Maestro + RBAC):**
   - `frontend/middleware/auth.global.ts` protege las rutas privadas (dejando públicas `/auth/*` y `/verificar-boleta/[code]`).
   - `Sidebar.vue` y `BottomNav.vue` (móvil) filtran la navegación según `user.role`.
   - Cada llamada API adjunta `Bearer <JWT>`, validado por `authenticateHook` + `restrictToRoles(...)` + `scopeToOwnedStudents(...)` (aislamiento de datos para `student` y `parent`).
   - Las operaciones críticas registran estado anterior y posterior en `school.audit_logs`.
4. **Cierre de Sesión (Logout / Expiración):**
   - El usuario pulsa **Cerrar sesión** en `Header.vue` → `DELETE /authentication` (invalida `user_sessions`), limpia cookies/storage de Pinia y redirige a `/auth/login`.
   - Ante cualquier respuesta `401` (sesión expirada o abierta en otro dispositivo), `useApi.js` cierra sesión automáticamente y redirige a `/auth/login`.

---

## 2. Casos de Uso y Ciclo de Vida Detallado por Tipo de Usuario

### A. Administrador / Dirección General (`admin`)
- **Objetivo:** Gobierno total de la institución, analítica ejecutiva, seguridad, respaldos y control financiero/académico.
- **Flujo de sesión:** Login → `/dashboard` (KPIs globales, gráfico mensual SVG, **Copiloto Gemini IA y Alertas Tempranas**, feed de auditoría) → gestión integral de cualquier módulo → `/profile` o `/settings` → Logout.
- **Casos de uso principales:**
  - **CU-ADM-01:** Configurar datos institucionales, logos, membrete, firmas y sellos (`/settings`, `institutions`, `settings`).
  - **CU-ADM-02:** Crear/activar años escolares y lapsos, y ejecutar promoción masiva de estudiantes (`/academic-years`, `academic-years`, `terms`).
  - **CU-ADM-03:** Administrar cuentas de usuario, roles, contraseñas y activar/revocar 2FA (`/users`, `users`, `two-factor`).
  - **CU-ADM-04:** Gestionar matrícula, ficha de inscripción PDF, docentes, personal administrativo/obrero y representantes (`/students`, `/teachers`, `/staff`, `/parents`).
  - **CU-ADM-05:** Supervisar finanzas: definir aranceles (`fee-types`), generar cuotas masivas (`student-fees`), actualizar tasa BCV (`exchange-rates`), verificar pagos (`payments`) con **conciliación automática de cuotas y solvencia**.
  - **CU-ADM-06:** Emitir boletas oficiales, diplomas/certificados en lote y carnets escolares (`/boletas`, `/certificates`, `/idcards`).
  - **CU-ADM-07:** Consultar reportes consolidados con resumen ejecutivo Gemini IA y exportar en PDF/Excel/Word/CSV (`/reports`).
  - **CU-ADM-08:** Auditar historial inmutable (`audit-logs`), gestionar respaldos diarios/restauraciones (`/backups`) y migración histórica de datos (`data-migration`).

### B. Control de Estudios (`control_estudio`)
- **Objetivo:** Matrícula oficial, secciones, actas de calificaciones MPPE, boletas, diplomas, carnets y reportes ministeriales.
- **Flujo de sesión:** Login → `/dashboard` (métricas institucionales + Copiloto IA + auditoría) → operación de matrícula/evaluación/documentos → `/reports` → Logout.
- **Casos de uso principales:**
  - **CU-CE-01:** Inscribir nuevos estudiantes, emitir planilla de inscripción PDF y actualizar expediente (`/students`, `/students/enrollment-form`).
  - **CU-CE-02:** Gestionar años escolares, lapsos, asignaturas MPPE, aulas y horarios (`/academic-years`, `/subjects`, `/classrooms`, `/schedules`).
  - **CU-CE-03:** Revisar/aprobar planificaciones docentes, validar calificaciones (escala 1–20 y A–E) y supervisar asistencia/convivencia (`/planning`, `/grades`, `/attendance`, `/behavior`).
  - **CU-CE-04:** Emitir boletas oficiales con QR verificable, diplomas/certificados y carnets (`/boletas`, `/certificates`, `/idcards`).
  - **CU-CE-05:** Consultar pagos/solvencias (`/finance`), enviar circulares (`/communication`), generar reportes oficiales (`/reports`) y revisar auditoría (`/audit-logs`).

### C. Coordinación Académica / Pedagógica (`coordinator`)
- **Objetivo:** Supervisión docente, horarios, planificación pedagógica, seguimiento de convivencia, finanzas operativas y analítica.
- **Flujo de sesión:** Login → `/dashboard` (KPIs + Copiloto IA + alertas tempranas) → supervisión docente/financiera → `/reports` → Logout.
- **Casos de uso principales:**
  - **CU-CRD-01:** Supervisar y aprobar planes de evaluación y clases (`/planning`), tareas (`/assignments`) y exámenes (`/exams`).
  - **CU-CRD-02:** Organizar horarios semanales, aulas y carga horaria docente (`/schedules`, `/classrooms`, `/teachers`).
  - **CU-CRD-03:** Gestionar incidencias disciplinarias de convivencia escolar (`/behavior`) y asistencia (`/attendance`).
  - **CU-CRD-04:** Gestionar cuotas, tasas BCV y verificar pagos (`/finance`), emitir boletas/certificados/carnets y publicar circulares (`/communication`).
  - **CU-CRD-05:** Ejecutar análisis de rendimiento y alertas tempranas con el Copiloto IA (`/dashboard`, `/reports`).

### D. Docente (`teacher`)
- **Objetivo:** Operación diaria en aula (planificación, tareas, exámenes, calificaciones, asistencia y observaciones).
- **Flujo de sesión:** Login → `/dashboard` (Panel Docente: próximas evaluaciones + indicadores + Copiloto IA) → operación diaria de clase → `/profile` → Logout.
- **Casos de uso principales:**
  - **CU-DOC-01:** Consultar su horario semanal, materias asignadas y listados de estudiantes/representantes (`/schedules`, `/subjects`, `/students`, `/parents`).
  - **CU-DOC-02:** Crear y actualizar planificación pedagógica del lapso (`/planning`).
  - **CU-DOC-03:** Crear tareas/actividades y calificar entregas (`/assignments`), diseñar exámenes y banco de preguntas (`/exams`).
  - **CU-DOC-04:** Cargar y corregir calificaciones en escala vigesimal o literal (`/grades`), pasar asistencia diaria (`/attendance`) y reportar incidencias (`/behavior`).
  - **CU-DOC-05:** Consultar boletas y diplomas, gestionar listas de útiles (`/supplies`), comunicarse con representantes (`/communication`) y generar reportes de curso (`/reports`).

### E. Representante Legal / Padre (`parent`)
- **Objetivo:** Seguimiento académico, asistencia, solvencia financiera, reporte de pagos y descarga de boletas de sus representados.
- **Flujo de sesión:** Login → `/dashboard` (Portal de Representantes con selector de hijo en escritorio y móvil) → consulta de notas/asistencia/horarios/boletas y reporte de pagos → `/profile` → Logout.
- **Casos de uso principales:**
  - **CU-REP-01:** Cambiar de estudiante representado activo desde la cabecera (`Header.vue`, escritorio y móvil).
  - **CU-REP-02:** Consultar calificaciones, tareas, asistencia, incidencias de convivencia y horario semanal **únicamente de sus representados** (aislamiento IDOR en servidor).
  - **CU-REP-03:** Revisar estado de cuenta y reportar transferencias o Pago Móvil (`/finance`); el backend fuerza `status: 'pendiente'` para impedir auto-aprobación.
  - **CU-REP-04:** Consultar y descargar boleta oficial con QR en `/boletas` **solo cuando el estudiante está solvente** (si posee cuotas vencidas/pendientes, `report-cards.js` aplica gate de solvencia y oculta el código oficial hasta que Administración verifique el pago).
  - **CU-REP-05:** Consultar lista de útiles escolares (`/supplies`), leer circulares y enviar mensajes (`/communication`).

### F. Estudiante (`student`)
- **Objetivo:** Consulta personal de horarios, materias, entregas de tareas, calificaciones, asistencia y avisos escolares.
- **Flujo de sesión:** Login → `/dashboard` (Portal Estudiantil con datos reales propios) → `/schedules`, `/assignments`, `/grades`, `/attendance`, `/boletas` → `/profile` → Logout.
- **Casos de uso principales:**
  - **CU-EST-01:** Consultar horario semanal de clases y asignaturas cursadas (`/schedules`, `/subjects`).
  - **CU-EST-02:** Visualizar tareas pendientes y enviar entregas (`/assignments`).
  - **CU-EST-03:** Consultar sus calificaciones, récord de asistencia, convivencia y boletas (`/grades`, `/attendance`, `/behavior`, `/boletas`) bajo aislamiento estricto por `user_id` en servidor.
  - **CU-EST-04:** Consultar lista de útiles escolares (`/supplies`) y avisos/mensajes institucionales (`/communication`).

### G. Personal Administrativo y Obrero (`staff`)
- **Objetivo:** Consulta de su ficha laboral, espacios físicos, comunicaciones y perfil personal.
- **Flujo de sesión:** Login → `/dashboard` → `/communication`, `/profile` (y módulos autorizados según asignación) → Logout.
- **Casos de uso principales:**
  - **CU-STF-01:** Consultar avisos institucionales, calendario de eventos y mensajería interna (`/communication`).
  - **CU-STF-02:** Actualizar su perfil personal y contraseña/2FA (`/profile`).

### H. Público Externo (Sin Autenticación)
- **CU-PUB-01:** Validar autenticidad de boletas y certificados mediante código QR en `/verificar-boleta/[code]` (`GET /report-cards?verification_code=...` devuelve únicamente metadatos mínimos seguros de verificación).

---

## 3. Verificación Completa de CRUD por Módulo (Backend API vs. Frontend UI)

Leyenda: `C` = Crear · `R` = Leer/Listar · `U` = Actualizar/Editar · `D` = Eliminar (Soft/Hard Delete) · `N/A` = No aplica por naturaleza del módulo.

| # | Módulo Operativo | Ruta Frontend | Servicio(s) Backend | CRUD Backend | CRUD Frontend UI | Estado y Brechas Verificadas |
|---|---|---|---|---|---|---|
| 1 | **Panel Principal** | `/dashboard` | `dashboard-stats`, `ai-insights` | `R` / `C,R` | `C,R` | **Completo.** Datos reales PG + Redis + SVG Chart + Copiloto Gemini IA. |
| 2 | **Estudiantes** | `/students` + `enrollment-form` | `students`, `enrollment-pdf` | `C,R,U,D` | `C,R,U` | **Falta botón Eliminar (`D`) en UI** (el backend soporta soft-delete `remove`). Aislamiento IDOR activo. |
| 3 | **Representantes** | `/parents` | `parents` | `C,R,U,D` | `C,R,U,D` | **CRUD Completo.** |
| 4 | **Docentes** | `/teachers` | `teachers` | `C,R,U,D` | `C,R,U,D` | **CRUD Completo.** |
| 5 | **Personal (Staff)** | `/staff` | `staff` | `C,R,U,D` | `C,R,U` | **Falta botón Eliminar (`D`) en UI** (backend sí implementa `remove`). |
| 6 | **Años y Lapsos** | `/academic-years` | `academic-years`, `terms` | `C,R,U,D` | `C,R,U` | **Parcial (`D` pendiente en UI).** `PATCH` parcial corregido con `.partial()`. Incluye promoción masiva. |
| 7 | **Materias** | `/subjects` | `subjects` | `C,R,U,D` | `C,R,U,D` | **CRUD Completo.** |
| 8 | **Aulas y Espacios** | `/classrooms` | `classrooms`, `classes` | `C,R,U,D` | `C,R,U,D` | **CRUD Completo.** |
| 9 | **Horarios** | `/schedules` | `schedules`, `schedule-templates` | `C,R,U,D` | `C,R,U,D` | **CRUD Completo** + impresión/exportación. Falta `recordAuditLog` en backend. |
| 10 | **Planificación** | `/planning` | `academic-plannings` | `C,R,U,D` | `C,R,U,D` | **CRUD Completo** + exportación. |
| 11 | **Tareas y Entregas** | `/assignments` | `assignments` (+ submissions) | `C,R,U,D` | `C,R,U,D` | **CRUD Completo** + Zod en UI. |
| 12 | **Exámenes** | `/exams` | `exams`, `exam-questions` | `C,R,U,D` | `C,R,U` | **Falta Eliminar (`D`) en UI** y `recordAuditLog` en backend. |
| 13 | **Calificaciones** | `/grades` | `grades` | `C,R,U,D` | `C,R,U,D` | **CRUD Completo** + auditoría + aislamiento IDOR. Falta bloqueo automático de lapso cerrado. |
| 14 | **Asistencia** | `/attendance` | `attendance` | `C,R,U,D` | `C,R` | **Faltan Editar (`U`) y Eliminar (`D`) en UI** (backend los soporta) y `recordAuditLog`. |
| 15 | **Convivencia** | `/behavior` | `disciplinary-incidents` | `C,R,U,D` | `C,R,U,D` | **CRUD Completo** + Zod + auditoría. |
| 16 | **Boletas de Notas** | `/boletas` | `report-cards` | `C,R,U,D` | `C,R,U` | **Operativo con QR y Gate de Solvencia.** Falta `D` (anular boleta) en UI. |
| 17 | **Certificados** | `/certificates` | `certificates` | `C,R,U,D` | `C,R,U` | **Operativo con impresión por lote.** Falta `D` en UI y `recordAuditLog` en backend. |
| 18 | **Carnets Escolares** | `/idcards` | `id-cards` | `C,R,U,D` | `C,R,U,D` | **CRUD Completo** + exportación/impresión. |
| 19 | **Útiles Escolares** | `/supplies` | `supply-lists`, `supply-suggestions` | `C,R,U,D` | `C,R,U` | **Falta Eliminar (`D`) en UI.** |
| 20 | **Finanzas y Cobranzas** | `/finance` | `payments`, `fee-types`, `student-fees`, `exchange-rates` | `C,R,U,D` | `C,R,U,D` | **CRUD Completo + Conciliación automática de cuotas al verificar pago + aislamiento IDOR.** |
| 21 | **Comunicación** | `/communication` | `messages`, `announcements`, `notifications`, `events` | `C,R,U,D` | `C,R,U,D` | **CRUD Completo.** |
| 22 | **Reportes y Métricas** | `/reports` | 11 endpoints reales + `ai-insights` | `R` / `C` | `R` + Export + IA | **Completo (10 módulos reales + SVG Charts + Resumen IA + PDF/XLS/DOC/CSV).** |
| 23 | **Satisfacción** | `/feedback` | `system-feedback` | `C,R,U,D` | `C,R` | **Lectura y envío (modal global).** Falta edición/cierre de tickets (`U,D`) en UI. |
| 24 | **Usuarios y Roles** | `/users` | `users` | `C,R,U,D` | `C,R,U` | **Falta Eliminar/Desactivar (`D`) en UI** y `recordAuditLog` en backend. |
| 25 | **Auditoría** | `/audit-logs` | `audit-logs` | `R` (inmutable) | `R` | **Completo** (solo lectura por integridad). |
| 26 | **Respaldos y Migración** | `/backups` | `backups`, `backup-scheduler`, `data-migration` | `C,R,D` | `C,R,D` | **Completo** (cron diario 18:00 + restauración + migración masiva). |
| 27 | **Configuración** | `/settings` | `institutions`, `settings` | `C,R,U,D` | `C,R,U` | **Operativo** (firmas, sellos, 2FA, datos institucionales). |
| 28 | **Mi Perfil** | `/profile` | `users`, `uploads`, `two-factor` | `R,U` | `R,U` | **Completo** (edición de perfil, avatar y 2FA). |
| 29 | **Documentación** | `/documentation` | Estático | `N/A` | `R` | Manual de usuario integrado. |

### Resumen cuantitativo del CRUD
- **Backend (47 servicios):** **100%** de los módulos de negocio tienen servicios REST/WS operativos con `C,R,U,D` donde corresponde (40 de ellos sobre PostgreSQL/Knex, más servicios especializados de autenticación, PDF, uploads, respaldos, migración, analítica e IA).
- **Frontend (29 módulos operativos):**
  - **14 módulos** cuentan con **CRUD completo (`C,R,U,D`)** en interfaz.
  - **6 módulos** son solo lectura/creación por diseño (`dashboard`, `reports`, `audit-logs`, `profile`, `documentation`, `feedback`).
  - **9 módulos** tienen backend `C,R,U,D` completo pero les falta exponer **Eliminar (`D`)** o **Editar (`U`)** en la UI: `attendance` (faltan `U,D`), `students`, `staff`, `academic-years`, `exams`, `boletas`, `certificates`, `supplies`, `users` (falta `D`).
