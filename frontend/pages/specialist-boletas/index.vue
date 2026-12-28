<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 print:hidden">
      <div class="flex items-center gap-2.5">
        <ui-icon name="boletas" size="lg" class="text-slate-700 dark:text-slate-300" />
        <div>
          <h1 class="text-2xl font-bold font-display text-slate-900 dark:text-white tracking-tight">
            Boletas de Especialistas (Preescolar a 6to Grado)
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Sube archivos PDF/Word de áreas especialistas o genera la boleta directamente desde las competencias C1–C10.
          </p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <ui-help-video-button module-key="specialist-boletas" />
        <button
          v-if="canManage"
          type="button"
          data-testid="create-specialist-boleta-btn"
          @click="openModal()"
          class="px-4 py-2 text-xs font-semibold rounded-lg bg-brand-primary hover:bg-brand-primary/90 text-white inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon name="plus" size="xs" />
          <span>Cargar / Generar Boleta</span>
        </button>
      </div>
    </div>

    <!-- Filters -->
    <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center gap-3 print:hidden">
      <select v-model="filterMoment" @change="fetchBoletas" class="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100">
        <option value="">Todos los Momentos</option>
        <option value="1">1er Momento</option>
        <option value="2">2do Momento</option>
        <option value="3">3er Momento</option>
      </select>
      <input
        v-model="filterArea"
        @input="fetchBoletas"
        type="text"
        placeholder="Filtrar por área (Computación, Inglés, Ed. Física...)"
        class="flex-1 min-w-[220px] px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
      />
    </div>

    <!-- Solvency Lock Banner when all family specialist boletas are blocked -->
    <ui-solvency-lock-banner
      v-if="hasBlockedBoletas && unlockedBoletasCount === 0"
      :student-name="firstBlockedStudentName"
      :solvency="firstBlockedSolvency"
      :role="authStore.userRole || 'parent'"
      module-label="Boletas de Especialistas"
      class="print:hidden"
    />

    <!-- List -->
    <div v-else class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden print:hidden">
      <div v-if="loading" class="p-10 text-center text-xs text-slate-500">Cargando boletas de especialistas...</div>
      <div v-else-if="boletas.length === 0" class="p-12 text-center">
        <ui-icon name="boletas" size="xl" class="text-slate-400 mx-auto mb-2" />
        <h3 class="text-sm font-bold text-slate-900 dark:text-white">No hay boletas de especialistas registradas</h3>
        <p class="text-xs text-slate-500 mt-1">Aplica para Educación Inicial y Primaria (1er a 6to Grado).</p>
      </div>
      <div v-else class="divide-y divide-slate-200/70 dark:divide-slate-800">
        <div v-for="b in boletas" :key="b.id" class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-sm font-bold text-slate-900 dark:text-white">{{ b.specialist_area }}</span>
              <span class="px-2 py-0.5 rounded text-[10px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                {{ b.moment }}° Momento
              </span>
              <span class="px-2 py-0.5 rounded text-[10px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400">
                {{ b.class_name || b.grade_name || 'Primaria / Inicial' }}
              </span>
              <span v-if="b.solvency_blocked" class="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                Restringida por Solvencia
              </span>
              <span v-else-if="b.final_literal" class="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                Literal {{ b.final_literal }}
              </span>
              <span class="text-[10px] font-semibold uppercase" :class="b.status === 'publicada' ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'">
                {{ b.status }}
              </span>
            </div>
            <p class="text-xs text-slate-700 dark:text-slate-300">
              {{ b.student_id ? `${b.student_last_name || ''} ${b.student_first_name || ''} (${b.student_dni || b.student_code || ''})` : 'Boleta grupal de sección' }}
            </p>
            <p v-if="b.observations" class="text-xs text-slate-500 dark:text-slate-400">{{ b.observations }}</p>
            <div class="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
              <span v-if="b.attachment_file_name" class="inline-flex items-center gap-1">
                <ui-icon name="paperclip" size="xs" />
                <span>{{ b.attachment_file_name }}</span>
              </span>
              <span v-if="parseCompetencies(b.competencies_snapshot).length">
                {{ parseCompetencies(b.competencies_snapshot).length }} competencias C1–C10 incluidas
              </span>
            </div>
          </div>

          <div class="flex items-center gap-1.5 flex-shrink-0">
            <NuxtLink
              v-if="b.solvency_blocked && authStore.userRole === 'parent'"
              to="/finance"
              class="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-brand-primary text-white"
            >
              Regularizar Pago
            </NuxtLink>
            <button
              v-if="!b.solvency_blocked && b.attachment_id"
              type="button"
              @click="downloadAttachment(b.attachment_id)"
              class="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
            >
              <ui-icon name="download" size="xs" />
              <span>Archivo</span>
            </button>
            <button
              v-if="!b.solvency_blocked && parseCompetencies(b.competencies_snapshot).length > 0"
              type="button"
              @click="openPrintPreview(b)"
              class="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
            >
              <ui-icon name="print" size="xs" />
              <span>PDF</span>
            </button>
            <button
              v-if="canManage && b.status !== 'publicada'"
              type="button"
              @click="publishBoleta(b)"
              class="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-brand-primary text-white cursor-pointer"
            >
              Publicar
            </button>
            <button
              v-if="canManage"
              type="button"
              @click="removeBoleta(b)"
              class="p-1.5 text-slate-500 hover:text-rose-600 rounded cursor-pointer"
              title="Eliminar"
            >
              <ui-icon name="trash" size="sm" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal: Create Hybrid Specialist Boleta -->
    <Teleport to="body">
      <div v-if="showModal" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto" @click.self="showModal = false">
        <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
          <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 class="text-base font-bold text-slate-900 dark:text-white">Boleta de Especialista (Inicial / Primaria)</h2>
            <button type="button" @click="showModal = false" class="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
              <ui-icon name="close" size="sm" />
            </button>
          </div>

          <form @submit.prevent="saveBoleta" class="p-6 space-y-4 overflow-y-auto">
            <!-- Mode Switch -->
            <div class="grid grid-cols-2 gap-2">
              <button
                type="button"
                @click="form.action = 'file_upload'"
                :class="form.action === 'file_upload' ? 'bg-brand-primary text-white border-brand-primary' : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'"
                class="py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer"
              >
                Subir Archivo (PDF / Word / Img)
              </button>
              <button
                type="button"
                @click="form.action = 'generate_from_gradebook'"
                :class="form.action === 'generate_from_gradebook' ? 'bg-brand-primary text-white border-brand-primary' : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'"
                class="py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer"
              >
                Generar desde Competencias C1–C10
              </button>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Área Especialista *</label>
                <input v-model="form.specialist_area" required type="text" placeholder="Ej: Computación-Informática, Inglés, Ed. Física" class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Momento *</label>
                <select v-model.number="form.moment" class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100">
                  <option :value="1">1er Momento</option>
                  <option :value="2">2do Momento</option>
                  <option :value="3">3er Momento</option>
                </select>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Sección / Cátedra (Inicial – 6to Grado)</label>
                <select v-model="form.class_subject_id" class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100">
                  <option value="">Selecciona sección...</option>
                  <option v-for="cs in qualitativeClassSubjects" :key="cs.id" :value="cs.id">
                    {{ cs.subject_name }} — {{ cs.class_name }}
                  </option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Estudiante {{ form.action === 'generate_from_gradebook' ? '*' : '(Opcional si es grupal)' }}</label>
                <select v-model="form.student_id" :required="form.action === 'generate_from_gradebook'" class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100">
                  <option value="">Toda la sección / Seleccionar...</option>
                  <option v-for="s in students" :key="s.id" :value="s.id">{{ s.last_name }} {{ s.first_name }}</option>
                </select>
              </div>
            </div>

            <!-- File Upload Input (available in both modes for hybrid!) -->
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Archivo de Boleta Especialista (PDF, DOCX, PNG/JPG · máx. 5 MB)
              </label>
              <input type="file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp" @change="onFileSelected" class="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-slate-300 dark:file:border-slate-700 file:text-xs file:font-semibold file:bg-white dark:file:bg-slate-800 file:text-slate-700 dark:file:text-slate-200" />
              <p v-if="selectedFileName" class="text-[11px] text-slate-500 mt-1">Archivo listo: {{ selectedFileName }}</p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Literal MPPE (A–E)</label>
                <select v-model="form.final_literal" class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100">
                  <option value="">Automático desde C1–C10</option>
                  <option value="A">A — Superó las expectativas</option>
                  <option value="B">B — Alcanzó todas las competencias</option>
                  <option value="C">C — Alcanzó la mayoría</option>
                  <option value="D">D — Alcanzó algunas</option>
                  <option value="E">E — Requiere nivelación</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Estado</label>
                <select v-model="form.status" class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100">
                  <option value="borrador">Borrador</option>
                  <option value="publicada">Publicada (visible a representantes)</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Observación Pedagógica del Especialista</label>
              <textarea v-model="form.observations" rows="2" placeholder="Apreciación descriptiva del desempeño del estudiante..." class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 resize-none"></textarea>
            </div>

            <div class="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button type="button" @click="showModal = false" class="px-4 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 cursor-pointer">Cancelar</button>
              <button type="submit" :disabled="saving" class="px-4 py-2 text-xs font-semibold bg-brand-primary text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer">
                <ui-icon name="check" size="xs" />
                <span>{{ saving ? 'Procesando...' : 'Guardar Boleta' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- Print Preview Modal for Generated Specialist Boleta -->
    <Teleport to="body">
      <div v-if="printTarget" class="fixed inset-0 z-[120] bg-slate-950/80 overflow-y-auto p-4 print:p-0 print:bg-white">
        <div class="max-w-3xl mx-auto bg-white text-slate-900 rounded-2xl shadow-2xl overflow-hidden print:shadow-none">
          <div class="px-5 py-3 bg-slate-100 border-b border-slate-200 flex items-center justify-between print:hidden">
            <span class="text-sm font-bold text-slate-800">Boleta de Especialista — Vista Previa</span>
            <div class="flex items-center gap-2">
              <button type="button" @click="triggerPrint" class="px-4 py-1.5 bg-brand-primary text-white text-xs font-semibold rounded-lg cursor-pointer">Imprimir / PDF</button>
              <button type="button" @click="printTarget = null" class="px-3 py-1.5 text-slate-700 text-xs font-semibold cursor-pointer">Cerrar</button>
            </div>
          </div>
          <div id="specialist-boleta-sheet" class="p-8 text-xs space-y-4">
            <div class="flex items-center justify-between border-b-2 border-slate-900 pb-3">
              <div class="flex items-center gap-3">
                <img src="/logocolegio.png" alt="U.E. Santa Luisa" class="w-14 h-14 object-contain" />
                <div>
                  <p class="text-[10px]">República Bolivariana de Venezuela · Ministerio del Poder Popular para la Educación</p>
                  <h2 class="text-base font-bold">Unidad Educativa Santa Luisa</h2>
                  <p class="text-[10px]">DEA: S0098D0101 / RIF: J-31562801-5 · Caracas - Distrito Capital</p>
                </div>
              </div>
              <div class="text-right">
                <p class="font-bold uppercase">Informe Especialista</p>
                <p>{{ printTarget.moment }}° Momento</p>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2 border border-slate-400 p-3 rounded">
              <div><strong>Área:</strong> {{ printTarget.specialist_area }}</div>
              <div><strong>Grado / Sección:</strong> {{ printTarget.class_name || printTarget.grade_name }}</div>
              <div><strong>Estudiante:</strong> {{ printTarget.student_last_name }} {{ printTarget.student_first_name }}</div>
              <div><strong>Literal de Cierre:</strong> {{ printTarget.final_literal || '—' }}</div>
            </div>

            <div class="w-full overflow-x-auto">
              <table class="w-full border-collapse border border-slate-600 text-[11px]">
                <thead>
                  <tr class="bg-slate-100 font-bold">
                    <th class="border border-slate-600 p-2 w-12 text-center">Cód</th>
                    <th class="border border-slate-600 p-2 text-left">Indicador / Competencia Evaluada</th>
                    <th class="border border-slate-600 p-2 w-24 text-center">Valoración</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(c, idx) in parseCompetencies(printTarget.competencies_snapshot)" :key="idx">
                    <td class="border border-slate-600 p-1.5 text-center font-bold">{{ c.code }}</td>
                    <td class="border border-slate-600 p-1.5">{{ c.competency }}</td>
                    <td class="border border-slate-600 p-1.5 text-center font-bold">{{ c.value }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div v-if="printTarget.observations" class="border border-slate-400 p-3 rounded">
              <p class="font-bold mb-1">Observación Pedagógica:</p>
              <p>{{ printTarget.observations }}</p>
            </div>
          </div>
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

const canManage = computed(() => ['admin', 'coordinator', 'control_estudio', 'teacher'].includes(authStore.userRole || ''))
const boletas = ref<any[]>([])
const hasBlockedBoletas = computed(() => boletas.value.some(b => b.solvency_blocked === true))
const unlockedBoletasCount = computed(() => boletas.value.filter(b => !b.solvency_blocked).length)
const firstBlockedBoleta = computed(() => boletas.value.find(b => b.solvency_blocked === true) || null)
const firstBlockedStudentName = computed(() => {
  const b = firstBlockedBoleta.value
  return b ? `${b.student_last_name || ''} ${b.student_first_name || ''}`.trim() : ''
})
const firstBlockedSolvency = computed(() => firstBlockedBoleta.value?.solvency || null)
const classSubjects = ref<any[]>([])
const students = ref<any[]>([])
const loading = ref(true)
const saving = ref(false)
const showModal = ref(false)
const printTarget = ref<any>(null)
const filterMoment = ref('')
const filterArea = ref('')

const selectedFileBase64 = ref('')
const selectedFileName = ref('')
const selectedFileMime = ref('')

const form = ref({
  action: 'file_upload',
  specialist_area: '',
  moment: 1,
  class_subject_id: '',
  student_id: '',
  final_literal: '',
  observations: '',
  status: 'publicada'
})

const qualitativeClassSubjects = computed(() =>
  classSubjects.value.filter(cs => cs.grading_mode === 'qualitative' || cs.education_level !== 'media_general')
)

const parseCompetencies = (val: any) => {
  if (!val) return []
  if (Array.isArray(val)) return val
  try { return JSON.parse(val) } catch { return [] }
}

const onFileSelected = (e: Event) => {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  if (file.size > 5 * 1024 * 1024) {
    toast.error('El archivo supera el límite de 5 MB.')
    return
  }
  selectedFileName.value = file.name
  selectedFileMime.value = file.type || 'application/pdf'
  const reader = new FileReader()
  reader.onload = () => { selectedFileBase64.value = String(reader.result || '') }
  reader.readAsDataURL(file)
}

const fetchBoletas = async () => {
  loading.value = true
  try {
    const params = new URLSearchParams()
    if (filterMoment.value) params.set('moment', filterMoment.value)
    if (filterArea.value.trim()) params.set('specialist_area', filterArea.value.trim())
    const qs = params.toString() ? `?${params.toString()}` : ''
    const res: any = await api.get(`specialist-report-cards${qs}`)
    boletas.value = res?.data || res || []
  } finally {
    loading.value = false
  }
}

const openModal = () => {
  selectedFileBase64.value = ''
  selectedFileName.value = ''
  selectedFileMime.value = ''
  form.value = {
    action: 'file_upload',
    specialist_area: qualitativeClassSubjects.value[0]?.subject_name || '',
    moment: 1,
    class_subject_id: qualitativeClassSubjects.value[0]?.id || '',
    student_id: '',
    final_literal: '',
    observations: '',
    status: 'publicada'
  }
  showModal.value = true
}

const saveBoleta = async () => {
  saving.value = true
  try {
    let attachmentId = null
    if (selectedFileBase64.value) {
      const att: any = await api.post('academic-attachments', {
        entity_type: 'specialist_boleta',
        file_name: selectedFileName.value,
        mime_type: selectedFileMime.value,
        content_base64: selectedFileBase64.value
      })
      attachmentId = att?.id || null
    }
    await api.post('specialist-report-cards', {
      action: form.value.action,
      specialist_area: form.value.specialist_area,
      moment: form.value.moment,
      class_subject_id: form.value.class_subject_id ? Number(form.value.class_subject_id) : null,
      student_id: form.value.student_id ? Number(form.value.student_id) : null,
      attachment_id: attachmentId,
      final_literal: form.value.final_literal || null,
      observations: form.value.observations,
      status: form.value.status
    })
    toast.success('Boleta de especialista guardada correctamente.')
    showModal.value = false
    await fetchBoletas()
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'Error al guardar la boleta.')
  } finally {
    saving.value = false
  }
}

const publishBoleta = async (b: any) => {
  await api.patch(`specialist-report-cards/${b.id}`, { status: 'publicada' })
  toast.success('Boleta publicada.')
  await fetchBoletas()
}

const removeBoleta = async (b: any) => {
  await api.remove(`specialist-report-cards/${b.id}`)
  toast.warning('Boleta eliminada.')
  await fetchBoletas()
}

const downloadAttachment = (attachmentId: number) => {
  const token = authStore.token || ''
  window.open(`/api/academic-attachments/${attachmentId}/download?token=${encodeURIComponent(token)}`, '_blank')
}

const openPrintPreview = (b: any) => { printTarget.value = b }
const triggerPrint = () => window.print()

onMounted(async () => {
  await fetchBoletas()
  if (canManage.value) {
    const [csRes, stRes]: any = await Promise.all([
      api.get('class-subjects').catch(() => ({ data: [] })),
      api.get('students').catch(() => ({ data: [] }))
    ])
    classSubjects.value = csRes?.data || csRes || []
    students.value = stRes?.data || stRes || []
  }
})
</script>

<style>
@media print {
  body * { visibility: hidden; }
  #specialist-boleta-sheet, #specialist-boleta-sheet * { visibility: visible; }
  #specialist-boleta-sheet { position: absolute; left: 0; top: 0; width: 100%; }
}
</style>
