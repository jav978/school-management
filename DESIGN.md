---
name: U.E. Colegio "Santa Luisa" — Institucional Académico v2.0
description: Sistema de diseño unificado en modo Operate para administración escolar K-12 bajo normativa MPPE, con superficies neutras pizarra, acento azul marino académico, oro institucional, iconografía Lucide y documentación oficial imprimible.
colors:
  primary: "#1e3a8a"
  primary-dark-mode: "#3b82f6"
  brand-gold: "#d97706"
  brand-gold-dark: "#f59e0b"
  surface-light: "#f8fafc"
  card-light: "#ffffff"
  border-light: "#e2e8f0"
  surface-dark: "#0b1120"
  card-dark: "#111827"
  border-dark: "rgba(255, 255, 255, 0.08)"
  text-primary-light: "#0f172a"
  text-secondary-light: "#475569"
  text-primary-dark: "#f8fafc"
  text-secondary-dark: "#cbd5e1"
  status-success: "#059669"
  status-warning: "#d97706"
  status-danger: "#dc2626"
  status-info: "#0284c7"
typography:
  display:
    fontFamily: "Outfit, Plus Jakarta Sans, sans-serif"
    fontWeight: 600
  body:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontWeight: 400
    fontSize: "0.875rem"
    lineHeight: 1.5
  numerals: "tabular-nums"
iconography:
  library: "lucide-vue-next"
  strokeWidth: 1.75
  sizes:
    sm: "16px"
    md: "18px"
    lg: "20px"
---

# Sistema de Diseño — U.E. Colegio "Santa Luisa" v2.0

## Dirección Visual (Modo *Operate*)
- **Carácter:** Sobrio, institucional, preciso y cálido. Diseñado para uso prolongado en oficinas de dirección, control de estudios y aulas.
- **Superficies:** Rampa neutra limpia (`#F8FAFC` / `#FFFFFF` en claro; `#0B1120` / `#111827` en oscuro) con bordes arquitectónicos `1px`. Sin gradientes púrpuras radiales, sin *glassmorphism* decorativo y sin *glows*.
- **Acentos:** Azul Marino Académico (`#1E3A8A` / `#3B82F6`) para acciones primarias y estados activos; Oro Institucional (`#D97706` / `#F59E0B`) para énfasis de período/identidad; Esmeralda (`#059669`) y Rosa (`#DC2626`) reservados estrictamente a semántica de estado.
- **Iconografía:** 100% vectorizada en `lucide-vue-next` mediante `<ui-icon name="..." />` con trazo uniforme `1.75px` y color heredado del rol tipográfico. Cero emojis en el chrome de la aplicación.
- **Formularios y Accesibilidad (WCAG 2.1 AA):** Todo campo usa `<label :for>`, `aria-invalid`, `aria-describedby`, validación reactiva con Zod (`useZodForm`), soporte `:focus-visible` y `@media (prefers-reduced-motion: reduce)`.
- **Papelería Imprimible (`@media print`):** Formato Carta/A4 monocromo de alto contraste para boletas MPPE, diplomas y ficha de inscripción.
