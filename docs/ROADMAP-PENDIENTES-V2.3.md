# NexusAcademix — Hoja de Ruta y Pendientes (v2.3+)

Lista consolidada de mejoras planificadas para próximas versiones de **NexusAcademix** (actualizada: 31 de diciembre de 2026).

---

## 1. Comunicación y Comunidad
- [ ] **Chat interno entre roles** (Docente ↔ Estudiante ↔ Representante ↔ Coordinación ↔ Control de Estudios ↔ Administración):
  - Salas segmentadas por materia/sección y mensajes directos controlados por rol.
  - Confirmación de lectura (`✓` enviada, `✓✓` recibida/vista).
  - Notificaciones en tiempo real en la campana superior (y respaldo opcional por correo/Telegram para adultos).
  - Moderación y auditoría básica para protección de menores.

## 2. Finanzas y Conciliación Bancaria
- [ ] **Vista previa de comprobantes al pasar el cursor (`hover` / modal rápido)** para PDF, JPG y PNG adjuntos.
- [ ] **Conciliación bancaria automática con extractos CSV / Excel** (Banco Banesco `0134` y Banco de Venezuela `0102`), cotejando fecha, hora, monto y número de referencia.
- [ ] **Recibos digitales automáticos por cuenta** (separando claramente el aporte Colegio `$30` Banesco y la Contribución Sociedad de Padres `$30` Banco de Venezuela).
- [ ] **Habilitación bajo demanda de billeteras internacionales** (`PayPal`, `Binance Pay / USDT`, `Zinli`) — mantener apagado por defecto en `/settings`.

## 3. Pedagogía, Biblioteca Digital y Evaluaciones
- [ ] **Biblioteca Digital Pedagógica** por grado, materia y lapso:
  - Carga y enlaces de libros **PDF**, guías **`.docx`**, videos de **YouTube**, audios/notas de voz **`.mp3`**, videos **`.mp4`**, infografías e imágenes.
- [ ] **Evaluaciones gamificadas y lúdicas en línea (inspirado en TOMi Digital)** sobre `exams` y `exam-questions`:
  - **Fase 1 (MVP):** Selección simple, verdadero/falso, completación y selección de palabras + temporizador por pregunta + calificación automática directa a `/grades` (`1–20` o `C / P / I`).
  - **Fase 2 (En vivo y con juegos):** Código de sala / QR para acceso desde móvil, retos cronometrados y mecánicas lúdicas (emparejar parejas, ordenar pasos, trivia por rondas), retroalimentación inmediata y tablero en vivo para el docente.
  - **Fase 3 (Refuerzo y Biblioteca Digital):** Preguntas vinculadas a recursos multimedia de la Biblioteca Digital y ejercicios de repaso automáticos según los errores más frecuentes de la sección.
- [ ] **Plantilla oficial del colegio para tareas** (ej. modelo PowerPoint y PDF con membrete descargable desde `/assignments`).
- [ ] **Importación masiva por Excel en `/planning`** (interfaz visual para planificaciones docentes).

## 4. Documentos Institucionales y Marca Blanca
- [ ] **Rediseño moderno de Carnets Escolares** (incluyendo tipo de sangre, QR verificable, foto y contacto de emergencia).
- [ ] **Rediseño moderno de Diplomas y Certificados** (integrado con el módulo **Sobresalientes** de Coordinación).
- [ ] **Borrador de contrato de licencia comercial SaaS / Dual** (revisar transición de licencia **MIT** a **SaaS Comercial** antes del registro formal ante **SAPI** en Venezuela).
- [ ] **Configuración de visibilidad de `Sobresalientes` por rol** (casillas dinámicas desde `/settings`).

## 5. Manual, Asistente de Ayuda y Móvil
- [ ] **Asistente virtual / Chatbot open source SIN GPU** incrustado en NexusAcademix (buscador semántico / RAG ligero sobre los Markdown de **Astro Starlight** filtrado por rol actual, costo `$0`).
- [ ] **Capturas adicionales en Astro Starlight** para las vistas de Docente, Control de Estudios, Administración y Finanzas.
- [ ] **PWA (Progressive Web App)** para instalar NexusAcademix como app en Android/iOS desde el navegador (fase previa antes de evaluar app nativa en Kotlin).

