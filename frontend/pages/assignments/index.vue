<template>
  <div class="space-y-6">
    <ui-page-header
      title="Tareas y entregas"
      subtitle="Asigna actividades ponderadas por materia, revisa entregas y califica en escala 1–20 o C / P / I"
    >
      <template #actions>
        <button v-if="canManage" type="button" class="btn-primary" @click="openCreateModal">
          <ui-icon name="plus" size="sm" />
          <span>Nueva tarea</span>
        </button>
      </template>
    </ui-page-header>

    <!-- Filters -->
    <div class="surface-card p-4 flex flex-col sm:flex-row gap-3">
      <div class="flex-1">
        <ui-form-input v-model="search" label="Buscar actividad" placeholder="Título, materia o sección" />
      </div>
      <div class="w-full sm:w-52">
        <ui-select
          v-model="filterType"
          label="Tipo"
          placeholder="Todos los tipos"
          :options="typeOptions"
        />
      </div>
    </div>

    <!-- Assignments Table -->
    <div class="surface-card overflow-hidden">
      <div v-if="loading" class="p-8 text-center text-sm text-slate-500">Cargando tareas...</div>

      <ui-empty-state
        v-else-if="filteredAssignments.length === 0"
        icon="assignments"
        title="No hay tareas registradas"
        message="Crea la primera actividad evaluativa vinculada a tus materias asignadas."
      />

      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead>
            <tr class="text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <th class="py-3 px-4 font-medium">Actividad y materia</th>
              <th class="py-3 px-4 font-medium">Tipo y escala</th>
              <th class="py-3 px-4 font-medium">Fecha límite</th>
              <th class="py-3 px-4 font-medium text-right">Ponderación</th>
              <th class="py-3 px-4 font-medium text-right">Entregas</th>
              <th class="py-3 px-4 font-medium text-right">Acciones</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 dark:divide-slate-800">
            <tr v-for="a in filteredAssignments" :key="a.id">
              <td class="py-3 px-4">
                <p class="font-medium text-slate-900 dark:text-slate-100">{{ a.title }}</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  {{ a.subject_name || 'General' }}
                  <span v-if="a.class_name">· {{ a.class_name }}</span>
                </p>
              </td>
              <td class="py-3 px-4">
                <div class="flex flex-wrap gap-1.5">
                  <span class="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {{ typeLabel(a.assignment_type) }}
                  </span>
                  <span class="px-2 py-0.5 rounded-md text-xs font-medium bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-300">
                    {{ a.grading_mode === 'qualitative' ? 'C / P / I' : '1–20' }}
                  </span>
                </div>
              </td>
              <td class="py-3 px-4 tabular-nums text-slate-600 dark:text-slate-300">
                {{ formatDate(a.due_date) }}
              </td>
              <td class="py-3 px-4 text-right tabular-nums font-medium">
                <span v-if="a.grading_mode === 'qualitative'">Cualitativa</span>
                <span v-else>{{ a.total_marks }} pts ({{ a.weight_percent }}%)</span>
              </td>
              <td class="py-3 px-4 text-right tabular-nums text-slate-600 dark:text-slate-300">
                {{ a.submissions_count || 0 }} ({{ a.graded_count || 0 }} calificadas)
              </td>
              <td class="py-3 px-4 text-right space-x-2">
                <button type="button" class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline cursor-pointer" @click="openSubmissions(a)">
                  Ver entregas
                </button>
                <button v-if="canManage" type="button" class="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer" @click="deleteTarget = a">
                  Eliminar
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modal: Create Assignment -->
    <ui-modal :show="showCreateModal" title="Nueva tarea o actividad" size="lg" @close="showCreateModal = false">
      <form id="assignment-form" @submit.prevent="submitAssignment" class="space-y-4">
        <div class="space-y-1.5">
          <label for="assignment-cs" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
            Materia y sección asignada
          </label>
          <select id="assignment-cs" v-model.number="selectedClassSubjectId" class="input-field min-h-[42px]" required>
            <option :value="null" disabled>Selecciona una materia asignada</option>
            <option v-for="cs in classSubjects" :key="cs.id" :value="cs.id">
              {{ cs.subject_name }} · {{ cs.class_name }} ({{ cs.grading_mode === 'qualitative' ? 'Primaria · C/P/I' : 'Media · 1–20' }})
            </option>
          </select>
        </div>

        <ui-form-input v-model="form.values.title" label="Título de la actividad" placeholder="Ej. Guía de ejercicios o taller de lectura" required :error="form.errors.title" />

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ui-select v-model="form.values.assignment_type" label="Tipo de actividad" :options="typeOptions" required />
          <ui-form-input v-model="form.values.due_date" type="date" label="Fecha límite de entrega" required :error="form.errors.due_date" />
        </div>

        <div v-if="selectedCsMode === 'qualitative'" class="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
          Esta sección pertenece a <strong>Educación Primaria / Inicial</strong>: las entregas se calificarán en escala cualitativa (<strong>C · Consolidado</strong>, <strong>P · En Proceso</strong>, <strong>I · Iniciado</strong>) con observación pedagógica.
        </div>

        <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ui-form-input v-model="form.values.total_marks" type="number" min="1" max="20" label="Escala máxima (1–20)" required :error="form.errors.total_marks" />
          <ui-form-input v-model="form.values.weight_percent" type="number" min="0" max="100" label="Ponderación en lapso (%)" required :error="form.errors.weight_percent" />
        </div>

        <ui-form-textarea v-model="form.values.description" label="Instrucciones e indicadores de evaluación" placeholder="Describe objetivos, criterios de evaluación y formato de entrega" :rows="4" />
        <p v-if="form.formError.value" role="alert" class="text-xs text-rose-600">{{ form.formError.value }}</p>
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="showCreateModal = false">Cancelar</button>
        <button type="submit" form="assignment-form" class="btn-primary" :disabled="form.isSubmitting.value">
          {{ form.isSubmitting.value ? 'Guardando...' : 'Publicar tarea' }}
        </button>
      </template>
    </ui-modal>

    <!-- Modal: Submissions Viewer & Dual Grading -->
    <ui-modal :show="Boolean(activeAssignment)" :title="`Entregas — ${activeAssignment?.title || ''}`" size="lg" @close="activeAssignment = null">
      <div v-if="loadingSubs" class="py-6 text-center text-sm text-slate-500">Cargando entregas...</div>
      <ui-empty-state
        v-else-if="submissions.length === 0"
        icon="assignments"
        title="Sin entregas todavía"
        message="Cuando los estudiantes registren sus entregas aparecerán aquí para calificación."
      />
      <div v-else class="divide-y divide-slate-200 dark:divide-slate-800">
        <div v-for="sub in submissions" :key="sub.id" class="py-3.5 space-y-2.5">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p class="font-medium text-slate-900 dark:text-slate-100">
                {{ sub.student_first_name }} {{ sub.student_last_name }}
                <span class="text-xs text-slate-400 font-mono">({{ sub.student_code }})</span>
              </p>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{{ sub.content_text || sub.text_content || 'Sin comentario adjunto' }}</p>
            </div>

            <!-- Qualitative Grading Controls (Primaria / Inicial: C / P / I) -->
            <div v-if="canManage && activeAssignment?.grading_mode === 'qualitative'" class="flex flex-wrap items-center gap-2">
              <div class="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                <button
                  v-for="opt in cpiOptions"
                  :key="opt.code"
                  type="button"
                  @click="sub.qualitative_code = opt.code"
                  class="px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors"
                  :class="sub.qualitative_code === opt.code
                    ? 'bg-blue-900 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'"
                >
                  {{ opt.code }} · {{ opt.short }}
                </button>
              </div>
              <button type="button" class="btn-primary py-1.5 text-xs" @click="gradeSubmission(sub)">Guardar</button>
            </div>

            <!-- Quantitative Grading Controls (Media General: 1-20) -->
            <div v-else-if="canManage" class="flex items-center gap-2">
              <input
                v-model.number="sub.marks_obtained"
                type="number"
                min="0"
                :max="activeAssignment?.total_marks || 20"
                class="input-field w-24 py-1.5 text-sm tabular-nums"
                aria-label="Calificación numérica"
              />
              <button type="button" class="btn-primary py-1.5 text-xs" @click="gradeSubmission(sub)">Calificar</button>
            </div>

            <span v-else class="font-semibold tabular-nums text-xs">
              <template v-if="sub.grading_mode === 'qualitative' && sub.qualitative_code">
                {{ formatQualitative(sub.qualitative_code) }}
              </template>
              <template v-else>
                {{ sub.marks_obtained != null ? `${sub.marks_obtained} / ${activeAssignment?.total_marks}` : 'Pendiente' }}
              </template>
            </span>
          </div>

          <div v-if="canManage && activeAssignment?.grading_mode === 'qualitative'">
            <input
              v-model="sub.pedagogical_observation"
              type="text"
              placeholder="Observación pedagógica breve (opcional)"
              aria-label="Observación pedagógica"
              class="input-field py-1.5 text-xs"
            />
          </div>
        </div>
      </div>
    </ui-modal>

    <ui-confirm-dialog
      :show="Boolean(deleteTarget)"
      title="Eliminar tarea"
      :message="`¿Deseas eliminar la actividad '${deleteTarget?.title || ''}'?`"
      confirm-text="Eliminar"
      confirm-class="btn-danger"
      @cancel="deleteTarget = null"
      @confirm="confirmDelete"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { z } from 'zod'
