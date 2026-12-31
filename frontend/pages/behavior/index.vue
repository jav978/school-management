<template>
  <div class="space-y-6">
    <ui-page-header
      :title="t('behaviorTitle')"
      :subtitle="t('behaviorSubtitle')"
    >
      <template #actions>
        <ui-help-video-button module-key="incidents" />
        <button v-if="canManage" type="button" class="btn-primary" @click="openModal()">
          <ui-icon name="plus" size="sm" />
          <span>{{ t('registerIncidentBtn') }}</span>
        </button>
      </template>
    </ui-page-header>

    <!-- Filters -->
    <div class="surface-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
      <ui-select v-model="filterSeverity" placeholder="Todas las severidades" :options="severityOptions" />
      <ui-select v-model="filterStatus" placeholder="Todos los estados" :options="statusOptions" />
      <ui-select v-model="filterType" placeholder="Todos los tipos" :options="typeOptions" />
    </div>

    <!-- Incidents Table -->
    <div class="surface-card overflow-hidden">
      <div v-if="loading" class="p-8 text-center text-sm text-slate-500">Cargando registros de convivencia...</div>

      <ui-empty-state
        v-else-if="incidents.length === 0"
        icon="behavior"
        title="Sin incidencias registradas"
        message="Los registros de conducta, citaciones y reconocimientos estudiantiles aparecerán aquí."
      />

      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead>
            <tr class="text-xs text-slate-500 dark:text-slate-400">
              <th class="py-3 px-4 font-medium">Fecha</th>
              <th class="py-3 px-4 font-medium">Estudiante</th>
              <th class="py-3 px-4 font-medium">Detalle</th>
              <th class="py-3 px-4 font-medium">Severidad</th>
              <th class="py-3 px-4 font-medium">Estado</th>
              <th v-if="canManage" class="py-3 px-4 font-medium text-right">Acciones</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 dark:divide-slate-800">
            <tr v-for="inc in incidents" :key="inc.id">
              <td class="py-3 px-4 tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                {{ formatDate(inc.incident_date) }}
              </td>
              <td class="py-3 px-4">
                <template v-if="inc.scope === 'classroom'">
                  <p class="font-medium text-slate-900 dark:text-slate-100">Incidencia de Aula</p>
                  <p class="text-xs text-slate-500">{{ inc.class_name || 'Sección general' }}</p>
                </template>
                <template v-else>
                  <p class="font-medium text-slate-900 dark:text-slate-100">
                    {{ inc.student_first_name }} {{ inc.student_last_name }}
                  </p>
                  <p class="text-xs text-slate-500 font-mono">{{ inc.student_code }}</p>
                </template>
              </td>
              <td class="py-3 px-4 max-w-md">
                <p class="font-medium text-slate-900 dark:text-slate-100">{{ inc.title }}</p>
                <p class="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">{{ inc.description }}</p>
              </td>
              <td class="py-3 px-4">
                <span class="px-2 py-0.5 rounded-md text-xs font-medium" :class="severityClass(inc.severity)">
                  {{ severityLabel(inc.severity) }}
                </span>
              </td>
              <td class="py-3 px-4">
                <span class="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {{ statusLabel(inc.status) }}
                </span>
              </td>
              <td v-if="canManage" class="py-3 px-4 text-right whitespace-nowrap space-x-2">
                <button
                  v-if="inc.status !== 'resuelta'"
                  type="button"
                  class="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  @click="markResolved(inc)"
                >
                  Resolver
                </button>
                <button type="button" class="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer" @click="deleteTarget = inc">
                  Eliminar
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modal: New Incident -->
    <ui-modal :show="showModal" title="Registrar incidencia de estudiante o de aula" size="lg" @close="showModal = false">
      <form id="incident-form" @submit.prevent="submitIncident" class="space-y-4">
        <div class="grid grid-cols-2 gap-2">
          <button
            type="button"
            @click="form.values.scope = 'student'"
            :class="form.values.scope === 'student' ? 'bg-brand-primary text-white border-brand-primary' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'"
            class="py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer"
          >
            Incidencia Individual (Estudiante)
          </button>
          <button
            type="button"
            @click="form.values.scope = 'classroom'; form.values.incident_type = 'aula'"
            :class="form.values.scope === 'classroom' ? 'bg-brand-primary text-white border-brand-primary' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'"
            class="py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer"
          >
            Incidencia en el Aula / Sección
          </button>
        </div>

        <ui-select
          v-if="form.values.scope === 'student'"
          v-model="form.values.student_id"
          label="Estudiante"
          placeholder="Selecciona un estudiante"
          :options="studentOptions"
          required
          :error="form.errors.student_id"
        />
        <ui-select
          v-else
          v-model="form.values.class_id"
          label="Sección / Aula"
          placeholder="Selecciona la sección o aula"
          :options="classOptions"
        />

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <ui-form-input v-model="form.values.incident_date" type="date" label="Fecha" required :error="form.errors.incident_date" />
          <ui-select v-model="form.values.incident_type" label="Tipo" :options="typeOptions" required />
          <ui-select v-model="form.values.severity" label="Severidad" :options="severityOptions" required />
        </div>

        <ui-form-input v-model="form.values.title" label="Asunto" placeholder="Ej. Reconocimiento por apoyo en aula / Citación de representante" required :error="form.errors.title" />
        <ui-form-textarea v-model="form.values.description" label="Descripción detallada" placeholder="Describe los hechos de forma objetiva..." :rows="3" required :error="form.errors.description" />
        <ui-form-textarea v-model="form.values.action_taken" label="Acuerdo o medida pedagógica aplicada" placeholder="Opcional: orientaciones, compromisos o citación..." :rows="2" />

        <label class="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
          <input v-model="form.values.parent_notified" type="checkbox" class="rounded border-slate-300" />
          <span>Notificado al representante legal</span>
        </label>

        <p v-if="form.formError.value" role="alert" class="text-xs text-rose-600">{{ form.formError.value }}</p>
      </form>

      <template #footer>
        <button type="button" class="btn-secondary" @click="showModal = false">Cancelar</button>
        <button type="submit" form="incident-form" class="btn-primary" :disabled="form.isSubmitting.value">
          {{ form.isSubmitting.value ? 'Guardando...' : 'Guardar registro' }}
        </button>
      </template>
    </ui-modal>

    <ui-confirm-dialog
      :show="Boolean(deleteTarget)"
      title="Eliminar registro"
      :message="`¿Deseas eliminar el registro '${deleteTarget?.title || ''}'?`"
      confirm-text="Eliminar"
      confirm-class="btn-danger"
      @cancel="deleteTarget = null"
      @confirm="confirmDelete"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { z } from 'zod'
