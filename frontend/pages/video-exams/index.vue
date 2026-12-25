<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
      <div class="flex items-center gap-2.5">
        <ui-icon name="video" size="lg" class="text-slate-700 dark:text-slate-300" />
        <div>
          <h1 class="text-2xl font-bold font-display text-slate-900 dark:text-white tracking-tight">
            Videoexámenes
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Evaluaciones orales en video (grabación asíncrona o enlace) y salas en vivo opcionales con calificación en línea.
          </p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <ui-help-video-button module-key="video-exams" />
        <button
          v-if="canManage"
          type="button"
          data-testid="create-video-exam-btn"
          @click="openExamModal()"
          class="px-4 py-2 text-xs font-semibold rounded-lg bg-brand-primary hover:bg-brand-primary/90 text-white inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon name="plus" size="xs" />
          <span>Nuevo Videoexamen</span>
        </button>
      </div>
    </div>

    <!-- Layout: Left exams list, Right detail + submissions -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div class="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="text-xs font-bold uppercase tracking-wider text-slate-500">Videoexámenes Activos</h2>
          <span class="text-xs text-slate-400">{{ exams.length }}</span>
        </div>

        <div v-if="loading" class="py-10 text-center text-xs text-slate-500">Cargando...</div>
        <div v-else-if="exams.length === 0" class="py-10 text-center text-xs text-slate-500">
          No hay videoexámenes publicados todavía.
        </div>
        <div v-else class="space-y-2">
          <button
            v-for="ex in exams"
            :key="ex.id"
            type="button"
            @click="selectExam(ex)"
            :class="selectedExam?.id === ex.id ? 'border-brand-primary bg-slate-50 dark:bg-slate-800/70' : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300'"
            class="w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1.5"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] font-semibold text-slate-600 dark:text-slate-400">{{ ex.subject_name }} · {{ ex.class_name }}</span>
              <span class="text-[10px] font-semibold px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                {{ ex.moment }}° Momento
              </span>
            </div>
            <p class="text-sm font-bold text-slate-900 dark:text-white">{{ ex.title }}</p>
            <div class="flex items-center justify-between text-[11px] text-slate-500">
              <span>{{ ex.submissions_count || 0 }} entregas</span>
              <span>{{ ex.grading_mode === 'qualitative' ? 'C / P / I' : `${ex.max_points || 20} pts` }}</span>
            </div>
          </button>
        </div>
      </div>

      <div class="lg:col-span-7 space-y-4">
        <div v-if="!selectedExam" class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-12 text-center">
          <ui-icon name="video" size="xl" class="text-slate-400 mx-auto mb-2" />
          <h3 class="text-sm font-bold text-slate-900 dark:text-white">Selecciona un videoexamen</h3>
          <p class="text-xs text-slate-500 mt-1">Revisa las instrucciones, responde en video o evalúa las entregas de los estudiantes.</p>
        </div>

        <template v-else>
          <!-- Selected Exam Card -->
          <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div class="flex items-start justify-between gap-3">
              <div>
                <p class="text-xs text-slate-500">{{ selectedExam.subject_name }} · {{ selectedExam.class_name }} · {{ selectedExam.moment }}° Momento</p>
                <h2 class="text-lg font-bold text-slate-900 dark:text-white mt-0.5">{{ selectedExam.title }}</h2>
              </div>
              <div class="flex items-center gap-1.5">
                <a
                  v-if="selectedExam.live_meeting_url"
                  :href="selectedExam.live_meeting_url"
                  target="_blank"
                  rel="noopener"
                  class="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                >
                  <ui-icon name="externalLink" size="xs" />
                  <span>Sala en Vivo</span>
                </a>
                <button
                  v-if="canManage"
                  type="button"
                  @click="removeExam(selectedExam)"
                  class="p-1.5 text-slate-500 hover:text-rose-600 rounded cursor-pointer"
                  title="Eliminar videoexamen"
                >
                  <ui-icon name="trash" size="sm" />
                </button>
              </div>
            </div>

            <p v-if="selectedExam.instructions" class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/40 p-3 rounded-lg border border-slate-200/70 dark:border-slate-800">
              {{ selectedExam.instructions }}
            </p>

            <!-- Prompt Video Embed -->
            <div v-if="selectedExam.prompt_video_url" class="space-y-1.5">
              <p class="text-xs font-semibold text-slate-700 dark:text-slate-300">Video de consigna del docente:</p>
              <div class="aspect-video rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950">
                <iframe v-if="toEmbedUrl(selectedExam.prompt_video_url)" :src="toEmbedUrl(selectedExam.prompt_video_url)" class="w-full h-full" allowfullscreen></iframe>
                <video v-else :src="selectedExam.prompt_video_url" controls class="w-full h-full"></video>
              </div>
            </div>

            <!-- Student Submission Form (for Student Role) -->
            <div v-if="isStudent" class="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <h3 class="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Enviar Respuesta en Video</h3>
              <form @submit.prevent="submitStudentVideo" class="space-y-3">
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Enlace de Video (YouTube oculto, Google Drive o Vimeo)</label>
                  <input v-model="studentSubForm.video_url" type="url" placeholder="https://..." class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">O subir clip corto (MP4/WebM · máx. 5 MB)</label>
                  <input type="file" accept="video/mp4,video/webm" @change="onStudentVideoFile" class="w-full text-xs text-slate-600 dark:text-slate-300" />
                </div>
                <textarea v-model="studentSubForm.student_notes" rows="2" placeholder="Comentarios opcionales..." class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 resize-none"></textarea>
                <button type="submit" :disabled="submitting" class="px-4 py-2 text-xs font-semibold bg-brand-primary text-white rounded-lg cursor-pointer">
                  {{ submitting ? 'Enviando...' : 'Enviar Videoexamen' }}
                </button>
              </form>
            </div>
          </div>

          <!-- Submissions List (Teacher/Admin grading panel) -->
          <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white">
              Entregas Recibidas ({{ submissions.length }})
            </h3>

            <div v-if="submissions.length === 0" class="py-6 text-center text-xs text-slate-500">
              Aún no hay entregas en video para esta evaluación.
            </div>

            <div v-else class="space-y-4">
              <div v-for="sub in submissions" :key="sub.id" class="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <div>
                    <p class="text-sm font-bold text-slate-900 dark:text-white">{{ sub.student_last_name }} {{ sub.student_first_name }}</p>
                    <p class="text-[11px] text-slate-500">{{ sub.student_dni || sub.student_code }} · {{ sub.status }}</p>
                  </div>
                  <span v-if="sub.status === 'calificado'" class="px-2.5 py-0.5 rounded text-xs font-bold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                    {{ selectedExam.grading_mode === 'qualitative' ? sub.qualitative_code : `${sub.score} / ${selectedExam.max_points}` }}
                  </span>
                </div>

                <!-- Inline Player -->
                <div v-if="sub.video_url" class="aspect-video rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950">
                  <iframe v-if="toEmbedUrl(sub.video_url)" :src="toEmbedUrl(sub.video_url)" class="w-full h-full" allowfullscreen></iframe>
                  <video v-else :src="sub.video_url" controls class="w-full h-full"></video>
                </div>
                <div v-else-if="sub.attachment_id">
                  <video :src="attachmentStreamUrl(sub.attachment_id)" controls class="w-full max-h-72 rounded-lg bg-slate-950"></video>
                </div>

                <p v-if="sub.student_notes" class="text-xs text-slate-600 dark:text-slate-400">Nota del estudiante: {{ sub.student_notes }}</p>

                <!-- Teacher Inline Grading Bar -->
                <div v-if="canManage" class="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                  <select
                    v-if="selectedExam.grading_mode === 'qualitative'"
                    v-model="sub._qual"
                    class="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Logro C/P/I</option>
                    <option value="C">C — Consolidado</option>
                    <option value="P">P — En Proceso</option>
                    <option value="I">I — Iniciado</option>
                  </select>
                  <input
                    v-else
                    v-model.number="sub._score"
                    type="number"
                    step="0.5"
                    min="0"
                    :max="selectedExam.max_points || 20"
                    placeholder="Nota"
                    class="w-20 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                  <input
                    v-model="sub._feedback"
                    type="text"
                    placeholder="Retroalimentación docente..."
                    class="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                  <button type="button" @click="gradeSubmission(sub)" class="px-3 py-1.5 text-xs font-semibold bg-brand-primary text-white rounded-lg cursor-pointer">
                    Calificar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>

    <!-- Modal: Create Video Exam -->
    <Teleport to="body">
      <div v-if="showModal" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto" @click.self="showModal = false">
        <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-xl overflow-hidden">
          <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 class="text-base font-bold text-slate-900 dark:text-white">Nuevo Videoexamen</h2>
            <button type="button" @click="showModal = false" class="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
              <ui-icon name="close" size="sm" />
            </button>
          </div>
          <form @submit.prevent="saveExam" class="p-6 space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Cátedra / Sección *</label>
                <select v-model="examForm.class_subject_id" required class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100">
                  <option v-for="cs in classSubjects" :key="cs.id" :value="cs.id">{{ cs.subject_name }} — {{ cs.class_name }}</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Momento *</label>
                <select v-model.number="examForm.moment" class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100">
                  <option :value="1">1er Momento</option>
                  <option :value="2">2do Momento</option>
                  <option :value="3">3er Momento</option>
                </select>
              </div>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Título *</label>
              <input v-model="examForm.title" required type="text" placeholder="Ej: Defensa oral del proyecto del 1er Momento" class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Consigna / Preguntas guía</label>
              <textarea v-model="examForm.instructions" rows="3" placeholder="Explica qué debe exponer el estudiante en su video..." class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 resize-none"></textarea>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Video introductorio del docente (Opcional)</label>
                <input v-model="examForm.prompt_video_url" type="url" placeholder="https://youtu.be/..." class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Sala en Vivo Meet / Jitsi (Opcional)</label>
                <input v-model="examForm.live_meeting_url" type="url" placeholder="https://meet.google.com/..." class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
              </div>
            </div>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Fecha Límite</label>
                <input v-model="examForm.due_date" type="date" class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Puntaje Máximo (Media)</label>
                <input v-model.number="examForm.max_points" type="number" min="1" max="20" class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
              </div>
            </div>
            <div class="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button type="button" @click="showModal = false" class="px-4 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 cursor-pointer">Cancelar</button>
              <button type="submit" :disabled="saving" class="px-4 py-2 text-xs font-semibold bg-brand-primary text-white rounded-lg cursor-pointer">
                {{ saving ? 'Guardando...' : 'Publicar Videoexamen' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'

const api = useApi()
const authStore = useAuthStore()
const toast = useToast()

const role = computed(() => authStore.userRole || '')
const canManage = computed(() => ['admin', 'coordinator', 'control_estudio', 'teacher'].includes(role.value))
const isStudent = computed(() => role.value === 'student')

const exams = ref<any[]>([])
const classSubjects = ref<any[]>([])
const selectedExam = ref<any>(null)
const submissions = ref<any[]>([])
const loading = ref(true)
const saving = ref(false)
const submitting = ref(false)
const showModal = ref(false)

const examForm = ref({
  class_subject_id: '',
  moment: 1,
  title: '',
  instructions: '',
  prompt_video_url: '',
  live_meeting_url: '',
  due_date: '',
  max_points: 20
})

const studentSubForm = ref({ video_url: '', student_notes: '', fileBase64: '', fileName: '', fileMime: '' })

const toEmbedUrl = (url: string) => {
  if (!url) return ''
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/)
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`
  const vm = url.match(/vimeo\.com\/(\d+)/)
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`
  if (url.includes('drive.google.com/file/d/')) {
    const id = url.split('/file/d/')[1]?.split('/')[0]
    if (id) return `https://drive.google.com/file/d/${id}/preview`
  }
  return ''
}

const attachmentStreamUrl = (id: number) =>
  `/api/academic-attachments/${id}/download?token=${encodeURIComponent(authStore.token || '')}`

const fetchExams = async () => {
  loading.value = true
  try {
    const res: any = await api.get('video-exams')
    exams.value = res?.data || res || []
    if (exams.value.length && !selectedExam.value) await selectExam(exams.value[0])
  } finally {
    loading.value = false
  }
}

const selectExam = async (ex: any) => {
  selectedExam.value = ex
  const res: any = await api.get(`video-exam-submissions?video_exam_id=${ex.id}`).catch(() => ({ data: [] }))
  const list = res?.data || res || []
  submissions.value = list.map((s: any) => ({
    ...s,
    _score: s.score ?? '',
    _qual: s.qualitative_code || '',
    _feedback: s.teacher_feedback || ''
  }))
}

const openExamModal = () => {
  examForm.value = {
    class_subject_id: classSubjects.value[0]?.id || '',
    moment: 1,
    title: '',
    instructions: '',
    prompt_video_url: '',
    live_meeting_url: '',
    due_date: '',
    max_points: 20
  }
  showModal.value = true
}

const saveExam = async () => {
  saving.value = true
  try {
    const created: any = await api.post('video-exams', {
      ...examForm.value,
      class_subject_id: Number(examForm.value.class_subject_id)
    })
    toast.success('Videoexamen publicado.')
    showModal.value = false
    await fetchExams()
    if (created?.id) {
      const found = exams.value.find(e => e.id === created.id)
      if (found) await selectExam(found)
    }
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error al crear videoexamen.')
  } finally {
    saving.value = false
  }
}

const removeExam = async (ex: any) => {
  await api.remove(`video-exams/${ex.id}`)
  toast.warning('Videoexamen eliminado.')
  selectedExam.value = null
  await fetchExams()
}

const onStudentVideoFile = (e: Event) => {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  if (file.size > 5 * 1024 * 1024) {
    toast.error('El clip supera 5 MB. Sube tu video a YouTube oculto o Google Drive y pega el enlace.')
    return
  }
  studentSubForm.value.fileName = file.name
  studentSubForm.value.fileMime = file.type || 'video/mp4'
  const r = new FileReader()
  r.onload = () => { studentSubForm.value.fileBase64 = String(r.result || '') }
  r.readAsDataURL(file)
}

const submitStudentVideo = async () => {
  if (!selectedExam.value) return
  submitting.value = true
  try {
    let attachmentId = null
    if (studentSubForm.value.fileBase64) {
      const att: any = await api.post('academic-attachments', {
        entity_type: 'video_submission',
        entity_id: selectedExam.value.id,
        file_name: studentSubForm.value.fileName,
        mime_type: studentSubForm.value.fileMime,
        content_base64: studentSubForm.value.fileBase64
      })
      attachmentId = att?.id || null
    }
    await api.post('video-exam-submissions', {
      video_exam_id: selectedExam.value.id,
      video_url: studentSubForm.value.video_url || null,
      attachment_id: attachmentId,
      student_notes: studentSubForm.value.student_notes
    })
    toast.success('Respuesta en video enviada.')
    studentSubForm.value = { video_url: '', student_notes: '', fileBase64: '', fileName: '', fileMime: '' }
    await selectExam(selectedExam.value)
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error al enviar respuesta.')
  } finally {
    submitting.value = false
  }
}

const gradeSubmission = async (sub: any) => {
  try {
    await api.patch(`video-exam-submissions/${sub.id}`, {
      score: selectedExam.value?.grading_mode === 'qualitative' ? undefined : sub._score,
      qualitative_code: selectedExam.value?.grading_mode === 'qualitative' ? sub._qual : undefined,
      teacher_feedback: sub._feedback
    })
    toast.success('Entrega calificada.')
    await selectExam(selectedExam.value)
  } catch (err: any) {
    toast.error('Error al calificar.')
  }
}

onMounted(async () => {
  await fetchExams()
  if (canManage.value) {
    const res: any = await api.get('class-subjects').catch(() => ({ data: [] }))
    classSubjects.value = res?.data || res || []
  }
})
</script>
