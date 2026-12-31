<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[120] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto" @click.self="$emit('close')">
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-2xl max-h-[94vh] flex flex-col overflow-hidden">
        <!-- Header with subtle gradient -->
        <div class="flex-shrink-0 px-5 py-4 bg-gradient-to-r from-indigo-600/10 via-violet-500/10 to-sky-500/10 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <span class="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300">
              Dinámica de Aula · Proyector
            </span>
            <h2 class="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-0.5">
              Ruleta de Clase
            </h2>
          </div>
          <button
            @click="$emit('close')"
            type="button"
            class="p-2 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ui-icon name="close" size="sm" />
          </button>
        </div>

        <div class="flex-1 overflow-y-auto p-5 space-y-5">
          <!-- Mode toggle -->
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-semibold">
              <button
                type="button"
                @click="switchMode('questions')"
                :class="mode === 'questions' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'"
                class="px-3 py-1.5 rounded-lg cursor-pointer transition-all"
              >
                Preguntas ({{ questions.length }})
              </button>
              <button
                type="button"
                @click="switchMode('custom')"
                :class="mode === 'custom' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'"
                class="px-3 py-1.5 rounded-lg cursor-pointer transition-all"
              >
                Lista / Estudiantes
              </button>
            </div>

            <label class="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input v-model="hidePicked" type="checkbox" class="rounded accent-indigo-600" />
              <span>No repetir ya elegidos</span>
            </label>
          </div>

          <!-- Custom list input -->
          <div v-if="mode === 'custom'" class="space-y-1.5">
            <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Nombres, equipos o temas (uno por línea):
            </label>
            <textarea
              v-model="customListRaw"
              rows="3"
              placeholder="Equipo Rojo&#10;Equipo Azul&#10;Equipo Verde&#10;Equipo Amarillo"
              class="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white"
            />
          </div>

          <!-- Wheel -->
          <div v-if="activeItems.length > 0" class="flex flex-col items-center gap-4">
            <div class="relative w-64 h-64 sm:w-72 sm:h-72">
              <!-- Top pointer -->
              <div class="absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 w-0 h-0 border-l-[10px] border-r-[10px] border-t-[18px] border-l-transparent border-r-transparent border-t-slate-900 dark:border-t-white drop-shadow" />
              <div
                class="w-full h-full rounded-full border-4 border-white dark:border-slate-800 shadow-xl transition-transform ease-out"
                :style="{
                  transform: `rotate(${rotation}deg)`,
                  transitionDuration: spinning ? '3200ms' : '0ms',
                  background: conicGradient
                }"
              >
                <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div class="w-12 h-12 rounded-full bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 shadow flex items-center justify-center text-xs font-black text-indigo-600 dark:text-indigo-400">
                    {{ activeItems.length }}
                  </div>
                </div>
              </div>
            </div>

            <!-- Result card -->
            <div
              v-if="selectedItem"
              class="w-full p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-sky-500/10 to-indigo-500/10 border border-emerald-400/40 text-center space-y-1"
            >
              <p class="text-[10px] uppercase font-bold tracking-wider text-emerald-700 dark:text-emerald-300">
                ¡Seleccionado!
              </p>
              <p class="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-snug">
                {{ selectedItem.label }}
              </p>
              <p v-if="selectedItem.sublabel" class="text-xs text-slate-600 dark:text-slate-300">
                {{ selectedItem.sublabel }}
              </p>
            </div>

            <!-- Actions -->
            <div class="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                :disabled="spinning || activeItems.length === 0"
                @click="spin"
                class="px-7 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 text-white text-sm font-bold shadow-lg cursor-pointer transition-all"
              >
                {{ spinning ? 'Girando…' : '🎯 Girar Ruleta' }}
              </button>
              <button
                v-if="pickedIds.length > 0"
                type="button"
                @click="resetPicked"
                class="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Reiniciar ({{ pickedIds.length }})
              </button>
            </div>
          </div>

          <div v-else class="py-10 text-center space-y-2 text-xs text-slate-500">
            <p class="font-semibold text-slate-700 dark:text-slate-200">No quedan opciones disponibles en la ruleta.</p>
            <button v-if="pickedIds.length > 0" type="button" @click="resetPicked" class="text-indigo-600 font-bold hover:underline cursor-pointer">
              Restaurar todas las opciones
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useToast } from '~/composables/useToast'

const props = defineProps({
  questions: { type: Array, default: () => [] }
})
defineEmits(['close'])

const toast = useToast()
const mode = ref(props.questions.length > 0 ? 'questions' : 'custom')
const hidePicked = ref(true)
const customListRaw = ref('Equipo Rojo\nEquipo Azul\nEquipo Verde\nEquipo Amarillo')
const pickedIds = ref([])
const rotation = ref(0)
const spinning = ref(false)
const selectedItem = ref(null)

const palette = ['#6366f1', '#8b5cf6', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#14b8a6', '#f97316']

const allItems = computed(() => {
  if (mode.value === 'questions') {
    return props.questions.map((q, idx) => ({
      id: `q-${q.id}`,
      label: `P${idx + 1}: ${q.question_text}`,
      sublabel: `${q.marks || 1} pts · ${q.time_limit_seconds || 60}s`
    }))
  }
  return customListRaw.value
    .split('\n')
    .map(s => s.trim())
    .filter(Boolean)
    .map((label, idx) => ({ id: `c-${idx}-${label}`, label, sublabel: '' }))
})

const activeItems = computed(() => {
  if (!hidePicked.value) return allItems.value
  return allItems.value.filter(i => !pickedIds.value.includes(i.id))
})

const conicGradient = computed(() => {
  const n = activeItems.value.length
  if (n === 0) return '#e2e8f0'
  const step = 360 / n
  const stops = activeItems.value.map((_, i) => {
    const color = palette[i % palette.length]
    return `${color} ${i * step}deg ${(i + 1) * step}deg`
  })
  return `conic-gradient(${stops.join(', ')})`
})

const switchMode = (m) => {
  mode.value = m
  selectedItem.value = null
  pickedIds.value = []
}

const resetPicked = () => {
  pickedIds.value = []
  selectedItem.value = null
  toast.info('Opciones restauradas en la ruleta.')
}

const spin = () => {
  if (spinning.value || activeItems.value.length === 0) return
  spinning.value = true
  selectedItem.value = null
  const items = [...activeItems.value]
  const winnerIdx = Math.floor(Math.random() * items.length)
  const slice = 360 / items.length
  const targetAngle = 360 * 5 + (360 - (winnerIdx * slice + slice / 2))
  rotation.value = rotation.value - (rotation.value % 360) + targetAngle

  setTimeout(() => {
    const winner = items[winnerIdx]
    selectedItem.value = winner
    if (hidePicked.value) pickedIds.value = [...pickedIds.value, winner.id]
    spinning.value = false
    toast.success(`Seleccionado: ${winner.label.slice(0, 40)}`)
  }, 3250)
}
</script>