import { useApi } from '~/composables/useApi'
import { useAuthStore } from '~/stores/auth'
import { useToast } from '~/composables/useToast'
import { useZodForm } from '~/composables/useZodForm'

import { useLanguage } from '~/composables/useLanguage'

const { t } = useLanguage()
const api = useApi()
const authStore = useAuthStore()
const toast = useToast()

const incidents = ref<any[]>([])
const students = ref<any[]>([])
const classOptions = ref<Array<{ value: string; label: string }>>([])
const loading = ref(true)
const showModal = ref(false)
const deleteTarget = ref<any>(null)

const filterSeverity = ref('')
const filterStatus = ref('')
const filterType = ref('')

const canManage = computed(() => ['admin', 'coordinator', 'control_estudio', 'teacher'].includes(authStore.userRole || ''))

const typeOptions = [
  { value: 'conducta', label: 'Conducta' },
  { value: 'aula', label: 'Incidencia en Aula / Infraestructura' },
  { value: 'uniforme', label: 'Uniforme y presentación' },
  { value: 'retraso_reiterado', label: 'Retraso reiterado' },
  { value: 'citacion', label: 'Citación a representante' },
  { value: 'reconocimiento', label: 'Reconocimiento positivo' }
]

const severityOptions = [
  { value: 'positiva', label: 'Positiva' },
  { value: 'leve', label: 'Leve' },
  { value: 'moderada', label: 'Moderada' },
  { value: 'grave', label: 'Grave' }
]

const statusOptions = [
  { value: 'abierta', label: 'Abierta' },
  { value: 'en_seguimiento', label: 'En seguimiento' },
  { value: 'resuelta', label: 'Resuelta' },
  { value: 'archivada', label: 'Archivada' }
]

