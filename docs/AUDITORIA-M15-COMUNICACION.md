# Auditoría M15 — Comunicación y Avisos Institucionales

**Módulo:** `/communication` · **Servicios:** `announcements`, `messages`, `notifications`, `events`
**Fecha:** 2026-11-15 · **Método:** ficha de 5 capas (seguridad, integridad, casos de uso, UX, calidad)
**Estado del módulo:** 🔴 criticamente insuficiente (≈25% de lo que exige el PRD 15)

---

## 1. Resumen ejecutivo

El PRD (módulo 15) exige cuatro cosas: **bandeja de mensajes directos**, **circulares institucionales**, **notificaciones en campana** y **bitácora de eventos**. El código entrega solo los circulares, y sin segmentar por audiencia.

Peor: los servicios que sí existen y que no tienen interfaz (`messages`, `notifications`) **no aplican aislamiento por usuario**, de modo que cualquier usuario autenticado —incluidos alumnos y representantes— puede leer y modificar datos de terceros. El modelo de datos correcto (`conversations`, `conversation_participants`, `messages`, `message_receipts`, `announcement_targets`, `announcement_reads`) **ya existe en la base de datos y está sin usar**.

| Capa | Veredicto |
|---|---|
| 1 · Seguridad / RBAC | 🔴 4 hallazgos críticos, 2 altos |
| 2 · Integridad de datos | 🟠 4 hallazgos altos, 2 medios |
| 3 · Casos de uso por rol | 🔴 1 de 7 casos funciona |
| 4 · UX / Diseño | 🟠 Por verificar con la app en marcha |
| 5 · Calidad | 🟠 4 de 4 specs cubren solo CRUD de circulares |

---

## 2. Qué existe hoy

| Pieza | Estado | Ubicación |
|---|---|---|
| Tablas `conversations`, `conversation_participants`, `messages`, `message_receipts` | ✅ En BD, **sin servicio ni UI** | `docs/school_db.sql` |
| Tabla `announcement_targets` (audiencia: rol/grado/sección/usuario) | ✅ En BD, **nunca consultada** | `docs/school_db.sql` |
| Tabla `announcement_reads` (acuse de lectura) | ✅ En BD, **sin servicio** | `docs/school_db.sql` |
| Servicio `announcements` | 🟠 Funcional pero sin segmentación | `backend/src/services/announcements.js` |
| Servicio `messages` | 🔴 Sin scoping por participante | `backend/src/services/messages.js` |
| Servicio `notifications` | 🔴 Sin scoping por `user_id` | `backend/src/services/notifications.js` |
| UI `/communication` | 🟠 Solo circulares; `canManage` incluye `teacher` | `frontend/pages/communication/index.vue` |
| Campana de notificaciones | ❌ No existe | — |
| Bandeja de mensajes | ❌ No existe | — |
| Bitácora de eventos | ❌ No existe | — |

---

## 3. Capa 1 · Seguridad / RBAC

| # | Hallazgo | Severidad | Evidencia |
|---|---|---|---|
| S1 | **`messages` sin aislamiento.** `find/get/patch/remove` delegan en `super.*`, sin filtro por participante ni `restrictToRoles` → cualquier autenticado lee, edita y borra mensajes ajenos | 🔴 Crítica | `backend/src/services/messages.js:5-23,40-44` |
| S2 | **`notifications` sin scoping.** Solo `authenticateHook`, pero la tabla tiene `user_id` → cualquier usuario lee notificaciones ajenas (título, cuerpo, `data`, `action_url`) | 🔴 Crítica | `notifications.js:40-44` + `docs/school_db.sql` (tabla `notifications`) |
| S3 | **Circulares sin segmentar.** `announcement_targets` existe con `target_type` (`all`, `role`, `class`, `grade`, `specific_user`) pero `announcements.find` nunca la consulta → un circular dirigido a docentes lo ven alumnos y representantes | 🔴 Crítica | `announcements.js:7-43` |
| S4 | **Servicios huérfanos sin control.** `messages` y `notifications` están expuestos a los 6 roles; `events` solo protege escrituras | 🔴 Crítica | `messages.js`, `notifications.js`, `events.js:42-46` |
| S5 | **UI más permisiva que la API.** `canManage` incluye `'teacher'`, pero el backend solo permite crear/editar/eliminar circulares a `admin`, `control_estudio`, `coordinator` → el docente ve botones que rebotan con 403 | 🟠 Alta | `frontend/pages/communication/index.vue:454` vs `announcements.js:148-151` |
| S6 | **`/communication` fuera de la matriz de rutas.** El middleware global no incluye la ruta → alumno y representante entran a una pantalla de gestión (hoy solo lectura por `canManage`, pero puerta abierta sin cobertura) | 🟠 Alta | `frontend/middleware/auth.global.ts:60-78` |

