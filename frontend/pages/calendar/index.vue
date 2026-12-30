<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <ui-page-header
      title="Calendario Escolar MPPE"
      subtitle="Efemérides oficiales, feriados nacionales, momentos pedagógicos y eventos institucionales 2026–2027"
    >
      <template #actions>
        <button
          type="button"
          @click="goToday"
          class="btn-secondary px-3.5 py-2 text-xs sm:text-sm"
        >
          Hoy
        </button>
        <button
          v-if="canManage"
          type="button"
          data-testid="calendar-new-event-btn"
          @click="openCreateModal()"
          class="btn-primary px-4 py-2 text-xs sm:text-sm inline-flex items-center gap-2"
        >
          <ui-icon name="plus" size="sm" />
          <span>Nuevo Evento</span>
        </button>
      </template>
    </ui-page-header>

    <!-- Category Filters & Search Bar -->
    <div class="surface-card rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div class="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
        <button
          v-for="cat in categoryFilters"
          :key="cat.value"
          type="button"
          @click="selectedCategory = cat.value"
          :data-testid="`calendar-filter-${cat.value}`"
          :class="selectedCategory === cat.value ? 'btn-primary' : 'btn-secondary'"
          class="px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0"
        >
          {{ cat.label }}
        </button>
      </div>

      <div class="relative w-full lg:w-72">
        <input
          v-model="searchQuery"
          type="search"
          autocomplete="off"
          placeholder="Buscar efeméride, feriado o evento..."
          class="input-field py-2 px-3 text-xs sm:text-sm rounded-lg"
        />
      </div>
    </div>

    <!-- Main Calendar Grid + Selected Day Sidebar -->
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <!-- Month Grid (8 cols) -->
      <section class="surface-card rounded-xl p-4 sm:p-5 xl:col-span-8 space-y-4">
        <div class="flex items-center justify-between gap-3">
          <button
            type="button"
            @click="shiftMonth(-1)"
            aria-label="Mes anterior"
            class="btn-secondary p-2 rounded-lg"
          >
            <ui-icon name="chevronLeft" size="sm" />
          </button>

          <h2 class="text-base sm:text-lg font-semibold font-display text-[var(--text-heading)] capitalize">
            {{ monthHeading }}
          </h2>

          <button
            type="button"
            @click="shiftMonth(1)"
            aria-label="Mes siguiente"
            class="btn-secondary p-2 rounded-lg"
          >
            <ui-icon name="chevronRight" size="sm" />
          </button>
        </div>

        <!-- Weekday Headers -->
        <div class="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          <span v-for="wd in ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']" :key="wd" class="py-1.5">
            {{ wd }}
          </span>
        </div>

        <!-- Days Matrix -->
        <div class="grid grid-cols-7 gap-1 sm:gap-1.5">
          <button
            v-for="cell in calendarCells"
            :key="cell.iso"
            type="button"
            @click="selectDate(cell.iso)"
            :data-testid="`calendar-day-${cell.iso}`"
            class="min-h-[54px] sm:min-h-[78px] p-1.5 rounded-lg border text-left flex flex-col justify-between transition-all cursor-pointer"
            :class="[
              cell.iso === selectedIso
                ? 'border-[var(--primary)] bg-[var(--primary-soft)] ring-1 ring-[var(--primary)]/40'
                : cell.inMonth
                  ? 'border-[var(--border-color)] bg-[var(--bg-alt)]/30 hover:bg-[var(--bg-surface-hover)]'
                  : 'border-transparent opacity-40 hover:opacity-70'
            ]"
          >
            <span
              class="text-xs font-semibold tabular-nums inline-flex items-center justify-center w-6 h-6 rounded-full"
              :class="cell.iso === todayIso ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-heading)]'"
            >
              {{ cell.day }}
            </span>

            <div v-if="cell.events.length > 0" class="flex flex-wrap gap-1 mt-1">
              <span
                v-for="ev in cell.events.slice(0, 3)"
                :key="ev.id"
                class="w-2 h-2 rounded-full flex-shrink-0"
                :style="{ backgroundColor: categoryColor(ev.event_type) }"
                :title="ev.title"
              />
              <span v-if="cell.events.length > 3" class="text-[9px] font-bold text-[var(--text-muted)]">
                +{{ cell.events.length - 3 }}
              </span>
            </div>
          </button>
        </div>

        <!-- Legend -->
        <div class="flex flex-wrap items-center gap-4 pt-3 border-t border-[var(--border-color)] text-xs text-[var(--text-muted)]">
          <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-amber-500"></span>Efemérides</span>
          <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-rose-500"></span>Feriados</span>
          <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-blue-600"></span>Momentos / Académico</span>
          <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>Talleres / Reuniones</span>
        </div>
      </section>

      <!-- Selected Day & Month Highlights Panel (4 cols) -->
      <aside class="space-y-4 xl:col-span-4">
        <div class="surface-card rounded-xl p-5 space-y-3">
          <div class="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-color)]">
            <div>
              <p class="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Fecha seleccionada</p>
              <h3 class="text-sm sm:text-base font-semibold font-display text-[var(--text-heading)] capitalize">
                {{ formatPrettyDate(selectedIso) }}
              </h3>
            </div>
            <button
              v-if="canManage"
              type="button"
              @click="openCreateModal(selectedIso)"
              class="btn-secondary px-2.5 py-1.5 text-xs"
            >
              + Añadir
            </button>
          </div>

          <div v-if="loading" class="py-6 text-center text-xs text-[var(--text-muted)]">
            Cargando calendario oficial...
          </div>

          <div v-else-if="selectedDayEvents.length === 0" class="py-6 text-center text-xs text-[var(--text-muted)]">
            No hay efemérides ni eventos registrados para esta fecha.
          </div>

          <div v-else class="space-y-2.5">
            <div
              v-for="ev in selectedDayEvents"
              :key="ev.id"
              class="rounded-xl p-3.5 bg-[var(--bg-alt)]/60 border border-[var(--border-color)] space-y-1.5"
            >
              <div class="flex items-start justify-between gap-2">
                <span
                  class="px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider text-white"
                  :style="{ backgroundColor: categoryColor(ev.event_type) }"
                >
                  {{ categoryLabel(ev.event_type) }}
                </span>
                <button
                  v-if="canManage"
                  type="button"
                  @click="openEditModal(ev)"
                  class="text-xs text-[var(--text-muted)] hover:text-[var(--primary)] cursor-pointer"
                >
                  Editar
                </button>
              </div>
              <p class="text-sm font-semibold text-[var(--text-heading)] leading-snug">{{ ev.title }}</p>
              <p v-if="ev.description" class="text-xs text-[var(--text-muted)] leading-relaxed">{{ ev.description }}</p>
            </div>
          </div>
        </div>

        <!-- Month Agenda / Global Search Results List -->
        <div class="surface-card rounded-xl p-5 space-y-3">
          <h3 class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {{ isSearching ? `Resultados en todo el año (${agendaEvents.length})` : `Agenda del mes (${agendaEvents.length})` }}
          </h3>
          <div v-if="agendaEvents.length === 0" class="text-xs text-[var(--text-muted)]">
            {{ isSearching ? 'Sin coincidencias en el calendario escolar 2026–2027.' : 'Sin fechas registradas en este mes con el filtro actual.' }}
          </div>
          <ul v-else class="space-y-2 max-h-[320px] overflow-y-auto pr-1">
            <li v-for="ev in agendaEvents" :key="ev.id">
              <button
                type="button"
                @click="selectDate(eventIsoDate(ev))"
                class="w-full text-left flex items-start gap-2.5 p-2 rounded-lg hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
              >
                <span
                  class="w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0"
                  :style="{ backgroundColor: categoryColor(ev.event_type) }"
                />
                <div class="min-w-0">
                  <p class="text-xs font-semibold text-[var(--text-heading)] truncate">{{ ev.title }}</p>
                  <p class="text-[11px] text-[var(--text-muted)] tabular-nums">{{ eventIsoDate(ev) }} · {{ categoryLabel(ev.event_type) }}</p>
                </div>
              </button>
            </li>
          </ul>
        </div>
      </aside>
    </div>

    <!-- Create / Edit Event Modal -->
    <Teleport to="body">
      <div
        v-if="showModal"
        class="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
        @click.self="showModal = false"
      >
        <div class="modal-panel rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl">
          <div class="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
            <h2 class="text-base font-semibold font-display text-[var(--text-heading)]">
              {{ editingEvent ? 'Editar Fecha / Evento' : 'Nuevo Evento o Efeméride' }}
            </h2>
            <button type="button" @click="showModal = false" class="p-1 text-[var(--text-muted)] hover:text-[var(--text-heading)] cursor-pointer">
              <ui-icon name="x" size="sm" />
            </button>
          </div>

          <form @submit.prevent="saveEvent" class="space-y-3.5">
            <div>
              <label class="block text-xs font-medium text-[var(--text-main)] mb-1">Título *</label>
              <input v-model="form.title" required class="input-field py-2 text-sm" placeholder="Ej: Consejo Docente / Acto Cívico" />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-medium text-[var(--text-main)] mb-1">Fecha *</label>
                <input v-model="form.date" type="date" required class="input-field py-2 text-sm" />
              </div>
              <div>
                <label class="block text-xs font-medium text-[var(--text-main)] mb-1">Categoría *</label>
                <select v-model="form.event_type" class="input-field py-2 text-sm">
                  <option value="cultural">Efeméride / Cultural</option>
                  <option value="holiday">Feriado Nacional</option>
                  <option value="academic">Momento / Académico</option>
                  <option value="meeting">Reunión / Consejo</option>
                  <option value="workshop">Taller / Formación</option>
                  <option value="sports">Actividad Deportiva</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block text-xs font-medium text-[var(--text-main)] mb-1">Orientación pedagógica / Descripción</label>
              <textarea v-model="form.description" rows="3" class="input-field py-2 text-sm resize-none" placeholder="Detalles, actividades sugeridas o notas para el docente..." />
            </div>

            <div class="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--border-color)]">
              <button type="button" @click="showModal = false" class="btn-secondary px-4 py-2 text-xs">Cancelar</button>
              <button type="submit" :disabled="saving" class="btn-primary px-5 py-2 text-xs">
                {{ saving ? 'Guardando...' : 'Guardar Fecha' }}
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
import { useApi } from '~/composables/useApi'
import { useAuthStore } from '~/stores/auth'
import { useToast } from '~/composables/useToast'
import { useSearchFilter } from '~/composables/useSearchFilter'

