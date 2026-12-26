# 9. Catálogo Integral de Casos de Uso, Matriz de Seguridad y Flujo Git (v2.3 SaaS)

**Repositorio:** `git@github.com:jav978/school-management.git`  
**Rama Principal:** `main` | **Entorno Cloud:** AWS Amplify Gen 3 `preview`  
**Actualizado:** 26 de diciembre de 2026

---

## 1. Catálogo Completo de Casos de Uso por Dominio y Actor (22 Casos de Uso)

### A. Identidad, Autenticación y Seguridad de Sesión
| Código | Caso de Uso | Actores | Reglas de Negocio y Seguridad |
|---|---|---|---|
| **CU-01** | **Alta de usuario por Dirección (Admin-First)** | Superusuario (`admin`) | Solo `admin` crea cuentas en `/users` con correo único, rol (`admin`, `control_estudio`, `coordinator`, `teacher`, `parent`, `student`, `staff`), contraseña temporal obligatoria (`must_change_password = true`) y 2FA Telegram obligatorio para roles no-admin. |
| **CU-02** | **Primer ingreso, cambio de clave y vinculación Telegram 2FA** | Todos los roles | Login por correo → cambio forzado en `/auth/change-password` → vinculación `@SantaLuisaAuthBot` (`/start <CÓDIGO>`) → OTP de 6 dígitos en `/auth/2fa-challenge`. |
| **CU-03** | **Bloqueo estricto de doble sesión simultánea** | Todos los roles + `admin` | Si el usuario tiene sesión activa en un dispositivo (ej. teléfono móvil) en los últimos 30 min e intenta ingresar desde otro navegador/PC, el backend rechaza el acceso con **HTTP `409 ACTIVE_SESSION_EXISTS`**, registra `DUPLICATE_SESSION_BLOCKED` en `audit_logs` y exige cerrar la sesión previa o solicitar revocación a Dirección (`POST /users/:id/revoke-sessions`). |
| **CU-04** | **Protección contra robo de token (UA-Binding)** | Sistema / Seguridad | Cada JWT incluye huella `ua_hash` del navegador/dispositivo de origen. Reutilizar el token desde otro navegador o cliente externo retorna `401` y registra `SESSION_HIJACK_BLOCKED`. |
| **CU-05** | **Detección y bloqueo por alteración de reloj del SO** | Sistema / Todos los roles | `X-Client-Time` + monitoreo monotónico (`performance.now()`) vs `GET /security/time`. Si el desfase supera 120s, bloquea solicitudes con **HTTP `423 Locked`**, muestra bloqueo de pantalla completo y registra `CLOCK_TAMPER_DETECTED` en auditoría hasta restaurar la hora oficial. |
| **CU-06** | **Defensa anti-SQLi, anti-polución y anti-manipulación** | Sistema / Seguridad | `query-sanitizer.js` bloquea patrones SQLi (`UNION SELECT`, `OR 1=1`, `pg_sleep`, `; DROP`) y claves de prototipo (`__proto__`, `constructor`) con `400` + registro `SQLI_ATTEMPT_BLOCKED`. Todas las consultas usan parámetros preparados Knex y validación Zod. |

### B. Marca Blanca SaaS y Configuración Multi-Colegio (CRM Educativo)
| Código | Caso de Uso | Actores | Reglas de Negocio y Seguridad |
|---|---|---|---|
| **CU-07** | **Personalización Marca Blanca de Colegio Cliente** | Superusuario (`admin`) | Desde `/settings`, el administrador cambia Nombre, Razón Social, RIF, DEA, Directora, Ciudad, Logotipo, Paleta de Colores (`primary_color`, `secondary_color`, `accent_color`), narrativa del login, pie de página y SEO dinámico (`<title>`, Open Graph y JSON-LD `EducationalOrganization`) sin tocar código. |
| **CU-08** | **Gestión de Firmas y Sellos Oficiales** | `admin`, `control_estudio` | Carga de sello institucional y firmas de Directora, Control de Estudios y Docente Guía reflejadas automáticamente en boletas, constancias y diplomas PDF. |

### C. Matrícula, Nómina y Comunidad Escolar
| Código | Caso de Uso | Actores | Reglas de Negocio y Seguridad |
|---|---|---|---|
| **CU-09** | **Gestión de Matrícula Activa y Expedientes** | `admin`, `control_estudio` | Alta, edición y consulta de la población activa (419 estudiantes en 12 secciones `Educ. Inicial` a `5to Año`). `teacher` solo visualiza en modo lectura a los estudiantes de sus secciones asignadas (`403` fuera de alcance). |
| **CU-10** | **Directorio de Representantes y Vínculos Familiares** | `admin`, `control_estudio`, `coordinator` | Registro de representantes (390 únicos) vinculados a uno o varios hermanos en `student_parents`, sin crear usuarios de acceso automáticamente hasta que Dirección los habilite. |