---

## 4. Capa 2 · Integridad de datos

| # | Hallazgo | Severidad | Evidencia |
|---|---|---|---|
| D1 | `create` **fuerza `is_published: true`** e ignora `data.is_published` → no existe el flujo borrador→publicado que corresponde a Coordinación | 🟠 Alta | `announcements.js:86` |
| D2 | `view_count: 1` al crear (debe ser 0) → la métrica de lectura nace falseada | 🟡 Media | `announcements.js:88` |
| D3 | `send_email`, `send_push`, `send_sms` se escriben **siempre en `false`** → columnas inertes | 🟠 Alta | `announcements.js:89-91` |
| D4 | `patch` acepta `is_published` pero `create` no → API inconsistente | 🟡 Media | `announcements.js:111` vs `:86` |
| D5 | Sin `announcement_reads` ni acuse de lectura → imposible saber si un circular fue leído (el PRD pide bitácora) | 🟠 Alta | tabla existe en BD, sin servicio |
| D6 | `find` ignora paginación (devuelve `limit: 50` fijo) y no filtra por `expires_at` → circulares vencidos siguen visibles y el listado no escala | 🟡 Media | `announcements.js:27-42` |

---

## 5. Capa 3 · Casos de uso por rol

| # | Caso de uso | Resultado esperado | Resultado real |
|---|---|---|---|
| 1 | Dirección publica circular general | Toda la comunidad lo ve | ✅ Funciona |
| 2 | Dirección publica circular **solo para docentes** | Solo docentes | ❌ Lo ven todos (S3) |
| 3 | Docente notifica al representante de un alumno | Mensaje directo con acuse de lectura | ❌ No existe bandeja (S1, S3) |
| 4 | Representante lee y responde | Bandeja con no-leídos | ❌ Inexistente |
| 5 | Docente recibe aviso de inasistencia de su alumno | Campana con enlace a la ficha | ❌ No hay integración con `attendance` |
| 6 | Secretaría recibe aviso de solvencia | Campana | ❌ No hay integración con `payments` |
| 7 | Alumno no ve circulares internas | Aislamiento por audiencia | ❌ Los ve (S3) |

**Cobertura funcional del PRD 15: 1 de 7 casos.**

---

## 6. Capa 4 · UX / Diseño (ACERO)

Pendiente de verificación con la aplicación en marcha. Observaciones estáticas:

- `canManage` desalineado del backend (S5): el docente ve acciones que van a fallar.
- No hay estado vacío ni estado de error para la lista de circulares ni para la futura campana.
- La página de comunicación concentra todo en un único archivo de 656 líneas; `idcards` (2111), `finance` (1373) y `students` (1324) muestran el mismo patrón: páginas monolíticas difíciles de pulir sin riesgo de regresión.
- El verificador público (`/verificar-boleta/[code]`) sí tiene un lenguaje visual cuidado y sirve de referencia para el estándar de las pantallas públicas.

---

## 7. Capa 5 · Calidad

- `tests/e2e/specs/17-communication-real-crud.spec.ts` cubre **solo CRUD de comunicados** (TC-COMM-01..04) con verificación en base de datos.
- Sin cobertura para: segmentación por audiencia, aislamiento de `messages`/`notifications`, lectura por rol, acuse de lectura ni campana.
- Sin tests unitarios de la lógica de audiencia (resuelto en W0 con `backend/src/lib/audience.js`).

---

## 8. Plan de corrección (W1)

