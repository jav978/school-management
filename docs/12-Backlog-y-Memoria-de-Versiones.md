# 12. Backlog Estratégico y Memoria de Versiones (Changelog)

**Proyecto:** Plataforma Escolar U.E. Colegio "Santa Luisa" (`school-management`)  
**Rama Oficial:** `main` (`git@github.com:jav978/school-management.git`)  
**Actualizado:** 25 de diciembre de 2026

---

## 1. Memoria de Versiones (Release History Verificada en Git)

### `v2.0.0` (25 de diciembre de 2026 — Release Actual)
- **Horarios RBAC 3-Modelos + Carga Real 2026–2027:** Implementación de vistas aisladas para Educación Media General (`24h`), Inicial y Primaria (`10h`) y Horario de Grado exclusivo para Profesor Guía (`3er Año Sección U · 40 bloques = 38 académicas + 2 Edc. de la Fe`, incluyendo recreo/almuerzo `13:25–13:45` y Química los miércoles de `13:45–15:15`).
- **Detector de Colisiones Horarias (`schedules.js`):** Validación en tiempo real (`action: 'validate'` y `409 Conflict`) contra duplicados, cruces de docente entre Media y Primaria, cruces de aula y cruces de sección — respetando la rotación paralela reglamentaria `G1` (Computación) ↔ `G2` (Educación Física).
- **Motor Nativo de PDFs Vectoriales (`PDFKit` · `reports-pdf.js`):** Generación 100% vectorial (sin capturas de pantalla) de Horarios Oficiales, Borradores en Blanco para lápiz (Media y Primaria), Sábana de Calificaciones `C1–C10` en 1 hoja, Plan de Evaluación por Momento y Propuesta Comercial SaaS.
- **Suite Documental Completa (13 Documentos):** Actualización de PRD, TRD, UI/UX, App-Flow, Arquitectura BD, Plan de Implementación, Propuesta Comercial, Diccionario de Datos (73 tablas), Casos de Uso/Git, Manual de Usuario, Protocolo VPS/Subdominios + Amplify, Backlog/Changelog y Plan de Negocios SaaS.

### `v1.8.0` · Commit `622450a` (25 de diciembre de 2026)
- **Espacio Docente Completo & Registro Lineal (`C1–C10`):** Matriz lineal con `Acum`, `+P Acum`, `->P`, `Final Cohorte`, Acrónimos Permitidos y Sábana PDF 1-página con DEA `S0098D0101` / RIF `J-31562801-5`.
- **Plan de Evaluación por Momentos:** Pestañas `1er/2do/3er Momento`, contador de ítems, barra `Evaluados / Total / Por Evaluar` y adjunto de instrumentos de evaluación.
- **Módulos Nuevos:** Estudiantes Sobresalientes (`/distinctions`), Incidencias de Aula (`/behavior`), Boletas de Especialistas Preescolar–6to (`/specialist-boletas`), Video-Exámenes (`/video-exams`), Mensajería Directa (`/message-contacts`) y Videos de Ayuda contextuales (`/help`).
- **Auditoría Global de Iconografía:** `0` emojis, `0` iconos de color y `0` cajas detrás de iconos en todo el frontend.

### `v1.7.0` · Commit `fcb32c3` (25 de diciembre de 2026)
- **Aislamiento RBAC Zero-Leak:** Bloqueo HTTP `403` a docentes sobre pagos, aranceles, docentes, personal y usuarios; Panel Docente exclusivo sin KPIs financieros.
- **Evaluación Dual MPPE:** Soporte nativo para escala vigesimal `1–20` (Media General) y cualitativa `C/P/I -> A–E` (Inicial/Primaria).

### `v1.6.0` · Commits `c6d33c2` → `adf2346` (25 de diciembre de 2026)
- **IAM Admin-First por Correo + 2FA Telegram (`@SantaLuisaAuthBot`):** Login estandarizado por correo, cambio forzado de contraseña, políticas 2FA por rol, limpieza de cookies obsoletas (`847c0e3`) y serialización de `getUpdates` con PostgreSQL Advisory Lock (`adf2346`) para compatibilidad total con CloudFront/Amplify.

### `v1.5.0` · Commits `d7cdd6f`, `7921830`, `b986865` (24–25 de diciembre de 2026)
- **Infraestructura AWS Amplify Gen 3:** Despliegue full-stack Nuxt 4 + Node.js API + Managed PostgreSQL gratuito con esquema `school` completo y aliases ESM explícitos (`scule`, `perfect-debounce`).

### `v1.4.0` · Commits `814aa0c`, `6c2d02b` (24 de diciembre de 2026)
- **Base Docker Local, Auditoría y Analítica Real:** PostgreSQL 16 + Redis en Docker, hooks de propiedad, módulo de analítica/reportes conectados 100% a base de datos real e integración inicial de IA.

---

## 2. Backlog Priorizado (Próximas Iteraciones 2027)

| ID | Prioridad | Módulo / Iniciativa | Descripción Funcional | Estimación |
| :---: | :---: | :--- | :--- | :---: |
| **BL-01** | Alta (P1) | SSO Google Workspace Educativo | Vincular cuentas `@santaluisa.edu.ve` al login por correo manteniendo control Admin-First (`google_sub` ya previsto en `school.users`). | 1 semana |
| **BL-02** | Alta (P1) | Notificaciones Automáticas Telegram a Representantes | Envío automático al representante vía `@SantaLuisaAuthBot` cuando se publica una boleta, se valida un pago o se registra una incidencia. | 1 semana |
| **BL-03** | Alta (P1) | Boleta Consolidada PDFKit (Todas las Materias) | Reporte vectorial oficial de fin de momento consolidando las notas de todas las materias y observaciones del Profesor Guía en 1 boletín oficial MPPE. | 1.5 semanas |
| **BL-04** | Media (P2) | Exportación Masiva Sábanas ZIP por Grado | Permitir a Control de Estudios descargar en un solo `.zip` todas las sábanas vectoriales de un grado al cierre de cada momento. | 4 días |
| **BL-05** | Media (P2) | Modo Multi-Tenant SaaS Automatizado | Panel super-admin para aprovisionar nuevos colegios (`institution_id`), subdominios Caddy y branding en menos de 5 minutos. | 2 semanas |
| **BL-06** | Media (P2) | Asistencia Rápida PWA Offline-First | Captura de asistencia diaria desde celular del docente con sincronización automática al recuperar conexión. | 2 semanas |
| **BL-07** | Baja (P3) | Integración Pasarela Pago Móvil / Zelle Conciliación Semi-Automática | Lectura de comprobantes bancarios para acelerar la aprobación de solvencia en Administración. | 2 semanas |
