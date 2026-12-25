<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 print:hidden">
      <div class="flex items-center gap-2.5">
        <ui-icon name="trophy" size="lg" class="text-slate-700 dark:text-slate-300" />
        <div>
          <h1 class="text-2xl font-bold font-display text-slate-900 dark:text-white tracking-tight">
            Estudiantes Sobresalientes
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Cuadro de honor y distinciones al mérito académico, esfuerzo, convivencia y proyectos por momento.
          </p>
        </div>
      </div>

      <div class="flex items-center gap-2">
        <ui-help-video-button module-key="distinctions" />
        <button
          v-if="distinctions.length > 0"
          type="button"
          @click="triggerPrint"
          class="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon name="print" size="xs" />
          <span>Imprimir Cuadro</span>
        </button>
        <button
          v-if="canManage"
          type="button"
          data-testid="create-distinction-btn"
          @click="openModal()"
          class="px-4 py-2 text-xs font-semibold rounded-lg bg-brand-primary hover:bg-brand-primary/90 text-white inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon name="plus" size="xs" />
          <span>Distinguir Estudiante</span>
        </button>
      </div>
    </div>

    <!-- Filters -->
    <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center gap-3 print:hidden">
      <select v-model="filterMoment" @change="fetchDistinctions" class="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100">
        <option value="">Todos los Momentos</option>
        <option value="1">1er Momento</option>
        <option value="2">2do Momento</option>
        <option value="3">3er Momento</option>
      </select>

      <select v-model="filterCategory" @change="fetchDistinctions" class="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100">
        <option value="">Todas las Categorías</option>
        <option v-for="c in categories" :key="c.value" :value="c.value">{{ c.label }}</option>
      </select>
    </div>

    <!-- List / Honor Roll -->
    <div id="honor-roll-sheet" class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden">
      <div class="hidden print:block p-6 border-b border-slate-300 text-center">
        <p class="text-[10px]">República Bolivariana de Venezuela · Ministerio del Poder Popular para la Educación</p>
        <h2 class="text-base font-bold">Unidad Educativa Santa Luisa — Cuadro de Honor</h2>
        <p class="text-[10px]">DEA: S0098D0101 / RIF: J-31562801-5 · Caracas - Distrito Capital</p>
      </div>

      <div v-if="loading" class="p-10 text-center text-xs text-slate-500">Cargando distinciones...</div>

      <div v-else-if="distinctions.length === 0" class="p-12 text-center">
        <ui-icon name="trophy" size="xl" class="text-slate-400 mx-auto mb-2" />
        <h3 class="text-sm font-bold text-slate-900 dark:text-white">Aún no hay estudiantes distinguidos</h3>
        <p class="text-xs text-slate-500 mt-1">Registra el mérito de tus estudiantes sobresalientes del momento con el botón superior.</p>
      </div>

      <div v-else class="divide-y divide-slate-200/70 dark:divide-slate-800">
        <div v-for="d in distinctions" :key="d.id" class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <ui-icon name="trophy" size="sm" class="text-slate-600 dark:text-slate-300" />
              <span class="text-sm font-bold text-slate-900 dark:text-white">
                {{ d.student_last_name }} {{ d.student_first_name }}
              </span>
              <span class="text-[11px] font-mono text-slate-500">{{ d.student_dni || d.student_code || '' }}</span>
              <span class="px-2 py-0.5 rounded text-[10px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                {{ categoryLabel(d.category) }}
              </span>
              <span class="px-2 py-0.5 rounded text-[10px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400">
                {{ d.moment }}° Momento
              </span>
            </div>
            <p class="text-xs font-semibold text-slate-800 dark:text-slate-200">{{ d.title }}</p>
            <p v-if="d.reason" class="text-xs text-slate-500 dark:text-slate-400">{{ d.reason }}</p>
            <p class="text-[11px] text-slate-400">
              {{ d.class_name || 'Sección' }}<span v-if="d.subject_name"> · {{ d.subject_name }}</span> · Otorgado el {{ formatDate(d.awarded_at) }}
            </p>
          </div>

          <div v-if="canManage" class="flex items-center gap-1 print:hidden flex-shrink-0">
            <button type="button" @click="deleteItem(d)" class="p-1.5 text-slate-500 hover:text-rose-600 rounded cursor-pointer" title="Eliminar distinción">
              <ui-icon name="trash" size="sm" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal: Create Distinction -->
    <Teleport to="body">
      <div v-if="showModal" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs" @click.self="showModal = false">
        <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-lg overflow-hidden">
          <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <ui-icon name="trophy" size="md" class="text-slate-600 dark:text-slate-300" />
              <h2 class="text-base font-bold text-slate-900 dark:text-white">Distinguir Estudiante Sobresaliente</h2>
            </div>
            <button type="button" @click="showModal = false" class="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
              <ui-icon name="close" size="sm" />
            </button>
          </div>

          <form @submit.prevent="saveDistinction" class="p-6 space-y-4">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Estudiante *</label>
              <select v-model="form.student_id" required class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100">
                <option value="">Selecciona un estudiante...</option>
                <option v-for="s in students" :key="s.id" :value="s.id">
                  {{ s.last_name }} {{ s.first_name }} ({{ s.national_id || s.student_id || s.id }})
                </option>
              </select>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Momento *</label>
                <select v-model.number="form.moment" class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100">
                  <option :value="1">1er Momento</option>
                  <option :value="2">2do Momento</option>
                  <option :value="3">3er Momento</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Categoría *</label>
                <select v-model="form.category" class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100">
                  <option v-for="c in categories" :key="c.value" :value="c.value">{{ c.label }}</option>
                </select>
              </div>
            </div>

            <div v-if="classSubjects.length > 0">
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Materia / Cátedra (Opcional)</label>
              <select v-model="form.class_subject_id" class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100">
                <option value="">Distinción general de sección</option>
                <option v-for="cs in classSubjects" :key="cs.id" :value="cs.id">{{ cs.subject_name }} — {{ cs.class_name }}</option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Título del Reconocimiento *</label>
              <input v-model="form.title" required type="text" placeholder="Ej: Mención Honorífica en Computación" class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Motivo / Observación</label>
              <textarea v-model="form.reason" rows="2" placeholder="Describe brevemente el mérito alcanzado..." class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 resize-none"></textarea>
            </div>

            <div class="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button type="button" @click="showModal = false" class="px-4 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 cursor-pointer">Cancelar</button>
              <button type="submit" :disabled="saving" class="px-4 py-2 text-xs font-semibold bg-brand-primary text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer">
                <ui-icon name="check" size="xs" />
                <span>{{ saving ? 'Guardando...' : 'Guardar Distinción' }}</span>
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

