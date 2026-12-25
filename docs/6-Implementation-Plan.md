# 6. Implementation Plan & Roadmap — U.E. Colegio "Santa Luisa" (v2.0)

**Estado General:** Fases 1 a 5 **COMPLETADAS Y VERIFICADAS** (25 de diciembre de 2026)

---

## 1. Matriz de Fases Ejecutadas

| Fase | Alcance Principal | Estado | Migración / Artefacto Clave |
| :--- | :--- | :---: | :--- |
| **Fase 1 · Base Docker, Seguridad y Despliegue Cloud** | PostgreSQL 16 + Redis local, hooks de propiedad, analítica real, despliegue en AWS Amplify Gen 3 (`preview`) con Managed PostgreSQL gratuito. | Completada | `20261224000001_school_schema.sql`, `amplify.yml` |
| **Fase 2 · IAM Estandarizado por Correo + 2FA Telegram** | Login obligatorio por correo administrado por Dirección, cambio forzado de clave, políticas 2FA por rol, vinculación `@SantaLuisaAuthBot` con Advisory Lock. | Completada | `20261225000001_iam_telegram_2fa.sql` |
| **Fase 3 · Aislamiento RBAC + Evaluación Dual MPPE + Iconografía Monocromática** | Bloqueo `403` de finanzas/RRHH para docentes, Panel Docente aislado, escala vigesimal `1–20` y cualitativa `C/P/I -> A–E`, estandarización 100% Lucide monocromático (0 emojis, 0 iconos de color). | Completada | `20261225000002_rbac_dual_grading_mppe.sql` |
| **Fase 4 · Espacio Docente Avanzado y Registro Lineal** | Registro Lineal `C1–C10` + Acrónimos Permitidos, Plan de Evaluación por Momentos (`Evaluados/Total/Por Evaluar` + instrumentos), Distinciones, Incidencias de Aula, Boletas de Especialistas (Preescolar–6to), Video-Exámenes, Mensajería Directa y Videos de Ayuda. | Completada | `20261225000003_teacher_workspace_linear_gradebook.sql` |
| **Fase 5 · Horarios 3-Modelos, Colisiones, PDFKit Vectorial y Suite Documental (13 Docs)** | Horarios RBAC (Media 24h, Primaria 10h, Grado Profesor Guía 3er Año 38h), Borradores en blanco para lápiz, Detector de Colisiones (con rotación legal `G1/G2`), Motor PDF vectorial nativo `pdfkit` (`reports-pdf.js`) y documentación integral de 13 documentos. | Completada | `20261225000004_schedules_rbac_collisions_real_load.sql`, `reports-pdf.js` |

---

## 2. Fase 6 · Próxima Evolución (Q1–Q2 2027)

1. **SSO Google Workspace Educativo (Opcional):** Vincular cuentas institucionales `@santaluisa.edu.ve` manteniendo el modelo Admin-First para aprovisionamiento.
2. **Módulo Multi-Tenant SaaS (Comercialización a Otros Colegios):** Aislamiento por `institution_id` + subdominios automáticos (`colegio-x.educore.ve`) mediante Caddy TLS o Amplify Wildcard.
3. **Notificaciones Push/Telegram a Representantes:** Alertas automáticas al publicar boletas, registrar incidencias o validar pagos bimoneda.
4. **App Móvil PWA / Capacitor:** Acceso rápido para toma de asistencia en aula sin conexión y consulta de representantes.

---

## 3. Criterios de Aceptación y Calidad Continua

- **Migraciones verificadas en seco (Dry-Run):** Todas las migraciones SQL deben ejecutarse en secuencia limpia sobre una base PostgreSQL vacía antes de cualquier despliegue.
- **Pruebas automatizadas de RBAC y Colisiones:** Verificación continua de bloqueo `403` a docentes sobre finanzas/RRHH/edición de horarios y validación `409 Conflict` en colisiones.
- **Auditoría visual automática:** Conteo verificado en `0` emojis, `0` iconos de color y `0` cajas decorativas detrás de iconos.
- **Verificación de PDFs vectoriales:** Validación de encabezados `%PDF-1.` y `Content-Type: application/pdf` en los 8 reportes vectoriales oficiales.
