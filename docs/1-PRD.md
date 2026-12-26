# 1. Product Requirements Document (PRD) — Plataforma Escolar U.E. Colegio "Santa Luisa" (v2.0)

**Institución:** Unidad Educativa Colegio "Santa Luisa" (Caracas, Venezuela)  
**Código DEA:** `S0098D0101` | **RIF:** `J-31562801-5` | **Normativa:** MPPE Venezuela  
**Versión:** 2.0.0 — Producción Cloud (AWS Amplify Gen 3) & VPS Self-Hosted  
**Fecha de actualización:** 25 de diciembre de 2026

---

## 1. Visión y Propósito del Producto

Centralizar en una plataforma web moderna, rápida y estrictamente auditada toda la gestión académica, administrativa, de convivencia y financiera de la **U.E. Colegio "Santa Luisa"**, cubriendo los tres subsistemas oficiales del Ministerio del Poder Popular para la Educación (MPPE):
- **Educación Inicial (Preescolar)**
- **Educación Primaria (1er a 6to Grado)**
- **Educación Media General (1er a 5to Año)**

El producto elimina procesos manuales propensos a error (hojas de cálculo aisladas, colisiones horarias, capturas de pantalla de baja calidad como reportes y fuga de información financiera hacia roles no autorizados), garantizando trazabilidad total, seguridad bancaria con 2FA gratuito vía Telegram y emisión nativa de reportes PDF vectoriales de grado institucional.

---

## 2. Personas y Matriz de Control de Acceso (RBAC Zero-Leak)

| Rol (`school.users.role`) | Alcance Autorizado | Restricciones Críticas (Zero-Leak) |
| :--- | :--- | :--- |
| **`admin` (Dirección / Administrador)** | Gestión total: Identidad (IAM), políticas 2FA, finanzas/cobranzas bimoneda, personal, horarios globales, auditoría forense y Propuesta/Reportes SaaS. | Ninguna; todas sus acciones quedan registradas en `school.audit_logs`. |
| **`control_estudio` / `coordinator`** | Matrícula, cátedras, horarios con detector de colisiones, planes de evaluación, sábanas de calificaciones, boletas y constancias oficiales. | Sin modificación de credenciales administrativas ni borrado de auditoría. |
| **`teacher` (Docente / Profesor Guía)** | **Exclusivamente** sus cátedras asignadas, plan de evaluación por momentos, registro lineal `C1–C10`, nómina de sus secciones, tareas, incidencias, distinciones, boletas de especialistas (Preescolar–6to), video-exámenes, mensajería directa y **su propio horario** (Media General y/o Primaria). Si es **Profesor Guía** (`homeroom_teacher_id`), visualiza **exclusivamente** el horario semanal de su grado guía (ej. 3er Año). | **Bloqueo HTTP 403 estricto** sobre pagos (`/payments`), tipos de arancel (`/fee-types`), nómina de docentes (`/teachers`), personal (`/staff`), gestión de usuarios (`/users`), Propuesta Comercial SaaS y edición de horarios (`POST/PATCH/DELETE /schedules`). Nunca ve materias ni horarios de otros docentes o grados ajenos. |
| **`parent` (Representante)** | Seguimiento académico de sus hijos vinculados, horario de sección, estado de cuenta/solvencia, recibos y comunicación institucional. | Solo accede a estudiantes vinculados en `school.student_parents`. |
| **`student` (Estudiante)** | Consulta de calificaciones, tareas, video-exámenes, horario de su sección y constancias. | Solo lectura de su propio expediente y entregas propias. |

---

## 3. Requerimientos Funcionales Core (v2.0 Implementada)

### 3.1 Identidad, Autenticación Estandarizada y 2FA Telegram (Admin-First)
- **Login único por correo electrónico:** Estandarizado para todos los usuarios; el administrador crea y gestiona las cuentas y políticas de seguridad por rol (`role_security_policies`).
- **Cambio forzado de contraseña:** En primer ingreso (`must_change_password = true`), se obliga a establecer clave robusta antes de desbloquear el panel.
- **2FA gratuito vía Telegram Bot (`@SantaLuisaAuthBot`):** Vinculación por comando `/start <código>` con bloqueo advisory en PostgreSQL para compatibilidad con CloudFront/Amplify y emisión de códigos OTP de 6 dígitos en tiempo real (`$0` costo SMS).
- **Sesión única activa (`user_sessions`):** Invalidación automática de sesiones previas al iniciar sesión en otro dispositivo.

