<template>
  <div class="space-y-6">
    <ui-page-header
      title="Años Escolares y Lapsos"
      subtitle="Administra períodos lectivos, activación de lapsos MPPE y promoción de matrícula"
    >
      <template #actions>
        <button type="button" class="btn-secondary" @click="openPromoteModal">
          <ui-icon name="students" size="sm" />
          <span>Promover estudiantes</span>
        </button>
        <button type="button" class="btn-primary" @click="openYearModal()">
          <ui-icon name="plus" size="sm" />
          <span>Nuevo año escolar</span>
        </button>
      </template>
    </ui-page-header>

    <!-- Years List -->
    <div v-if="loading" class="grid grid-cols-1 gap-4">
      <div v-for="i in 2" :key="i" class="surface-card p-5 animate-pulse h-36" />
    </div>

    <ui-empty-state
      v-else-if="years.length === 0"
      icon="academicYears"
      title="No hay años escolares configurados"
      message="Crea el año escolar vigente para organizar lapsos, horarios y boletas."
    />

    <div v-else class="space-y-4">
      <section
        v-for="year in years"
        :key="year.id"
        class="surface-card p-5 space-y-4"
      >
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div class="flex items-center gap-2.5">
              <h2 class="text-lg font-semibold font-display text-slate-900 dark:text-slate-50">
                Año escolar {{ year.name }}
              </h2>
              <span
                v-if="year.is_current"
                class="px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
              >
                Vigente
              </span>
            </div>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              Del {{ formatDate(year.start_date) }} al {{ formatDate(year.end_date) }}
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              v-if="!year.is_current"
              type="button"
              class="btn-secondary text-xs py-1.5"
              @click="activateYear(year)"
            >
              Marcar como vigente
            </button>
            <button type="button" class="btn-secondary text-xs py-1.5" @click="openTermModal(year)">
              <ui-icon name="plus" size="xs" />
              <span>Agregar lapso</span>
            </button>
          </div>
        </div>

        <!-- Terms table -->
        <div v-if="year.terms?.length" class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead>
              <tr class="text-xs text-slate-500 dark:text-slate-400">
                <th class="py-2.5 px-3 font-medium">Lapso / Período</th>
                <th class="py-2.5 px-3 font-medium">Tipo</th>
                <th class="py-2.5 px-3 font-medium">Inicio</th>
                <th class="py-2.5 px-3 font-medium">Cierre</th>
                <th class="py-2.5 px-3 font-medium">Estado</th>
                <th class="py-2.5 px-3 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200 dark:divide-slate-800">
              <tr v-for="term in year.terms" :key="term.id">
                <td class="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">{{ term.name }}</td>
                <td class="py-2.5 px-3 text-slate-600 dark:text-slate-300 capitalize">{{ term.term_type }}</td>
                <td class="py-2.5 px-3 tabular-nums text-slate-600 dark:text-slate-300">{{ formatDate(term.start_date) }}</td>
                <td class="py-2.5 px-3 tabular-nums text-slate-600 dark:text-slate-300">{{ formatDate(term.end_date) }}</td>
                <td class="py-2.5 px-3">
                  <span
                    class="px-2 py-0.5 rounded-md text-xs font-medium"
                    :class="term.is_current
                      ? 'bg-blue-100 dark:bg-blue-500/15 text-blue-900 dark:text-blue-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'"
                  >
                    {{ term.is_current ? 'En curso' : 'Programado' }}
                  </span>
                </td>
                <td class="py-2.5 px-3 text-right">
                  <button
                    v-if="!term.is_current"
                    type="button"
                    class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline cursor-pointer"
                    @click="activateTerm(term)"
                  >
                    Activar lapso
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="text-xs text-slate-500 dark:text-slate-400">
          Aún no hay lapsos registrados para este año escolar.
        </p>
      </section>
    </div>

    <!-- Modal: Create Academic Year -->
    <ui-modal :show="showYearModal" title="Nuevo año escolar" @close="showYearModal = false">
      <form id="year-form" @submit.prevent="submitYear" class="space-y-4">
        <ui-form-input
          v-model="yearForm.values.name"
          label="Nombre del año escolar"
          placeholder="Ej. 2026-2027"
          required
          :error="yearForm.errors.name"
        />
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ui-form-input v-model="yearForm.values.start_date" type="date" label="Fecha de inicio" required :error="yearForm.errors.start_date" />
          <ui-form-input v-model="yearForm.values.end_date" type="date" label="Fecha de cierre" required :error="yearForm.errors.end_date" />
        </div>
        <label class="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
          <input v-model="yearForm.values.is_current" type="checkbox" class="rounded border-slate-300" />
          <span>Establecer como año escolar vigente</span>
        </label>
        <p v-if="yearForm.formError.value" role="alert" class="text-xs text-rose-600">{{ yearForm.formError.value }}</p>
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="showYearModal = false">Cancelar</button>
        <button type="submit" form="year-form" class="btn-primary" :disabled="yearForm.isSubmitting.value">
          {{ yearForm.isSubmitting.value ? 'Guardando...' : 'Guardar año escolar' }}
        </button>
      </template>
    </ui-modal>

    <!-- Modal: Create Term -->
    <ui-modal :show="showTermModal" :title="`Nuevo lapso — ${selectedYear?.name || ''}`" @close="showTermModal = false">
      <form id="term-form" @submit.prevent="submitTerm" class="space-y-4">
        <ui-form-input v-model="termForm.values.name" label="Nombre del lapso" placeholder="Ej. 1er Lapso" required :error="termForm.errors.name" />
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ui-select
            v-model="termForm.values.term_type"
            label="Régimen"
            :options="[
              { value: 'trimester', label: 'Trimestral (Lapso MPPE)' },
              { value: 'semester', label: 'Semestral' },
              { value: 'quarter', label: 'Bimestral' },
              { value: 'annual', label: 'Anual' }
            ]"
          />
          <ui-form-input v-model="termForm.values.order_num" type="number" min="1" max="6" label="Orden" required :error="termForm.errors.order_num" />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ui-form-input v-model="termForm.values.start_date" type="date" label="Inicio" required :error="termForm.errors.start_date" />
          <ui-form-input v-model="termForm.values.end_date" type="date" label="Cierre" required :error="termForm.errors.end_date" />
        </div>
        <label class="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
          <input v-model="termForm.values.is_current" type="checkbox" class="rounded border-slate-300" />
          <span>Activar como lapso en curso</span>
        </label>
        <p v-if="termForm.formError.value" role="alert" class="text-xs text-rose-600">{{ termForm.formError.value }}</p>
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="showTermModal = false">Cancelar</button>
        <button type="submit" form="term-form" class="btn-primary" :disabled="termForm.isSubmitting.value">
          {{ termForm.isSubmitting.value ? 'Guardando...' : 'Guardar lapso' }}
        </button>
      </template>
    </ui-modal>

    <!-- Modal: Promote Students -->
    <ui-modal :show="showPromoteModal" title="Promoción masiva de matrícula" @close="showPromoteModal = false">
      <form id="promote-form" @submit.prevent="submitPromote" class="space-y-4">
        <p class="text-xs text-slate-500 dark:text-slate-400">
          Promueve a todos los estudiantes activos de una sección origen a la sección destino y registra el movimiento en el historial académico.
        </p>
        <ui-select v-model="promoteForm.academic_year_id" label="Año escolar destino" :options="yearOptions" placeholder="Seleccionar año" required />
        <ui-select v-model="promoteForm.from_class_id" label="Sección origen" :options="classOptions" placeholder="Seleccionar sección origen" required />
        <ui-select v-model="promoteForm.to_class_id" label="Sección destino" :options="classOptions" placeholder="Seleccionar sección destino" required />
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="showPromoteModal = false">Cancelar</button>
        <button type="submit" form="promote-form" class="btn-primary" :disabled="promoting">
          {{ promoting ? 'Promoviendo...' : 'Ejecutar promoción' }}
        </button>
      </template>
    </ui-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { z } from 'zod'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'
