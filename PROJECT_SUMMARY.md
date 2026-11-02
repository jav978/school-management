# Resumen del Sistema de Gestión Escolar — EduFlow v2.4.0

## 🎯 Objetivo
Sistema web integral para la gestión académica, administrativa y financiera de la **U.E. Colegio "Santa Luisa"** (200–1000 estudiantes), adaptado al currículo oficial MPPE de Venezuela.

## 🛠️ Stack Tecnológico

### Frontend
- **Framework**: Nuxt 4.4.8 (Vue 3.5 Composition API)
- **Estilos y UI**: Tailwind CSS 4.3, `@nuxt/ui` 4.9, DaisyUI 5.6
- **Estado**: Pinia 3 (`auth`, `students`, `teachers`, `grades`, `attendance`, `schedules`, `payments`, `messages`)
- **Utilidades Clave**: `html2pdf.js` (boletas, fichas y reportes), `qrcode` (verificación criptográfica de boletas y 2FA), multi-idioma ES/EN (`useLanguage.ts`) y Omnisearch (`⌘K`).

### Backend
- **Framework**: Feathers.js 5 (Dove) sobre Express y Socket.IO
- **Base de Datos**: PostgreSQL 15 (Esquema `school.*`, compatible con Docker local y Neon Cloud SSL)
- **Query Builder & Migraciones**: Knex.js 3.3 (9 migraciones evolutivas)
- **Seguridad**: JWT (HS256) + Sesión Única Activa (`school.user_sessions`), 2FA TOTP (`otplib` RFC 6238), OAuth 2.0 (Google), `helmet`, `express-rate-limit` y sanitizador anti-SQLi.

## 📁 Estructura Principal del Proyecto

```
school-management/
├── frontend/                  # Aplicación Nuxt 4 (Puerto Dev: 3001)
│   ├── components/           # Componentes UI, layout, asistencia, certificados y feedback
│   ├── composables/          # 11 composables (useApi, useInstitution, useOmnisearch, usePdfExport...)
│   ├── layouts/              # Layout institucional responsivo con soporte de impresión
│   ├── middleware/           # Guardia global RBAC y 2FA (auth.global.ts)
│   ├── pages/                # 34 páginas distribuidas en 24 módulos
│   ├── stores/               # 8 stores de Pinia
│   └── utils/                # Validadores, helpers y exportadores multi-formato
├── backend/                   # API Feathers.js 5 (Puerto Dev: 3031)
│   ├── src/
│   │   ├── services/        # 37 servicios modulares de negocio
│   │   ├── hooks/           # Hooks de autenticación, RBAC y validación
│   │   ├── middleware/      # Rate limiter, query sanitizer y error handler Zero-Crash
│   │   └── database.js      # Configuración de pool Knex (Local / Neon Cloud)
│   ├── migrations/          # 9 migraciones SQL/Knex (001 a 009)
│   └── scripts/             # Semillas curriculares MPPE y utilidades de verificación
├── tests/e2e/                 # Suite Playwright E2E (29 archivos .spec.ts)
└── docs/                      # Documentación de arquitectura, PRD, TRD y esquemas
```

## 🔐 Roles y Control de Acceso (RBAC)

El sistema implementa 6 roles sincronizados entre el menú lateral (`Sidebar.vue`), el guardia de rutas (`auth.global.ts`) y los hooks del backend (`hooks/auth.js`):

1. **`admin`**: Acceso total a los 24 módulos, configuración institucional, usuarios y respaldos.
2. **`control_estudio`**: Gestión de estudiantes, personal, horarios, calificaciones, boletas, certificados, carnets y reportes.
3. **`coordinator`**: Supervisión académica, planificación, aulas, horarios, exámenes, reportes y métricas de satisfacción.
4. **`teacher`**: Planificación académica, generador de exámenes, carga de calificaciones, control de asistencia, reportes y consulta de estudiantes/padres.
5. **`student`**: Panel estudiantil, materias cursadas, horario personal, calificaciones, boletas, asistencia, lista de útiles y avisos.
6. **`parent`**: Panel de representante con selector de hijos vinculados, estado de cuenta/finanzas, boletas, calificaciones, horario, asistencia y lista de útiles.

## 🧪 Pruebas Automatizadas (Playwright E2E)

```bash
npm run test:e2e          # Ejecuta la suite completa de 29 specs E2E
npm run test:e2e:headed   # Ejecución visual en navegador
npm run test:e2e:report   # Abre el reporte HTML interactivo
```

## 📄 Licencia
Este proyecto está licenciado bajo la **Licencia MIT**.
