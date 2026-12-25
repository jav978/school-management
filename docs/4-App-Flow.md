# 4. Application Flow & Navigation Architecture (v2.0)

**Proyecto:** Plataforma Escolar U.E. Colegio "Santa Luisa"  
**Actualizado:** 25 de diciembre de 2026

---

## 1. Flujo de Autenticación, Cambio de Clave y 2FA Telegram

```mermaid
flowchart TD
  A["/auth/login\n(Correo institucional + Clave)"] --> B{"¿Credenciales válidas?"}
  B -- No --> A
  B -- Sí --> C{"¿must_change_password?"}
  C -- Sí --> D["/auth/change-password\n(Nueva clave segura)"]
  D --> E
  C -- No --> E{"¿Política exige 2FA?"}
  E -- No --> H["Sesión JWT Activa -> /dashboard"]
  E -- Sí --> F{"¿Telegram vinculado?"}
  F -- No --> G["/auth/setup-2fa\n(Abrir @SantaLuisaAuthBot y enviar /start CÓDIGO)"]
  G --> I["/auth/verify-2fa\n(Ingresar OTP 6 dígitos recibido en Telegram)"]
  F -- Sí --> I
  I -- OTP Válido --> H
```

---

## 2. Arquitectura de Navegación por Rol

### 2.1 Rol Docente (`teacher`) — Espacio Académico Aislado
| Ruta | Módulo | Capacidades |
| :--- | :--- | :--- |
| `/` | Panel Docente | Resumen exclusivo de sus cátedras, estudiantes atendidos, alertas pedagógicas y accesos rápidos (cero datos financieros/RRHH). |
| `/planning` | Plan de Evaluación | Gestión de temas `C1–C10` por Momento (`1er/2do/3er`), ponderación `20 Pts / 100%`, adjunto de instrumentos y descarga PDF vectorial. |
| `/grades` | Registro Lineal | Carga de notas `1–20` (Media) o `C/P/I -> A–E` (Inicial/Primaria), acrónimos permitidos y exportación de Sábana PDF vectorial 1 página. |
| `/schedules` | Mi Horario | Vista de carga propia (`Media General`, `Inicial y Primaria`) y, únicamente si es Profesor Guía, vista de `Grado Guía` + PDFs y Borradores en blanco. |
| `/students` | Nómina de Alumnos | Listado filtrado exclusivamente a las secciones donde imparte clases. |
| `/assignments` | Tareas y Entregas | Publicación de tareas y calificación de entregas. |
| `/video-exams` | Video-Exámenes | Creación de evaluaciones en video asíncronas o sesiones en vivo + revisión. |
| `/specialist-boletas` | Boletas Especialistas | Carga híbrida (competencias y/o PDF firmado) para Preescolar a 6to Grado. |
| `/distinctions` | Estudiantes Sobresalientes | Registro de cuadros de honor y reconocimientos académicos/valores. |
| `/behavior` | Incidencias | Registro de incidencias individuales y de aula con seguimiento. |
| `/communication` | Mensajería Directa | Directorio escolar por rol y conversación directa con representantes/coordinación. |
| `/help` | Centro de Ayuda | Videos tutoriales categorizados por módulo. |

### 2.2 Rol Administrador / Control de Estudios (`admin`, `control_estudio`, `coordinator`)
Además de los módulos académicos con alcance global:
- `/users` y `/settings/security`: Gestión de cuentas por correo, restablecimiento de claves, vinculación 2FA y políticas por rol.
- `/teachers` y `/staff`: Gestión integral de personal docente, administrativo y obrero.
- `/schedules`: Editor global por docente o grado con **Detector de Colisiones en tiempo real** y emisión de borradores en blanco.
- `/finance`: Cobranzas bimoneda USD/VES, tasa BCV, conciliación y reportes de morosidad.
- `/reports`: Centro analítico y descarga de Reportes Vectoriales PDFKit (incluyendo Propuesta Comercial SaaS).
- `/audit` y `/backups`: Registro forense de operaciones y respaldos PostgreSQL.

---

## 3. Flujo Operativo de Planificación Horaria (Lápiz -> Sistema -> PDF Oficial)

```mermaid
sequenceDiagram
  participant D as Docente
  participant CE as Control de Estudios / Admin
  participant API as Schedules API + Collision Engine
  participant PDF as PDFKit Vector Engine

  D->>PDF: 1. Descarga "Borrador en Blanco" (Media o Primaria)
  PDF-->>D: PDF vectorial limpio con bloques de 45 min
  Note over D: 2. Anota disponibilidad a lápiz y entrega a Control de Estudios
  CE->>API: 3. POST /schedules { action: "validate", ... }
  API-->>CE: Valida Docente (Media+Primaria), Sección (G1/G2 OK) y Aula
  alt Hay Colisión
    API-->>CE: 409 Conflict (lista detallada de conflictos)
  else Sin Colisiones
    CE->>API: 4. POST /schedules (persistencia en PostgreSQL)
    API-->>CE: 201 Created
  end
  D->>PDF: 5. Descarga Horario Oficial PDF Vectorial (Media / Primaria / Grado Guía)
```