const studentOptions = computed(() =>
  students.value.map(s => ({
    value: String(s.id),
    label: `${s.first_name} ${s.last_name} (${s.student_id || s.id})`
  }))
)

const schema = z.object({
  scope: z.enum(['student', 'classroom']).default('student'),
  student_id: z.any().optional(),
  class_id: z.any().optional(),
  incident_date: z.string().min(4, 'Fecha obligatoria'),
  incident_type: z.enum(['conducta', 'uniforme', 'retraso_reiterado', 'reconocimiento', 'citacion', 'aula']).default('conducta'),
  severity: z.enum(['positiva', 'leve', 'moderada', 'grave']).default('leve'),
  title: z.string().trim().min(3, 'Mínimo 3 caracteres'),
  description: z.string().trim().min(5, 'Describe el hecho con al menos 5 caracteres'),
  action_taken: z.string().optional().default(''),
  parent_notified: z.boolean().default(false)
}).refine((d) => d.scope === 'classroom' || Boolean(Number(d.student_id)), {
  message: 'Debes seleccionar un estudiante',
  path: ['student_id']
})

const form = useZodForm(schema, {
  scope: 'student',
  student_id: '' as any,
  class_id: '' as any,
  incident_date: new Date().toISOString().slice(0, 10),
  incident_type: 'conducta',
  severity: 'leve',
  title: '',
  description: '',
  action_taken: '',
  parent_notified: false
})

const severityLabel = (s: string) => severityOptions.find(o => o.value === s)?.label || s
const statusLabel = (s: string) => statusOptions.find(o => o.value === s)?.label || s

const severityClass = (s: string) => {
  if (s === 'positiva') return 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
  if (s === 'grave') return 'bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300'
  if (s === 'moderada') return 'bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300'
  return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
}

const formatDate = (iso?: string) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' })
}

const fetchIncidents = async () => {
  loading.value = true
  try {
    const query: Record<string, any> = { $limit: 50 }
    if (filterSeverity.value) query.severity = filterSeverity.value
    if (filterStatus.value) query.status = filterStatus.value
    if (filterType.value) query.incident_type = filterType.value

    const res: any = await api.service('disciplinary-incidents').find(query)
    incidents.value = Array.isArray(res) ? res : (res?.data || [])
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error cargando incidencias')
  } finally {
    loading.value = false
  }
}

const fetchStudents = async () => {
  if (!canManage.value) return
  try {
    const [stRes, csRes]: any = await Promise.all([
      api.service('students').find({ $limit: 100 }).catch(() => ({ data: [] })),
      api.get('class-subjects').catch(() => ({ data: [] }))
    ])
    students.value = Array.isArray(stRes) ? stRes : (stRes?.data || [])
    const csList = Array.isArray(csRes) ? csRes : (csRes?.data || [])
    const seen = new Set<string>()
    classOptions.value = csList
      .filter((c: any) => {
        const key = String(c.class_id || '')
        if (!key || seen.has(key)) return false
        seen.add(key)
        return true
      })
      .map((c: any) => ({ value: String(c.class_id), label: c.class_name || `${c.grade_name || ''} ${c.section || ''}`.trim() }))
  } catch (_) {}
}

const openModal = () => {
  form.reset()
  showModal.value = true
}

const submitIncident = () => {
  form.handleSubmit(async (payload: any) => {
    const body: any = { ...payload }
    if (body.scope === 'classroom') {
      body.student_id = null
      body.class_id = body.class_id ? Number(body.class_id) : null
    } else {
      body.student_id = Number(body.student_id)
      body.class_id = null
    }
    await api.service('disciplinary-incidents').create(body)
    toast.success('Registro guardado correctamente')
    showModal.value = false
    await fetchIncidents()
  })
}

const markResolved = async (inc: any) => {
  await api.service('disciplinary-incidents').patch(inc.id, { status: 'resuelta' })
  toast.success('Incidencia marcada como resuelta')
  await fetchIncidents()
}

const confirmDelete = async () => {
  if (!deleteTarget.value) return
  await api.service('disciplinary-incidents').remove(deleteTarget.value.id)
  toast.success('Registro eliminado')
  deleteTarget.value = null
  await fetchIncidents()
}

watch([filterSeverity, filterStatus, filterType], fetchIncidents)

onMounted(() => {
  fetchIncidents()
  fetchStudents()
})
</script>
