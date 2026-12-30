<template>
  <div class="space-y-6">
    <ui-page-header
      :title="isReviewer ? 'Solicitudes de Carga Académica' : 'Solicitar Materias y Secciones'"
      :subtitle="isReviewer
        ? 'Aprueba o rechaza en un clic las propuestas de carga académica enviadas por los docentes.'
        : 'Propón los grados y materias que impartes. Control de Estudios aprobará el acceso antes de habilitar tus listas y notas.'"
    />

    <!-- Notice Strip -->
    <div class="surface-card rounded-xl px-4 py-3 border-l-2 border-l-[var(--primary)] flex items-start gap-3 text-xs text-[var(--text-muted)]">
      <ui-icon name="shield" size="sm" class="text-[var(--primary)] flex-shrink-0 mt-0.5" />
      <p class="leading-relaxed">
        <strong class="font-semibold text-[var(--text-heading)]">Seguridad institucional:</strong>
        Ningún docente obtiene acceso a estudiantes ni calificaciones por autoselección libre. Al aprobar una solicitud, el sistema asigna la cátedra en <strong class="text-[var(--text-heading)]">class_subjects</strong> de forma auditable.
      </p>
    </div>

    <!-- Teacher Request Form -->
    <section v-if="isTeacher" class="surface-card rounded-xl p-5 space-y-4">
      <h2 class="text-sm font-bold font-display text-[var(--text-heading)]">Nueva solicitud de carga académica</h2>
      <form @submit.prevent="submitRequest" class="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div class="md:col-span-4">
          <label for="tr-class" class="block text-xs font-medium text-[var(--text-main)] mb-1">Grado y sección *</label>
          <select id="tr-class" v-model="form.class_id" required class="input-field py-2.5 text-sm">
            <option value="">Selecciona un grado/sección</option>
            <option v-for="cls in classesList" :key="cls.id" :value="cls.id">
              {{ cls.name || `${cls.grade_name || ''} ${cls.section || ''}`.trim() }}
            </option>
          </select>
        </div>

        <div class="md:col-span-4">
          <label for="tr-subject" class="block text-xs font-medium text-[var(--text-main)] mb-1">Materia / Cátedra *</label>
          <select id="tr-subject" v-model="form.subject_id" required class="input-field py-2.5 text-sm">
            <option value="">Selecciona una materia</option>
            <option v-for="sub in subjectsList" :key="sub.id" :value="sub.id">
              {{ sub.name }}
            </option>
          </select>
        </div>

        <div class="md:col-span-4 flex flex-col sm:flex-row gap-2">
          <input
            v-model="form.notes"
            type="text"
            placeholder="Nota opcional (ej: turno mañana)"
            class="input-field py-2.5 text-sm flex-1"
          />
          <button
            type="submit"
            :disabled="submitting"
            data-testid="submit-teacher-request-btn"
            class="btn-primary px-5 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            {{ submitting ? 'Enviando...' : 'Solicitar' }}
          </button>
        </div>
      </form>
    </section>

    <!-- Reviewer Filter Tabs -->
    <div v-if="isReviewer" class="flex items-center gap-1.5 overflow-x-auto pb-1">
      <button
        v-for="tab in statusTabs"
        :key="tab.value"
        type="button"
        @click="statusFilter = tab.value"
        :class="statusFilter === tab.value ? 'btn-primary' : 'btn-secondary'"
        class="px-3.5 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 cursor-pointer"
      >
        {{ tab.label }} ({{ countByStatus(tab.value) }})
      </button>
    </div>

    <!-- Requests List (Responsive Mobile Cards + Desktop Table) -->
    <section class="surface-card rounded-xl overflow-hidden">
      <div v-if="loading" class="p-10 text-center text-xs text-[var(--text-muted)]">
        Cargando solicitudes...
      </div>

      <div v-else-if="filteredRequests.length === 0" class="p-10 text-center space-y-1">
        <p class="text-sm font-semibold text-[var(--text-heading)]">No hay solicitudes en esta vista</p>
        <p class="text-xs text-[var(--text-muted)]">
          {{ isTeacher ? 'Envía una solicitud arriba para que Control de Estudios habilite tus materias.' : 'Todas las solicitudes de carga académica han sido atendidas.' }}
        </p>
      </div>

      <template v-else>
        <!-- Mobile Cards (< md) -->
        <div class="md:hidden divide-y divide-[var(--border-color)]">
          <div v-for="r in filteredRequests" :key="`mreq-${r.id}`" class="p-4 space-y-2.5">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="text-xs font-bold text-[var(--text-heading)] truncate">{{ r.subject_name }}</p>
                <p class="text-[11px] text-[var(--text-muted)]">{{ r.class_name || r.grade_name }}</p>
                <p v-if="isReviewer" class="text-[11px] text-[var(--text-main)] mt-0.5 truncate">
                  Docente: {{ teacherDisplay(r) }}
                </p>
              </div>
              <span :class="statusBadgeClass(r.status)" class="px-2 py-0.5 rounded-md text-[10px] font-semibold border flex-shrink-0">
                {{ statusLabel(r.status) }}
              </span>
            </div>
            <p v-if="r.notes" class="text-[11px] text-[var(--text-muted)] italic">«{{ r.notes }}»</p>
            <div v-if="isReviewer && r.status === 'pending'" class="flex items-center gap-2 pt-1">
              <button type="button" @click="reviewRequest(r, 'approve')" class="btn-primary flex-1 py-2 text-xs rounded-lg cursor-pointer">Aprobar</button>
              <button type="button" @click="reviewRequest(r, 'reject')" class="btn-secondary flex-1 py-2 text-xs rounded-lg text-rose-600 dark:text-rose-400 cursor-pointer">Rechazar</button>
            </div>
          </div>
        </div>

        <!-- Desktop Table (md+) -->
        <div class="hidden md:block overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="border-b border-[var(--border-color)] bg-[var(--bg-alt)]/60 text-[var(--text-muted)] uppercase tracking-wider text-[11px]">
                <th v-if="isReviewer" class="py-3 px-4">Docente</th>
                <th class="py-3 px-4">Materia / Cátedra</th>
                <th class="py-3 px-4">Grado y Sección</th>
                <th class="py-3 px-4">Nota</th>
                <th class="py-3 px-4">Estado</th>
                <th v-if="isReviewer" class="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[var(--border-color)]">
              <tr v-for="r in filteredRequests" :key="r.id" class="hover:bg-[var(--bg-surface-hover)]/50">
                <td v-if="isReviewer" class="py-3 px-4 font-semibold text-[var(--text-heading)]">{{ teacherDisplay(r) }}</td>
                <td class="py-3 px-4 font-semibold text-[var(--text-heading)]">{{ r.subject_name }}</td>
                <td class="py-3 px-4 text-[var(--text-main)]">{{ r.class_name || r.grade_name }}</td>
                <td class="py-3 px-4 text-[var(--text-muted)] max-w-xs truncate">{{ r.notes || '—' }}</td>
                <td class="py-3 px-4">
                  <span :class="statusBadgeClass(r.status)" class="px-2 py-0.5 rounded-md text-[11px] font-semibold border">
                    {{ statusLabel(r.status) }}
                  </span>
                </td>
                <td v-if="isReviewer" class="py-3 px-4 text-right whitespace-nowrap">
                  <div v-if="r.status === 'pending'" class="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      :disabled="actionLoadingId === r.id"
                      @click="reviewRequest(r, 'approve')"
                      class="btn-primary px-3 py-1.5 rounded-lg text-xs cursor-pointer disabled:opacity-50"
                    >
                      Aprobar
                    </button>
                    <button
                      type="button"
                      :disabled="actionLoadingId === r.id"
                      @click="reviewRequest(r, 'reject')"
                      class="btn-secondary px-3 py-1.5 rounded-lg text-xs text-rose-600 dark:text-rose-400 cursor-pointer disabled:opacity-50"
                    >
                      Rechazar
                    </button>
                  </div>
                  <span v-else class="text-[11px] text-[var(--text-muted)]">Revisada</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { useApi } from '~/composables/useApi'
