<template>
  <div
    v-if="bgStyle !== 'clean'"
    class="app-bg-layer print:hidden"
    aria-hidden="true"
  >
    <div class="app-grid" />
    <svg
      v-if="bgStyle === 'grid_arcs'"
      class="app-geometry"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
    >
      <!-- Arco superior izquierdo (punteado fino) -->
      <circle
        cx="60"
        cy="110"
        r="340"
        fill="none"
        stroke="var(--primary)"
        stroke-width="1"
        stroke-dasharray="4 6"
        opacity="var(--bg-arc-opacity)"
      />
      <!-- Arco inferior derecho (línea continua sutil) -->
      <circle
        cx="1410"
        cy="860"
        r="290"
        fill="none"
        stroke="var(--primary)"
        stroke-width="1"
        opacity="var(--bg-arc-opacity)"
      />
      <!-- Partículas del color primario dispersas -->
      <circle cx="230" cy="760" r="2.2" fill="var(--primary)" opacity="0.45" />
      <circle cx="1040" cy="185" r="2" fill="var(--primary)" opacity="0.35" />
      <circle cx="1180" cy="710" r="2.5" fill="var(--primary)" opacity="0.4" />
      <circle cx="410" cy="310" r="1.5" fill="var(--primary)" opacity="0.3" />
      <circle cx="910" cy="640" r="1.5" fill="var(--primary)" opacity="0.25" />
    </svg>
  </div>
</template>

<script setup lang="ts">
import { useThemeSystem } from '~/composables/useThemeSystem'

const { bgStyle } = useThemeSystem()
</script>