const api = useApi()
const authStore = useAuthStore()
const toast = useToast()
const { matchesSearchTokens } = useSearchFilter()

const currentRole = computed(() => authStore.userRole || authStore.user?.role || '')
const canManage = computed(() => ['admin', 'control_estudio', 'coordinator', 'teacher'].includes(currentRole.value))

const today = new Date()
const pad = (n: number) => String(n).padStart(2, '0')
const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const todayIso = toIso(today)

const viewYear = ref(today.getFullYear())
const viewMonth = ref(today.getMonth())
const selectedIso = ref(todayIso)
const selectedCategory = ref('all')
const searchQuery = ref('')
const events = ref<any[]>([])
const loading = ref(true)

const showModal = ref(false)
const saving = ref(false)
const editingEvent = ref<any>(null)
const form = ref({
  title: '',
  date: todayIso,
  event_type: 'cultural',
  description: ''
})

const categoryFilters = [
  { value: 'all', label: 'Todos' },
  { value: 'cultural', label: 'Efemérides' },
  { value: 'holiday', label: 'Feriados' },
  { value: 'academic', label: 'Momentos MPPE' },
  { value: 'meeting', label: 'Reuniones / Talleres' }
]

const categoryColor = (type: string) => {
  if (type === 'holiday') return '#DC2626'
  if (type === 'academic') return '#2563EB'
  if (type === 'cultural') return '#D97706'
  if (type === 'sports') return '#059669'
  return '#10B981'
}

