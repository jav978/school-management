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
