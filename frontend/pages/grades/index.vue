<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold font-display text-slate-900 dark:text-slate-50 tracking-tight">
          Calificaciones y evaluaciones
        </h1>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Escala dual oficial MPPE: cuantitativa 1–20 ponderada (Media General) y cualitativa C / P / I con literal A–E (Primaria e Inicial)
        </p>
      </div>

      <div class="flex items-center gap-2.5">
        <button
          v-if="canManage"
          type="button"
          data-testid="btn-new-grade"
          @click="openCreateModal"
          class="btn-primary min-h-[40px] text-sm"
        >
          <ui-icon name="plus" size="sm" />
          <span>Nueva calificación</span>
        </button>
      </div>
    </div>

    <!-- Summary KPI Strip (Pure numbers, monochrome icons) -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
      <div class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
          <span class="text-xs font-medium">Promedio Media (1–20)</span>
          <ui-icon name="grades" size="sm" />
        </div>
        <p class="text-2xl font-semibold font-display tabular-nums text-slate-900 dark:text-slate-50 mt-1.5">
          {{ averageScore }} <span class="text-xs font-normal text-slate-400">/ 20</span>
        </p>
      </div>

      <div class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
          <span class="text-xs font-medium">Aprobados / Consolidados</span>
          <ui-icon name="attendance" size="sm" />
        </div>
        <p class="text-2xl font-semibold font-display tabular-nums text-emerald-700 dark:text-emerald-400 mt-1.5">
          {{ passRate }}% <span class="text-xs font-normal text-slate-500">({{ passedCount }})</span>
        </p>
      </div>

      <div class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
          <span class="text-xs font-medium">En refuerzo / recuperación</span>
          <ui-icon name="alert" size="sm" />
        </div>
        <p class="text-2xl font-semibold font-display tabular-nums text-rose-700 dark:text-rose-400 mt-1.5">
          {{ failedCount }}
        </p>
      </div>

      <div class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
          <span class="text-xs font-medium">Registros evaluados</span>
          <ui-icon name="listChecks" size="sm" />
        </div>
        <p class="text-2xl font-semibold font-display tabular-nums text-slate-900 dark:text-slate-50 mt-1.5">
          {{ grades.length }}
        </p>
      </div>
    </div>

    <!-- Filters Toolbar -->
    <div class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
      <div class="flex-1 relative">
        <label for="grades-search" class="sr-only">Buscar calificación</label>
        <ui-icon name="search" size="sm" class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        <input
          id="grades-search"
          v-model.trim="search"
          type="search"
          placeholder="Buscar por estudiante, materia o evaluación"
          class="input-field pl-10 min-h-[40px]"
        />
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <div>
          <label for="grades-class-filter" class="sr-only">Filtrar por sección</label>
          <select id="grades-class-filter" v-model="selectedClassFilter" class="input-field min-h-[40px] text-xs sm:text-sm py-2">
            <option value="">Todas las secciones</option>
            <option v-for="cls in classes" :key="cls.id" :value="cls.id">
              {{ cls.name }} ({{ cls.grading_mode === 'qualitative' ? 'C/P/I' : '1–20' }})
            </option>
          </select>
        </div>

        <div>
          <label for="grades-mode-filter" class="sr-only">Filtrar por escala</label>
          <select id="grades-mode-filter" v-model="selectedModeFilter" class="input-field min-h-[40px] text-xs sm:text-sm py-2">
            <option value="">Todas las escalas</option>
            <option value="quantitative">Cuantitativa (1–20)</option>
            <option value="qualitative">Cualitativa (C / P / I)</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Table -->
    <div class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
      <div v-if="isLoading" class="p-10 text-center text-sm text-slate-500">Cargando calificaciones...</div>

      <ui-empty-state
        v-else-if="filteredGrades.length === 0"
        icon="grades"
        title="No hay calificaciones registradas"
        message="Registra evaluaciones cuantitativas (1–20) para Media General o cualitativas (C / P / I) para Primaria e Inicial."
      />

      <table v-else class="w-full text-left text-sm border-collapse">
        <thead class="bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 text-xs font-semibold border-b border-slate-200 dark:border-slate-800">
          <tr>
            <th class="py-3 px-4">Estudiante</th>
            <th class="py-3 px-4">Evaluación y materia</th>
            <th class="py-3 px-4">Nivel / Escala</th>
            <th class="py-3 px-4 text-right">Calificación</th>
            <th class="py-3 px-4">Observación pedagógica</th>
            <th v-if="canManage" class="py-3 px-4 text-right">Acciones</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
          <tr v-for="g in filteredGrades" :key="g.id" class="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
            <td class="py-3.5 px-4">
              <p class="font-medium text-slate-900 dark:text-slate-100">
                {{ g.student_first_name }} {{ g.student_last_name }}
              </p>
              <p class="text-xs font-mono text-slate-500 dark:text-slate-400">
                {{ g.student_code || `#${g.student_id}` }}
              </p>
            </td>

            <td class="py-3.5 px-4">
              <p class="font-medium text-slate-900 dark:text-slate-100">{{ g.exam_title || 'Evaluación' }}</p>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                {{ g.subject_name || 'Materia' }} · {{ g.class_name || 'Sección' }}
              </p>
            </td>

            <td class="py-3.5 px-4">
              <span class="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {{ g.grading_mode === 'qualitative' ? 'Cualitativa · C/P/I' : 'Cuantitativa · 1–20' }}
              </span>
            </td>

            <td class="py-3.5 px-4 text-right">
              <template v-if="g.grading_mode === 'qualitative'">
                <p class="font-semibold text-slate-900 dark:text-slate-100">
                  {{ formatQualitative(g.qualitative_code) }}
                </p>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  Literal MPPE: <strong>{{ g.mppe_literal || g.grade_letter || '—' }}</strong>
                </p>
              </template>
              <template v-else>
                <p class="font-semibold font-display tabular-nums text-slate-900 dark:text-slate-100">
                  {{ g.marks_obtained }} / {{ g.total_marks || 20 }}
                </p>
                <p class="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Literal {{ g.grade_letter || '—' }}
                  <span v-if="Number(g.weight_percent || g.exam_weight_percent) > 0">
                    · Pond. {{ g.weight_percent || g.exam_weight_percent }}%
                  </span>
                </p>
              </template>
            </td>

            <td class="py-3.5 px-4 max-w-xs">
              <p class="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                {{ g.pedagogical_observation || g.remarks || '—' }}
              </p>
            </td>

            <td v-if="canManage" class="py-3.5 px-4 text-right">
              <div class="inline-flex items-center gap-1">
                <button
                  type="button"
                  @click="openEditModal(g)"
                  class="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Editar calificación"
                >
                  <ui-icon name="edit" size="sm" />
                </button>
                <button
                  type="button"
                  @click="deleteTarget = g"
                  class="p-2 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Eliminar calificación"
                >
                  <ui-icon name="trash" size="sm" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Modal: Create / Edit Dual MPPE Grade -->
    <ui-modal
      :show="isModalOpen"
      :title="isEditing ? 'Editar calificación' : 'Registrar calificación (Dual MPPE)'"
      size="lg"
      @close="isModalOpen = false"
    >
      <form id="dual-grade-form" @submit.prevent="saveGrade" class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <label for="grade-exam" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Evaluación / Examen
            </label>
            <select id="grade-exam" v-model.number="form.exam_id" required class="input-field min-h-[42px]" @change="onExamOrStudentChange">
              <option :value="null" disabled>Selecciona una evaluación</option>
              <option v-for="ex in exams" :key="ex.id" :value="ex.id">
                {{ ex.title }} ({{ ex.class_name || 'Sección' }})
              </option>
            </select>
          </div>

          <div class="space-y-1.5">
            <label for="grade-student" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Estudiante
            </label>
            <select id="grade-student" v-model.number="form.student_id" required class="input-field min-h-[42px]" @change="onExamOrStudentChange">
              <option :value="null" disabled>Selecciona un estudiante</option>
              <option v-for="st in students" :key="st.id" :value="st.id">
                {{ st.first_name }} {{ st.last_name }} ({{ st.student_id }})
              </option>
            </select>
          </div>
        </div>

        <!-- Grading Mode Selector (auto-detected by grade level, manually switchable) -->
        <div class="space-y-1.5">
          <span class="block text-sm font-medium text-slate-700 dark:text-slate-200">
            Escala de evaluación MPPE
          </span>
          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              @click="form.grading_mode = 'quantitative'"
              class="px-3.5 py-2.5 rounded-lg border text-left text-xs font-medium cursor-pointer transition-colors"
              :class="form.grading_mode === 'quantitative'
                ? 'border-blue-900 bg-blue-900/10 text-blue-900 dark:border-blue-400 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'"
            >
              <span class="block font-semibold">Cuantitativa (1–20)</span>
              <span class="block text-[11px] opacity-80">Educación Media General con ponderación (%)</span>
            </button>
            <button
              type="button"
              @click="form.grading_mode = 'qualitative'"
              class="px-3.5 py-2.5 rounded-lg border text-left text-xs font-medium cursor-pointer transition-colors"
              :class="form.grading_mode === 'qualitative'
                ? 'border-blue-900 bg-blue-900/10 text-blue-900 dark:border-blue-400 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'"
            >
              <span class="block font-semibold">Cualitativa (C / P / I)</span>
              <span class="block text-[11px] opacity-80">Primaria e Inicial + literal MPPE (A–E)</span>
            </button>
          </div>
        </div>

        <!-- QUANTITATIVE 1-20 INPUTS -->
        <div v-if="form.grading_mode === 'quantitative'" class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="space-y-1.5">
            <label for="grade-marks" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Nota obtenida (0–20)
            </label>
            <input
              id="grade-marks"
              v-model.number="form.marks_obtained"
              type="number"
              min="0"
              :max="form.total_marks || 20"
              step="0.5"
              required
              class="input-field min-h-[42px] tabular-nums"
            />
          </div>
          <div class="space-y-1.5">
            <label for="grade-total" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Escala máxima
            </label>
            <input
              id="grade-total"
              v-model.number="form.total_marks"
              type="number"
              min="1"
              max="100"
              required
              class="input-field min-h-[42px] tabular-nums"
            />
          </div>
          <div class="space-y-1.5">
            <label for="grade-weight" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Ponderación (%)
            </label>
            <input
              id="grade-weight"
              v-model.number="form.weight_percent"
              type="number"
              min="0"
              max="100"
              class="input-field min-h-[42px] tabular-nums"
            />
          </div>
        </div>

        <!-- QUALITATIVE C / P / I + LITERAL A-E INPUTS -->
        <div v-else class="space-y-4">
          <div class="space-y-1.5">
            <span class="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Indicador cualitativo de logro
            </span>
            <div class="grid grid-cols-3 gap-2.5">
              <button
                v-for="item in cpiScales"
                :key="item.code"
                type="button"
                @click="selectQualitativeCode(item.code)"
                class="p-3 rounded-lg border text-left cursor-pointer transition-colors"
                :class="form.qualitative_code === item.code
                  ? 'border-blue-900 bg-blue-900 text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'"
              >
                <span class="block text-base font-semibold font-display">{{ item.code }}</span>
                <span class="block text-xs font-medium mt-0.5">{{ item.label }}</span>
              </button>
            </div>
          </div>

          <div class="space-y-1.5">
            <label for="grade-mppe-literal" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Literal de cierre MPPE (Primaria)
            </label>
            <select id="grade-mppe-literal" v-model="form.mppe_literal" class="input-field min-h-[42px]">
              <option value="A">Literal A · Superó expectativas del grado</option>
              <option value="B">Literal B · Alcanzó todas las competencias</option>
              <option value="C">Literal C · Alcanzó la mayoría con apoyo</option>
              <option value="D">Literal D · En proceso de alcance (nivelación)</option>
              <option value="E">Literal E · Requiere refuerzo integral</option>
            </select>
          </div>
        </div>

        <div class="space-y-1.5">
          <label for="grade-observation" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
            Observación pedagógica
          </label>
          <textarea
            id="grade-observation"
            v-model="form.pedagogical_observation"
            rows="3"
            placeholder="Describe avances, fortalezas o recomendaciones pedagógicas para el representante"
            class="input-field"
          />
        </div>
      </form>

      <template #footer>
        <button type="button" class="btn-secondary" @click="isModalOpen = false">Cancelar</button>
        <button type="submit" form="dual-grade-form" :disabled="saving" class="btn-primary">
          <ui-icon v-if="saving" name="loader" size="sm" class="animate-spin" />
          <span>{{ isEditing ? 'Guardar cambios' : 'Registrar calificación' }}</span>
        </button>
      </template>
    </ui-modal>

    <ui-confirm-dialog
      :show="Boolean(deleteTarget)"
      title="Eliminar calificación"
      message="¿Deseas eliminar este registro de calificación?"
      confirm-text="Eliminar"
      confirm-class="btn-danger"
      @cancel="deleteTarget = null"
      @confirm="confirmDelete"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useApi } from '~/composables/useApi'