const categoryLabel = (type: string) => {
  const map: Record<string, string> = {
    cultural: 'Efeméride',
    holiday: 'Feriado',
    academic: 'Académico / MPPE',
    meeting: 'Reunión',
    workshop: 'Taller',
    sports: 'Deportes',
    other: 'Evento'
  }
  return map[type] || 'Evento'
}

const eventIsoDate = (ev: any) => String(ev?.start_datetime || '').slice(0, 10)

const filteredEvents = computed(() => {
  return events.value.filter(ev => {
    const catOk = selectedCategory.value === 'all'
      || ev.event_type === selectedCategory.value
      || (selectedCategory.value === 'meeting' && ['meeting', 'workshop', 'sports'].includes(ev.event_type))
    const qOk = matchesSearchTokens([ev.title, ev.description, eventIsoDate(ev), categoryLabel(ev.event_type)], searchQuery.value)
    return catOk && qOk
  })
})

const monthHeading = computed(() => {
  return new Date(viewYear.value, viewMonth.value, 1).toLocaleDateString('es-VE', { month: 'long', year: 'numeric' })
})

const calendarCells = computed(() => {
  const first = new Date(viewYear.value, viewMonth.value, 1)
  const startOffset = (first.getDay() + 6) % 7 // Monday-first
  const gridStart = new Date(viewYear.value, viewMonth.value, 1 - startOffset)
  const cells = []
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i)
    const iso = toIso(d)
    cells.push({
      iso,
      day: d.getDate(),
      inMonth: d.getMonth() === viewMonth.value,
      events: filteredEvents.value.filter(ev => eventIsoDate(ev) === iso)
    })
  }
  return cells
})

