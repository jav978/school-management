# Auditoría Técnica, Módulos y Hoja de Ruta — EduFlow v2.4.0
**Sistema de Gestión Escolar Integral — U.E. Colegio "Santa Luisa"**

---

## 1. Resumen Ejecutivo

**EduFlow** es una plataforma integral de gestión académica, administrativa y financiera desarrollada a la medida para la **U.E. Colegio "Santa Luisa"** (adaptable a planteles de 200 a 1.000+ estudiantes). El sistema da estricto cumplimiento al marco regulatorio del **Ministerio del Poder Popular para la Educación (MPPE)** de la República Bolivariana de Venezuela, eliminando la dependencia y costos de licenciamiento de plataformas privativas de terceros.

El proyecto cuenta con una arquitectura desacoplada cliente-servidor (Nuxt 4 SPA + Feathers.js 5 REST/WebSockets + PostgreSQL), protegida por un sistema de permisos basado en roles (RBAC) de 6 niveles, doble factor de autenticación (2FA TOTP), control de sesión única y una robusta suite de pruebas E2E automatizadas con Playwright.

---

## 2. Stack Tecnológico Involucrado

### 2.1. Frontend (Capa de Cliente y Presentación)
* **Framework Principal:** [Nuxt 4](https://nuxt.com/) (v4.4.8) montado sobre [Vue 3](https://vuejs.org/) (v3.5.38) con Composition API y `<script setup>`.
* **Empaquetador y Bundler:** [Vite](https://vitejs.dev/) (v8.1.0) para recarga ultrarrápida (HMR) y compilación optimizada.
* **Sistema de Diseño y CSS:** 
  * [Tailwind CSS](https://tailwindcss.com/) (v4.3.3) integrado mediante `@nuxtjs/tailwindcss` (v6.14.0).
  * `@nuxt/ui` (v4.9.0) para componentes base accesibles.
  * [DaisyUI](https://daisyui.com/) (v5.6.3) para componentes semánticos y soporte temático claro/oscuro.
* **Gestión de Estado Global:** [Pinia](https://pinia.vuejs.org/) (v3.0.4) y `@pinia/nuxt` (v0.11.3) con 8 stores principales: `auth`, `students`, `teachers`, `grades`, `attendance`, `schedules`, `payments`, `messages`.
* **Utilidades Frontend:**
  * `@vueuse/nuxt` (v14.3.0) para utilidades reactivas del navegador.
  * `html2pdf.js` (v0.14.0) para la generación client-side de boletas, fichas de matrícula, reportes y certificados.
  * `qrcode` (v1.5.4) para generación de códigos QR de validación criptográfica y vinculación de 2FA.
  * `vue-router` (v5.1.0) con guardia global de navegación (`middleware/auth.global.ts`).

### 2.2. Backend (Capa de Negocio y API)
* **Framework Backend:** [Feathers.js](https://feathersjs.com/) v5 (Dove v5.0.45) sobre [Express.js](https://expressjs.com/).
* **Comunicación en Tiempo Real:** Socket.IO (`@feathersjs/socketio` v5.0.45) y endpoints REST convencionales.
* **Entorno de Ejecución:** Node.js (arquitectura modular con CommonJS en backend y ESM en frontend).
* **Seguridad y Criptografía:**
  * `@feathersjs/authentication` y `@feathersjs/authentication-local` para emisión y validación de tokens JWT (HS256).
  * `@feathersjs/authentication-oauth` para inicio de sesión social (Google OAuth 2.0).
  * `bcryptjs` (v3.0.3) para hashing seguro de contraseñas y códigos de respaldo 2FA.
  * `otplib` (v13.5.0) para autenticación de dos factores (TOTP RFC 6238).
  * `helmet` (v8.3.0) para protección de cabeceras HTTP (HSTS, CSP, X-Frame-Options, No-Sniff).
  * `cors` (v2.8.6) para control de orígenes permitidos.
  * `express-rate-limit` (v8.7.0) para mitigación anti-fuerza bruta (`authLimiter`: 15 peticiones/15 min; `apiLimiter`: 300 peticiones/min).
  * Manejador global anti-caídas Zero-Crash y sanitizador de queries para prevención de Inyección SQL.

### 2.3. Capa de Datos y Persistencia
* **Motor de Base de Datos:** [PostgreSQL](https://www.postgresql.org/) (v15 / v16).
* **Esquema Relacional:** Esquema dedicado `school.*` con aislamiento de tablas y tipos enumerados personalizados.
* **Constructor de Consultas y Migraciones:** [Knex.js](https://knexjs.org/) (v3.3.0) junto con `@feathersjs/knex`.
* **Control de Versiones de BD:** 10 migraciones versionadas (`001_initial_schema.js` a `010_unify_user_roles.js`).
* **Compatibilidad de Despliegue:** Soporte nativo para PostgreSQL local (Docker Compose) y bases de datos serverless en la nube (Neon Cloud con cifrado SSL obligatorio).
* **Procesamiento de Archivos:** `xlsx` (v0.18.5) para importación/exportación de nóminas, notas y estudiantes en formato Excel.

### 2.4. Calidad, Automatización y Pruebas
* **Testing E2E:** [Playwright Test](https://playwright.dev/) (v1.63.0) con una suite de 38 archivos `.spec.ts` que validan flujos reales de autenticación, CRUDs y matrices de seguridad RBAC.
* **Control de Calidad:** ESLint, Prettier, Husky (`.huskyrc`) y `lint-staged`.

---

## 3. Modelo de Control de Acceso y Roles (RBAC)

El sistema opera bajo una matriz estricta de 6 roles sincronizada entre el frontend (`Sidebar.vue`, `auth.global.ts`) y el backend (`hooks/auth.js`):

| Rol | Alcance y Responsabilidad Principal |
|---|---|
| **`admin`** | Acceso irrestricto a los 24 módulos: gestión de usuarios, auditoría, configuración del plantel, respaldos y base de datos. |
| **`control_estudio`** | Operación académica y secretarial: registro de matrícula, expedientes, emisión de boletas, certificados de notas, carnets y reportes oficiales. |
| **`coordinator`** | Supervisión pedagógica: revisión y aprobación de planes de evaluación, asignación de aulas, horarios, monitoreo de notas y métricas de satisfacción. |
| **`teacher`** | Operación de aula: carga de planificaciones pedagógicas, generador de exámenes, registro de evaluaciones, pase de asistencia diario y consulta de representados. |
| **`student`** | Consulta de autoservicio: visualización de asignaturas inscritas, horario semanal, notas publicadas, boletas descargables (sujeto a solvencia) y listas de útiles. |
| **`parent`** | Portal de representantes: panel con selector de hijos, consulta de rendimiento, récord de asistencia, avisos escolares y estado de cuenta financiero. |

---

## 4. Desglose Completo de Módulos del Sistema (24 Módulos)

### Módulos Transversales y de Seguridad
1. **M00 / M01: Autenticación, Usuarios y Seguridad (`/auth`, `/users`)**
   * Login local con JWT y expiración configurable.
   * Autenticación de Dos Factores (2FA TOTP con Google Authenticator / Aegis) y 8 códigos de recuperación de un solo uso.
   * Inicio de sesión federado vía Google OAuth 2.0 y flujo de vinculación onboarding.
   * Control de sesión única activa (`school.user_sessions`) para evitar cuentas compartidas o accesos concurrentes no autorizados.
   * Gestión completa de usuarios (CRUD) con sanitización por lista blanca y protección contra auto-desactivación del último administrador.

### Módulos de Comunidad Educativa
2. **M02: Estudiantes y Matrícula (`/students`)**
   * Ficha acumulativa del alumno (datos personales, antropométricos, antecedentes médicos y condición socioeconómica).
   * Planilla oficial de matrícula en PDF con membrete institucional, fotografía y firmas ministeriales.
   * Aislamiento estricto de privacidad: alumnos y padres solo pueden consultar su propia información.
3. **M03: Padres y Representantes (`/parents`)**
   * Registro del núcleo familiar (representante principal y suplente).
   * Vinculación de parentesco (1 representante a *N* estudiantes).
   * Directorio protegido: creación y borrado reservados a directivos (`admin` y `control_estudio`).
4. **M04: Personal Docente (`/teachers`)**
   * Nómina y expediente del personal docente con títulos académicos y carga horaria.
   * Ocultamiento estricto de salarios y datos contractuales sensibles a roles sin privilegios directivos.
5. **M05: Personal Administrativo y Obrero (`/staff`)**
   * Registro y control de cargos de apoyo, secretaría, mantenimiento y seguridad.
   * Gestión reservada a Dirección y Control de Estudios; supervisión en solo lectura para Coordinación.

### Módulos de Infraestructura y Malla Curricular
6. **M06: Asignaturas y Malla Curricular (`/subjects`)**
   * Pensum oficial adaptado a Educación Inicial, Primaria y Media General (MPPE).
   * Gestión de códigos de materia, prelaciones y horas pedagógicas semanales.
   * Consulta pública segura del plan de estudios disponible para docentes, estudiantes y representantes.
7. **M07: Aulas e Instalaciones (`/classrooms`)**
   * Catálogo de espacios físicos: aulas regulares, laboratorios de ciencias/computación, biblioteca y canchas.
   * Control de aforo máximo, recursos asignados (proyector, aire acondicionado, mobiliario) y desincorporación lógica (soft-delete).
8. **M08: Horarios y Carga Horaria (`/schedules`)**
   * Constructor interactivo de bloques horarios semanales (Lunes a Viernes).
   * Algoritmo de detección y prevención de solapamientos (mismo profesor o misma aula en el mismo bloque).
   * Filtros por sección, docente y espacio físico.

### Módulos Académicos y Evaluación
9. **M09: Planificación Curricular (`/planning`)**
   * Carga de planes de lapso y evaluación por materia y sección.
   * Validación de ponderaciones porcentuales (validación estricta de suma = 100%).
   * Flujo de revisión y aprobación por parte de Coordinación Pedagógica.
10. **M10: Generador de Exámenes (`/exams`)**
    * Banco de preguntas clasificadas por asignatura, tema y nivel de dificultad.
    * Ensamblador de pruebas escritas con encabezado institucional y hojas de respuestas/rúbricas.
11. **M11: Calificaciones y Evaluación (`/grades`)**
    * Soporte al doble régimen venezolano: Escala Vigesimal (1 a 20) y Escala Literal Cualitativa (A a E con descriptores de logros).
    * Carga masiva tipo hoja de cálculo por sección y corte evaluativo.
    * Cálculo automatizado de promedios de lapso (1°, 2° y 3° Lapso) y nota final de curso.
12. **M12: Boletas Oficiales de Notas y Verificación Pública (`/boletas`, `/verificar-boleta`)**
    * Emisión de boletas ministeriales en formato PDF de alta fidelidad visual.
    * Incorporación de código QR con hash criptográfico para verificación pública anti-adulteración.
    * **Pasarela de Solvencia:** Bloqueo automatizado de descarga de boleta para representantes con mensualidades pendientes.

### Módulos de Operación Diaria y Servicios Estudiantiles
13. **M13: Control de Asistencia y Convivencia (`/attendance`)**
    * Registro diario de asistencia por bloque y sección (`presente`, `ausente`, `justificado`, `retraso`).
    * Mecanismo de guardado masivo optimizado (*bulk upsert* en base de datos).
    * Cálculo de porcentajes de inasistencia para alertas tempranas de deserción.
14. **M14: Gestión Financiera y Cobranzas (`/finance`)**
    * Control de aranceles de matrícula, mensualidades y conceptos extraordinarios.
    * Soporte bimonetario: registro en Divisas (USD) y conversión referencial en Bolívares (VES) a tasa oficial BCV.
    * Generación de estados de cuenta individuales y control de solvencia administrativa.
15. **M15: Comunicación y Cartelera Digital (`/communication`)**
    * Publicación de comunicados, circulares institucionales y avisos dirigidos por rol o grado.
    * Bandeja de mensajería interna entre comunidad educativa.
16. **M16: Diplomas, Certificados y Constancias (`/certificates`)**
    * Emisión masiva y por lote de Diplomas de Honor, Constancias de Estudio y Certificados de Conducta.
    * Formatos apaisados de alta resolución con sellos y orlas ceremoniales.
17. **M17: Carnets Escolares (`/idcards`)**
    * Generación e impresión de carnets plastificables para estudiantes y personal institucional.
    * Foto de perfil, código QR identificador y datos de emergencia.
18. **M18: Listas de Útiles Escolares (`/supplies`)**
    * Publicación de listas oficiales de útiles y textos por año/sección.
    * Buzón de sugerencias e intercambios de textos escolares para la comunidad de padres.

### Módulos Gerenciales y de Sistema
19. **M19: Centro de Reportes Estadísticos (`/reports`)**
    * Métricas de rendimiento académico, índices de aprobación/reprobación y estadísticas de género y edad.
    * Exportación multi-formato a PDF, Microsoft Excel (.xlsx), Word (.doc) y CSV.
20. **M20: Métricas de Satisfacción y Feedback (`/feedback`)**
    * Encuestas de calidad pedagógica y buzón institucional anónimo o autenticado.
21. **M21: Respaldos y Migración de Datos (`/backups`)**
    * Respaldos automáticos programados y descargas bajo demanda de dumps SQL y JSON.
    * Asistente de importación para migración de datos históricos de planteles (5 a 20 años).
22. **M22: Configuración Institucional (`/settings`)**
    * Parametrización del colegio: nombre oficial, código DEA, año escolar activo, períodos/lapsos, logotipo y firmas autorizadas.
23. **M23: Centro de Ayuda y Documentación de Arquitectura (`/help`, `/documentation`)**
    * Manuales de usuario interactivos y diagramas de arquitectura en tiempo real.
24. **M24: Dashboard y Perfil de Usuario (`/dashboard`, `/profile`)**
    * Paneles de control contextuales con métricas y atajos acordes al rol autenticado.
    * Selector dinámico de representados para padres con múltiples hijos.

---

## 5. Auditoría del Sistema: Estado Actual y Diagnóstico

### 5.1. Fortalezas Destacadas
1. **Solidez de Arquitectura:** Clara separación entre frontend reactivo y API backend, lo que facilita el mantenimiento, escalabilidad y despliegues desacoplados.
2. **Cumplimiento Normativo MPPE:** La lógica de evaluación, formatos de boletas y esquemas de matrícula se apegan fielmente a la realidad de las escuelas venezolanas.
3. **Resiliencia en Backend:** Middleware de protección Zero-Crash que previene la caída del servidor ante excepciones no controladas y oculta detalles de SQL para evitar fugas de información.
4. **Protección Perimetral y Anti-Fuerza Bruta:** Implementación de Rate Limiting diferenciado (`authLimiter` y `apiLimiter`), cabeceras HTTP seguras (Helmet) y control de sesión única.
5. **Generación Local Autónoma de Documentos:** La generación de PDF (boletas, carnets, constancias) se procesa localmente sin depender de microservicios externos o APIs de pago.
6. **Cultura de Testing E2E:** Existencia de más de 38 especificaciones de pruebas Playwright que garantizan la estabilidad de los flujos de usuario principales.

### 5.2. Diagnóstico del Proceso de Auditoría de Seguridad (En Curso)
Se ha venido ejecutando una revisión minuciosa y endurecimiento de seguridad módulo por módulo:
* **Completados y Verificados con Tests (M00 al M08, M11, M12 y M14):**
  * `M00` Modelo de Roles unificado (`roles.ts` y migración 010 en Neon).
  * `M01` Usuarios y Roles (protección del último admin, verificación `bcrypt` de contraseña actual, sanitización).
  * `M02` Estudiantes (aislamiento estricto de menores en API para estudiantes/padres, protección en PDF).
  * `M03` Padres/Representantes (bloqueo de directorio a estudiantes, consulta restringida solo a sus propios hijos).
  * `M04` Docentes (ocultamiento de salarios y datos contractuales a roles no directivos).
  * `M05` Personal Administrativo (Staff) (bloqueo de creación/edición a coordinadores, soft-delete auditado).
  * `M06` Materias (restringida eliminación a directivos, habilitada consulta curricular para padres).
  * `M07` Aulas e Instalaciones (eliminación reservada a directivos mediante soft-delete, visibilidad controlada).
  * `M08` Horarios (detección de conflictos triples sección/docente/aula, soft delete auditado, modo solo lectura para roles de consulta).
  * `M11` Calificaciones (autorización contextual estricta por docente titular, control de lapso activo, aislamiento de notas).
  * `M12` Boletas y Verificación Criptográfica (sellado oficial en servidor HMAC-SHA256, códigos QR infalsificables `SL-BOL-2026-[HMAC]`, validación contra adulteración).
  * `M14` Finanzas y Solvencia (forzado inmutable de estatus pendiente a representantes, aislamiento por cédula/hijos, bloqueo de boletas a no solventes en API).
* **En Progreso Actual:**
  * `M09` Planificación Académica (`/planning`): Planes de lapso, ponderaciones y flujo de aprobación por Coordinación.
* **Pendientes de Auditoría de Aislamiento:**
  * `M10`, `M13`, `M15` a `M24`: Banco de reactivos, asistencia masiva y mensajería institucional.

---

## 6. ¿Qué le Falta al Sistema? (Áreas de Mejora y Brechas)

### 6.1. Brechas de Seguridad y Control (Prioridad Alta)
1. **Completar el Endurecimiento RBAC en los Módulos Restantes (M09 al M24):**
   * **Calificaciones (`/grades`):** Asegurar que un docente solo pueda asentar notas en sus asignaturas asignadas y en el lapso activo (evitar manipulación de notas de otros cursos).
   * **Finanzas (`/finance`):** Proteger estrictamente los endpoints financieros para que representantes no puedan alterar montos, estados de cuenta ni forzar el estatus de solvencia.
   * **Planificación y Exámenes (`/planning`, `/exams`):** Garantizar que solo el docente titular y la coordinación puedan modificar reactivos y ponderaciones.
2. **Expiración y Revocación Dinámica de Tokens JWT:**
   * Implementar una lista de revocación inmediata (*blacklist* o control por timestamp en BD) al cambiar contraseñas o forzar cierre de sesión administrativo.

### 6.2. Brechas Funcionales (Prioridad Media)
1. **Sistema de Notificaciones Externas:**
   * Actualmente las notificaciones son exclusivamente internas (*in-app*).
   * **Falta:** Servicio de correos transaccionales (SMTP / Resend / SendGrid) para envío de boletas en PDF, alertas de inasistencia, citaciones a representantes y recuperación de credenciales.
   * **Falta:** Integración opcional de notificaciones Web Push o mensajería instantánea (WhatsApp/Telegram Bot) para comunicados urgentes.
2. **Conciliación Financiera Automatizada:**
   * Los pagos en `/finance` se asientan de forma manual.
   * **Falta:** Carga y lectura automatizada de referencias bancarias o conciliación con comprobantes de Pago Móvil / Transferencia mediante lectura OCR o integración con API bancaria.
3. **Modo Offline / Soporte PWA para Asistencia de Aula:**
   * En colegios venezolanos las fallas eléctricas y de internet son frecuentes.
   * **Falta:** Configurar capacidades PWA con Service Worker e IndexedDB para que los docentes tomen asistencia en el aula sin conexión y se sincronice automáticamente al restablecer el servicio.

### 6.3. Brechas de Arquitectura y Rendimiento (Prioridad Media/Baja)
1. **Caché en Consultas de Reportes:**
   * El cálculo de boletas, notas finales y reportes demográficos realiza múltiples uniones (*joins*) en SQL en tiempo de ejecución.
   * **Falta:** Implementar almacenamiento en caché (Redis o en memoria) para consultas pesadas del centro de reportes institucionales.
2. **Pruebas Unitarias Aisladas (Frontend y Backend):**
   * La cobertura descansa en tests E2E con Playwright (excelentes pero lentos de ejecutar).
   * **Falta:** Implementar tests unitarios con Vitest/Mocha para algoritmos críticos: cálculo de ponderaciones, promedios de lapso, convertidor de escala vigesimal a literal y validadores de cédulas.
3. **Pipeline de Integración y Despliegue Continuo (CI/CD):**
   * Configuración de GitHub Actions para ejecución automática de linter, compilación de Nuxt y suite Playwright en cada *pull request* antes de pasar a producción.

---

## 7. Hoja de Ruta Priorizada (Plan de Trabajo Recomendado)

```mermaid
flowchart TD
    Fase1["Fase 1: Conclusión Auditoría RBAC<br/>(M08 Horarios a M14 Finanzas)"]
    Fase2["Fase 2: Notificaciones y Canales Externos<br/>(Email Transaccional & Alertas)"]
    Fase3["Fase 3: Resiliencia Offline (PWA)<br/>(Asistencia y Notas en contingencia)"]
    Fase4["Fase 4: Automatización Financiera & CI/CD<br/>(Conciliación de pagos & GitHub Actions)"]

    Fase1 --> Fase2
    Fase2 --> Fase3
    Fase3 --> Fase4
```

| Fase | Tareas Principales | Impacto |
|---|---|---|
| **Fase 1: Finalizar Auditoría RBAC** | • Concluir M08 (Horarios).<br>• Auditar M09 (Planificación), M10 (Exámenes) y M11 (Calificaciones).<br>• Auditar M12 (Boletas) y M14 (Finanzas) para blindar la pasarela de solvencia.<br>• Crear specs Playwright correspondientes (31-35). | 🔒 Crítico (Seguridad de datos e integridad de notas) |
| **Fase 2: Notificaciones Externas** | • Configurar proveedor SMTP/transaccional.<br>• Envío automático de boletas por correo al cierre de lapso.<br>• Notificación instantánea al representante cuando se asiente una inasistencia o citación. | 📢 Alto (Comunicación con la comunidad) |
| **Fase 3: Modo Offline / PWA** | • Implementar Service Worker en Nuxt 4.<br>• Almacenamiento local en IndexedDB para toma de asistencia docente sin conexión.<br>• Sincronización en segundo plano (*Background Sync*). | ⚡ Alto (Adaptabilidad a la infraestructura nacional) |
| **Fase 4: Mejoras de Operación y CI/CD** | • Automatización de conciliación en el módulo de pagos.<br>• Configurar pipeline de CI en GitHub Actions.<br>• Implementar caché para acelerar reportes institucionales. | 🚀 Medio (Eficiencia administrativa y calidad continua) |

---
*Documento generado como base de auditoría y mejora continua para el equipo de desarrollo de EduFlow.*
