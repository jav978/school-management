# 13. Plan de Negocios SaaS y Análisis de Costos de Infraestructura (EdTech Venezuela / LATAM)

**Producto:** EduCore — Plataforma Escolar Integral (Caso de Éxito Piloto: U.E. Colegio "Santa Luisa")  
**Modelo de Negocio:** B2B SaaS por Suscripción Mensual + Fee de Implementación (Setup)  
**Fecha:** 25 de diciembre de 2026

---

## 1. Tesis de Negocio y Oportunidad de Mercado

En Venezuela y Latinoamérica existen miles de Unidades Educativas privadas (200 a 1.500 estudiantes) que aún operan con herramientas heredadas de escritorio, portales lentos con capturas de pantalla o múltiples hojas de cálculo desconectadas. Nuestra arquitectura creada y validada en producción real con la **U.E. Colegio "Santa Luisa"** posee tres ventajas competitivas difíciles de replicar:

1. **Ajuste Nativo Normativo MPPE:** Evaluación dual real (`1–20` Media General y `C/P/I -> A–E` Inicial/Primaria), Sábanas lineales `C1–C10`, Boletas de Especialistas y horarios de 45 min con rotación paralela `G1/G2` (Computación ↔ Educación Física).
2. **Costo Marginal de Seguridad = `$0`:** El 2FA nativo vía **Telegram Bot** elimina por completo el costo variable de pasarelas SMS internacionales (Twilio cobra `~$0.05–$0.09/SMS` en Venezuela, lo que arruina los márgenes de otros SaaS).
3. **Motor PDF Vectorial Propio (`PDFKit`) sin Chrome Headless:** Reduce en **75% el consumo de RAM** frente a soluciones basadas en Puppeteer/Chromium, permitiendo alojar múltiples colegios en servidores económicos con tiempos de respuesta `< 400 ms`.

---

## 2. Estructura de Precios (Pricing SaaS)

| Plan | Segmento Objetivo | Mensualidad (USD) | Setup Inicial (USD) | ARPU Anual (Año 1) |
| :--- | :--- | :---: | :---: | :---: |
| **Esencial** | Colegios pequeños (≤ 250 est.) | `$99` | `$350` | `$1.538` |
| **Institucional** | Colegios medianos (251–800 est.) | `$199` | `$650` | `$3.038` |
| **Consorcio / Red** | Colegios grandes / redes (801–2.500+ est.) | `$390` | `$1.200` | `$5.880` |

*Política de cobro:* Facturación mensual o anual con `15%` de descuento por pago anual adelantado (protege flujo de caja y reduce churn por debajo del `2%` anual).

---

## 3. Análisis Comparativo de Costos de Infraestructura (Mensual en USD)

### Escenario A: VPS Dedicado + Docker + Caddy TLS (Máxima Rentabilidad SaaS)
Ideal para operar de 1 a 15 colegios por nodo con aislamiento por subdominio (`colegio.educore.ve`):

| Concepto | 1 Colegio (Piloto) | 5 Colegios | 15 Colegios | 40 Colegios (Cluster 2 Nodos) |
| :--- | :---: | :---: | :---: | :---: |
| **VPS NVMe (Hetzner / DO)** | `$14` (4 vCPU, 8 GB) | `$24` (8 vCPU, 16 GB) | `$48` (16 vCPU, 32 GB) | `$110` (2×16 vCPU + LB) |
| **PostgreSQL 16 + Redis** | `$0` (Docker local) | `$0` (Docker local) | `$0` (Docker local) | `$35` (Réplica / Standby) |
| **Backups Off-Site (S3 / B2)** | `$2` | `$5` | `$12` | `$30` |
| **Dominios + TLS (Caddy)** | `$1.50` | `$1.50` | `$2` | `$4` |
| **2FA OTP (Telegram Bot API)** | **`$0`** | **`$0`** | **`$0`** | **`$0`** |
| **Monitoreo y Logs** | `$0` | `$0` | `$10` | `$25` |
| **TOTAL COSTO INFRA / MES** | **`$17.50`** | **`$30.50`** | **`$72.00`** | **`$204.00`** |
| **Costo Infra por Colegio** | `$17.50` | `$6.10` | `$4.80` | **`$5.10`** |