const selectedDayEvents = computed(() => filteredEvents.value.filter(ev => eventIsoDate(ev) === selectedIso.value))

const isSearching = computed(() => searchQuery.value.trim().length > 0)
const monthPrefix = computed(() => `${viewYear.value}-${pad(viewMonth.value + 1)}`)
const agendaEvents = computed(() => {
  const source = isSearching.value
    ? filteredEvents.value
    : filteredEvents.value.filter(ev => eventIsoDate(ev).startsWith(monthPrefix.value))
  return [...source].sort((a, b) => eventIsoDate(a).localeCompare(eventIsoDate(b)))
})

const formatPrettyDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return new Date(y, m - 1, d).toLocaleDateString('es-VE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

const shiftMonth = (delta: number) => {
  const d = new Date(viewYear.value, viewMonth.value + delta, 1)
  viewYear.value = d.getFullYear()
  viewMonth.value = d.getMonth()
}

const goToday = () => {
  viewYear.value = today.getFullYear()
  viewMonth.value = today.getMonth()
  selectedIso.value = todayIso
}

const selectDate = (iso: string) => {
  selectedIso.value = iso
  const [y, m] = iso.split('-').map(Number)
  if (y && m) {
    viewYear.value = y
    viewMonth.value = m - 1
  }
}

const fetchEvents = async () => {
  loading.value = true
  try {
    const res: any = await api.get('events', { $limit: 500 }, { bypassCache: true })
    events.value = res?.data || res || []
  } catch (err: any) {
    toast.error('Error', err?.message || 'No se pudo cargar el calendario.')
  } finally {
    loading.value = false
  }
}

const openCreateModal = (iso = selectedIso.value) => {
  editingEvent.value = null
  form.value = { title: '', date: iso, event_type: 'cultural', description: '' }
  showModal.value = true
}

const openEditModal = (ev: any) => {
  editingEvent.value = ev
  form.value = {
    title: ev.title || '',
    date: eventIsoDate(ev) || selectedIso.value,
    event_type: ev.event_type || 'cultural',
    description: ev.description || ''
  }
  showModal.value = true
}

const saveEvent = async () => {
  saving.value = true
  try {
    const payload = {
      title: form.value.title.trim(),
      event_type: form.value.event_type,
      description: form.value.description.trim(),
      start_datetime: `${form.value.date}T08:00:00-04:00`,
      end_datetime: `${form.value.date}T17:00:00-04:00`,
      all_day: true,
      color_hex: categoryColor(form.value.event_type)
    }
    if (editingEvent.value?.id) {
      await api.patch(`events/${editingEvent.value.id}`, payload)
      toast.success('Actualizado', 'Evento actualizado en el calendario.')
    } else {
      await api.post('events', payload)
      toast.success('Guardado', 'Fecha añadida al calendario escolar.')
    }
    showModal.value = false
    await fetchEvents()
  } catch (err: any) {
    toast.error('Error', err?.message || 'No se pudo guardar el evento.')
  } finally {
    saving.value = false
  }
}

onMounted(fetchEvents)
</script>