import { useAuthStore } from '~/stores/auth'
import { useToast } from '~/composables/useToast'

const api = useApi()
const authStore = useAuthStore()
const toast = useToast()

const currentRole = computed(() => authStore.userRole || authStore.user?.role || '')
const isReviewer = computed(() => ['admin', 'control_estudio', 'coordinator'].includes(currentRole.value))
const isTeacher = computed(() => currentRole.value === 'teacher')

const loading = ref(true)
const submitting = ref(false)
const actionLoadingId = ref<number | null>(null)
const statusFilter = ref<'pending' | 'approved' | 'rejected' | 'all'>('pending')

const requests = ref<any[]>([])
const classesList = ref<any[]>([])
const subjectsList = ref<any[]>([])

const form = reactive({
  class_id: '' as any,
  subject_id: '' as any,
  notes: ''
})

const statusTabs = [
  { value: 'pending' as const, label: 'Pendientes' },
  { value: 'approved' as const, label: 'Aprobadas' },
  { value: 'rejected' as const, label: 'Rechazadas' },
  { value: 'all' as const, label: 'Todas' }
]

const countByStatus = (st: string) =>
  st === 'all' ? requests.value.length : requests.value.filter(r => r.status === st).length

const filteredRequests = computed(() => {
  if (!isReviewer.value || statusFilter.value === 'all') return requests.value
  return requests.value.filter(r => r.status === statusFilter.value)
})