### Escenario B: AWS Amplify Gen 3 Administrado (Cero Mantenimiento de Servidores)
Ideal para entornos piloto, ventas rápidas sin DevOps o clientes que exigen infraestructura 100% AWS:

| Concepto | Preview / Piloto (Plan Basic) | Producción 1 Colegio (Tráfico Real) |
| :--- | :---: | :---: |
| **Amplify Gen 3 Frontend + Backend** | `$0` (tier gratuito / preview) | `$18 – $35 / mes` |
| **Managed PostgreSQL 16** | `$0` (Basic) | `$15 – $25 / mes` (escalado prod) |
| **Certificado TLS + CloudFront CDN** | `$0` (incluido) | `$0 – $5 / mes` |
| **2FA OTP (Telegram Bot API)** | **`$0`** | **`$0`** |
| **TOTAL ESTIMADO AWS / MES** | **`$0 / mes`** | **`$33 – $65 / mes`** |

---

## 4. Proyección Financiera y Unit Economics (Escenario Base VPS — Plan Institucional `$199/mes`)

| Métrica | 1 Colegio (Piloto) | 5 Colegios (Mes 6) | 15 Colegios (Año 1) | 40 Colegios (Año 2) |
| :--- | :---: | :---: | :---: | :---: |
| **MRR (Ingreso Mensual Recurrente)** | `$199` | `$995` | `$2.985` | `$7.960` |
| **ARR (Ingreso Anual Recurrente)** | `$2.388` | `$11.940` | `$35.820` | `$95.520` |
| **Ingresos por Setup (Acum. Año)** | `$650` | `$3.250` | `$9.750` | `$26.000` |
| **Costo Infraestructura Mensual** | `$17.50` | `$30.50` | `$72.00` | `$204.00` |
| **Margen Bruto de Infraestructura** | **91.2%** | **96.9%** | **97.6%** | **97.4%** |
| **Soporte y Operación Estimada/mes** | `$0` (fundador) | `$150` | `$450` | `$1.200` |
| **Utilidad Operativa Mensual (EBITDA)** | **`$181.50`** | **`$814.50`** | **`$2.463.00`** | **`$6.556.00`** |

### Indicadores Clave SaaS (Unit Economics)
- **CAC (Costo de Adquisición de Cliente):** `~$180 – $280` (venta consultiva directa a Directores y Coordinadores + demo en vivo del caso Colegio Santa Luisa). **El fee de Setup (`$650`) cubre 2.3x el CAC desde el día 1.**
- **Payback Period:** **0 meses** (rentable desde la firma por el fee de implementación).
- **LTV (Vida útil estimada 48 meses — alta retención en software escolar):** `$199 × 48 + $650 = $10.202` por colegio.
- **Relación LTV / CAC:** **`> 36x`** (excepcionalmente saludable frente al estándar SaaS de `3x`).

---

## 5. Estrategia Go-To-Market (Primeros 12 Meses)

1. **Meses 1–2 (Consolidación del Caso Piloto):** Operación completa en la **U.E. Colegio "Santa Luisa"** durante el período 2026–2027, recopilando testimonios reales de Dirección, Control de Estudios y Docentes.
2. **Meses 3–6 (Referidos en Red de Colegios Privados de Caracas):** Demostraciones presenciales y remotas enfocadas en los 3 dolores inmediatos: *Sábana PDF 1-hoja sin Excel*, *Cero Colisiones de Horarios Media/Primaria* y *2FA Telegram gratuito*. Meta: **5 colegios pagos (`$995 MRR`)**.
3. **Meses 7–12 (Escalamiento Regional + Alianzas con Administradores Escolares):** Lanzamiento de aprovisionamiento multi-tenant automatizado con subdominios Caddy y campaña digital B2B. Meta: **15 colegios pagos (`$2.985 MRR`)**.
