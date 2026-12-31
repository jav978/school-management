# Matriz de Roles, Autenticación, Autorización y Navegación — NexusAcademix

Documento de referencia oficial (extraído directamente del código de `Sidebar.vue` y las políticas RBAC del backend). Define el **ámbito de cada actor**, su **política de autenticación (2FA / Telegram)** y las **pantallas exactas visibles en su menú de navegación**.

---

## 1. Actores del Sistema y Política de Autenticación

| Rol técnico | Nombre en UI | Política de Autenticación / 2FA (Visión Final) | Alcance de Datos |
| :--- | :--- | :--- | :--- |
| **`admin`** | Dirección / Superadmin | Correo + contraseña + **2FA obligatorio (Telegram / TOTP)**. | Acceso total institucional, auditoría, seguridad, respaldos y configuración global. |
| **`control_estudio`** | Control de Estudios | Correo + contraseña + **2FA obligatorio (Telegram / TOTP)**. | Matrícula, horarios, aulas, años/lapsos, certificados, EMG 31059, carnets, visto bueno de tareas y sobresalientes. |
| **`coordinator`** | Coordinación Académica | Correo + contraseña + **2FA obligatorio (Telegram / TOTP)**. | Supervisión pedagógica, docentes, solicitudes de carga, planificación, exámenes, boletas, asistencia, conducta y **Sobresalientes** (exclusivo con CE y Dirección). |
| **`teacher`** | Docente | Correo + contraseña + **2FA obligatorio (Telegram / TOTP)**. | **Solo sus cátedras y secciones asignadas (`class_subjects`)**: planificación, tareas, exámenes, sala en vivo, notas, asistencia y avisos de sus cursos. |
| **`staff`** | Administración y Finanzas | Correo + contraseña + **2FA obligatorio (Telegram / TOTP)**. | Cobranzas, conciliación bancaria, aranceles, cuentas de pago, exoneraciones/becas (Semáforo de Solvencia) y avisos administrativos. |
| **`student`** | Estudiante | Correo + contraseña (**SIN 2FA ni Telegram nunca**, por ser menores de edad). | **Solo lectura de su propia instancia** + entrega/aceptación de sus tareas + responder sus exámenes interactivos y salas en vivo. *(En Primaria/Inicial el acceso lo gestiona el representante).* |
| **`parent`** | Representante | Correo + contraseña + **2FA opcional/habilitable (Telegram)** para adultos. | **Solo datos de sus representados vinculados**: notas, boletas, tareas, alertas de campana, horarios, asistencia, pagos y cuentas bancarias. |

> **Nota ética e institucional:** El usuario docente (`jvasquez978@gmail.com`) y el usuario representante (`priscilla0607@gmail.com`) permanecen estrictamente separados para garantizar trazabilidad y transparencia.
> **Nota de borrado lógico (Soft Delete):** Todos los módulos académicos (`exams`, `exam_questions`, etc.) aplican desactivación lógica (`is_deleted = true, deleted_at = NOW()`). La interfaz muestra una alerta toast clara de confirmación (*«eliminado correctamente»*), preservando el registro histórico en base de datos.

---

## 2. Matriz Completa de Navegación por Pantalla (`Sidebar.vue`)

