<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[120] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-4xl max-h-[95vh] flex flex-col overflow-hidden">
        <!-- Header -->
        <div class="flex-shrink-0 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300">
                Sala en Vivo · Clase Guiada
              </span>
              <span v-if="roomCode" class="px-2 py-0.5 rounded-md text-xs font-mono font-black bg-slate-900 dark:bg-white text-white dark:text-slate-900 tracking-widest">
                {{ roomCode }}
              </span>
            </div>
            <h2 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate mt-0.5">
              {{ exam?.title || 'Evaluación en Vivo' }}
            </h2>
          </div>

          <button
            @click="closeModal"
            type="button"
            class="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Cerrar sala"
          >
            <ui-icon name="close" size="sm" />
          </button>
        </div>

        <!-- Body -->
        <div class="flex-1 overflow-y-auto p-5 sm:p-6">
          <!-- STEP 1: Pre-launch 3 Switches (Clase Guiada) -->
          <div v-if="phase === 'config'" class="max-w-lg mx-auto space-y-5 py-4">
            <div class="text-center space-y-1">
              <h3 class="text-lg font-black text-slate-900 dark:text-white">Configurar Clase Guiada</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Activa las opciones antes de abrir el código QR para tus estudiantes.
              </p>
            </div>

            <div class="space-y-3">
              <label class="flex items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 cursor-pointer">
                <div>
                  <p class="text-sm font-bold text-slate-900 dark:text-white">Recuperación de estudiantes</p>
                  <p class="text-xs text-slate-500 dark:text-slate-400">Permite reforzar las preguntas falladas al finalizar.</p>
                </div>
                <input v-model="settings.recovery_mode" type="checkbox" class="w-5 h-5 rounded accent-indigo-600" />
              </label>

              <label class="flex items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 cursor-pointer">
                <div>
                  <p class="text-sm font-bold text-slate-900 dark:text-white">Modo competencia</p>
                  <p class="text-xs text-slate-500 dark:text-slate-400">Temporizador activo y bono por velocidad en el ranking lúdico (la nota oficial sigue siendo 100% exactitud).</p>
                </div>
                <input v-model="settings.competition_mode" type="checkbox" class="w-5 h-5 rounded accent-indigo-600" />
              </label>

              <label class="flex items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 cursor-pointer">
                <div>
                  <p class="text-sm font-bold text-slate-900 dark:text-white">Opciones de respuesta aleatorias</p>
                  <p class="text-xs text-slate-500 dark:text-slate-400">Mezcla el orden de las alternativas en cada dispositivo para evitar copia.</p>
                </div>
                <input v-model="settings.shuffle_options" type="checkbox" class="w-5 h-5 rounded accent-indigo-600" />
              </label>
            </div>

            <button
              type="button"
              :disabled="creating"
              @click="createRoom"
              class="w-full py-3 rounded-xl bg-brand-primary hover:bg-brand-primary/90 disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
            >
              {{ creating ? 'Abriendo sala...' : 'Abrir Sala en Vivo y Generar QR' }}
            </button>
          </div>

          <!-- STEP 2: Waiting Lobby (QR + 6-digit code + Live Connected Count) -->
          <div v-else-if="phase === 'waiting'" class="space-y-6">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <div class="flex flex-col items-center justify-center p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
                <p class="text-xs font-bold uppercase tracking-wider text-slate-500">Escanea para entrar</p>
                <img
                  v-if="qrDataUrl"
                  :src="qrDataUrl"
                  alt="Código QR de la sala"
                  class="w-48 h-48 rounded-xl bg-white p-2 border border-slate-200 shadow-sm"
                />
                <div class="text-center">
                  <p class="text-[11px] uppercase tracking-wider font-semibold text-slate-500">Código de Sala</p>
                  <p class="text-4xl font-mono font-black tracking-[0.2em] text-slate-900 dark:text-white mt-1">
                    {{ roomCode }}
                  </p>
                </div>
                <button
                  type="button"
                  @click="copyJoinLink"
                  class="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Copiar enlace de acceso
                </button>
              </div>

              <div class="space-y-4">
                <div class="flex items-center justify-between">
                  <h3 class="text-base font-bold text-slate-900 dark:text-white">
                    Estudiantes Conectados
                  </h3>
                  <span class="px-3 py-1 rounded-full text-sm font-black bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {{ liveState?.participants_count || 0 }}
                  </span>
                </div>

                <div v-if="(liveState?.leaderboard || []).length === 0" class="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">
                  Esperando que los estudiantes ingresen con el código o QR…
                </div>
                <div v-else class="flex flex-wrap gap-2 max-h-56 overflow-y-auto">
                  <span
                    v-for="p in liveState.leaderboard"
                    :key="p.participant_id"
                    class="px-3 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 text-xs font-semibold text-indigo-800 dark:text-indigo-200"
                  >
                    {{ p.name }}
                  </span>
                </div>

                <button
                  type="button"
                  @click="sendCommand('start')"
                  class="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer"
                >
                  Iniciar Evaluación en Vivo ({{ liveState?.total_questions || 0 }} preguntas)
                </button>
              </div>
            </div>
          </div>

          <!-- STEP 3: Active Question Slide + Real-Time Traffic Light -->
          <div v-else-if="phase === 'active' || phase === 'paused'" class="space-y-5">
            <div class="flex items-center justify-between flex-wrap gap-2">
              <span class="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200">
                Pregunta {{ (liveState?.current_question_index || 0) + 1 }} de {{ liveState?.total_questions || 0 }}
              </span>
              <span v-if="phase === 'paused'" class="px-3 py-1 rounded-lg bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-bold">
                Pausada
              </span>
              <span class="text-xs font-semibold text-slate-500">
                Conectados: <strong>{{ liveState?.participants_count || 0 }}</strong>
              </span>
            </div>

            <div class="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <p class="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-snug">
                {{ liveState?.current_question?.question_text }}
              </p>
            </div>

            <!-- Semáforo Pedagógico en Vivo (Verde / Rojo / Gris) -->
            <div class="space-y-2">
              <div class="flex items-center justify-between text-xs font-bold">
                <span class="text-emerald-600 dark:text-emerald-400">🟢 Acertaron: {{ stats.correct }}</span>
                <span class="text-rose-600 dark:text-rose-400">🔴 Fallaron: {{ stats.wrong }}</span>
                <span class="text-slate-500 dark:text-slate-400">⚪ Sin responder / Tiempo: {{ stats.pending + (stats.timeout || 0) }}</span>
              </div>
              <div class="h-4 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-700">
                <div class="bg-emerald-500 h-full transition-all duration-300" :style="{ width: `${pct(stats.correct)}%` }" />
                <div class="bg-rose-500 h-full transition-all duration-300" :style="{ width: `${pct(stats.wrong)}%` }" />
                <div class="bg-slate-400 h-full transition-all duration-300" :style="{ width: `${pct(stats.pending + (stats.timeout || 0))}%` }" />
              </div>
            </div>

            <!-- Live Controls -->
            <div class="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                @click="sendCommand(phase === 'paused' ? 'resume' : 'pause')"
                class="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {{ phase === 'paused' ? 'Reanudar' : 'Pausar' }}
              </button>

              <div class="flex items-center gap-2">
                <button
                  type="button"
                  @click="sendCommand('finish')"
                  class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Finalizar y Sincronizar Notas
                </button>
                <button
                  type="button"
                  @click="sendCommand('next')"
                  class="px-5 py-2 rounded-xl bg-brand-primary hover:bg-brand-primary/90 text-white text-xs font-bold cursor-pointer"
                >
                  {{ (liveState?.current_question_index || 0) + 1 < (liveState?.total_questions || 0) ? 'Siguiente Pregunta →' : 'Cerrar y Ver Podio' }}
                </button>
              </div>
            </div>
          </div>

          <!-- STEP 4: Final Inclusive Podium + Per-Question Report -->
          <div v-else-if="phase === 'finished'" class="space-y-6">
            <div class="text-center space-y-1">
              <h3 class="text-xl font-black text-slate-900 dark:text-white">¡Clase en Vivo Finalizada!</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Todas las notas oficiales (100% exactitud) ya fueron sincronizadas con el historial del examen.
              </p>
            </div>

            <!-- Leaderboard -->
            <div class="space-y-2">
              <h4 class="text-xs font-bold uppercase tracking-wider text-slate-500">Tabla de Participación y Podio</h4>
              <div v-if="(liveState?.leaderboard || []).length === 0" class="text-xs text-slate-500 py-4 text-center">
                No hubo participantes registrados en esta sesión.
              </div>
              <div v-else class="space-y-1.5">
                <div
                  v-for="(p, idx) in liveState.leaderboard"
                  :key="p.participant_id"
                  class="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 flex items-center justify-between gap-3 text-xs"
                >
                  <div class="flex items-center gap-3 min-w-0">
                    <span class="w-7 h-7 rounded-full flex items-center justify-center font-black flex-shrink-0" :class="idx === 0 ? 'bg-amber-400 text-slate-950' : idx === 1 ? 'bg-slate-300 text-slate-900' : idx === 2 ? 'bg-amber-700 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'">
                      {{ idx + 1 }}
                    </span>
                    <span class="font-bold text-slate-900 dark:text-white truncate">{{ p.name }}</span>
                  </div>
                  <div class="flex items-center gap-3 flex-shrink-0 font-semibold">
                    <span class="text-emerald-600 dark:text-emerald-400">✓ {{ p.correct_count }}</span>
                    <span class="text-rose-600 dark:text-rose-400">✗ {{ p.wrong_count }}</span>
                    <span class="font-mono text-slate-800 dark:text-slate-100">{{ p.total_rank_score }} pts</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Per-Question Report -->
            <div v-if="(liveState?.per_question_report || []).length > 0" class="space-y-2">
              <h4 class="text-xs font-bold uppercase tracking-wider text-slate-500">Resumen por Pregunta (Refuerzo Pedagógico)</h4>
              <div class="space-y-2">
                <div
                  v-for="r in liveState.per_question_report"
                  :key="r.question_id"
                  class="p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <p class="font-semibold text-slate-800 dark:text-slate-100 flex-1">{{ r.index }}. {{ r.question_text }}</p>
                  <div class="flex items-center gap-2 flex-shrink-0 text-[11px] font-bold">
                    <span class="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">🟢 {{ r.correct }}</span>
                    <span class="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300">🔴 {{ r.wrong }}</span>
                    <span class="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">⚪ {{ r.timeout }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, onBeforeUnmount } from 'vue'