import { useApi } from '~/composables/useApi'
import { useAuthStore } from '~/stores/auth'
import { useToast } from '~/composables/useToast'
import { useZodForm } from '~/composables/useZodForm'

const api = useApi()
const authStore = useAuthStore()
const toast = useToast()

const assignments = ref<any[]>([])
const classSubjects = ref<any[]>([])
const submissions = ref<any[]>([])
const activeAssignment = ref<any>(null)
const deleteTarget = ref<any>(null)
const selectedClassSubjectId = ref<number | null>(null)
const loading = ref(true)
const loadingSubs = ref(false)
const showCreateModal = ref(false)
const search = ref('')
const filterType = ref('')

const canManage = computed(() => ['admin', 'coordinator', 'control_estudio', 'teacher'].includes(authStore.userRole || ''))

const selectedCsMode = computed(() => {
  const cs = classSubjects.value.find(c => Number(c.id) === Number(selectedClassSubjectId.value))
  return cs?.grading_mode || 'quantitative'
})

const cpiOptions = [
  { code: 'C', short: 'Consolidado' },
  { code: 'P', short: 'En Proceso' },
  { code: 'I', short: 'Iniciado' }
]

const typeOptions = [
  { value: 'homework', label: 'Tarea / Guía' },
  { value: 'project', label: 'Proyecto' },
  { value: 'lab', label: 'Laboratorio' },
  { value: 'research', label: 'Investigación' },
  { value: 'presentation', label: 'Exposición' }
]