### D. Gestión Académica, Horarios y Capacidades Docentes
| Código | Caso de Uso | Actores | Reglas de Negocio y Seguridad |
|---|---|---|---|
| **CU-11** | **Asignación de Materias, Cátedras y Horarios sin Colisiones** | `admin`, `control_estudio` | Carga de bloques de 45 min, detección en vivo de cruces (`TEACHER_COLLISION`, `SECTION_COLLISION`, `CLASSROOM_COLLISION`, `DUPLICATE_BLOCK`), soporte para rotación paralela reglamentaria `G1`/`G2` y descarga de borradores en blanco para llenado a lápiz. |
| **CU-12** | **Planificación de Evaluación por Momentos (`C1–C10`)** | `teacher`, `coordinator`, `admin` | El docente carga sus propios planes (máx. 10 temas/competencias, 20 pts / 100%) y adjunta instrumentos. `control_estudio` tiene solo lectura (`403` en escritura). |
| **CU-13** | **Registro Lineal de Calificaciones Dual MPPE** | `teacher`, `admin`, `control_estudio` | Escala cuantitativa `1–20` con ponderación en Educación Media General (1er–5to Año) y cualitativa `C / P / I` con literal `A–E` en Educación Inicial y Primaria (Preescolar–6to Grado). |
| **CU-14** | **Boletas de Especialistas (Filtro Inicial/Primaria)** | `teacher` (Inicial/Primaria), `admin`, `control_estudio` | Exclusivo para docentes que imparten Educación Inicial o Primaria (`teaches_basic_or_inicial = true`). Docentes exclusivos de Bachillerato reciben `403`. |
| **CU-15** | **Útiles Escolares y Convivencia Escolar (Filtro Guía/Aula)** | `teacher` (Guía o Planta), `admin`, `control_estudio`, `coordinator` | Exclusivo para Profesores Guía (`is_homeroom_teacher`) y Docentes de Aula/Planta (`is_classroom_teacher`). Especialistas puros sin jefatura reciben `403`. |
| **CU-16** | **Tareas, Entregas, Exámenes, Videoexámenes y Sobresalientes** | `teacher`, `student`, `parent` | Ciclo completo de asignación, entrega, calificación, reconocimiento de estudiantes sobresalientes y video-evaluaciones. |

### E. Reportería Vectorial PDF, Verificación Pública QR y Portales Móviles
| Código | Caso de Uso | Actores | Reglas de Negocio y Seguridad |
|---|---|---|---|
| **CU-17** | **Emisión Editable de Reportes, Boletas y Diplomas PDF** | `admin`, `control_estudio`, `teacher` (propios) | Motor vectorial `PDFKit` con membrete institucional, logos y QR criptográfico verificable desde `PdfStudioModal`. Reportes financieros bloqueados (`403`) para docentes y Control de Estudios. |
| **CU-18** | **Verificación Pública de Autenticidad vía Código QR** | Público / Instituciones / Padres | Escaneo QR o consulta en `/verificar-boleta/[code]` contra `school.document_verifications` (`GET /api/public-verify/:code`) con huella SHA-256. |
| **CU-19** | **Navegación Móvil Zero-Overflow (Representantes y Docentes)** | `parent`, `student`, `teacher` | Diseño adaptable `320px–430px` con barra inferior contextual (`BottomNav`), tablas con desplazamiento táctil aislado y cero desbordamiento horizontal. |

### F. Finanzas, Resiliencia, Caché y Auditoría Inmutable
| Código | Caso de Uso | Actores | Reglas de Negocio y Seguridad |
|---|---|---|---|
| **CU-20** | **Cobranzas Bimoneda USD/VES y Solvencia** | `admin`, `staff`, `parent` (propios) | Registro y conciliación de pagos contra cuotas `student_fees`. Bloqueado (`403`) para docentes, Control de Estudios y coordinadores. |
| **CU-21** | **Deshabilitación Lógica Universal y Reactivación Auditada** | Todos (deshabilitar autorizado) + `admin` (reactivar) | Cero borrado físico (`DELETE FROM`) en tablas operativas y transacciones. Todo retiro marca `is_deleted = true`, `status = 'disabled'`, `deleted_by`, escribe `DISABLE` en `school.audit_logs`, y solo `admin` puede consultar (`GET /disabled-records`) y reactivar (`POST /disabled-records/restore`). |
| **CU-22** | **Caché Híbrido Multicapa y Blindaje de Excepciones** | Sistema / Todos los roles | Caché L1 LRU + L2 Redis + caché cliente con deduplicación e invalidación automática al escribir; traducción global de errores PostgreSQL y `<NuxtErrorBoundary>` en vistas. |

---

## 2. Convención de Commits y Protocolo de Despliegue

Se adopta **Conventional Commits**: `feat(...)`, `fix(...)`, `security(...)`, `docs(...)`, `refactor(...)`.

### Verificación Obligatoria Antes de `git push origin main`
1. Dry-run de migraciones SQL en base limpia PostgreSQL 16 (sin `BEGIN`/`COMMIT` manuales para Amplify Gen 3).
2. Suite de integración Node (`--no-experimental-require-module`): RBAC, capacidades docentes, sesión única `409`, reloj `423`, SQLi `400`, caché L1 y deshabilitación lógica.
3. Auditoría de tablas móviles y de iconografía monocromática (`0` emojis, `0` iconos de color).
4. Compilación de producción Nuxt (`npm run build`).
5. Despliegue secuencial en AWS Amplify Gen 3 `preview` (Backend → Frontend) y QA en vivo.
6. Confirmar `git status` limpio (sin `.env` ni secretos) y `git push origin main`.