import { useZodForm } from '~/composables/useZodForm'

const api = useApi()
const toast = useToast()

const years = ref<any[]>([])
const classesList = ref<any[]>([])
const loading = ref(true)
const showYearModal = ref(false)
const showTermModal = ref(false)
const showPromoteModal = ref(false)
const selectedYear = ref<any>(null)
const promoting = ref(false)

const yearSchema = z.object({
  name: z.string().trim().min(4, 'Ingresa un nombre válido (ej. 2026-2027)'),
  start_date: z.string().min(4, 'Fecha de inicio obligatoria'),
  end_date: z.string().min(4, 'Fecha de cierre obligatoria'),
  is_current: z.boolean().default(false)
})

const termSchema = z.object({
  academic_year_id: z.coerce.number().int().positive(),
  name: z.string().trim().min(2, 'El nombre del lapso es obligatorio'),
  term_type: z.enum(['trimester', 'semester', 'quarter', 'annual']).default('trimester'),
  order_num: z.coerce.number().int().min(1).max(6).default(1),
  start_date: z.string().min(4, 'Fecha de inicio obligatoria'),
  end_date: z.string().min(4, 'Fecha de cierre obligatoria'),
  is_current: z.boolean().default(false)
})

const yearForm = useZodForm(yearSchema, { name: '', start_date: '', end_date: '', is_current: false })
const termForm = useZodForm(termSchema, { academic_year_id: 0, name: '', term_type: 'trimester', order_num: 1, start_date: '', end_date: '', is_current: false })