| Módulo / Pantalla | Ruta | `admin` | `control_estudio` | `coordinator` | `teacher` | `staff` | `student` | `parent` |
| :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| Panel Principal | `/dashboard` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Estudiantes | `/students` | ✅ | ✅ | ✅ | ✅ | ✅ | — | — |
| Representantes | `/parents` | ✅ | ✅ | ✅ | — | ✅ | — | — |
| Docentes | `/teachers` | ✅ | ✅ | ✅ | — | — | — | — |
| Personal y RRHH | `/staff` | ✅ | — | — | — | — | — | — |
| Años y Lapsos | `/academic-years` | ✅ | ✅ | — | — | — | — | — |
| Materias y Cátedras | `/subjects` | ✅ | ✅ | ✅ | ✅ | — | ✅ | — |
| Solicitudes de Carga | `/teacher-requests` | ✅ | ✅ | ✅ | ✅ | — | — | — |
| Aulas y Secciones | `/classrooms` | ✅ | ✅ | — | — | — | — | — |
| Horarios | `/schedules` | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ |
| Calendario MPPE | `/calendar` | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ |
| Planificación | `/planning` | ✅ | — | ✅ | ✅ | — | — | — |
| Instrumentos Evaluativos | `/instruments` | ✅ | ✅ | ✅ | ✅ | — | — | — |
| Tareas y Entregas | `/assignments` | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ |
| **Exámenes y Sala en Vivo** | `/exams` · `/exams/join` | ✅ | — | ✅ | ✅ | — | ✅ | — |
| Videoexámenes *(switch)* | `/video-exams` | ✅ | — | ✅ | ✅ | — | ✅ | ✅ |
| Calificaciones | `/grades` | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ |
| **Sobresalientes (privado)** | `/distinctions` | ✅ | ✅ | ✅ | — | — | — | — |
| Asistencia | `/attendance` | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ |
| Conducta | `/behavior` | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ |
| Boletas | `/boletas` | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ |
| Boletas Especialista | `/specialist-boletas` | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ |
| Diplomas y Constancias | `/certificates` | ✅ | ✅ | — | — | — | — | — |
| Certif. Notas EMG (31059) | `/certificaciones-emg` | ✅ | ✅ | — | — | — | — | — |
| Carnets Escolares | `/idcards` | ✅ | ✅ | — | — | — | — | — |
| Útiles Escolares | `/supplies` | ✅ | ✅ | ✅ | ✅ | — | ✅ | ✅ |
| Finanzas y Cobranzas | `/finance` | ✅ | — | — | — | ✅ | — | ✅ |
| Avisos y Mensajería | `/communication` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Videos de Ayuda *(switch)* | `/help` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Reportes PDF | `/reports` | ✅ | ✅ | ✅ | — | — | — | — |
| Satisfacción | `/feedback` | ✅ | — | ✅ | — | — | — | — |
| Usuarios y 2FA | `/users` | ✅ | — | — | — | — | — | — |
| Auditoría | `/audit-logs` | ✅ | — | — | — | — | — | — |
| Respaldos y Datos | `/backups` | ✅ | ✅ | — | — | — | — | — |
| Configuración | `/settings` | ✅ | — | — | — | — | — | — |
| Documentación | `/documentation` | ✅ | ✅ | ✅ | — | — | — | — |
| Manual Estático (Starlight) | `/manual/<rol>/` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

---

## 3. Reglas Críticas de Autorización (Backend)

1. **Avisos y Carteleras (`/announcements`):** solo `admin`, `control_estudio`, `coordinator`, `staff` y `teacher` pueden crear/editar. `student` y `parent` solo leen.
2. **Exoneraciones y Becas (`/student-fees`):** solo `admin` y `staff` (Finanzas) asignan o revocan categorías de exoneración (`hijo_trabajador`, `hijo_docente`, `beca_externa`, `caso_especial`). El cobro masivo los omite automáticamente.
3. **Sobresalientes (`/student-distinctions`):** restringido estrictamente a **`coordinator`, `control_estudio` y `admin`**. Bloqueado tanto en menú como en API para `parent`, `student`, `teacher` y `staff`.
4. **Exámenes Gamificados (`/exams`, `/exam-questions`, `/exam-sessions`):**
   - `correct_answer` y soluciones de `payload` **nunca** se envían al rol `student` antes de responder.
   - Toda validación de respuesta, puntaje y bono por velocidad ocurre exclusivamente en el servidor.
   - Solo `admin`, `control_estudio`, `coordinator` y `teacher` pueden crear/duplicar exámenes, abrir salas en vivo o eliminar (desactivar suavemente).
5. **Sesión única inteligente:** bloquea doble sesión desde otro navegador/IP distinta, mientras permite emulación móvil (`F12`) o actualizaciones menores del mismo navegador e IP.

---

## 4. Revisión Rápida del Rol `coordinator` (Coordinación Académica)

- **Qué SÍ ve:** Panel Principal, Estudiantes, Representantes, Docentes, Materias y Cátedras, Solicitudes de Carga, Horarios, Calendario MPPE, Planificación, Instrumentos Evaluativos, Tareas y Entregas, Exámenes y Sala en Vivo, Videoexámenes, Calificaciones, **Sobresalientes**, Asistencia, Conducta, Boletas, Boletas Especialista, Útiles Escolares, Avisos y Mensajería, Videos de Ayuda, Reportes PDF, Satisfacción, Documentación y Manual.
- **Qué NO ve (correctamente separado):** Finanzas y Cobranzas, Personal/RRHH, Usuarios y 2FA, Auditoría, Respaldos, Configuración global, Diplomas/Constancias, EMG 31059, Carnets, Años/Lapsos y Aulas/Secciones.
