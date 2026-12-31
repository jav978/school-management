<template>
  <div class="max-w-2xl mx-auto space-y-6 py-6">
    <!-- Join Form -->
    <div v-if="phase === 'join'" class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 text-center space-y-5 shadow-sm">
      <div class="w-12 h-12 rounded-2xl bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 flex items-center justify-center mx-auto">
        <ui-icon name="exams" size="lg" />
      </div>
      <div>
        <h1 class="text-xl font-black text-slate-900 dark:text-white">Unirme a Sala en Vivo</h1>
        <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          Ingresa el código de 6 dígitos que muestra tu docente en pantalla.
        </p>
      </div>

      <form @submit.prevent="joinRoom" class="space-y-4 max-w-xs mx-auto">
        <input
          v-model="code"
          type="text"
          inputmode="numeric"
          maxlength="6"
          placeholder="000000"
          class="w-full px-4 py-3 text-center text-2xl font-mono font-black tracking-[0.25em] rounded-xl border-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="submit"
          :disabled="joining || code.trim().length < 6"
          class="w-full py-3 rounded-xl bg-brand-primary hover:bg-brand-primary/90 disabled:opacity-50 text-white text-sm font-bold cursor-pointer"
        >
          {{ joining ? 'Conectando...' : 'Entrar a la Sala' }}
        </button>
      </form>

      <NuxtLink to="/exams" class="inline-block text-xs font-semibold text-slate-500 hover:underline">
        ← Volver a Exámenes
      </NuxtLink>
    </div>

    <!-- Waiting Room -->
    <div v-else-if="phase === 'waiting'" class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
      <ui-icon name="loader" size="lg" class="animate-spin text-indigo-600 mx-auto" />
      <h2 class="text-lg font-bold text-slate-900 dark:text-white">¡Ya estás dentro de la sala {{ code }}!</h2>
      <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
        {{ examTitle }} · Esperando a que el docente inicie la evaluación…
      </p>
    </div>

    <!-- Active Live Question (Delegates to Player UI inline) -->
    <div v-else-if="phase === 'active' && currentQuestion" class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
      <div class="flex items-center justify-between text-xs font-bold text-slate-500">
        <span>Pregunta {{ currentIndex + 1 }} de {{ totalQuestions }}</span>
        <span class="font-mono">Sala {{ code }}</span>
      </div>

      <p class="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
        {{ currentQuestion.question_text }}
      </p>

      <div v-if="answeredFeedback" class="p-4 rounded-xl border text-sm font-semibold" :class="answeredFeedback.status === 'correct' ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 text-emerald-800 dark:text-emerald-200' : 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 text-rose-800 dark:text-rose-200'">
        <p>{{ answeredFeedback.status === 'correct' ? '¡Correcto!' : 'Respuesta registrada' }} (+{{ answeredFeedback.points_earned }} pts)</p>
        <p v-if="answeredFeedback.explanation" class="text-xs font-normal mt-1">{{ answeredFeedback.explanation }}</p>
        <p class="text-[11px] font-normal mt-2 opacity-75">Esperando a que el docente avance a la siguiente pregunta…</p>
      </div>

      <div v-else-if="currentQuestion.question_type === 'verdadero_falso'" class="grid grid-cols-2 gap-3">
        <button type="button" @click="submitLive({ selected: 'Verdadero' })" class="py-6 rounded-xl border-2 border-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 font-bold text-emerald-800 dark:text-emerald-200 cursor-pointer">
          Verdadero
        </button>
        <button type="button" @click="submitLive({ selected: 'Falso' })" class="py-6 rounded-xl border-2 border-rose-300 bg-rose-50 dark:bg-rose-500/10 font-bold text-rose-800 dark:text-rose-200 cursor-pointer">
          Falso
        </button>
      </div>

      <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          v-for="(opt, idx) in parsedOpts"
          :key="idx"
          type="button"
          @click="submitLive({ selected: opt })"
          class="p-3.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 hover:border-indigo-500 text-left text-sm font-semibold cursor-pointer"
        >
          {{ String.fromCharCode(65 + idx) }}) {{ opt }}
        </button>
      </div>
    </div>

    <!-- Finished -->
    <div v-else-if="phase === 'finished'" class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
      <div class="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 flex items-center justify-center mx-auto">
        <ui-icon name="check" size="lg" />
      </div>
      <h2 class="text-xl font-black text-slate-900 dark:text-white">¡Evaluación Finalizada!</h2>
      <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
        ¡Todos ganamos aprendiendo! Tu participación fue registrada y sincronizada.
      </p>
      <NuxtLink to="/exams" class="inline-block px-5 py-2.5 rounded-xl bg-brand-primary text-white text-sm font-bold">
        Volver a Exámenes
      </NuxtLink>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'

const route = useRoute()
const api = useApi()
const toast = useToast()

const code = ref(String(route.query.code || '').slice(0, 6))
const joining = ref(false)
const phase = ref('join')
const sessionId = ref(null)
const participantId = ref(null)
const examTitle = ref('')
const currentQuestion = ref(null)
const currentIndex = ref(0)
const totalQuestions = ref(0)
const lastQuestionId = ref(null)
const answeredFeedback = ref(null)
let pollId = null

const parsedOpts = computed(() => {
  const raw = currentQuestion.value?.options
  if (!raw) return []
  if (Array.isArray(raw)) return raw
  try { return JSON.parse(raw) } catch { return [] }
})

const stopPolling = () => {
  if (pollId) { clearInterval(pollId); pollId = null }
}

const syncState = async () => {
  if (!sessionId.value) return
  try {
    const res = await api.post('exam-sessions', { action: 'live_state', session_id: sessionId.value })
    const st = res?.session?.status
    if (st) phase.value = st
    totalQuestions.value = res?.total_questions || 0
    currentIndex.value = res?.current_question_index || 0
    const q = res?.current_question
    if (q && q.id !== lastQuestionId.value) {
      lastQuestionId.value = q.id
      currentQuestion.value = q
      answeredFeedback.value = null
    }
    if (st === 'finished') stopPolling()
  } catch (_) {}
}

const joinRoom = async () => {
  joining.value = true
  try {
    const res = await api.post('exam-sessions', { action: 'join_room', room_code: code.value.trim() })
    sessionId.value = res.session.id
    participantId.value = res.participant?.id || null
    examTitle.value = res.exam?.title || ''
    phase.value = res.state?.session?.status || 'waiting'
    totalQuestions.value = res.state?.total_questions || 0
    currentIndex.value = res.state?.current_question_index || 0
    currentQuestion.value = res.state?.current_question || null
    lastQuestionId.value = currentQuestion.value?.id || null
    toast.success(`Conectado a la sala ${code.value}`)
    pollId = setInterval(syncState, 2500)
  } catch (err) {
    toast.error(err?.data?.message || err?.message || 'Código inválido o sala cerrada.')
  } finally {
    joining.value = false
  }
}

const submitLive = async (payload) => {
  if (!currentQuestion.value || answeredFeedback.value) return
  try {
    const res = await api.post('exam-sessions', {
      action: 'submit_answer',
      session_id: sessionId.value,
      participant_id: participantId.value,
      question_id: currentQuestion.value.id,
      answer_payload: payload
    })
    answeredFeedback.value = res
    toast.success('Respuesta enviada.')
  } catch (err) {
    toast.error('No se pudo enviar tu respuesta.')
  }
}

onMounted(() => {
  if (code.value.length === 6) joinRoom()
})
onBeforeUnmount(() => stopPolling())
</script>
