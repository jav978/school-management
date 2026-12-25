# 9. Casos de Uso Críticos y Flujo de Trabajo Git (v2.0)

**Repositorio:** `git@github.com:jav978/school-management.git`  
**Rama Principal:** `main` | **Entorno de Validación Cloud:** AWS Amplify Gen 3 `preview`  
**Actualizado:** 25 de diciembre de 2026

> [!NOTE]
> Complementa el documento histórico [`8-Casos-De-Uso-Y-Matriz-CRUD.md`](file:///home/jav978/Documentos/Desarrollo2026/Aplicaciones/school-management/docs/8-Casos-De-Uso-Y-Matriz-CRUD.md) con los casos de uso incorporados en la versión 2.0 (2FA Telegram, Evaluación Dual MPPE, Registro Lineal, Horarios con Colisiones y PDF Vectorial) y el protocolo oficial de Git/Despliegue.

---

## 1. Casos de Uso Críticos (v2.0)

### CU-01 · Autenticación por Correo + Cambio Forzado de Clave + 2FA Telegram
- **Actor:** Cualquier usuario registrado por el Administrador.
- **Precondición:** Cuenta creada en `school.users` con correo electrónico válido.
- **Flujo Principal:**
  1. El usuario ingresa correo y contraseña temporal en `/auth/login`.
  2. Si `must_change_password = true`, es redirigido a `/auth/change-password` y establece su nueva contraseña.
  3. Si la política de su rol exige 2FA y aún no ha vinculado Telegram, el sistema genera un código temporal y un botón hacia `https://t.me/SantaLuisaAuthBot`.
  4. El usuario envía `/start <CÓDIGO>` en Telegram y pulsa **Verificar Vinculación** (resuelto vía `getUpdates` + PostgreSQL Advisory Lock).
  5. Recibe el código OTP de 6 dígitos en Telegram, lo introduce en `/auth/verify-2fa` y obtiene su JWT de sesión única.

### CU-02 · Planificación por Momentos y Registro Lineal de Calificaciones (`C1–C10`)
- **Actor:** Docente titular de cátedra (`teacher`).
- **Flujo Principal:**
  1. En `/planning`, selecciona su cátedra y momento (`1er`, `2do` o `3er Momento`), registra temas `C1–C10` verificando que el resumen sume `20 Pts / 100%` y adjunta instrumentos de evaluación.
  2. En `/grades`, carga notas (`0–20` en Media General o `C/P/I` en Inicial/Primaria). El sistema calcula en tiempo real `Acum`, `Final Cohorte` y literal `A–E`.
  3. Pulsa **Exportar Sábana PDF** para descargar el PDF vectorial oficial de 1 hoja generado por `PDFKit` (`GET /reports-pdf/sabana`).

### CU-03 · Planificación Horaria (Borrador a Lápiz -> Validación de Colisiones -> Horario Oficial)
- **Actores:** Docente, Profesor Guía y Control de Estudios / Administrador.
- **Flujo Principal:**
  1. El docente (o Control de Estudios) descarga desde `/schedules` el **Borrador Media** o **Borrador Primaria** (`GET /reports-pdf/schedule?view=blank_media|blank_primaria`), anota manualmente su disponibilidad a lápiz y la entrega.
  2. Control de Estudios carga los bloques en `/schedules` pulsando **Verificar Colisiones** (`POST /schedules` `{ action: "validate" }`).
  3. El motor rechaza con `409 Conflict` cualquier cruce del docente (incluso entre Media y Primaria), duplicado o cruce de sección, pero **aprueba** la rotación paralela reglamentaria `G1` (Computación) + `G2` (Educación Física).
  4. Al ingresar a su sesión, el docente visualiza **exclusivamente** su carga (`24h Media`, `10h Primaria`) y, si es Profesor Guía (`homeroom_teacher_id`), la pestaña exclusiva de su grado guía (`3er Año`).

### CU-04 · Aislamiento Estricto RBAC (Zero-Leak Financiero y de Terceros)
- **Actor:** Docente (`teacher`).
- **Resultado Esperado:** Cualquier solicitud directa a `/payments`, `/fee-types`, `/teachers`, `/staff`, `/users`, `POST /schedules` o `/reports-pdf/commercial-proposal` retorna **HTTP `403 Forbidden`**. Intentos de manipular `?teacher_id=999` o `?class_id=1` en `/schedules` son ignorados por el servidor.

---

## 2. Convención de Commits y Flujo Git

Se adopta **Conventional Commits** en español o inglés técnico:
- `feat(modulo): ...` — Nueva funcionalidad.
- `fix(modulo): ...` — Corrección de error.
- `docs(modulo): ...` — Documentación técnica o manuales.
- `refactor(modulo): ...` — Mejora interna sin cambio de contrato.

### Protocolo Obligatorio Antes de `git push origin main`
1. Verificar migraciones SQL en limpio (dry-run en base temporal PostgreSQL 16).
2. Ejecutar suite de pruebas backend (RBAC `403`, Evaluación Dual, Colisiones `409`, PDFs `%PDF-1.`).
3. Ejecutar auditoría de iconografía (`0` emojis, `0` iconos de color, `0` cajas detrás de iconos).
4. Compilar frontend (`npm run build`) y adaptador backend.
5. Desplegar secuencialmente en AWS Amplify Gen 3 `preview` (Backend -> Frontend) y validar endpoints en vivo.
6. Confirmar `git status` limpio (cero archivos `.env`, llaves o secretos) y hacer `git push origin main`.