import QRCode from 'qrcode'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'

const props = defineProps({
  exam: { type: Object, required: true }
})

const emit = defineEmits(['close'])
const api = useApi()
const toast = useToast()

const phase = ref('config')
const creating = ref(false)
const sessionId = ref(null)
const roomCode = ref('')
const qrDataUrl = ref('')
const liveState = ref(null)
let pollId = null

const settings = ref({
  recovery_mode: Boolean(props.exam?.gamified_settings?.recovery_mode),
  competition_mode: props.exam?.gamified_settings?.competition_mode !== false,
  shuffle_options: props.exam?.gamified_settings?.shuffle_options !== false
})

const stats = computed(() => liveState.value?.current_stats || { correct: 0, wrong: 0, pending: 0, timeout: 0 })
const pct = (val) => {
  const total = Math.max(1, Number(liveState.value?.participants_count || 1))
  return Math.round((Number(val || 0) / total) * 100)
}

const stopPolling = () => {
  if (pollId) {
    clearInterval(pollId)
    pollId = null
  }
}

const refreshState = async () => {
  if (!sessionId.value) return
  try {
    const res = await api.post('exam-sessions', { action: 'live_state', session_id: sessionId.value })
    liveState.value = res
    if (res?.session?.status) phase.value = res.session.status
    if (phase.value === 'finished') stopPolling()
  } catch (_) {}
}

