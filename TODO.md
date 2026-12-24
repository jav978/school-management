# TODO - Sistema de Gestión Escolar (U.E. Colegio "Santa Luisa")

**Actualizado:** 2026-12-23

## ✅ Completado (v2.0 – v2.1)

### Seguridad, Backend y Ciclos de Vida
- [x] Arquitectura Feathers.js 5 + PostgreSQL (`school` schema) + Redis Cache + 47 servicios REST/WS
- [x] Autenticación JWT con sesión única activa (`user_sessions`), 2FA TOTP, OAuth Google y recuperación de contraseña
- [x] Control de acceso basado en roles (RBAC) en los servicios del backend
- [x] Aislamiento por propietario (anti-IDOR) para roles `student` y `parent` en `students`, `grades`, `report-cards`, `payments` y `student-fees` (`backend/src/hooks/ownership.js`)
- [x] Gate de solvencia financiera server-side en `report-cards.js` + verificación pública QR (`/verificar-boleta/[code]`)
- [x] Conciliación automática `payments` → `student_fees` al aprobar pagos (`verificado`) y persistencia de `student_id`, `amount_bs`, `exchange_rate`, `bank_destination`
- [x] Reparación de `PATCH /academic-years/:id` con esquema Zod parcial y declaración explícita de `zod` en `backend/package.json`
- [x] Integración oficial de **Gemini API (`@google/genai` + Interactions API `gemini-helium`)** en `backend/src/services/ai-insights.js` con analítica determinística de respaldo desde PostgreSQL
- [x] Motor de **Migración SQL Multi-Motor (PostgreSQL, MySQL/MariaDB y SQL Server T-SQL)** con validador obligatorio de integridad en **6 capas + Dry-Run transaccional `ROLLBACK`** y ejecución ACID con snapshot preventivo (`sql-migration-engine.js` + `SqlMigrationWizard.vue` en `/backups`)

### Frontend, Diseño Responsivo, Reportes y Métricas
- [x] Nuxt 4 + Vue 3 + Pinia + Tailwind CSS + `lucide-vue-next` (`DESIGN.md` v2.0)
- [x] Login rediseñado con layout dividido responsivo, **loader institucional animado**, corrección de hidratación del botón de tema y áreas táctiles ≥ 44px
- [x] Componente `ui-chart` (`frontend/components/ui/Chart.vue`) con gráficos SVG reales responsivos (barras, barras agrupadas, barras horizontales y líneas)
- [x] Copiloto de Analítica y Alertas (`frontend/components/analytics/AiCopilotCard.vue`) integrado en `/dashboard` y previsualización de `/reports`
- [x] Reconstrucción de `/reports` con 10 módulos 100% reales (incluyendo Finanzas), gráficos SVG, cálculo real de edad/antigüedad/género, año escolar dinámico y exportación PDF/Excel/Word/CSV
- [x] Correcciones responsivas móviles en `Header.vue` (resultados de búsqueda móvil y selector de hijo para padres) y `BottomNav.vue` (navegación adaptada por rol)
- [x] Documentación actualizada con casos de uso por rol, ciclo de vida de sesión y matriz CRUD (`docs/8-Casos-De-Uso-Y-Matriz-CRUD.md`)

---

## 📋 Pendiente para el Equipo

### P1 — Completar CRUD de UI y Auditoría
- [ ] Exponer acciones de **Editar/Eliminar (`U,D`)** en `frontend/pages/attendance/index.vue`
- [ ] Exponer acción de **Eliminar / Desactivar (`D`)** con diálogo de confirmación en UI para: `students`, `staff`, `academic-years`, `exams`, `boletas`, `certificates`, `supplies` y `users`
- [ ] Agregar `capturePreviousState` + `recordAuditLog` en `attendance.js`, `exams.js`, `schedules.js`, `certificates.js` y `users.js`
- [ ] Implementar bloqueo de edición de notas en lapsos cerrados (`terms.is_closed`) salvo permiso de Control de Estudios

### P2 — Unificación Visual (`DESIGN.md` v2.0) y Validación
- [ ] Migrar las pantallas heredadas restantes (`finance`, `idcards`, `students`, `teachers`, `planning`, `grades`, `boletas`, `certificates`, `schedules`) al sistema de diseño v2.0 (retirar emojis en chrome, gradientes heredados y `<div>` clickeables)
- [ ] Reemplazar referencias residuales a `2025-2026` por el año escolar activo de `/academic-years` en `boletas`, `certificates`, `planning`, `schedules` y `verificar-boleta`
- [ ] Extender validación reactiva `useZodForm` a los formularios de `students`, `finance`, `grades`, `parents` y `teachers`
- [ ] Configurar `GEMINI_API_KEY` en `backend/.env` para activar generación narrativa con Gemini Helium (y evaluar Opción B: lector multimodal de comprobantes de Pago Móvil en `/finance`)

### P3 — Pruebas Automatizadas y Producción
- [ ] Crear suite de pruebas unitarias/integración en `backend/` (`npm test`) cubriendo notas MPPE, gate de solvencia, conciliación de pagos y aislamiento IDOR
- [ ] Ejecutar y estabilizar los 28 specs E2E de Playwright en pipeline CI
- [ ] Unificar puertos y nombres de BD entre `docker-compose.yml` y entornos `.env` locales y preparar despliegue en VPS con HTTPS y respaldos cifrados fuera de sitio
