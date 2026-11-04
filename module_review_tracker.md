# Seguimiento de Análisis de Módulos y Roles — EduFlow

| # | Módulo | Estado | Hallazgos Críticos | Acciones Realizadas |
|---|---|---|---|---|
| **0** | **Modelo de Roles** | ✅ Completado | Enum en Neon no tenía `control_estudio` ni `coordinator`. Usuarios legacy en `planner` y `teacher_coordinator`. | Migración 010 ejecutada en Neon, enum actualizado, usuarios actualizados, `roles.ts` creado y fixtures E2E ampliadas. |
| **1** | **Usuarios y Roles (`/users`)** | ✅ Corregido y Verificado | Desactivación de 2FA sin código por autogestión, bypass de rol/status, falta de validación de contraseña actual y falta de protección al último admin. | Sanitización estricta por lista blanca en `users.js`, validación `bcrypt` para `current_password`, protección contra auto-desactivación del admin y del último admin activo, UI `/users` actualizada a los 6 roles. Spec `24-users-roles-rbac.spec.ts` agregada. |
| **2** | **Estudiantes y Matrícula (`/students`)** | ✅ Corregido y Verificado | Exposición masiva de datos sensibles de menores a nivel de API para roles student y parent; falta de aislamiento en generación de ficha PDF; falta de restricción visual y funcional de creación y deshabilitación para docentes/coordinadores. | Aislamiento estricto en `find` y `get` de `students.js` por `user_id` y `student_parents`; validación en `enrollment-pdf.js`; restricción en UI de creación/deshabilitación solo a `admin` y `control_estudio`. Spec `25-students-rbac.spec.ts` agregada. |
| **3** | **Padres y Representantes (`/parents`)** | ✅ Corregido y Verificado | Exposición masiva del directorio completo de representantes a nivel de API para roles student y parent; `canManage` en UI tenía un bypass `|| true` que permitía a docentes crear y borrar representantes. | Aislamiento estricto en `find` y `get` de `parents.js`: `student` recibe 403 Forbidden, `parent` solo consulta su propio registro (`user_id` o `email_primary`). Se eliminó `|| true` en UI restringiendo creación y eliminación exclusivamente a `admin` y `control_estudio`, y sanitizando PATCH para docentes/coordinadores a solo datos de contacto. Spec `26-parents-rbac.spec.ts` agregada. |
| **4** | **Profesores (`/teachers`)** | ✅ Corregido y Verificado | Exposición de salarios y datos sensibles (cédula, domicilio, teléfonos personales, contactos de emergencia) en API a roles no directivos; bypass de desarrollo `canManage = ... || true` en UI que permitía a cualquier rol modificar docentes; reseteo administrativo de contraseñas permitido a coordinadores. | Sanitización estricta por rol en hook `after` de `teachers.js` ocultando `salary`, `salary_currency` y `contract_type` a coordinadores, docentes, alumnos y representantes; directorio académico público seguro para estudiantes/representantes; eliminación del bypass `|| true` en UI dejando edición/creación/eliminación a `admin` y `control_estudio`; `password-reset.js` restringido a directivos. Spec `27-teachers-rbac.spec.ts` agregada. |
| **5** | **Personal Administrativo (`/staff`)** | ✅ Corregido y Verificado | Botones de creación, edición e inhabilitación visibles para cualquier usuario en UI sin verificación de permisos; permisos de creación, edición y actualización en backend asignados a coordinadores; falta de registro de auditoría en eliminación. | Restricción estricta de `create`, `update`, `patch` y `remove` a `admin` y `control_estudio` en `staff.js`; `coordinator` limitado exclusivamente a supervisión/lectura en UI y bloqueado en API (403); docentes, estudiantes y representantes bloqueados en API y UI; soft delete preservando datos y actualizando status a 'inactivo'. Spec `28-staff-rbac.spec.ts` agregada. |
| **6** | **Materias (`/subjects`)** | ✅ Corregido y Verificado | Botón de edición de materias visible sin protección para docentes y estudiantes en UI tanto en vista cuadrícula como tabla; falta de permiso a coordinadores para gestionar sin poder eliminar; representantes (parent) excluidos de consultar el pensum en Sidebar y middleware. | Se agregó `canDelete` para reservar eliminación solo a `admin` y `control_estudio` en UI y `subjects.js`; `coordinator` mantiene creación y edición curricular; botones de edición y eliminación ocultos para docentes, estudiantes y representantes; agregado rol `parent` a `/subjects` en `auth.global.ts` y `Sidebar.vue` para consulta curricular. Spec `29-subjects-rbac.spec.ts` agregada. |
| **7** | **Aulas e Instalaciones (`/classrooms`)** | ⏳ Siguiente en turno | Pendiente análisis de asignación de espacios, capacidades y permisos de gestión física. | - |
| **8** | **Horarios (`/schedules`)** | Pendiente | - | - |
| **9** | **Planificación Académica (`/planning`)** | Pendiente | - | - |
| **10** | **Generador de Exámenes (`/exams`)** | Pendiente | - | - |
| **11** | **Calificaciones (`/grades`)** | Pendiente | - | - |
| **12** | **Boletas de Notas (`/boletas`)** | Pendiente | - | - |
| **13** | **Control de Asistencia (`/attendance`)** | Pendiente | - | - |
| **14** | **Gestión Financiera (`/finance`)** | Pendiente | - | - |
| **15** | **Comunicación y Avisos (`/communication`)** | Pendiente | - | - |
| **16** | **Diplomas y Certificados (`/certificates`)** | Pendiente | - | - |
| **17** | **Carnets Escolares (`/idcards`)** | Pendiente | - | - |
| **18** | **Útiles Escolares (`/supplies`)** | Pendiente | - | - |
| **19** | **Reportes Institucionales (`/reports`)** | Pendiente | - | - |
| **20** | **Métricas de Satisfacción (`/feedback`)** | Pendiente | - | - |
| **21** | **Respaldos y Migración (`/backups`)** | Pendiente | - | - |
| **22** | **Configuración Institucional (`/settings`)** | Pendiente | - | - |
| **23** | **Documentación y Ayuda (`/documentation`, `/help`)** | Pendiente | - | - |
| **24** | **Perfil y Panel Principal (`/profile`, `/dashboard`)** | Pendiente | - | - |

