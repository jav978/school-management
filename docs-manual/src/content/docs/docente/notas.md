---
title: Notas y Carga Masiva en Excel
description: Guía completa para registrar calificaciones manualmente o importar archivos Excel/CSV con validación anti-duplicidad.
---

<span class="role-badge">Docente</span>

Desde **Calificaciones** (`/grades`) puedes cargar notas en **escala numérica `1–20`** (Educación Media General) o **escala cualitativa `C / P / I`** (Educación Inicial y Primaria), ya sea celda por celda o mediante plantillas estandarizadas de Excel/CSV.

## Escenarios de carga

### Escenario 1: Carga manual rápida (ideal para ajustes puntuales)
1. Entra en **Calificaciones** (`/grades`) y selecciona tu **Materia / Sección** y el **Lapso** activo.
2. En **escritorio**, edita directamente las celdas de la sábana lineal.
3. En **teléfono móvil**, el sistema muestra automáticamente **tarjetas colapsables por estudiante** y modo de evaluación única para evitar desplazamientos horizontales incómodos.
4. Pulsa **Guardar**; los promedios se recalculan al instante.

### Escenario 2: Importación masiva por Excel / CSV (recomendado para cursos completos)
1. Pulsa **Descargar plantilla Excel** en la cabecera de `/grades`.
   - El archivo incluye **2 hojas**: la primera con la nómina oficial (`ID_SISTEMA`, `DNI`, estudiante y columnas de evaluación) y la segunda con instrucciones de llenado.
2. Llena las calificaciones **sin modificar** las columnas `ID_SISTEMA` ni `DNI`.
3. Regresa a `/grades` y pulsa **Importar Excel / CSV**.
4. El sistema ejecuta primero una **previsualización segura (`dry_run`)**:
   - Valida rango (`1–20` o `C / P / I`) celda por celda.
   - Detecta automáticamente **duplicados por `ID_SISTEMA` / cédula** para evitar registros repetidos.
   - Muestra advertencias claras si alguna fila contiene datos inválidos.
5. Cuando el resumen esté en verde, pulsa **Confirmar importación**.

## Escalas soportadas

| Nivel educativo | Escala | Significado |
| :--- | :--- | :--- |
| **Educación Media General (1°–5° Año)** | `1 – 20` | Cuantitativa. Mínima aprobatoria: `10 pts`. |
| **Educación Primaria / Inicial** | `C / P / I` | `C` Consolidado · `P` En Proceso · `I` Iniciado (+ observación pedagógica). |

## Preguntas frecuentes

- **¿Qué pasa si subo el mismo Excel dos veces?** El sistema cruza por `ID_SISTEMA` y cédula y actualiza o bloquea duplicados sin crear filas repetidas.
- **¿Por qué algunos nombres salen en MAYÚSCULAS y otros en Tipo Título?** El administrador controla la bandera global de normalización en **Configuración** (`/settings`).

<div class="screenshot-frame">
  <img src="/manual/screenshots/student-dashboard.png" alt="Vista académica de referencia en NexusAcademix" />
</div>
