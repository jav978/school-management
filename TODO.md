# TODO - Sistema de Gestión Escolar EduFlow (v2.4.0)

## ✅ Completado

### Frontend (Nuxt 4.4.8 + Vue 3.5 + Pinia 3 + Tailwind CSS)
- [x] Configuración de Nuxt 4, Nuxt UI y DaisyUI con soporte claro/oscuro
- [x] Layout institucional responsivo con Sidebar dinámico, Header, Omnisearch (⌘K) y navegación móvil
- [x] Autenticación completa: Login local, 2FA TOTP (RFC 6238), OAuth 2.0 (Google), Onboarding y Recuperación de contraseña
- [x] Guardia global de rutas (`auth.global.ts`) sincronizado 1:1 con la matriz RBAC de 6 roles (`admin`, `control_estudio`, `coordinator`, `teacher`, `student`, `parent`)
- [x] Dashboard personalizado por rol con selector dinámico de hijos para representantes
- [x] Gestión de Estudiantes (CRUD, expediente socioeconómico y planilla oficial de matrícula imprimible/PDF)
- [x] Gestión de Profesores, Personal Administrativo y Padres/Representantes (CRUD completo)
- [x] Gestión Académica MPPE: Materias por año/grado, Aulas e Instalaciones, Planificación Académica y Generador de Exámenes
- [x] Calificaciones, Boletas de Notas con código QR y Verificador Público (`/verificar-boleta/[code]`)
- [x] Diplomas, Certificados y Carnets Escolares con generación por lotes
- [x] Control de Asistencia modularizado con carga masiva optimizada (bulk upsert)
- [x] Horarios semanales por sección y plantillas de horario
- [x] Gestión Financiera y estados de cuenta
- [x] Comunicación, Avisos y Notificaciones
- [x] Listas de Útiles Escolares y buzón de sugerencias
- [x] Centro de Reportes Estadísticos con exportación multi-formato (PDF, Excel, Word, CSV)
- [x] Respaldos Diarios Automáticos y Asistente de Migración Histórica (5–20 años)
- [x] Métricas de Satisfacción (Feedback), Centro de Ayuda y Documentación de Arquitectura interactiva

### Backend (Feathers.js 5 + PostgreSQL 15 + Knex.js)
- [x] 37 servicios modulares REST y WebSockets (Socket.IO)
- [x] Esquema relacional `school.*` con 9 migraciones versionadas y soporte para Neon Cloud PostgreSQL / Vercel Serverless
- [x] Seguridad perimetral: Helmet, CORS, Rate Limiting (`authLimiter` y `apiLimiter`), Query Sanitizer anti-SQLi y manejador global de errores Zero-Crash
- [x] Control de sesión única activa en base de datos (`school.user_sessions`) y protección de escalamiento de privilegios

### Calidad y Documentación
- [x] Suite de pruebas E2E automatizadas con Playwright (29 especificaciones cubriendo seguridad, CRUDs reales y módulos M01–M25)
- [x] Documentación técnica de arquitectura (`docs/ARCHITECTURE.md`), PRD, TRD y guías de solución de problemas

## 📋 Próximas Evoluciones (Backlog Futuro)

### Funcionalidades Opcionales
- [ ] Notificaciones Push Web (Web Push API / Service Worker)
- [ ] Pasarela de pagos en línea integrada para aranceles y mensualidades
- [ ] App móvil nativa / PWA offline-first para toma de asistencia sin conexión

### Mejoras Técnicas Continuas
- [ ] Pruebas unitarias granulares adicionales para servicios internos de Feathers
- [ ] Caché distribuido opcional (Redis) para consultas agregadas de reportes masivos
- [ ] Telemetría y observabilidad en producción (OpenTelemetry)