const canManage = computed(() => ['admin', 'coordinator', 'control_estudio', 'teacher'].includes(authStore.userRole || ''))
const distinctions = ref<any[]>([])
const students = ref<any[]>([])
const classSubjects = ref<any[]>([])
const loading = ref(true)
const saving = ref(false)
const showModal = ref(false)
const filterMoment = ref('')
const filterCategory = ref('')

const categories = [
  { value: 'excelencia_academica', label: 'Excelencia Académica' },
  { value: 'esfuerzo_superacion', label: 'Esfuerzo y Superación' },
  { value: 'convivencia_valores', label: 'Convivencia y Valores' },
  { value: 'deporte_cultura', label: 'Deporte y Cultura' },
  { value: 'proyecto_destacado', label: 'Proyecto Destacado' }
]

const categoryLabel = (v: string) => categories.find(c => c.value === v)?.label || v

const form = ref({
  student_id: '',
  class_subject_id: '',
  moment: 1,
  category: 'excelencia_academica',
  title: '',
  reason: ''
})

const formatDate = (iso?: string) => {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' })
}

const fetchDistinctions = async () => {
  loading.value = true
  try {
    const params = new URLSearchParams()
    if (filterMoment.value) params.set('moment', filterMoment.value)
    if (filterCategory.value) params.set('category', filterCategory.value)
    const qs = params.toString() ? `?${params.toString()}` : ''
    const res: any = await api.get(`student-distinctions${qs}`)
    distinctions.value = res?.data || res || []
  } finally {
    loading.value = false
  }
}

const openModal = () => {
  form.value = { student_id: '', class_subject_id: '', moment: 1, category: 'excelencia_academica', title: '', reason: '' }
  showModal.value = true
}

const saveDistinction = async () => {
  saving.value = true
  try {
    await api.post('student-distinctions', {
      student_id: Number(form.value.student_id),
      class_subject_id: form.value.class_subject_id ? Number(form.value.class_subject_id) : null,
      moment: form.value.moment,
      category: form.value.category,
      title: form.value.title,
      reason: form.value.reason
    })
    toast.success('Distinción registrada en el Cuadro de Honor.')
    showModal.value = false
    await fetchDistinctions()
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error al guardar la distinción.')
  } finally {
    saving.value = false
  }
}

const deleteItem = async (d: any) => {
  try {
    await api.remove(`student-distinctions/${d.id}`)
    toast.warning('Distinción eliminada.')
    await fetchDistinctions()
  } catch {
    toast.error('No se pudo eliminar.')
  }
}

const triggerPrint = () => window.print()

onMounted(async () => {
  await fetchDistinctions()
  if (canManage.value) {
    const [stRes, csRes]: any = await Promise.all([
      api.get('students').catch(() => ({ data: [] })),
      api.get('class-subjects').catch(() => ({ data: [] }))
    ])
    students.value = stRes?.data || stRes || []
    classSubjects.value = csRes?.data || csRes || []
  }
})
</script>
