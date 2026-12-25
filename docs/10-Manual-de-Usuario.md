# 10. Manual de Usuario — Plataforma Escolar U.E. Colegio "Santa Luisa" (v2.0)

**Institución:** Unidad Educativa Colegio "Santa Luisa" (Caracas, Venezuela — DEA `S0098D0101`)  
**Acceso Web (Preview Oficial):** `https://preview-aiq6--school-management.amplify.app`  
**Bot Oficial de Seguridad 2FA:** `@SantaLuisaAuthBot` (Telegram)  
**Actualizado:** 25 de diciembre de 2026

---

## 1. Primer Ingreso, Cambio de Clave y 2FA con Telegram

1. **Inicio de Sesión:** Ingrese a la URL institucional y coloque el **correo electrónico** asignado por el Administrador y su contraseña inicial.
2. **Cambio Obligatorio de Contraseña:** Si es su primer acceso, el sistema le pedirá establecer una nueva clave personal (mínimo 8 caracteres, combinando mayúsculas, minúsculas y números).
3. **Vinculación de Doble Factor (2FA) con Telegram (una sola vez):**
   - El sistema mostrará un enlace directo a `@SantaLuisaAuthBot` y un código temporal de vinculación (ej. `/start SL-XXXXXX`).
   - Pulse **Abrir en Telegram** (o copie el comando `/start ...` y envíelo al bot `@SantaLuisaAuthBot`).
   - Regrese a la pantalla del sistema y pulse **Verificar Vinculación**.
4. **Verificación de Código de 6 Dígitos:** En cada inicio de sesión posterior, `@SantaLuisaAuthBot` le enviará instantáneamente un código de 6 dígitos. Ingréselo para entrar a su panel.

> [!TIP]
> Si el sistema le indica que la sesión expiró, verifique si inició sesión en otro dispositivo o pestaña: por seguridad, el sistema mantiene **una sola sesión activa** por usuario.

---

## 2. Guía para Docentes y Profesores Guía (`teacher`)

### 2.1 Panel Docente (`/`)
Al iniciar sesión, verá exclusivamente el resumen de sus cátedras asignadas, cantidad de estudiantes en sus secciones y accesos rápidos a su trabajo diario. Por normativa institucional de privacidad, las vistas financieras y de personal están reservadas a Administración.

### 2.2 Plan de Evaluación por Momentos (`/planning`)
1. Seleccione la pestaña del momento académico: **1er Momento**, **2do Momento** o **3er Momento**.
2. Elija su **Cátedra / Sección** en el selector superior.
3. Pulse **Nuevo Tema / Competencia** para registrar cada corte (`C1` a `C10`) con:
   - Tema / Competencia, actividad evaluativa, fecha y ponderación en puntos y porcentaje.
   - Verifique en la barra inferior los indicadores **Evaluados / Total (20 Pts / 100%) / Por Evaluar**.
4. Use el botón de adjunto en cada fila para subir el **Instrumento de Evaluación** (rúbrica, lista de cotejo o guía en PDF/imagen).
5. Pulse **Descargar Plan PDF** para obtener el documento vectorial oficial listo para entregar a Coordinación.

### 2.3 Registro Lineal de Calificaciones y Sábana PDF (`/grades`)
1. Seleccione el **Momento** y su **Cátedra / Sección**.
2. Ingrese las notas directamente en la matriz `C1–C10`:
   - **Educación Media General (1er a 5to Año):** Escala numérica `0–20` (o acrónimos `NP`, `NA`). El sistema calcula automáticamente `Acum`, `+P Acum`, `->P` y `Final Cohorte`.
   - **Inicial y Primaria (Preescolar a 6to Grado):** Escala cualitativa `C` (Consolidado), `P` (En Proceso), `I` (Iniciado), `NE`, `NA` con conversión automática a literal MPPE `A–E`.
3. Consulte **Acrónimos Permitidos** si tiene dudas sobre la nomenclatura válida.
4. Pulse **Guardar Cambios** y luego **Exportar Sábana PDF** para descargar la **Sábana de Calificaciones vectorial en 1 sola página** con escudos y leyenda `C1..C10`.

