<template>
  <Teleport to="body">
    <div
      v-if="clockState.locked"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="clock-lock-title"
      class="fixed inset-0 z-[200] bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div class="w-full max-w-md bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-5 shadow-2xl">
        <div class="flex items-start gap-3">
          <ui-icon name="alertTriangle" size="lg" class="text-slate-700 dark:text-slate-200 flex-shrink-0 mt-0.5" />
          <div class="min-w-0 space-y-1">
            <h2 id="clock-lock-title" class="text-lg font-semibold font-display text-slate-900 dark:text-slate-50">
              Reloj del dispositivo desincronizado
            </h2>
            <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Se detectó una alteración o desfase de <strong class="tabular-nums">{{ clockState.driftSeconds }} segundos</strong> respecto a la hora oficial del servidor. El evento fue registrado en la auditoría de seguridad.
            </p>
          </div>
        </div>

        <div class="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2 text-xs">
          <div class="flex items-center justify-between gap-2">
            <span class="text-slate-500 dark:text-slate-400">Hora oficial del servidor:</span>
            <span class="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{{ formattedServerTime }}</span>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-slate-500 dark:text-slate-400">Hora de este dispositivo:</span>
            <span class="font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">{{ formattedDeviceTime }}</span>
          </div>
        </div>

        <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Active <strong>Fecha y hora automática</strong> en la configuración de su teléfono o computadora y luego pulse el botón inferior para reanudar su sesión.
        </p>

        <button
          type="button"
          :disabled="checking"
          @click="recheckClock"
          class="w-full btn-primary min-h-[44px] text-sm font-semibold"
        >
          <ui-icon :name="checking ? 'loader' : 'refresh'" size="sm" :class="{ 'animate-spin': checking }" />
          <span>{{ checking ? 'Verificando hora oficial...' : 'Verificar hora nuevamente' }}</span>
        </button>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'

const clockState = useState('clock_tamper_state', () => ({
  locked: false,
  driftSeconds: 0,
  serverTimeMs: 0,
  clientTimeMs: 0
}))

const checking = ref(false)
const config = useRuntimeConfig()

const fmt = (ms: number) => {
  if (!ms) return '—'
  return new Date(ms).toLocaleString('es-VE', { dateStyle: 'short', timeStyle: 'medium' })
}

const formattedServerTime = computed(() => fmt(clockState.value.serverTimeMs))
const formattedDeviceTime = computed(() => fmt(clockState.value.clientTimeMs))

const recheckClock = async () => {
  checking.value = true
  try {
    const res: any = await $fetch(`${config.public.apiBase}/security/time`, { timeout: 8000 })
    const serverMs = Number(res?.server_time_ms || 0)
    const clientMs = Date.now()
    const maxDrift = Number(res?.max_drift_seconds || 120)
    const drift = Math.round(Math.abs(serverMs - clientMs) / 1000)

    if (serverMs > 0 && drift <= maxDrift) {
      clockState.value = { locked: false, driftSeconds: 0, serverTimeMs: serverMs, clientTimeMs: clientMs }
    } else if (serverMs > 0) {
      clockState.value = { locked: true, driftSeconds: drift, serverTimeMs: serverMs, clientTimeMs: clientMs }
    }
  } catch (_) {
    // Keep locked until server verifies time
  } finally {
    checking.value = false
  }
}
</script>