import { useAuthStore } from '~/stores/auth'
import { useToast } from '~/composables/useToast'

const api = useApi()
const authStore = useAuthStore()
const toast = useToast()

const grades = ref<any[]>([])
const exams = ref<any[]>([])
const students = ref<any[]>([])
const classes = ref<any[]>([])
const isLoading = ref(true)
const saving = ref(false)
const search = ref('')
const selectedClassFilter = ref('')
const selectedModeFilter = ref('')
const isModalOpen = ref(false)
const isEditing = ref(false)
const editingId = ref<number | null>(null)
const deleteTarget = ref<any>(null)

const form = ref({
  exam_id: null as number | null,
  student_id: null as number | null,
  grading_mode: 'quantitative' as 'quantitative' | 'qualitative',
  marks_obtained: 16,
  total_marks: 20,
  weight_percent: 25,
  qualitative_code: 'C' as 'C' | 'P' | 'I',
  mppe_literal: 'A',
  pedagogical_observation: ''
})

const cpiScales = [
  { code: 'C' as const, label: 'Consolidado' },
  { code: 'P' as const, label: 'En Proceso' },
  { code: 'I' as const, label: 'Iniciado' }
]

const canManage = computed(() => ['admin', 'coordinator', 'control_estudio', 'teacher'].includes(authStore.userRole || ''))