### 3.2 Sistema Dual de Evaluación MPPE y Espacio de Trabajo Docente
- **Plan de Evaluación por Momentos (`1er`, `2do`, `3er Momento`):** Temas/competencias `C1–C10`, código de 6 dígitos, actividad, ponderación (`20 Pts / 100%`), fecha, barra resumen (`Evaluados / Total / Por Evaluar`), duplicación entre momentos y carga de instrumentos de evaluación adjuntos (PDF/DOCX/imágenes).
- **Registro Lineal de Calificaciones (`C1–C10`):**
  - **Educación Media General:** Escala vigesimal `1–20` ponderada (`Acum`, `+P Acum`, `->P`, `Final Cohorte`), acrónimos `NP` / `NA`.
  - **Educación Inicial y Primaria:** Escala cualitativa por competencias `C` (Consolidado), `P` (En Proceso), `I` (Iniciado), `NE`, `NA` con conversión determinista a literal MPPE `A–E`.
  - Modal de **Acrónimos Permitidos** y exportación en 1 clic a **Sábana de Calificaciones PDF vectorial (1 página)**.
- **Boletas de Especialistas (Preescolar a 6to Grado):** Modelo híbrido con competencias descriptivas y/o adjunto PDF firmado.
- **Módulos Complementarios del Docente:** Distinciones a estudiantes sobresalientes (`/distinctions`), reportes de incidencias de aula y estudiante (`/behavior`), video-exámenes asíncronos/en vivo (`/video-exams`), mensajería directa con directorio escolar (`/communication`) y videos tutoriales de ayuda contextuales (`HelpVideoButton` + `/help`).

### 3.3 Gestión de Horarios 3-Modelos, Flujo en Borrador y Detector de Colisiones
- **Tres vistas estructuradas (bloques de 45 minutos):**
  1. **Horario Docente — Educación Media General** (ej. 24 horas académicas: 1er a 5to Año, rotaciones `G1`/`G2` con Educación Física, Orientación y horas administrativas).
  2. **Horario Docente — Inicial y Primaria** (ej. 10 horas académicas: Acto Espiritual y Cívico, Preescolar/1°/2°/3° = 1 bloque 45m, 4°/5°/6° = 2 bloques G1/G2 90m).
  3. **Horario de Grado (Profesor Guía)** (ej. 3er Año Sección U: 40 bloques semanales = 38 académicas + 2 Edc. de la Fe, incluyendo recreo/almuerzo de tarde `13:25–13:45` y bloques de tarde `13:45–15:15`, visible únicamente para el Profesor Guía asignado).
- **Flujo histórico digitalizado (Borrador a Lápiz):** Generación nativa en PDF de **Cuadrículas en Blanco** (Media y Primaria) para que el docente anote a lápiz su disponibilidad antes de transcribirla con Control de Estudios.
- **Detector de Colisiones en Tiempo Real (`POST /schedules` `action: 'validate'` y `409 Conflict`):** Valida intervalos superpuestos (`startA < endB && startB < endA`) detectando:
  - `DUPLICATE_BLOCK` (registro duplicado exacto).
  - `TEACHER_COLLISION` (cruce de horario del mismo docente incluso entre Media General y Primaria).
  - `SECTION_COLLISION` (cruce de sección, permitiendo explícitamente la **rotación paralela legal `G1` + `G2`** entre Computación y Educación Física).
  - `CLASSROOM_COLLISION` (solapamiento de aula o laboratorio específico).

### 3.4 Motor de Reportes PDF Vectoriales Oficiales (`PDFKit`)
Todos los documentos oficiales se generan en el servidor mediante **vectores nativos** (texto seleccionable, líneas nítidas, escudo `logocolegio.png`, código DEA `S0098D0101` y RIF `J-31562801-5`), sin capturas de pantalla:
- Horario Docente Media General / Primaria / Grado Profesor Guía (`GET /reports-pdf/schedule`).
- Borrador en Blanco de Disponibilidad Horaria Media y Primaria.
- Sábana de Calificaciones 1-página con leyenda `C1–C10` (`GET /reports-pdf/sabana`).
- Plan de Evaluación por Momento (`GET /reports-pdf/evaluation-plan`).
- Propuesta Comercial y Análisis de Costos SaaS (`GET /reports-pdf/commercial-proposal`, restringido a roles directivos).

### 3.5 Cobranzas Bimoneda (USD/VES) y Verificación QR
- Tasa oficial BCV (`school.exchange_rates`), conciliación de pagos, control de solvencia y bloqueo automático de constancias en casos de morosidad configurada.
- Verificación pública de autenticidad de documentos vía QR (`/verify`).

---

## 4. Requerimientos No Funcionales

- **Rendimiento:** Tiempo de respuesta API `< 250 ms` p95; generación de PDF vectorial `< 400 ms`.
- **Consistencia Visual:** 100% iconografía monocromática Lucide sin emojis, sin iconos de color y sin recuadros de fondo decorativos.
- **Portabilidad Cloud/VPS:** Cero dependencia de binarios del sistema operativo (como headless Chrome) para los reportes vectoriales oficiales; despliegue probado tanto en **AWS Amplify Gen 3** como en **VPS Linux con Docker + Caddy TLS**.
