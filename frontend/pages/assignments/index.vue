<template>
  <div class="space-y-6">
    <ui-page-header
      title="Tareas y Entregas"
      subtitle="Asigna actividades evaluativas, revisa entregas estudiantiles y registra calificaciones"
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
        <ui-form-input v-model="search" placeholder="Buscar por título o asignatura..." />
      </div>
      <div class="w-full sm:w-52">
        <ui-select
          v-model="filterType"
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
        message="Crea la primera actividad evaluativa para comenzar a recibir entregas."
      />

      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead>
            <tr class="text-xs text-slate-500 dark:text-slate-400">
              <th class="py-3 px-4 font-medium">Actividad</th>
              <th class="py-3 px-4 font-medium">Tipo</th>
              <th class="py-3 px-4 font-medium">Fecha de entrega</th>
              <th class="py-3 px-4 font-medium text-right">Puntaje</th>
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
                <span class="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {{ typeLabel(a.assignment_type) }}
                </span>
              </td>
              <td class="py-3 px-4 tabular-nums text-slate-600 dark:text-slate-300">
                {{ formatDate(a.due_date) }}
              </td>
              <td class="py-3 px-4 text-right tabular-nums font-medium">
                {{ a.total_marks }} pts ({{ a.weight_percent }}%)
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
        <ui-form-input v-model="form.values.title" label="Título de la actividad" placeholder="Ej. Guía de ejercicios de Álgebra" required :error="form.errors.title" />
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ui-select v-model="form.values.assignment_type" label="Tipo de actividad" :options="typeOptions" required />
          <ui-form-input v-model="form.values.due_date" type="date" label="Fecha límite de entrega" required :error="form.errors.due_date" />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ui-form-input v-model="form.values.total_marks" type="number" min="1" max="100" label="Puntaje máximo (1-20 o 1-100)" required :error="form.errors.total_marks" />
          <ui-form-input v-model="form.values.weight_percent" type="number" min="0" max="100" label="Ponderación en lapso (%)" required :error="form.errors.weight_percent" />
        </div>
        <ui-form-textarea v-model="form.values.description" label="Instrucciones y criterios de evaluación" placeholder="Indica objetivos, formato de entrega y recursos recomendados..." :rows="4" />
        <p v-if="form.formError.value" role="alert" class="text-xs text-rose-600">{{ form.formError.value }}</p>
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="showCreateModal = false">Cancelar</button>
        <button type="submit" form="assignment-form" class="btn-primary" :disabled="form.isSubmitting.value">
          {{ form.isSubmitting.value ? 'Guardando...' : 'Publicar tarea' }}
        </button>
      </template>
    </ui-modal>

    <!-- Modal: Submissions Viewer & Grading -->
    <ui-modal :show="Boolean(activeAssignment)" :title="`Entregas — ${activeAssignment?.title || ''}`" size="lg" @close="activeAssignment = null">
      <div v-if="loadingSubs" class="py-6 text-center text-sm text-slate-500">Cargando entregas...</div>
      <ui-empty-state
        v-else-if="submissions.length === 0"
        icon="assignments"
        title="Sin entregas todavía"
        message="Cuando los estudiantes registren sus entregas aparecerán aquí para calificación."
      />
      <div v-else class="divide-y divide-slate-200 dark:divide-slate-800">
        <div v-for="sub in submissions" :key="sub.id" class="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p class="font-medium text-slate-900 dark:text-slate-100">
              {{ sub.student_first_name }} {{ sub.student_last_name }}
              <span class="text-xs text-slate-400 font-mono">({{ sub.student_code }})</span>
            </p>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{{ sub.text_content || 'Sin comentario adjunto' }}</p>
          </div>
          <div v-if="canManage" class="flex items-center gap-2">
            <input
              v-model.number="sub.marks_obtained"
              type="number"
              min="0"
              :max="activeAssignment?.total_marks || 20"
              class="input-field w-24 py-1.5 text-sm tabular-nums"
              aria-label="Calificación"
            />
            <button type="button" class="btn-primary py-1.5 text-xs" @click="gradeSubmission(sub)">Calificar</button>
          </div>
          <span v-else class="font-semibold tabular-nums">
            {{ sub.marks_obtained != null ? `${sub.marks_obtained} / ${activeAssignment?.total_marks}` : 'Pendiente' }}
          </span>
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
const submissions = ref<any[]>([])
const activeAssignment = ref<any>(null)
const deleteTarget = ref<any>(null)
const loading = ref(true)
const loadingSubs = ref(false)
const showCreateModal = ref(false)
const search = ref('')
const filterType = ref('')

const canManage = computed(() => ['admin', 'coordinator', 'control_estudio', 'teacher'].includes(authStore.userRole || ''))

const typeOptions = [
  { value: 'homework', label: 'Tarea / Guía' },
  { value: 'project', label: 'Proyecto' },
  { value: 'lab', label: 'Laboratorio' },
  { value: 'research', label: 'Investigación' },
  { value: 'presentation', label: 'Exposición' }
]

const typeLabel = (t: string) => typeOptions.find(o => o.value === t)?.label || t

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
    if (q && !`${a.title} ${a.subject_name || ''}`.toLowerCase().includes(q)) return false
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
    const res: any = await api.service('assignments').find({ $limit: 100 })
    assignments.value = Array.isArray(res) ? res : (res?.data || [])
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error cargando tareas')
  } finally {
    loading.value = false
  }
}

const openCreateModal = () => {
  form.reset()
  showCreateModal.value = true
}

const submitAssignment = () => {
  form.handleSubmit(async (payload) => {
    await api.service('assignments').create(payload)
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
  } finally {
    loadingSubs.value = false
  }
}

const gradeSubmission = async (sub: any) => {
  await api.service('assignment-submissions').patch(sub.id, { marks_obtained: sub.marks_obtained })
  toast.success('Calificación guardada')
  await fetchAssignments()
}

const confirmDelete = async () => {
  if (!deleteTarget.value) return
  await api.service('assignments').remove(deleteTarget.value.id)
  toast.success('Tarea eliminada')
  deleteTarget.value = null
  await fetchAssignments()
}

onMounted(fetchAssignments)
</script>