const formatQualitative = (code?: string) => {
  if (code === 'C') return 'C · Consolidado'
  if (code === 'P') return 'P · En Proceso'
  if (code === 'I') return 'I · Iniciado'
  return code || '—'
}

const selectQualitativeCode = (code: 'C' | 'P' | 'I') => {
  form.value.qualitative_code = code
  form.value.mppe_literal = code === 'C' ? 'A' : (code === 'P' ? 'C' : 'D')
}

const onExamOrStudentChange = () => {
  const ex = exams.value.find(e => Number(e.id) === Number(form.value.exam_id))
  if (ex && ex.grading_mode) {
    form.value.grading_mode = ex.grading_mode === 'qualitative' ? 'qualitative' : 'quantitative'
    if (ex.weight_percent) form.value.weight_percent = Number(ex.weight_percent)
    if (ex.total_marks) form.value.total_marks = Number(ex.total_marks)
    return
  }
  const st = students.value.find(s => Number(s.id) === Number(form.value.student_id))
  if (st && st.current_class_id) {
    const cls = classes.value.find(c => Number(c.id) === Number(st.current_class_id))
    if (cls && cls.grading_mode) {
      form.value.grading_mode = cls.grading_mode === 'qualitative' ? 'qualitative' : 'quantitative'
    }
  }
}