| Paso | Acción | Criterio de aceptación |
|---|---|---|
| W1.1 | Servicio `conversations` + `messages` con scoping por participante y `message_receipts` | Un usuario no puede leer conversaciones ajenas (403 / lista vacía) |
| W1.2 | `notifications` filtradas por `user_id` + endpoint "no leídas" | Un usuario solo ve sus notificaciones |
| W1.3 | Activar `announcement_targets` en `announcements.find` (reutilizando `backend/src/lib/audience.js`) | Un circular segmentado no aparece en la lista de otro rol |
| W1.4 | Integridad: borrador→publicado, `view_count` correcto, paridad create/patch, flags de envío reales, `expires_at` respetado, paginación real | Sin columnas inertes y sin circulares vencidos visibles |
| W1.5 | UI: alinear `canManage` con el backend, campana de notificaciones, bandeja de mensajes, estados vacío/error, responsive del representante | La UI y la API declaran los mismos permisos |
| W1.6 | Evidencia: spec `38-communication-rbac.spec.ts`, unit tests de audiencia, actualización de `module_review_tracker.md` | Suite verde en local y en CI |

---

## 9. Decisiones pendientes

1. **Alcance**: ¿completar el módulo entero (bandeja + campana + segmentación + bitácora) o recortar a circulares segmentadas + campana?
2. **Emisión de circulares**: ¿quién puede publicar? Hoy la API limita a `admin`, `control_estudio` y `coordinator`; la UI sugiere que también el docente.
3. **Notificaciones automáticas**: ¿el sistema emite avisos automáticos (inasistencia, solvencia, citación) o solo communicates manuales?
4. **Canal externo**: ¿email transaccional (SMTP/Resend) o también WhatsApp/Telegram? Impacta el modelo de `send_email`.

---

## 10. Estado tras W1 (backend cerrado, UI pendiente)

### Resuelto

| Hallazgo | Resolución |
|---|---|
| S1 `messages` sin scoping | Servicio `messages` reescrito: solo participantes de la conversación; `get` de un mensaje ajeno devuelve 404; edición/borrado restringidos al autor o admin del grupo. Nuevo servicio `conversations` con bandeja, no leídos y acuses vía `message_receipts` |
| S2 `notifications` sin scoping | Filtrado estricto por `user_id`; método propio `markAllRead`; lectura por ID ajeno → 404 |
| S3 circulares sin segmentar | `announcement_targets` activo en `announcements.find` mediante `backend/src/lib/audience.js` (rol/grado/sección/usuario); los roles gestores ven todo |
| D1 `is_published` forzado | `create` respeta `is_published` (borrador vs publicado); los borradores solo son visibles para gestores y con `include_drafts` |
| D2 `view_count` en 1 | Corregido a 0 al crear |
| D3 flags de envío inertes | `send_email`, `send_push` y `send_sms` ahora reflejan la petición |
| D4 create/patch inconsistentes | `patch` acepta los mismos campos que `create` y puede reemplazar la audiencia |
| D6 sin paginación ni caducidad | `find` respeta `$limit`/`$skip` (máx. 100) y excluye comunicados con `expires_at` vencido |
| Esquema incompatible con la segmentación | Migración `011` ensancha `announcement_targets.target_id` a VARCHAR(64) (aplicada en producción) |

### Evidencia

- **Spec `38-communication-rbac.spec.ts`**: 4 casos (segmentación por rol, permisos de publicación, aislamiento de notificaciones, aislamiento de conversaciones/mensajes) — 4/4 en verde.
- **18 verificaciones de aislamiento por API** ejecutadas contra la base de datos: 18/18 en verde.
- **Unit tests**: `backend/src/lib/audience.js` (14), `grading-scale.js` (12), `boleta-signing.js` (12), `evaluation-weights.js` (11).

### Pendiente (W1.5, UI)

1. Alinear `canManage` de `/communication` con el backend (el docente ya no debe ver botones de publicación).
2. Añadir `/communication` a la matriz de rutas del middleware (o definir explícitamente que es de solo lectura para la comunidad).
3. Pantalla de **campana de notificaciones** consumiendo `notifications` (solo las propias).
4. Pantalla de **bandeja de conversaciones** consumiendo `conversations` + `messages`.
5. Formulario de **audiencia** al publicar un circular (rol/grado/sección/usuario).
6. Estados vacío y de error en la cartelera y en la bandeja.

> Nota técnica: en Feathers 5 los métodos propios se invocan por `POST` sobre la ruta del servicio con la cabecera `x-service-method`. El cliente del frontend (`frontend/composables/useApi.js`) ya expone `api.service('x').custom(metodo, datos)`.

