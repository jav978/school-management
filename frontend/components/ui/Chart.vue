<template>
  <div class="surface-card p-5 flex flex-col justify-between">
    <!-- Header & Legend -->
    <div v-if="title || subtitle || seriesLabels.length > 1" class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
      <div>
        <h3 v-if="title" class="text-base font-semibold font-display text-slate-900 dark:text-slate-50">
          {{ title }}
        </h3>
        <p v-if="subtitle" class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {{ subtitle }}
        </p>
      </div>

      <div v-if="seriesLabels.length > 1" class="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
        <span class="inline-flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 rounded-xs bg-blue-900 dark:bg-blue-500" />
          {{ seriesLabels[0] }}
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 rounded-xs bg-amber-600 dark:bg-amber-400" />
          {{ seriesLabels[1] }}
        </span>
      </div>
    </div>

    <!-- Empty State -->
    <div
      v-if="!normalizedData.length"
      class="h-48 flex flex-col items-center justify-center text-center text-slate-500 dark:text-slate-400 text-xs rounded-lg border border-dashed border-slate-200 dark:border-slate-800 p-4"
    >
      <ui-icon name="reports" size="lg" class="mb-2 opacity-60" />
      <p class="font-medium text-slate-700 dark:text-slate-300">Sin datos disponibles</p>
      <p class="mt-0.5">Los indicadores aparecerán automáticamente al registrarse información.</p>
    </div>

    <!-- Horizontal Bar Variant -->
    <div v-else-if="type === 'horizontal-bar'" class="space-y-3">
      <div v-for="(item, idx) in normalizedData" :key="idx" class="space-y-1">
        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="font-medium text-slate-700 dark:text-slate-200 truncate">{{ item.label }}</span>
          <span class="font-semibold tabular-nums text-slate-900 dark:text-slate-100 flex-shrink-0">
            {{ formatValue(item.value) }}
          </span>
        </div>
        <div class="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            class="h-full rounded-full transition-[width] duration-300"
            :class="item.accentClass || (idx === 0 ? 'bg-blue-900 dark:bg-blue-500' : 'bg-slate-500 dark:bg-slate-400')"
            :style="{ width: `${Math.max(4, Math.round((item.value / maxVal) * 100))}%` }"
          />
        </div>
      </div>
    </div>

    <!-- Vertical Bar / Grouped-Bar / Line SVG Chart (Scrollable on narrow mobile) -->
    <div v-else class="w-full overflow-x-auto -mx-1 px-1">
      <div :style="{ minWidth: `${Math.max(320, normalizedData.length * 46)}px` }" class="relative">
        <!-- Active Hover Summary -->
        <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2 min-h-[18px]">
          <span v-if="activeItem" class="font-medium text-slate-800 dark:text-slate-200 tabular-nums">
            {{ activeItem.label }}:
            <strong class="text-blue-900 dark:text-blue-400">{{ formatValue(activeItem.value) }}</strong>
            <template v-if="type === 'grouped-bar'">
              · {{ seriesLabels[1] || 'Serie 2' }}:
              <strong class="text-amber-700 dark:text-amber-400">{{ formatValue(activeItem.secondary || 0) }}</strong>
            </template>
          </span>
          <span v-else class="text-[11px]">Pasa el cursor o toca una barra para ver el detalle</span>
          <span class="tabular-nums text-[11px]">Máx: {{ formatValue(maxVal) }}</span>
        </div>

        <svg
          :viewBox="`0 0 ${svgWidth} ${svgHeight}`"
          class="w-full h-52 overflow-visible select-none"
          role="img"
          :aria-label="title || 'Gráfico de estadísticas'"
        >
          <!-- Horizontal Hairline Grid -->
          <g v-for="tick in yTicks" :key="tick.y">
            <line
              :x1="padLeft"
              :x2="svgWidth - padRight"
              :y1="tick.y"
              :y2="tick.y"
              class="stroke-slate-200 dark:stroke-slate-800"
              stroke-width="1"
              stroke-dasharray="3 3"
            />
            <text
              :x="padLeft - 6"
              :y="tick.y + 3"
              text-anchor="end"
              class="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
            >
              {{ formatCompact(tick.val) }}
            </text>
          </g>

          <!-- Baseline -->
          <line
            :x1="padLeft"
            :x2="svgWidth - padRight"
            :y1="baselineY"
            :y2="baselineY"
            class="stroke-slate-300 dark:stroke-slate-700"
            stroke-width="1"
          />

          <!-- Line Chart -->
          <template v-if="type === 'line'">
            <polyline
              :points="linePoints"
              fill="none"
              class="stroke-blue-900 dark:stroke-blue-400"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <g
              v-for="(pt, idx) in plottedPoints"
              :key="idx"
              class="cursor-pointer"
              @mouseenter="activeIdx = idx"
              @mouseleave="activeIdx = null"
              @click="activeIdx = idx"
            >
              <circle
                :cx="pt.x"
                :cy="pt.y"
                :r="activeIdx === idx ? 5.5 : 4"
                class="fill-blue-900 dark:fill-blue-400 stroke-white dark:stroke-[#111827]"
                stroke-width="2"
              />
              <text
                :x="pt.x"
                :y="svgHeight - 6"
                text-anchor="middle"
                class="fill-slate-500 dark:fill-slate-400 text-[10.5px]"
              >
                {{ pt.label }}
              </text>
            </g>
          </template>

          <!-- Bar & Grouped-Bar Chart -->
          <template v-else>
            <g
              v-for="(bar, idx) in barRects"
              :key="idx"
              class="cursor-pointer"
              @mouseenter="activeIdx = idx"
              @mouseleave="activeIdx = null"
              @click="activeIdx = idx"
            >
              <rect
                :x="bar.x1"
                :y="bar.y1"
                :width="bar.w"
                :height="bar.h1"
                rx="3"
                class="fill-blue-900 dark:fill-blue-500 transition-opacity duration-150"
                :class="activeIdx !== null && activeIdx !== idx ? 'opacity-45' : 'opacity-100'"
              />
              <rect
                v-if="type === 'grouped-bar'"
                :x="bar.x2"
                :y="bar.y2"
                :width="bar.w"
                :height="bar.h2"
                rx="3"
                class="fill-amber-500/85 dark:fill-amber-400/85 transition-opacity duration-150"
                :class="activeIdx !== null && activeIdx !== idx ? 'opacity-45' : 'opacity-100'"
              />
              <text
                :x="bar.centerX"
                :y="svgHeight - 6"
                text-anchor="middle"
                class="fill-slate-500 dark:fill-slate-400 text-[10.5px]"
              >
                {{ bar.label }}
              </text>
            </g>
          </template>
        </svg>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'