const promoteForm = reactive({ academic_year_id: '', from_class_id: '', to_class_id: '' })

const yearOptions = computed(() => years.value.map(y => ({ value: y.id, label: y.name })))
const classOptions = computed(() => classesList.value.map(c => ({ value: c.id, label: `${c.name}${c.section ? ` (${c.section})` : ''}` })))

const formatDate = (iso?: string) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' })
}

const fetchAll = async () => {
  loading.value = true
  try {
    const [yRes, cRes]: any = await Promise.all([
      api.service('academic-years').find(),
      api.service('classes').find({ $limit: 100 }).catch(() => ({ data: [] }))
    ])
    years.value = Array.isArray(yRes) ? yRes : (yRes?.data || [])
    classesList.value = Array.isArray(cRes) ? cRes : (cRes?.data || [])
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error cargando años escolares')
  } finally {
    loading.value = false
  }
}

const openYearModal = () => {
  yearForm.reset()
  showYearModal.value = true
}

const openTermModal = (year: any) => {
  selectedYear.value = year
  termForm.reset({
    academic_year_id: year.id,
    order_num: (year.terms?.length || 0) + 1
  })
  showTermModal.value = true
}

const openPromoteModal = () => {
  const cur = years.value.find(y => y.is_current) || years.value[0]
  promoteForm.academic_year_id = cur ? String(cur.id) : ''
  promoteForm.from_class_id = ''
  promoteForm.to_class_id = ''
  showPromoteModal.value = true
}

const submitYear = () => {
  yearForm.handleSubmit(async (payload) => {
    await api.service('academic-years').create(payload)
    toast.success('Año escolar registrado correctamente')
    showYearModal.value = false
    await fetchAll()
  })
}

const submitTerm = () => {
  termForm.handleSubmit(async (payload) => {
    await api.service('terms').create(payload)
    toast.success('Lapso agregado correctamente')
    showTermModal.value = false
    await fetchAll()
  })
}

const activateYear = async (year: any) => {
  await api.service('academic-years').patch(year.id, { is_current: true })
  toast.success(`Año escolar ${year.name} establecido como vigente`)
  await fetchAll()
}

const activateTerm = async (term: any) => {
  await api.service('terms').patch(term.id, { is_current: true })
  toast.success(`${term.name} establecido como lapso en curso`)
  await fetchAll()
}

const submitPromote = async () => {
  promoting.value = true
  try {
    const res: any = await api.service('academic-years').create({
      action: 'promote_students',
      academic_year_id: Number(promoteForm.academic_year_id),
      from_class_id: Number(promoteForm.from_class_id),
      to_class_id: Number(promoteForm.to_class_id)
    })
    toast.success(`Se promovieron ${res.promoted_count} estudiante(s) a ${res.target_class}`)
    showPromoteModal.value = false
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudo completar la promoción')
  } finally {
    promoting.value = false
  }
}

onMounted(fetchAll)
</script>
