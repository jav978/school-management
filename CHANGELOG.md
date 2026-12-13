# Changelog

## [2.5.0] - 2026-11-15

### Added
- **Infraestructura de calidad (W0)**: ESLint configurado y en verde (0 errores), Vitest en backend y frontend, scripts `npm run lint`, `npm run test:unit`, `npm run verify:schema` y `npm run dump:schema`.
- **Lógica crítica como módulos puros testeables** (`backend/src/lib/`): escala de calificación MPPE (`grading-scale.js`), firma criptográfica de boletas (`boleta-signing.js`), regla del 100% del plan de evaluación (`evaluation-weights.js`) y resolución de audiencia de comunicados (`audience.js`).
- **Suite unitaria**: 69 pruebas (49 backend + 20 frontend) sobre lógica crítica, incluidos 14 casos de segmentación de audiencia.
- **Esquema canónico versionado**: `docs/school_db.sql` regenerado desde la base de producción (57 tablas + 4 vistas) y verificador de paridad `backend/scripts/verify-schema.js`; script reproducible `scripts/dump-schema.sh`.
- **CI/CD real**: `.github/workflows/ci.yml` con job de calidad (lint + unitarios + build) y job E2E sobre PostgreSQL limpio (aplica el esquema canónico, siembra datos, verifica paridad y ejecuta Playwright).
- **Messaging institucional (W1)**: servicio `conversations` con bandeja, no leídos y acuses de lectura; `messages` con aislamiento por participante; `notifications` aisladas por usuario con método propio `markAllRead`.
- **Segmentación de circulares**: `announcement_targets` activa (por rol, grado, sección o usuario), con migración `011` que habilita el direccionamiento por rol.
- **Spec E2E 38** (`tests/e2e/specs/38-communication-rbac.spec.ts`): segmentación, permisos de publicación, aislamiento de notificaciones y de conversaciones.

### Changed
- **Auditoría por módulos con ficha de 5 capas** (seguridad, integridad, casos de uso por rol, UX, calidad): `docs/AUDITORIA-M15-COMUNICACION.md` y `module_review_tracker.md` actualizados.
- **Verificación de firma de boletas corregida**: la autenticidad ya solo se concede cuando la firma HMAC del servidor coincide; antes bastaba un prefijo `SL-BOL-`.
- **Re-emisión de boletas idempotente**: emitir de nuevo la boleta vigente de un estudiante actualiza y re-sella la misma fila en lugar de fallar por colisión del índice único.
- **Escala MPPE unificada**: A (18-20), B (14-17), C (10-13), D (7-9) y **E (0-6)** — antes D y E se confundían y la reprobación no se distinguía.

### Fixed
- **Enriquecimiento de perfil en el login**: los docentes y estudiantes perdían su nombre y avatar porque se consultaba una columna `email` inexistente en `school.teachers` y `school.students` (ahora `email_personal`).
- **Re-emisión de boletas**: emitir una boleta idéntica devolvía 500 por violación del índice único `report_cards_verification_code_unique`.
- **Escala literal divergente**: `grades.js` y `report-cards.js` usaban escalas distintas y ninguna contemplaba la nota E.
- **Service huérfano `schedule-templates`**: apuntaba a una tabla inexistente (error 500 en `/schedule-templates`); retirado y devuelto al backlog.
- **Seed con credencial personal**: `backend/seeds/001_sample_data.js` contenía un password real versionado; sustituido por la clave genérica de pruebas y roles unificados (`control_estudio`, `coordinator`).
- **Paridad de los seeds**: `knex seed:run` fallaba con el seed 002 (catálogo duplicado); CI usa `--specific 001_sample_data.js`.
- **Endpoint de salud**: informa el motor real de base de datos en lugar de un texto fijo.

---

## [2.4.0] - 2026-10-31

### Added
- **Respaldos y Migración Histórica (`/backups`)**: Copias de seguridad bajo demanda, programación diaria nocturna, snapshots de emergencia y asistente de migración histórica (5 a 20 años).
- **Centro de Reportes Multi-Formato (`/reports`)**: Estadísticas demográficas del plantel, previsualizador oficial y exportación a PDF, Excel, Word y CSV.
- **Listas de Útiles Escolares y Sugerencias (`/supplies`)**: Gestión por nivel/grado, descarga pública/privada en PDF y buzón de sugerencias.
- **Métricas de Satisfacción y Feedback (`/feedback`)**: Evaluación de plataforma e índice de calidad institucional.
- **Carnets, Certificados y Boletas QR (`/idcards`, `/certificates`, `/boletas`, `/verificar-boleta/[code]`)**: Generación individual y por lotes con validación pública por QR.
- **Autenticación Avanzada y Seguridad**: Verificación en dos pasos TOTP (RFC 6238) con códigos de respaldo, OAuth con Google, recuperación de contraseña y control de sesión única activa (`school.user_sessions`).
- **Suite E2E Playwright Completa**: 29 especificaciones E2E cubriendo auditoría de seguridad (`TC-SEC-01` a `TC-SEC-07`) y módulos M01 a M25.

### Changed
- **Arquitectura Frontend actualizada a Nuxt 4.4.8 (Vue 3.5 + Pinia 3 + Tailwind CSS 4.3 + Nuxt UI 4.9)**.
- **Adaptación Serverless y Cloud DB**: Compatibilidad de backend con Vercel Serverless y Neon PostgreSQL manteniendo soporte Docker y ejecución local.
- **Asistencia Modularizada (`/attendance`)**: Componentes desacoplados y operación de guardado masivo (`bulk upsert`).

### Fixed
- **Sincronización 1:1 de Guardia RBAC (`frontend/middleware/auth.global.ts`)**: Alineación completa de `restrictedRoutes` con `Sidebar.vue`, corrigiendo las rutas `/planning` y `/classrooms`, habilitando `teacher` en `/reports` y bloqueando el acceso directo por URL a módulos administrativos para roles no autorizados.
- **Seguridad de Cookies en 2FA (`frontend/stores/auth.js`)**: Cálculo dinámico del atributo `secure` (`isSecure`) al emitir `session_token` y `session_id` tras superar el desafío 2FA.

---

## [1.0.0] - 2024-03-20

### Added
- Configuración inicial del proyecto
- Frontend con Nuxt.js y Tailwind CSS
- Backend con Feathers.js y PostgreSQL
- Sistema de autenticación JWT
- Componentes UI reutilizables y módulos base (Dashboard, Estudiantes, Profesores, Calificaciones, Asistencia, Horarios, Finanzas, Comunicación, Reportes)
