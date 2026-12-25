# 7. Propuesta Comercial y Reporte Ejecutivo — Plataforma Escolar EduCore / Santa Luisa

**Cliente Piloto / Referencia:** Unidad Educativa Colegio "Santa Luisa" (Caracas, Venezuela — DEA `S0098D0101`)  
**Modelo de Entrega:** Software as a Service (SaaS) en la Nube o VPS Dedicado con Subdominio Institucional  
**Exportable en PDF Vectorial:** `GET /reports-pdf/commercial-proposal` (Centro de Reportes -> Dirección/Administración)  
**Fecha:** 25 de diciembre de 2026

---

## 1. Resumen Ejecutivo

Las instituciones educativas privadas en Venezuela enfrentan tres brechas críticas: fragmentación de notas entre hojas de cálculo y formatos MPPE (vigesimal `1–20` en Media General y cualitativa `C/P/I -> A–E` en Inicial y Primaria), descontrol horario con cruces entre niveles y fuga o falta de trazabilidad en la gestión de cobranzas bimoneda (USD/VES).

Nuestra **Plataforma Integral de Gestión Escolar v2.0** resuelve el 100% de la operación académica, disciplinaria, horaria y administrativa bajo un solo entorno web de alta precisión, con:
- **Seguridad bancaria a costo $0:** Doble factor de autenticación (2FA) integrado con **Telegram Bot** (`@SantaLuisaAuthBot`), ahorrando entre `$60 y $180/mes` en mensajes SMS.
- **Privacidad RBAC estricta (Zero-Leak):** Cada docente visualiza únicamente sus cátedras, sus estudiantes y su propio horario (más el horario de su grado solo si es Profesor Guía), con bloqueo técnico total sobre finanzas y nómina.
- **Documentos PDF vectoriales nativos:** Sábanas de Calificaciones 1-página, Planes de Evaluación, Horarios Oficiales y Borradores de Disponibilidad en Blanco listos para imprimir con escudos oficiales y texto nítido seleccionable.

---

## 2. Alcance Funcional Incluido

| Pilar | Módulos Incluidos | Beneficio Directo para la Institución |
| :--- | :--- | :--- |
| **Gobierno e Identidad** | Gestión Admin-First por correo, cambio forzado de clave, 2FA Telegram, sesiones únicas, auditoría forense. | Cero suplantación de identidad y trazabilidad legal ante el MPPE. |
| **Control de Estudios y Docencia** | Plan de Evaluación por Momentos, Registro Lineal `C1–C10`, Escala Dual MPPE (`1–20` y `C/P/I`), Boletas de Especialistas (Preescolar–6to), Distinciones, Incidencias, Video-Exámenes. | Reduce en **70%** el tiempo de cierre de lapso/momento y elimina errores aritméticos. |
| **Horarios Inteligentes** | 3 modelos (Media General, Inicial/Primaria, Profesor Guía), Borradores en Blanco para lápiz, Detector de Colisiones con soporte de rotación paralela `G1/G2`. | Cero choques entre profesores compartidos de Media y Primaria; digitalización sin fricción. |
| **Cobranzas Bimoneda** | Tasa BCV, recibos USD/VES, control automático de solvencia, constancias con verificación QR pública. | Incrementa la recaudación a tiempo y elimina la falsificación de constancias. |
| **Acompañamiento** | Centro de Videos de Ayuda contextuales por módulo y Manual de Usuario por rol. | Curva de aprendizaje inferior a 2 horas para todo el personal docente. |

---

## 3. Estructura Comercial de Planes SaaS

| Plan Comercial | Matrícula Soportada | Infraestructura | Implementación (Setup Único) | Suscripción Mensual (USD) |
| :--- | :---: | :--- | :---: | :---: |
| **Plan Esencial** | Hasta 250 estudiantes | VPS Compartido + SSL automático | `$350` | **`$99 / mes`** |
| **Plan Institucional** *(Recomendado)* | 251 a 800 estudiantes | VPS Dedicado 4 vCPU / AWS Amplify | `$650` | **`$199 / mes`** |
| **Plan Consorcio / Red** | 801 a 2.500+ estudiantes | Alta Disponibilidad + Respaldos S3 | `$1.200` | **`$390 / mes`** |

### ¿Qué incluye la Implementación Inicial (Setup)?
1. Despliegue en subdominio institucional (`gestion.colegiosantaluisa.edu.ve`) con certificado SSL/TLS automático.
2. Personalización con escudo oficial, código DEA, RIF y autoridades firmantes.
3. Carga inicial de año escolar, grados/secciones, cátedras, nómina de docentes y estudiantes.
4. Configuración del Bot de Telegram 2FA institucional y sesión de inducción para Dirección, Control de Estudios y Docentes.

---

## 4. Cronograma de Puesta en Marcha (14 Días)

| Semana | Entregables Clave |
| :--- | :--- |
| **Semana 1 (Días 1–7)** | Provisión de servidor/nube + subdominio HTTPS, migración de matrícula y personal, configuración de Bot Telegram 2FA y horarios base sin colisiones. |
| **Semana 2 (Días 8–14)** | Capacitación de docentes (Plan de Evaluación, Registro Lineal `C1–C10`, Boletas Especialistas), validación de cobranzas BCV y salida oficial a producción. |

---

## 5. Garantía, Soporte y Propiedad de los Datos

- **Propiedad 100% Institucional:** La base de datos PostgreSQL y los respaldos diarios pertenecen íntegramente al colegio (exportables en cualquier momento en SQL, Excel y PDF).
- **SLA de Disponibilidad:** `99.5%` en VPS dedicado / `99.9%` en arquitectura AWS Amplify Gen 3.
- **Soporte Continuo:** Atención prioritaria vía Telegram/WhatsApp en días hábiles y actualizaciones normativas MPPE incluidas en la mensualidad.
