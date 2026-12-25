# 3. UI/UX Design Brief — Sistema Visual U.E. Colegio "Santa Luisa" (v2.0)

**Sistema de Diseño:** Santa Luisa Academic Precision UI  
**Actualizado:** 25 de diciembre de 2026

---

## 1. Filosofía Estética y Principios Anti-Slop

La interfaz está diseñada para uso intensivo diario por docentes, coordinadores de Control de Estudios, directivos y representantes, priorizando **densidad informativa limpia, legibilidad tipográfica, cero ruido visual y consistencia absoluta entre módulos**.

### Principios Inquebrantables
1. **Iconografía 100% Monocromática (Estándar Oficial):**
   - **Cero emojis** en encabezados, botones, pestañas, etiquetas o notificaciones.
   - **Cero iconos con colores decorativos** (`text-purple-*`, `text-emerald-*`, `text-amber-*` en iconos). Todo icono hereda la paleta neutra `slate` (`text-slate-600 dark:text-slate-300` o `currentColor` del botón).
   - **Cero cajas o "tiles" coloreados detrás de iconos:** Los iconos se renderizan limpios sobre la superficie (igual que el menú lateral principal).
   - Componente único centralizado: `<ui-icon name="..." size="xs|sm|md|lg" />` basado en **Lucide Icons**.
2. **Jerarquía Tipográfica y Números Tabulares:**
   - Títulos: `Outfit` (`font-display`, pesos `600–700`, `tracking-tight`).
   - Cuerpo y tablas densas: `Plus Jakarta Sans`, con `tabular-nums` en todas las notas, horas académicas, porcentajes y montos USD/VES.
3. **Semántica del Color con Propósito (No Decorativa):**
   - **Azul Institucional (`brand-primary` / `#1E3A8A`):** Acción primaria, pestaña activa y foco de teclado.
   - **Dorado Institucional (`brand-gold`):** Detalles de identidad escolar y badges discretos de período/orientación.
   - **Esmeralda / Ámbar / Rosa:** Reservados **exclusivamente** para estados semánticos de datos (aprobado `≥16` / `C`, advertencia/sin guardar, reprobado `<10` / `I` / colisión `409`), nunca para decorar tarjetas o iconos.
4. **Soporte Dual Claro / Oscuro (`dark:`):**
   - Contraste WCAG AA garantizado en ambos temas (`slate-900/950` sobre `white/slate-50` en modo claro; `slate-50/200` sobre `slate-900/950` en modo oscuro).

---

## 2. Patrones de Interfaz por Módulo Clave

### 2.1 Registro Lineal de Calificaciones (`/grades`)
- **Navegación superior por Momentos:** Pestañas `1er Momento | 2do Momento | 3er Momento` + selector único de cátedra/sección asignada al docente.
- **Matriz tipo Hoja de Cálculo Compacta:** Columnas fijas `#`, `Cédula/DNI`, `Apellidos y Nombres`; columnas deslizables `C1..C10` con casilla de inclusión en cálculo; columnas resumen `Acum`, `+P Acum`, `->P`, `Final Cohorte`.
- **Acciones Directas:** Carga masiva por columna, modal **Acrónimos Permitidos**, botón `Exportar Sábana PDF` (vectorial 1 hoja) y guardado por lotes (`Guardar Cambios`).

### 2.2 Horarios Escolares (`/schedules`)
- **Vista Docente (Aislada):** Tres pestañas limpias (`Educación Media General [24h]` | `Inicial y Primaria [10h]` | `Grado Guía · 3er Año [Guía]`, visible solo si es Profesor Guía). Sin selectores de terceros ni controles de escritura.
- **Matriz Semanal Fiel al Reglamento:** Filas de 45 minutos con franjas horizontales diferenciadas para `Acto Espiritual y Cívico`, `Desayuno` y `Receso`. Etiquetas claras con badge `G1`/`G2` y aula/laboratorio.
- **Acciones de Borrador y Exportación:** Botones en barra superior para `Descargar PDF Vectorial`, `Borrador Media` y `Borrador Primaria` (plantillas limpias para planificar a lápiz).
- **Modal de Control de Estudios (Admin):** Al pulsar una celda vacía o `Nuevo Bloque`, ofrece el botón `Verificar Colisiones` antes de guardar, mostrando alertas claras por tipo (`TEACHER_COLLISION`, `SECTION_COLLISION`, `CLASSROOM_COLLISION`, `DUPLICATE_BLOCK`).

### 2.3 Centro de Reportes (`/reports`)
- **Bloque Superior Vectorial (PDFKit):** Tarjetas limpias de descarga directa en PDF vectorial (Horarios, Borradores en Blanco y Propuesta Comercial SaaS exclusiva para Dirección/Administración).
- **Separación de KPIs:** Los indicadores de recaudación verificada y nómina de personal se renderizan exclusivamente para roles directivos (`isAdminOrControl`).

### 2.4 Ayuda Contextual Integrada (`<ui-help-video-button />`)
- Cada módulo docente incluye un botón discreto `Ayuda / Video` que abre un tutorial estructurado con pasos numerados y reproductor de video explicativo administrable desde `/help`.
