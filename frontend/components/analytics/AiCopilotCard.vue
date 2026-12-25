<template>
  <section class="surface-card p-5 space-y-4" aria-label="Copiloto de analítica y alertas">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div class="flex items-start gap-3">
        <div class="w-10 h-10 rounded-lg bg-blue-900/10 dark:bg-blue-500/15 text-blue-900 dark:text-blue-300 border border-blue-900/15 dark:border-blue-500/20 flex items-center justify-center flex-shrink-0">
          <ui-icon name="brain" size="md" />
        </div>
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-base font-semibold font-display text-slate-900 dark:text-slate-50">
              Copiloto de Analítica y Alertas
            </h2>
            <span
              class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border"
              :class="insight?.mode === 'gemini_interactions_api'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'"
            >
              <ui-icon name="sparkles" size="xs" />
              <span>{{ insight?.mode === 'gemini_interactions_api' ? `Gemini (${insight.model})` : 'Analítica en vivo · Gemini listo' }}</span>
            </span>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Diagnóstico ejecutivo y alertas tempranas calculadas con telemetría real de PostgreSQL (sin PII)
          </p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <select
          v-model="selectedScope"
          aria-label="Alcance del análisis"
          class="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 min-h-[38px]"
        >
          <option value="executive">Resumen ejecutivo</option>
          <option value="academic">Rendimiento académico</option>
          <option value="finance">Finanzas y solvencia</option>
          <option value="alerts">Alertas tempranas</option>
        </select>

        <button
          type="button"
          @click="runAnalysis"
          :disabled="loading"
          class="btn-primary text-xs px-3.5 py-2 min-h-[38px]"
        >
          <ui-icon :name="loading ? 'loader' : 'sparkles'" size="sm" :class="{ 'animate-spin': loading }" />
          <span>{{ loading ? 'Analizando...' : 'Analizar ahora' }}</span>
        </button>
      </div>
    </div>

    <!-- Optional Quick Question Input -->
    <form @submit.prevent="runAnalysis" class="flex flex-col sm:flex-row gap-2">
      <label for="ai-copilot-question" class="sr-only">Consulta al copiloto institucional</label>
      <input
        id="ai-copilot-question"
        v-model.trim="question"
        type="text"
        :disabled="loading"
        placeholder="Ej: ¿Qué áreas requieren prioridad esta semana antes del cierre de lapso?"
        class="input-field py-2 text-xs flex-1"
      />
      <button
        v-if="question"
        type="submit"
        :disabled="loading"
        class="btn-secondary text-xs px-3.5 py-2"
      >
        Consultar
      </button>
    </form>

    <!-- Error Notice -->
    <div
      v-if="errorMsg"
      role="alert"
      class="px-3.5 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2"
    >
      <span>{{ errorMsg }}</span>
      <button type="button" @click="loadInitial" class="underline font-semibold cursor-pointer">Reintentar</button>
    </div>

    <!-- Loading Skeleton -->
    <div v-else-if="loading && !insight" class="space-y-3 animate-pulse">
      <div class="h-4 w-52 bg-slate-200 dark:bg-slate-800 rounded" />
      <div class="h-14 w-full bg-slate-100 dark:bg-slate-800/70 rounded-lg" />
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div class="h-20 bg-slate-100 dark:bg-slate-800/70 rounded-lg" />
        <div class="h-20 bg-slate-100 dark:bg-slate-800/70 rounded-lg" />
      </div>
    </div>

    <!-- Real Analytical Output -->
    <div v-else-if="insight" class="space-y-4">
      <!-- Executive Narrative -->
      <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {{ insight.headline }}
          </p>
          <span class="text-[11px] text-slate-400 tabular-nums flex-shrink-0">
            {{ formattedTime }}
          </span>
        </div>
        <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {{ insight.summary }}
        </p>
        <p v-if="insight.notice" class="text-[11px] text-amber-700 dark:text-amber-300 pt-1">
          {{ insight.notice }}
        </p>
      </div>

      <!-- Prioritized Alerts Grid -->
      <div v-if="insight.alerts?.length" class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <NuxtLink
          v-for="(alert, idx) in insight.alerts"
          :key="idx"
          :to="alert.action_path || '/reports'"
          class="p-3.5 rounded-xl border transition-colors flex items-start gap-3 hover:border-blue-900/30 dark:hover:border-blue-500/40"
          :class="alertCardClass(alert.severity)"
        >
          <ui-icon
            :name="alert.severity === 'ok' ? 'check' : 'alert'"
            size="sm"
            class="mt-0.5 flex-shrink-0"
            :class="alertIconClass(alert.severity)"
          />
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{{ alert.area }}</span>
              <ui-icon name="arrowRight" size="xs" class="text-slate-400" />
            </div>
            <p class="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {{ alert.title }}
            </p>
            <p class="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
              {{ alert.detail }}
            </p>
          </div>
        </NuxtLink>
      </div>

      <!-- Actionable Recommendations -->
      <div v-if="insight.recommendations?.length" class="pt-2 border-t border-slate-100 dark:border-slate-800">
        <p class="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
          Acciones recomendadas
        </p>
        <ul class="space-y-1.5">
          <li
            v-for="(rec, idx) in insight.recommendations"
            :key="idx"
            class="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300"
          >
            <ui-icon name="chevronRight" size="xs" class="mt-0.5 text-slate-500 dark:text-slate-400 flex-shrink-0" />
            <span>{{ rec }}</span>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useApi } from '~/composables/useApi'

const api = useApi()

const selectedScope = ref('executive')
const question = ref('')
const loading = ref(false)
const errorMsg = ref('')
const insight = ref<any>(null)

const formattedTime = computed(() => {
  if (!insight.value?.generated_at) return ''
  const d = new Date(insight.value.generated_at)
  if (isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })
})

const alertCardClass = (sev: string) => {
  if (sev === 'high') return 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50'
  if (sev === 'warning') return 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50'
  if (sev === 'ok') return 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50'
  return 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700'
}

const alertIconClass = (sev: string) => {
  if (sev === 'high') return 'text-rose-600 dark:text-rose-400'
  if (sev === 'warning') return 'text-amber-600 dark:text-amber-400'
  if (sev === 'ok') return 'text-emerald-600 dark:text-emerald-400'
  return 'text-blue-900 dark:text-blue-400'
}

const loadInitial = async () => {
  loading.value = true
  errorMsg.value = ''
  try {
    insight.value = await api.get('ai-insights', { scope: selectedScope.value })
  } catch (err: any) {
    errorMsg.value = err?.data?.message || err?.message || 'No se pudo cargar el copiloto de analítica.'
  } finally {
    loading.value = false
  }
}

const runAnalysis = async () => {
  loading.value = true
  errorMsg.value = ''
  try {
    insight.value = await api.post('ai-insights', {
      scope: selectedScope.value,
      question: question.value || undefined
    })
  } catch (err: any) {
    errorMsg.value = err?.data?.message || err?.message || 'Error ejecutando el análisis inteligente.'
  } finally {
    loading.value = false
  }
}

onMounted(loadInitial)
</script>