const filteredGrades = computed(() => {
  const q = search.value.toLowerCase()
  return grades.value.filter(g => {
    if (selectedClassFilter.value && String(g.class_id) !== String(selectedClassFilter.value)) return false
    if (selectedModeFilter.value && (g.grading_mode || 'quantitative') !== selectedModeFilter.value) return false
    if (q) {
      const hay = `${g.student_first_name || ''} ${g.student_last_name || ''} ${g.exam_title || ''} ${g.subject_name || ''}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
})

const quantGrades = computed(() => grades.value.filter(g => g.grading_mode !== 'qualitative'))
const averageScore = computed(() => {
  if (!quantGrades.value.length) return '0.0'
  const sum = quantGrades.value.reduce((acc, g) => acc + Number(g.marks_obtained || 0), 0)
  return (sum / quantGrades.value.length).toFixed(1)
})
const passedCount = computed(() => grades.value.filter(g => g.is_passed || g.qualitative_code === 'C' || g.qualitative_code === 'P').length)
const failedCount = computed(() => Math.max(0, grades.value.length - passedCount.value))
const passRate = computed(() => (grades.value.length ? Math.round((passedCount.value / grades.value.length) * 100) : 0))

const fetchAll = async () => {
  isLoading.value = true
  try {
    const [gRes, eRes, sRes, cRes]: any = await Promise.all([
      api.get('grades?$limit=100'),
      api.get('exams?$limit=100').catch(() => ({ data: [] })),
      api.get('students?$limit=200').catch(() => ({ data: [] })),
      api.get('classes?$limit=100').catch(() => ({ data: [] }))
    ])
    grades.value = gRes?.data || gRes || []
    exams.value = eRes?.data || eRes || []
    students.value = sRes?.data || sRes || []
    classes.value = cRes?.data || cRes || []
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error cargando calificaciones')
  } finally {
    isLoading.value = false
  }
}

const openCreateModal = () => {
  isEditing.value = false
  editingId.value = null
  form.value = {
    exam_id: exams.value[0]?.id || null,
    student_id: students.value[0]?.id || null,
    grading_mode: 'quantitative',
    marks_obtained: 16,
    total_marks: 20,
    weight_percent: 25,
    qualitative_code: 'C',
    mppe_literal: 'A',
    pedagogical_observation: ''
  }
  onExamOrStudentChange()
  isModalOpen.value = true
}

const openEditModal = (g: any) => {
  isEditing.value = true
  editingId.value = g.id
  form.value = {
    exam_id: g.exam_id,
    student_id: g.student_id,
    grading_mode: g.grading_mode === 'qualitative' ? 'qualitative' : 'quantitative',
    marks_obtained: Number(g.marks_obtained || 0),
    total_marks: Number(g.total_marks || 20),
    weight_percent: Number(g.weight_percent || 0),
    qualitative_code: (g.qualitative_code as 'C' | 'P' | 'I') || 'C',
    mppe_literal: g.mppe_literal || g.grade_letter || 'A',
    pedagogical_observation: g.pedagogical_observation || g.remarks || ''
  }
  isModalOpen.value = true
}

const saveGrade = async () => {
  if (!form.value.exam_id || !form.value.student_id) {
    toast.warning('Selecciona una evaluación y un estudiante')
    return
  }
  saving.value = true
  try {
    const payload = form.value.grading_mode === 'qualitative'
      ? {
          exam_id: form.value.exam_id,
          student_id: form.value.student_id,
          grading_mode: 'qualitative',
          qualitative_code: form.value.qualitative_code,
          mppe_literal: form.value.mppe_literal,
          pedagogical_observation: form.value.pedagogical_observation
        }
      : {
          exam_id: form.value.exam_id,
          student_id: form.value.student_id,
          grading_mode: 'quantitative',
          marks_obtained: Number(form.value.marks_obtained),
          total_marks: Number(form.value.total_marks || 20),
          weight_percent: Number(form.value.weight_percent || 0),
          pedagogical_observation: form.value.pedagogical_observation
        }

    if (isEditing.value && editingId.value) {
      await api.patch(`grades/${editingId.value}`, payload)
      toast.success('Calificación actualizada')
    } else {
      await api.post('grades', payload)
      toast.success('Calificación registrada')
    }
    isModalOpen.value = false
    await fetchAll()
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'Error guardando calificación')
  } finally {
    saving.value = false
  }
}

const confirmDelete = async () => {
  if (!deleteTarget.value) return
  try {
    await api.delete(`grades/${deleteTarget.value.id}`)
    toast.success('Calificación eliminada')
    deleteTarget.value = null
    await fetchAll()
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error eliminando calificación')
  }
}

onMounted(fetchAll)
</script>
