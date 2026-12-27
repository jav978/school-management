<template>
  <div class="relative" ref="containerRef">
    <!-- Trigger Button with Monochrome Icon + Live 3-Color Swatch Indicator -->
    <button
      type="button"
      @click="isOpen = !isOpen"
      data-testid="theme-switcher-trigger"
      :aria-expanded="isOpen"
      aria-haspopup="true"
      title="Personalizar apariencia, paleta y fondo"
      class="h-9 px-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-hover)] text-[var(--text-main)] flex items-center gap-2 transition-colors cursor-pointer"
    >
      <ui-icon :name="mode === 'dark' ? 'moon' : 'sun'" size="sm" class="text-[var(--text-muted)] flex-shrink-0" />
      <!-- Mini Palette Swatch Dots -->
      <span class="inline-flex items-center -space-x-1" aria-hidden="true">
        <span
          v-for="(swatch, idx) in activeSwatches"
          :key="idx"
          class="w-3 h-3 rounded-full border border-white/70 dark:border-black/60 shadow-2xs"
          :style="{ backgroundColor: swatch }"
        />
      </span>
      <span v-if="showLabel" class="hidden sm:inline text-xs font-medium text-[var(--text-main)]">
        {{ activePresetMeta.name }}
      </span>
      <ui-icon name="chevronDown" size="xs" class="text-[var(--text-muted)] hidden sm:block" />
    </button>

    <!-- Theme & Background Popover Panel -->
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 translate-y-1 scale-[0.98]"
      enter-to-class="opacity-100 translate-y-0 scale-100"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100 translate-y-0 scale-100"
      leave-to-class="opacity-0 translate-y-1 scale-[0.98]"
    >
      <div
        v-if="isOpen"
        data-testid="theme-switcher-popover"
        class="absolute right-0 mt-2 w-[310px] sm:w-[330px] max-w-[calc(100vw-2rem)] rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] border-t-2 border-t-[var(--primary)] shadow-xl p-3.5 z-50 space-y-4"
      >
        <!-- Header -->
        <div class="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-color)]">
          <div>
            <p class="text-xs font-semibold font-display text-[var(--text-heading)]">
              Apariencia y Fondo
            </p>
            <p class="text-[11px] text-[var(--text-muted)]">
              Se guarda automáticamente en este dispositivo
            </p>
          </div>
          <button
            type="button"
            @click="isOpen = false"
            class="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
            aria-label="Cerrar selector de tema"
          >
            <ui-icon name="x" size="xs" />
          </button>
        </div>

        <!-- 1. Mode Switch: Oscuro vs Claro -->
        <div class="space-y-1.5">
          <p class="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Modo de iluminación
          </p>
          <div class="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[var(--bg-alt)] border border-[var(--border-color)]">
            <button
              type="button"
              @click="setMode('dark')"
              data-testid="theme-mode-dark"
              :class="mode === 'dark'
                ? 'bg-[var(--bg-surface)] text-[var(--text-heading)] border border-[var(--border-hover)] shadow-xs font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] border border-transparent'"
              class="flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs transition-all cursor-pointer"
            >
              <ui-icon name="moon" size="xs" />
              <span>Oscuro</span>
            </button>
            <button
              type="button"
              @click="setMode('light')"
              data-testid="theme-mode-light"
              :class="mode === 'light'
                ? 'bg-[var(--bg-surface)] text-[var(--text-heading)] border border-[var(--border-hover)] shadow-xs font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)] border border-transparent'"
              class="flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs transition-all cursor-pointer"
            >
              <ui-icon name="sun" size="xs" />
              <span>Claro</span>
            </button>
          </div>
        </div>

        <!-- 2. 3 Curated Color Palettes with Live Swatch Icons -->
        <div class="space-y-1.5">
          <p class="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Paleta de tema (3 estilos)
          </p>
          <div class="space-y-1.5">
            <button
              v-for="item in presets"
              :key="item.id"
              type="button"
              @click="setPreset(item.id)"
              :data-testid="`theme-preset-${item.id}`"
              :class="preset === item.id
                ? 'border-[var(--primary)] bg-[var(--primary-soft)]'
                : 'border-[var(--border-color)] bg-[var(--bg-alt)]/50 hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-hover)]'"
              class="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg border text-left transition-all cursor-pointer"
            >
              <div class="flex items-center gap-2.5 min-w-0">
                <!-- Visual Mini Card Palette Icon -->
                <span
                  class="w-9 h-7 rounded-md border border-black/15 dark:border-white/15 p-1 flex flex-col justify-between flex-shrink-0 overflow-hidden"
                  :style="{ backgroundColor: mode === 'dark' ? item.darkSwatches[0] : item.lightSwatches[0] }"
                  aria-hidden="true"
                >
                  <span
                    class="block w-full h-1 rounded-full"
                    :style="{ backgroundColor: mode === 'dark' ? item.darkSwatches[2] : item.lightSwatches[2] }"
                  />
                  <span class="flex items-center gap-0.5">
                    <span
                      class="w-3.5 h-2 rounded-[2px] border border-black/10 dark:border-white/10"
                      :style="{ backgroundColor: mode === 'dark' ? item.darkSwatches[1] : item.lightSwatches[1] }"
                    />
                    <span
                      class="w-2 h-2 rounded-full ml-auto"
                      :style="{ backgroundColor: mode === 'dark' ? item.darkSwatches[2] : item.lightSwatches[2] }"
                    />
                  </span>
                </span>

                <div class="min-w-0">
                  <p class="text-xs font-semibold text-[var(--text-heading)] truncate">
                    {{ item.name }}
                  </p>
                  <p class="text-[11px] text-[var(--text-muted)] truncate">
                    {{ item.tagline }}
                  </p>
                </div>
              </div>

              <!-- 3-Dot Swatch + Active Check -->
              <div class="flex items-center gap-1.5 flex-shrink-0">
                <span class="inline-flex items-center gap-0.5" aria-hidden="true">
                  <span
                    v-for="(c, ci) in (mode === 'dark' ? item.darkSwatches : item.lightSwatches)"
                    :key="ci"
                    class="w-2.5 h-2.5 rounded-full border border-black/20 dark:border-white/20"
                    :style="{ backgroundColor: c }"
                  />
                </span>
                <ui-icon
                  v-if="preset === item.id"
                  name="check"
                  size="xs"
                  class="text-[var(--primary)]"
                />
              </div>
            </button>
          </div>
        </div>

        <!-- 3. 3 Background / Mask Patterns (Dark & Light Compatible) -->
        <div class="space-y-1.5">
          <p class="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Fondo y máscara geométrica
          </p>
          <div class="grid grid-cols-3 gap-1.5">
            <button
              v-for="bg in bgStyles"
              :key="bg.id"
              type="button"
              @click="setBgStyle(bg.id)"
              :data-testid="`theme-bg-${bg.id}`"
              :class="bgStyle === bg.id
                ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--text-heading)]'
                : 'border-[var(--border-color)] bg-[var(--bg-alt)]/50 text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-main)]'"
              class="flex flex-col items-center gap-1.5 p-2 rounded-lg border text-center transition-all cursor-pointer"
              :title="bg.desc"
            >
              <!-- Mini Live Pattern Preview -->
              <span
                class="w-full h-9 rounded-md border border-[var(--border-color)] relative overflow-hidden bg-[var(--bg-main)]"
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
              <span class="text-[11px] font-medium leading-tight">{{ bg.name }}</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useThemeSystem } from '~/composables/useThemeSystem'

withDefaults(defineProps<{
  showLabel?: boolean
}>(), {
  showLabel: false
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
  setPreset,
  setBgStyle
} = useThemeSystem()

const isOpen = ref(false)
const containerRef = ref<HTMLElement | null>(null)

const handleOutsideClick = (e: MouseEvent) => {
  if (isOpen.value && containerRef.value && !containerRef.value.contains(e.target as Node)) {
    isOpen.value = false
  }
}

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && isOpen.value) {
    isOpen.value = false
  }
}

onMounted(() => {
  document.addEventListener('mousedown', handleOutsideClick)
  document.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  document.removeEventListener('mousedown', handleOutsideClick)
  document.removeEventListener('keydown', handleKeydown)
})
</script>
