# Changelog

## [2.1.0] - 2026-12-23

### Added
- Motor de **Migración SQL Multi-Motor (`sql-migration-engine.js`)** y asistente visual **`SqlMigrationWizard.vue`** en `/backups` con soporte para scripts `.sql` de **PostgreSQL (`INSERT` + `COPY FROM stdin`)**, **MySQL/MariaDB** y **SQL Server (T-SQL)**, validación obligatoria de integridad en **6 capas** (seguridad anti-`DROP`/`TRUNCATE`/`DELETE`, aridad, tipos/dominio, duplicados, orden topológico FK y **prueba transaccional real `BEGIN` → `INSERT` → `ROLLBACK`**), snapshot preventivo y ejecución atómica ACID.
- Servicio backend `ai-insights` con SDK oficial `@google/genai` (Interactions API `gemini-helium`) y respaldo determinístico en tiempo real sobre PostgreSQL.
- Componente `AiCopilotCard.vue` integrado en `/dashboard` y síntesis ejecutiva IA integrable en previsualización/exportación de `/reports`.
- Componente `ui-chart` (`Chart.vue`) con gráficos SVG responsivos (barras, barras agrupadas, barras horizontales y líneas).
- Pantalla `/auth/login` rediseñada con diseño dividido institucional responsivo y loader animado de inicio de sesión.
- Módulo de reporte oficial de **Finanzas, recaudación y pagos** (10 módulos reales en `/reports`).
- Documentación completa de casos de uso por rol, ciclo de vida de sesión y matriz CRUD (`docs/8-Casos-De-Uso-Y-Matriz-CRUD.md`).

### Fixed
- Aislamiento por propietario (anti-IDOR) para roles `student` y `parent` en `students`, `grades`, `report-cards`, `payments` y `student-fees`.
- Conciliación automática de `payments` verificados hacia `student_fees` (desbloqueo automático de solvencia) y persistencia de `student_id`, `amount_bs`, `exchange_rate` y `bank_destination`.
- Validación Zod parcial en `PATCH /academic-years/:id` y declaración explícita de `zod` y `@google/genai` en `backend/package.json`.
- Eliminación de datos mock, conteos ficticios y promedios hardcodeados en `/reports`, y corrección del mapeo de género `male`/`female`.
- Buscador móvil con resultados visibles y selector móvil de representado en `Header.vue`; `BottomNav.vue` adaptado dinámicamente por rol; corrección de hidratación del botón de tema en `/auth/login`.

## [1.0.0] - 2024-03-20

### Added
- Configuración inicial del proyecto
- Frontend con Nuxt.js 3 y Tailwind CSS
- Backend con Feathers.js y PostgreSQL
- Sistema de autenticación JWT
- Componentes UI reutilizables
- Módulos principales:
  - Dashboard con estadísticas
  - Gestión de estudiantes
  - Gestión de profesores
  - Calificaciones
  - Control de asistencia
  - Horarios
  - Gestión financiera
  - Comunicación
  - Reportes
- Scripts de automatización
- Documentación inicial

### Changed
- N/A

### Deprecated
- N/A

### Removed
- N/A

### Fixed
- N/A

### Security
- Autenticación JWT implementada
- Guards de autenticación en rutas