### 2.4 Mi Horario y Horario de Grado Guía (`/schedules`)
1. En el módulo **Horarios**, dispone de las pestañas de su carga propia:
   - **Educación Media General** (ej. 24h académicas en bloques de 45 min, incluyendo rotaciones `G1/G2`, Orientación y Administrativo).
   - **Inicial y Primaria** (ej. 10h académicas desde Preescolar hasta 6to Grado con Acto Espiritual y Cívico).
2. **Si usted es Profesor Guía** (por ejemplo, Jefe de `3er Año Sección U`), aparecerá automáticamente una tercera pestaña exclusiva: **Grado Guía · 3er Año**, donde podrá consultar todas las asignaturas de su sección guiada (nunca las de otros grados).
3. **Borrador en Blanco para Planificar a Lápiz:** Pulse **Borrador Media** o **Borrador Primaria** para imprimir la cuadrícula oficial vacía, marcar su disponibilidad a lápiz y entregarla a Control de Estudios.
4. Pulse **Descargar PDF Vectorial** para guardar o imprimir su horario vigente en formato horizontal de 1 hoja.

### 2.5 Otros Módulos del Docente
- **Boletas Especialistas (`/specialist-boletas`):** Exclusivo para Preescolar a 6to Grado; registre competencias descriptivas y/o adjunte la boleta firmada en PDF.
- **Estudiantes Sobresalientes (`/distinctions`):** Distinga estudiantes destacados por rendimiento, valores, deporte o liderazgo.
- **Incidencias (`/behavior`):** Registre novedades individuales o de aula con seguimiento pedagógico.
- **Video-Exámenes (`/video-exams`):** Asigne evaluaciones en video asíncronas o sesiones en vivo y califique entregas.
- **Mensajería (`/communication`):** Comuníquese directamente con representantes y coordinación sin exponer números telefónicos personales.
- **Videos de Ayuda (`Ayuda / Video` y `/help`):** En la parte superior de cada módulo encontrará un botón con video guía paso a paso.

---

## 3. Guía para Administración y Control de Estudios (`admin`, `control_estudio`)

### 3.1 Gestión de Usuarios y Políticas 2FA (`/users` y `/settings/security`)
- Registre cada usuario con su **correo electrónico institucional** y rol (`admin`, `control_estudio`, `coordinator`, `teacher`, `parent`, `student`).
- Configure en `/settings/security` qué roles requieren 2FA obligatorio vía Telegram.

### 3.2 Carga de Horarios con Detector de Colisiones (`/schedules`)
1. Seleccione la vista (`Educación Media General`, `Inicial y Primaria` o `Horario por Grado`) y el docente o sección.
2. Pulse **Nuevo Bloque** (o haga clic en cualquier casilla vacía de la matriz).
3. Complete docente, asignatura, grado/sección, grupo (`ALL`, `G1`, `G2`), día, horario de 45 minutos y aula/laboratorio.
4. Pulse **Verificar Colisiones** antes de guardar:
   - Si el docente tiene un cruce entre Media y Primaria, el sistema muestra alerta roja **`[TEACHER_COLLISION]`**.
   - Si dos asignaturas comparten aula o sección en el mismo grupo, muestra **`[SECTION_COLLISION]`** o **`[CLASSROOM_COLLISION]`**.
   - Si registra `G1` (Computación) y `G2` (Educación Física) en el mismo bloque para el mismo año con distintos docentes, el sistema lo valida automáticamente como **rotación paralela permitida**.

### 3.3 Centro de Reportes Vectoriales (`/reports`) y Finanzas (`/finance`)
- Descargue en `/reports` los reportes vectoriales nativos (Horarios, Borradores y **Propuesta Comercial y Costos SaaS**) además de exportaciones Excel/Word/CSV.
- Gestione en `/finance` la tasa oficial BCV, pagos USD/VES y desbloqueo de solvencia.

---

## 4. Guía para Representantes y Estudiantes (`parent`, `student`)
- **Horario de Clases (`/schedules`):** Consulta directa y descarga en PDF del horario semanal del grado cursado.
- **Calificaciones (`/grades`) y Tareas (`/assignments`):** Seguimiento en tiempo real por momento académico.
- **Estado de Cuenta y Constancias:** Visualización de pagos verificados y descarga de constancias con código QR de verificación pública (`/verify`).