interface ChartDatum {
  label: string
  value: number
  secondary?: number
  accentClass?: string
}

const props = withDefaults(defineProps<{
  title?: string
  subtitle?: string
  type?: 'bar' | 'grouped-bar' | 'horizontal-bar' | 'line'
  data?: ChartDatum[]
  seriesLabels?: string[]
  valuePrefix?: string
  valueSuffix?: string
}>(), {
  title: '',
  subtitle: '',
  type: 'bar',
  data: () => [],
  seriesLabels: () => [],
  valuePrefix: '',
  valueSuffix: ''
})

const activeIdx = ref<number | null>(null)

const normalizedData = computed<ChartDatum[]>(() =>
  (props.data || []).map((d: any) => ({
    label: String(d?.label ?? ''),
    value: Number(d?.value ?? 0),
    secondary: d?.secondary !== undefined ? Number(d.secondary) : 0,
    accentClass: d?.accentClass
  }))
)

const maxVal = computed(() => {
  let max = 1
  for (const d of normalizedData.value) {
    max = Math.max(max, d.value, props.type === 'grouped-bar' ? (d.secondary || 0) : 0)
  }
  return max
})

const activeItem = computed(() =>
  activeIdx.value !== null ? normalizedData.value[activeIdx.value] || null : null
)

const svgHeight = 200
const padTop = 14
const padBottom = 26
const padLeft = 42
const padRight = 12
const baselineY = svgHeight - padBottom
const plotHeight = baselineY - padTop

const svgWidth = computed(() => Math.max(480, normalizedData.value.length * 48 + padLeft + padRight))

const yTicks = computed(() => {
  const steps = 4
  const out = []
  for (let i = 0; i <= steps; i++) {
    const ratio = i / steps
    out.push({
      y: baselineY - ratio * plotHeight,
      val: maxVal.value * ratio
    })
  }
  return out
})

const barRects = computed(() => {
  const count = normalizedData.value.length || 1
  const usableW = svgWidth.value - padLeft - padRight
  const slotW = usableW / count
  const isGrouped = props.type === 'grouped-bar'
  const w = isGrouped ? Math.min(14, Math.max(7, slotW * 0.32)) : Math.min(26, Math.max(12, slotW * 0.52))

  return normalizedData.value.map((d, idx) => {
    const centerX = padLeft + slotW * idx + slotW / 2
    const h1 = d.value > 0 ? Math.max(4, (d.value / maxVal.value) * plotHeight) : 2
    const h2 = (d.secondary || 0) > 0 ? Math.max(4, ((d.secondary || 0) / maxVal.value) * plotHeight) : 2
    return {
      label: d.label,
      centerX,
      w,
      x1: isGrouped ? centerX - w - 1.5 : centerX - w / 2,
      y1: baselineY - h1,
      h1,
      x2: centerX + 1.5,
      y2: baselineY - h2,
      h2
    }
  })
})

const plottedPoints = computed(() => {
  const count = normalizedData.value.length || 1
  const usableW = svgWidth.value - padLeft - padRight
  const step = count > 1 ? usableW / (count - 1) : 0
  return normalizedData.value.map((d, idx) => ({
    label: d.label,
    x: count > 1 ? padLeft + step * idx : padLeft + usableW / 2,
    y: baselineY - (d.value / maxVal.value) * plotHeight
  }))
})

const linePoints = computed(() =>
  plottedPoints.value.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
)

const formatValue = (v: number) => {
  const formatted = Number.isInteger(v)
    ? v.toLocaleString('es-VE')
    : v.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${props.valuePrefix}${formatted}${props.valueSuffix}`
}

const formatCompact = (v: number) => {
  if (v >= 1000) return `${props.valuePrefix}${(v / 1000).toFixed(1)}k`
  return `${props.valuePrefix}${Math.round(v)}`
}
</script>
