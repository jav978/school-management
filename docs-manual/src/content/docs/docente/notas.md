---
title: Notas y Carga Masiva en Excel
description: Cómo descargar la plantilla estandarizada, validar duplicados y cargar calificaciones.
---

<span class="role-badge">Docente</span>

Desde **Calificaciones** (`/grades`) puedes registrar notas manualmente o mediante importación masiva segura:

1. Pulsa **Descargar plantilla Excel** para obtener el libro estandarizado de dos hojas (datos + instrucciones).
2. Llena las notas respetando la escala (`1–20` en Media General o `C / P / I` en Primaria/Inicial).
3. Pulsa **Importar Excel / CSV** para ejecutar una **previsualización segura (`dry_run`)**:
   - Validación estricta por celda.
   - Detección automática de **duplicados por `ID_SISTEMA` / cédula**.
4. Cuando todo esté en verde, confirma la carga a la base de datos.

:::tip[Normalización de nombres]
El administrador puede configurar si los nombres de estudiantes se muestran en **Tipo Título** o **MAYÚSCULAS** desde **Configuración**.
:::

<div class="screenshot-frame">
  <img src="/manual/screenshots/student-dashboard.png" alt="Vista académica de referencia" />
</div>