const typeLabel = (t: string) => typeOptions.find(o => o.value === t)?.label || t
const formatQualitative = (c?: string) => (c === 'C' ? 'C · Consolidado' : c === 'P' ? 'P · En Proceso' : c === 'I' ? 'I · Iniciado' : 'Pendiente')

const schema = z.object({
  title: z.string().trim().min(3, 'Mínimo 3 caracteres'),
  assignment_type: z.enum(['homework', 'project', 'lab', 'research', 'presentation']).default('homework'),
  due_date: z.string().min(4, 'Fecha de entrega obligatoria'),
  total_marks: z.coerce.number().min(1).max(100).default(20),
  weight_percent: z.coerce.number().min(0).max(100).default(15),
  description: z.string().optional().default('')
})

const form = useZodForm(schema, {
  title: '',
  assignment_type: 'homework',
  due_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  total_marks: 20,
  weight_percent: 15,
  description: ''
})

const filteredAssignments = computed(() => {
  const q = search.value.trim().toLowerCase()
  return assignments.value.filter(a => {
    if (filterType.value && a.assignment_type !== filterType.value) return false
    if (q && !`${a.title} ${a.subject_name || ''} ${a.class_name || ''}`.toLowerCase().includes(q)) return false
    return true
  })
})

const formatDate = (iso?: string) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' })
}

const fetchAssignments = async () => {
  loading.value = true
  try {
    const [assRes, csRes]: any = await Promise.all([
      api.service('assignments').find({ $limit: 100 }),
      api.get('class-subjects').catch(() => ({ data: [] }))
    ])
    assignments.value = Array.isArray(assRes) ? assRes : (assRes?.data || [])
    classSubjects.value = Array.isArray(csRes) ? csRes : (csRes?.data || [])
    if (!selectedClassSubjectId.value && classSubjects.value.length > 0) {
      selectedClassSubjectId.value = classSubjects.value[0].id
    }
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error cargando tareas')
  } finally {
    loading.value = false
  }
}

const openCreateModal = () => {
  form.reset()
  if (!selectedClassSubjectId.value && classSubjects.value.length > 0) {
    selectedClassSubjectId.value = classSubjects.value[0].id
  }
  showCreateModal.value = true
}

const submitAssignment = () => {
  form.handleSubmit(async (payload) => {
    await api.service('assignments').create({
      ...payload,
      class_subject_id: selectedClassSubjectId.value
    })
    toast.success('Tarea publicada correctamente')
    showCreateModal.value = false
    await fetchAssignments()
  })
}

const openSubmissions = async (assignment: any) => {
  activeAssignment.value = assignment
  loadingSubs.value = true
  try {
    const res: any = await api.service('assignment-submissions').find({ assignment_id: assignment.id })
    submissions.value = Array.isArray(res) ? res : (res?.data || [])
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error cargando entregas')
  } finally {
    loadingSubs.value = false
  }
}

const gradeSubmission = async (sub: any) => {
  try {
    if (activeAssignment.value?.grading_mode === 'qualitative') {
      if (!sub.qualitative_code) {
        toast.warning('Selecciona C, P o I antes de guardar')
        return
      }
      await api.service('assignment-submissions').patch(sub.id, {
        grading_mode: 'qualitative',
        qualitative_code: sub.qualitative_code,
        pedagogical_observation: sub.pedagogical_observation || ''
      })
    } else {
      await api.service('assignment-submissions').patch(sub.id, {
        grading_mode: 'quantitative',
        marks_obtained: Number(sub.marks_obtained || 0),
        feedback: sub.feedback || ''
      })
    }
    toast.success('Entrega calificada correctamente')
    await fetchAssignments()
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error al calificar entrega')
  }
}

const confirmDelete = async () => {
  if (!deleteTarget.value) return
  try {
    await api.service('assignments').remove(deleteTarget.value.id)
    toast.success('Tarea eliminada')
    deleteTarget.value = null
    await fetchAssignments()
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudo eliminar la tarea')
  }
}

onMounted(fetchAssignments)
</script>
