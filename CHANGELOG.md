# Changelog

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