const teacherDisplay = (r: any) => {
  const full = `${r.teacher_first_name || ''} ${r.teacher_last_name || ''}`.trim()
  return full || r.user_username || r.user_email || 'Docente'
}

const statusLabel = (st: string) => {
  if (st === 'approved') return 'Aprobada'
  if (st === 'rejected') return 'Rechazada'
  return 'Pendiente'
}

const statusBadgeClass = (st: string) => {
  if (st === 'approved') return 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
  if (st === 'rejected') return 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
  return 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
}

const loadData = async () => {
  loading.value = true
  try {
    const reqRes: any = await api.get('teacher-assignment-requests', {}, { bypassCache: true })
    requests.value = Array.isArray(reqRes) ? reqRes : (reqRes?.data || [])
    if (isTeacher.value && classesList.value.length === 0) {
      const [clsRes, subRes]: any = await Promise.all([
        api.get('classes', { $limit: 100 }).catch(() => ({ data: [] })),
        api.get('subjects', { $limit: 200 }).catch(() => ({ data: [] }))
      ])
      classesList.value = Array.isArray(clsRes) ? clsRes : (clsRes?.data || [])
      subjectsList.value = Array.isArray(subRes) ? subRes : (subRes?.data || [])
    }
  } catch (err: any) {
    toast.error('Error', err?.message || 'No se pudieron cargar las solicitudes.')
  } finally {
    loading.value = false
  }
}

const submitRequest = async () => {
  submitting.value = true
  try {
    await api.post('teacher-assignment-requests', {
      class_id: Number(form.class_id),
      subject_id: Number(form.subject_id),
      notes: form.notes.trim()
    })
    toast.success('Solicitud enviada', 'Control de Estudios revisará y aprobará tu carga académica.')
    form.class_id = ''
    form.subject_id = ''
    form.notes = ''
    await loadData()
  } catch (err: any) {
    toast.error('No se pudo enviar', err?.data?.message || err?.message || 'Verifica que no exista una solicitud duplicada.')
  } finally {
    submitting.value = false
  }
}

const reviewRequest = async (row: any, action: 'approve' | 'reject') => {
  actionLoadingId.value = row.id
  try {
    await api.post(`teacher-assignment-requests/${row.id}/${action}`, {})
    toast.success(
      action === 'approve' ? 'Cátedra aprobada' : 'Solicitud rechazada',
      action === 'approve'
        ? `Se habilitó ${row.subject_name} (${row.class_name || row.grade_name}) para ${teacherDisplay(row)}.`
        : `La solicitud fue marcada como rechazada.`
    )
    await loadData()
  } catch (err: any) {
    toast.error('Error', err?.data?.error || err?.message || 'No se pudo procesar la solicitud.')
  } finally {
    actionLoadingId.value = null
  }
}

onMounted(loadData)
</script>