const startPolling = () => {
  stopPolling()
  pollId = setInterval(refreshState, 2500)
}

const createRoom = async () => {
  creating.value = true
  try {
    const res = await api.post('exam-sessions', {
      action: 'create_room',
      exam_id: props.exam.id,
      settings: settings.value
    })
    sessionId.value = res.session.id
    roomCode.value = res.room_code
    liveState.value = res.state
    phase.value = 'waiting'

    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    const joinUrl = `${origin}/exams/join?code=${roomCode.value}`
    qrDataUrl.value = await QRCode.toDataURL(joinUrl, { width: 260, margin: 1 })
    toast.success(`Sala en vivo abierta: código ${roomCode.value}`)
    startPolling()
  } catch (err) {
    toast.error(err?.data?.message || err?.message || 'No se pudo abrir la sala en vivo.')
  } finally {
    creating.value = false
  }
}

const sendCommand = async (command) => {
  if (!sessionId.value) return
  try {
    const res = await api.post('exam-sessions', {
      action: 'control_room',
      session_id: sessionId.value,
      command
    })
    liveState.value = res
    phase.value = res?.session?.status || phase.value
    if (phase.value === 'finished') {
      stopPolling()
      toast.success('Sala finalizada y notas sincronizadas.')
    }
  } catch (err) {
    toast.error(err?.data?.message || err?.message || 'No se pudo ejecutar la acción.')
  }
}

const copyJoinLink = async () => {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const url = `${origin}/exams/join?code=${roomCode.value}`
  try {
    await navigator.clipboard.writeText(url)
    toast.success('Enlace de acceso copiado.')
  } catch (_) {
    toast.info(`Enlace: ${url}`)
  }
}

const closeModal = () => {
  stopPolling()
  emit('close')
}

onBeforeUnmount(() => stopPolling())
</script>