## 6. Datos, Migración y Operación
- [ ] **Protocolo de saneamiento y migración de datos históricos** para incorporar nuevos colegios clientes.
- [ ] **Entorno seguro de reinicio de datos de prueba en `/backups`** (con frase de confirmación, preservando nómina de estudiantes).
- [ ] **Activación final de Telegram 2FA** para `staff`, `parent`, `coordinator` y `control_estudio` al salir de fase de pruebas *(manteniendo siempre a `student` sin Telegram 2FA)*.

## Alta Prioridad — Escalabilidad, Concurrencia y Resiliencia (Antes de Producción Masiva)
- [ ] **Migrar almacenamiento de archivos y capturas de pago (`uploads.js`) de `/tmp` a Amazon S3 / Cloudflare R2:** eliminar dependencia del sistema de archivos efímero en serverless para que cualquier instancia balanceada acceda a los comprobantes y documentos sin pérdida de datos, usando URLs firmadas.
- [ ] **Compresión de imágenes en cliente antes de subir:** reducir capturas móviles (~5 MB → ~300 KB) en comprobantes de pago y recaudos para acelerar subidas en redes móviles y ahorrar almacenamiento.
- [ ] **Cola / backoff (`retry_after`) para Telegram 2FA OTP:** proteger el límite de ~30 msg/s del bot en ráfagas de inicio de sesión simultáneas (ej. campañas de pago) y mantener **TOTP (Google Authenticator)** como respaldo sin límite.
- [ ] **Caché corto y pooling de PostgreSQL para salas masivas:** agregar caché en memoria/Redis (1–2 s) para `live_state` y considerar **PgBouncer / RDS Proxy** al escalar a múltiples colegios concurrentes.

## Gamificación Fase 4 y Laboratorios Visuales Interactivos
- [ ] **5 nuevos juegos didácticos para `/exams`:** Memoria de Conceptos (*Memory Cards*), Ahorcado pedagógico con pistas, Ruleta de clase para proyector, Puntos interactivos en imagen (*Hotspots*) y Modo equipos cooperativo (*«todos ganamos»*).
- [ ] **Biblioteca de Laboratorios Visuales (`anatomy` — SVG/HTML puro en `frontend/public/labs/`):**
  - *Computación:* computador de escritorio e interfaz de teclado isométrico interactivo (`desk-computer`).
  - *Química:* tabla periódica interactiva (118 elementos) con átomo de Bohr animado en SVG al pasar el cursor (`hover`/`tap`), filtros por familia/estado y comparador de enlaces.
  - *Física / Matemáticas:* tanque de ondas (*ripple tank*) y dial/calibrador interactivo.
  - Sin requerir agente IA corriendo en vivo ni costos extra de servidor.
- [ ] **Recordatorio de skills:** `anatomy` ya está instalada localmente; evaluar si se instalan `isometric-explainer` e `isometric-design` más adelante.
- [ ] **Nota de visibilidad:** las dinámicas de gamificación y salas en vivo permanecen enfocadas en `student`, `teacher` y `coordinator`.

## Licenciamiento SaaS y Cobranza de Suscripciones (Pendiente de Implementar)
- [ ] **Modalidad dual en `/settings` (solo proveedor/superadmin):** Suscripción periódica (**30 / 60 / 180 / 365 días**) o Licencia Completa Perpetua.
- [ ] **Contador regresivo en servidor + estados progresivos:** `active` (>10 días verde / 1–10 días aviso amarillo) → `grace` (5 días prórroga) → `readonly` (consulta/descarga) → `suspended` (bloqueo temporal reversible sin borrar datos, visible solo a `admin`/`staff`).
- [ ] **Renovación por código/token único firmado (HMAC-SHA256 / Ed25519):** amarrado a `institution_id`, con `nonce` de un solo uso y suma acumulativa de días. Tabla de auditoría `school.license_activations`.
