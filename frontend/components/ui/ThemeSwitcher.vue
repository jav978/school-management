<template>
  <!-- Mode A (Default): Compact 1-Click Dark / Light Sun-Moon Toggle for Header & Login -->
  <button
    v-if="variant === 'toggle'"
    type="button"
    @click="toggleMode"
    data-testid="theme-mode-toggle"
    :aria-label="mode === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
    :title="mode === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
    class="w-9 h-9 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-hover)] text-[var(--text-muted)] hover:text-[var(--text-heading)] flex items-center justify-center transition-colors cursor-pointer flex-shrink-0"
  >
    <ui-icon :name="mode === 'dark' ? 'sun' : 'moon'" size="sm" />
  </button>

  <!-- Mode B (Inline Panel): Full Theme Palette & Background Mask Studio for User Settings -->
  <section
    v-else
    data-testid="profile-appearance-panel"
    class="surface-card rounded-xl p-6 sm:p-7 space-y-6"
  >
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-[var(--border-color)]">
      <div>
        <h2 class="text-base sm:text-lg font-semibold font-display text-[var(--text-heading)]">
          Apariencia, Paleta y Fondo
        </h2>
        <p class="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
          Personaliza el modo de iluminación, la paleta institucional y la trama de fondo para este dispositivo
        </p>
      </div>
      <span class="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-alt)] border border-[var(--border-color)] text-xs font-medium text-[var(--text-main)] self-start sm:self-auto">
        <span class="inline-flex items-center -space-x-1" aria-hidden="true">
          <span
            v-for="(swatch, idx) in activeSwatches"
            :key="idx"
            class="w-3 h-3 rounded-full border border-white/70 dark:border-black/60"
            :style="{ backgroundColor: swatch }"
          />
        </span>
        <span>{{ activePresetMeta.name }}</span>
      </span>
    </div>

    <!-- 1. Mode Switch: Oscuro vs Claro -->
    <div class="space-y-2.5">
      <p class="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        Modo de iluminación
      </p>
      <div class="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--bg-alt)] border border-[var(--border-color)] max-w-md">
        <button
          type="button"
          @click="setMode('dark')"
          data-testid="theme-mode-dark"
          :class="mode === 'dark'
            ? 'bg-[var(--bg-surface)] text-[var(--text-heading)] border border-[var(--border-hover)] shadow-xs font-semibold'
            : 'text-[var(--text-muted)] hover:text-[var(--text-main)] border border-transparent'"
          class="flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs sm:text-sm transition-all cursor-pointer"
        >
          <ui-icon name="moon" size="sm" />
          <span>Oscuro</span>
        </button>
        <button
          type="button"
          @click="setMode('light')"
          data-testid="theme-mode-light"
          :class="mode === 'light'
            ? 'bg-[var(--bg-surface)] text-[var(--text-heading)] border border-[var(--border-hover)] shadow-xs font-semibold'
            : 'text-[var(--text-muted)] hover:text-[var(--text-main)] border border-transparent'"
          class="flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs sm:text-sm transition-all cursor-pointer"
        >
          <ui-icon name="sun" size="sm" />
          <span>Claro</span>
        </button>
      </div>
    </div>

    <!-- 2. 3 Curated Color Palettes -->
    <div class="space-y-2.5">
      <p class="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        Paleta de tema (3 estilos)
      </p>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <button
          v-for="item in presets"
          :key="item.id"
          type="button"
          @click="setPreset(item.id)"
          :data-testid="`theme-preset-${item.id}`"
          :class="preset === item.id
            ? 'border-[var(--primary)] bg-[var(--primary-soft)]'
            : 'border-[var(--border-color)] bg-[var(--bg-alt)]/50 hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-hover)]'"
          class="w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border text-left transition-all cursor-pointer"
        >
          <div class="flex items-center gap-3 min-w-0">
            <span
              class="w-11 h-8 rounded-lg border border-black/15 dark:border-white/15 p-1 flex flex-col justify-between flex-shrink-0 overflow-hidden"
              :style="{ backgroundColor: mode === 'dark' ? item.darkSwatches[0] : item.lightSwatches[0] }"
              aria-hidden="true"
            >
              <span
                class="block w-full h-1.5 rounded-full"
                :style="{ backgroundColor: mode === 'dark' ? item.darkSwatches[2] : item.lightSwatches[2] }"
              />
              <span class="flex items-center gap-0.5">
                <span
                  class="w-4 h-2.5 rounded-[2px] border border-black/10 dark:border-white/10"
                  :style="{ backgroundColor: mode === 'dark' ? item.darkSwatches[1] : item.lightSwatches[1] }"
                />
                <span
                  class="w-2.5 h-2.5 rounded-full ml-auto"
                  :style="{ backgroundColor: mode === 'dark' ? item.darkSwatches[2] : item.lightSwatches[2] }"
                />
              </span>
            </span>

            <div class="min-w-0">
              <p class="text-sm font-semibold text-[var(--text-heading)] truncate">
                {{ item.name }}
              </p>
              <p class="text-xs text-[var(--text-muted)] truncate mt-0.5">
                {{ item.tagline }}
              </p>
            </div>
          </div>

          <ui-icon
            v-if="preset === item.id"
            name="check"
            size="sm"
            class="text-[var(--primary)] flex-shrink-0"
          />
        </button>
      </div>
    </div>

    <!-- 3. 3 Background / Mask Patterns -->
    <div class="space-y-2.5">
      <p class="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        Fondo y máscara geométrica
      </p>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <button
          v-for="bg in bgStyles"
          :key="bg.id"
          type="button"
          @click="setBgStyle(bg.id)"
          :data-testid="`theme-bg-${bg.id}`"
          :class="bgStyle === bg.id
            ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--text-heading)]'
            : 'border-[var(--border-color)] bg-[var(--bg-alt)]/50 text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-main)]'"
          class="flex flex-col items-center gap-2.5 p-3 rounded-xl border text-center transition-all cursor-pointer"
          :title="bg.desc"
        >
          <span
            class="w-full h-16 rounded-lg border border-[var(--border-color)] relative overflow-hidden bg-[var(--bg-main)]"
            aria-hidden="true"
          >
            <span
              v-if="bg.id === 'grid_arcs'"
              class="absolute inset-0"
              style="background-image: linear-gradient(to right, var(--bg-grid-line) 1px, transparent 1px), linear-gradient(to bottom, var(--bg-grid-line) 1px, transparent 1px); background-size: 9px 9px;"
            />
            <svg
              v-if="bg.id === 'grid_arcs'"
              class="absolute inset-0 w-full h-full"
              viewBox="0 0 80 36"
              fill="none"
            >
              <circle cx="8" cy="6" r="18" stroke="var(--primary)" stroke-width="1" stroke-dasharray="2 3" opacity="0.55" />
              <circle cx="74" cy="34" r="16" stroke="var(--primary)" stroke-width="1" opacity="0.55" />
              <circle cx="48" cy="14" r="1.4" fill="var(--primary)" opacity="0.7" />
            </svg>
            <span
              v-else-if="bg.id === 'technical_dots'"
              class="absolute inset-0"
              style="background-image: linear-gradient(to right, var(--bg-grid-line) 1px, transparent 1px), linear-gradient(to bottom, var(--bg-grid-line) 1px, transparent 1px), radial-gradient(var(--bg-dot-color) 1px, transparent 1px); background-size: 6px 6px, 6px 6px, 12px 12px;"
            />
          </span>
          <div class="space-y-0.5">
            <span class="block text-xs font-semibold leading-tight">{{ bg.name }}</span>
            <span class="block text-[11px] text-[var(--text-muted)] leading-tight">{{ bg.desc }}</span>
          </div>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useThemeSystem } from '~/composables/useThemeSystem'

withDefaults(defineProps<{
  variant?: 'toggle' | 'panel'
}>(), {
  variant: 'toggle'
})

const {
  mode,
  preset,
  bgStyle,
  presets,
  bgStyles,
  activePresetMeta,
  activeSwatches,
  setMode,
  toggleMode,
  setPreset,
  setBgStyle
} = useThemeSystem()
</script>
