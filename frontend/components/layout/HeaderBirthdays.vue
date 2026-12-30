<template>
  <div class="relative" ref="containerRef">
    <button
      type="button"
      data-testid="header-birthdays-btn"
      @click.stop="toggleOpen"
      class="w-9 h-9 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 relative border border-slate-200 dark:border-slate-700 cursor-pointer flex items-center justify-center transition-colors"
      :title="todayTotal > 0 ? `${todayTotal} cumpleaños hoy` : 'Cumpleaños escolares'"
      aria-label="Cumpleaños escolares"
    >
      <ui-icon name="cake" size="sm" />
      <span
        v-if="todayTotal > 0"
        data-testid="header-birthdays-badge"
        class="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold text-[10px] leading-none rounded-full flex items-center justify-center tabular-nums ring-2 ring-[var(--bg-surface)] pointer-events-none"
      >
        {{ todayTotal > 99 ? '99+' : todayTotal }}
      </span>
    </button>

    <div
      v-if="isOpen"
      data-testid="header-birthdays-popover"
      class="fixed left-3 right-3 top-[68px] sm:left-auto sm:top-auto sm:absolute sm:right-0 sm:mt-1.5 sm:w-96 bg-white dark:bg-[#111827] rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden z-50"
    >
      <!-- Header -->
      <div class="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <ui-icon name="cake" size="sm" class="text-slate-700 dark:text-slate-200" />
          <div class="min-w-0">
            <p class="text-xs font-bold text-slate-900 dark:text-white leading-tight">Cumpleaños del Día</p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 truncate">{{ formattedServerDate }}</p>
          </div>
        </div>
        <button
          type="button"
          @click="fetchBirthdays"
          :disabled="loading"
          class="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          title="Actualizar"
          aria-label="Actualizar cumpleaños"
        >
          <ui-icon name="refresh" size="xs" :class="loading ? 'animate-spin' : ''" />
        </button>
      </div>

      <!-- Monday carryover subtle banner -->
      <div
        v-if="activeTab === 'today' && data?.includes_weekend_carryover"
        class="px-4 py-1.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5"
      >
        <ui-icon name="calendar" size="xs" class="text-slate-400 flex-shrink-0" />
        <span>Lunes escolar: incluye cumpleañeros del sábado y domingo.</span>
      </div>

      <!-- Tabs: Hoy / Próximos 7 días -->
      <div class="px-3 pt-2.5 pb-2 border-b border-slate-100 dark:border-slate-800">
        <div class="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 text-[11px]">
          <button
            type="button"
            @click="activeTab = 'today'"
            class="py-1.5 px-2 rounded-md font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            :class="activeTab === 'today'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'"
          >
            <span>Hoy</span>
            <span class="px-1.5 py-0.2 rounded-full text-[10px] tabular-nums bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
              {{ todayTotal }}
            </span>
          </button>
          <button
            type="button"
            @click="activeTab = 'upcoming'"
            class="py-1.5 px-2 rounded-md font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            :class="activeTab === 'upcoming'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'"
          >
            <span>Próximos 7 días</span>
            <span class="px-1.5 py-0.2 rounded-full text-[10px] tabular-nums bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
              {{ upcomingTotal }}
            </span>
          </button>
        </div>
      </div>

      <!-- Content -->
      <div class="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
        <div v-if="loading && !data" class="px-4 py-8 text-center text-xs text-slate-500">
          <ui-icon name="loader" size="md" class="animate-spin mx-auto mb-2 text-slate-400" />
          Consultando cumpleaños...
        </div>

        <template v-else-if="currentStudents.length === 0 && currentTeachers.length === 0">
          <div class="px-5 py-8 text-center space-y-2">
            <ui-icon name="cake" size="lg" class="mx-auto text-slate-300 dark:text-slate-600" />
            <p class="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {{ activeTab === 'today' ? 'Sin cumpleaños registrados hoy' : 'Sin cumpleaños en los próximos 7 días' }}
            </p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">
              {{ activeTab === 'today'
                ? 'Cuando algún estudiante o docente cumpla años aparecerá aquí automáticamente.'
                : 'Revisa de nuevo más adelante en el calendario escolar.'
              }}
            </p>
            <button
              v-if="activeTab === 'today' && upcomingTotal > 0"
              type="button"
              @click="activeTab = 'upcoming'"
              class="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-900 dark:text-slate-100 underline underline-offset-2 cursor-pointer"
            >
              <span>Ver los {{ upcomingTotal }} próximos cumpleaños</span>
              <ui-icon name="arrowRight" size="xs" />
            </button>
          </div>
        </template>

        <template v-else>
          <!-- Estudiantes Section -->
          <div v-if="currentStudents.length > 0" class="py-1.5">
            <div class="px-4 py-1 flex items-center justify-between">
              <span class="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Estudiantes ({{ currentStudents.length }})
              </span>
            </div>
            <div class="divide-y divide-slate-100/80 dark:divide-slate-800/80">
              <div
                v-for="person in currentStudents"
                :key="`stu-${person.id}`"
                class="px-4 py-2.5 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
              >
                <div class="w-9 h-9 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-700 dark:text-slate-200 flex-shrink-0">
                  <img
                    v-if="person.photo_url && !brokenPhotos[`stu-${person.id}`]"
                    :src="resolvePhotoUrl(person.photo_url)"
                    :alt="person.full_name"
                    class="w-full h-full object-cover"
                    @error="brokenPhotos[`stu-${person.id}`] = true"
                  />
                  <span v-else>{{ person.initials }}</span>
                </div>
                <div class="min-w-0 flex-1">
                  <p class="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {{ person.full_name }}
                  </p>
                  <p class="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {{ person.grade }}{{ person.section ? ` · Sec. ${person.section}` : '' }}
                  </p>
                  <p v-if="person.celebration_note && person.celebration_note !== 'Hoy'" class="text-[10px] font-medium text-slate-600 dark:text-slate-300 mt-0.5">
                    {{ person.celebration_note }} · {{ person.birthday_label }}
                  </p>
                </div>
                <div class="text-right flex-shrink-0">
                  <span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700">
                    {{ person.turning_age }} años
                  </span>
                  <p v-if="activeTab === 'upcoming'" class="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                    {{ person.birthday_label }}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <!-- Profesores Section -->
          <div v-if="currentTeachers.length > 0" class="py-1.5">
            <div class="px-4 py-1 flex items-center justify-between">
              <span class="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Profesores ({{ currentTeachers.length }})
              </span>
            </div>
            <div class="divide-y divide-slate-100/80 dark:divide-slate-800/80">
              <div
                v-for="person in currentTeachers"
                :key="`tea-${person.id}`"
                class="px-4 py-2.5 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
              >
                <div class="w-9 h-9 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-slate-100 flex items-center justify-center text-xs font-bold text-white dark:text-slate-900 flex-shrink-0">
                  <img
                    v-if="person.photo_url && !brokenPhotos[`tea-${person.id}`]"
                    :src="resolvePhotoUrl(person.photo_url)"
                    :alt="person.full_name"
                    class="w-full h-full object-cover"
                    @error="brokenPhotos[`tea-${person.id}`] = true"
                  />
                  <span v-else>{{ person.initials }}</span>
                </div>
                <div class="min-w-0 flex-1">
                  <p class="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    Prof. {{ person.full_name }}
                  </p>
                  <p class="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {{ person.grade || 'Docente' }}
                  </p>
                  <p v-if="person.celebration_note && person.celebration_note !== 'Hoy'" class="text-[10px] font-medium text-slate-600 dark:text-slate-300 mt-0.5">
                    {{ person.celebration_note }} · {{ person.birthday_label }}
                  </p>
                </div>
                <div class="text-right flex-shrink-0">
                  <span
                    v-if="person.turning_age > 0"
                    class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700"
                  >
                    {{ person.turning_age }} años
                  </span>
                  <span
                    v-else
                    class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                  >
                    {{ person.birthday_label }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, reactive, watch, onMounted, onUnmounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/composables/useApi'
import { resolvePhotoUrl } from '~/composables/usePhotoUrl'
import { useActiveStudent } from '~/composables/useActiveStudent'

const authStore = useAuthStore()
const api = useApi()
const { activeStudent, activeStudentKey } = useActiveStudent()

const isOpen = ref(false)
const loading = ref(false)
const activeTab = ref<'today' | 'upcoming'>('today')
const data = ref<any>(null)
const containerRef = ref<HTMLElement | null>(null)
const brokenPhotos = reactive<Record<string, boolean>>({})
let pollTimer: any = null

const todayTotal = computed(() => Number(data.value?.today?.total || 0))
const upcomingTotal = computed(() => Number(data.value?.upcoming?.total || 0))

const currentStudents = computed(() =>
  activeTab.value === 'today'
    ? (data.value?.today?.students || [])
    : (data.value?.upcoming?.students || [])
)

const currentTeachers = computed(() =>
  activeTab.value === 'today'
    ? (data.value?.today?.teachers || [])
    : (data.value?.upcoming?.teachers || [])
)

const formattedServerDate = computed(() => {
  const iso = data.value?.server_date
  if (!iso) return 'Calendario escolar en tiempo real'
  const [y, m, d] = String(iso).split('-').map(Number)
  if (!y || !m || !d) return iso
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
  return dt.toLocaleDateString('es-VE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
})

const fetchBirthdays = async () => {
  if (!authStore.isLoggedIn) return
  loading.value = true
  try {
    const isParent = (authStore.userRole || authStore.user?.role) === 'parent'
    const cid = isParent && activeStudent.value?.class_id ? `?class_id=${encodeURIComponent(String(activeStudent.value.class_id))}` : ''
    const res = await api.get(`birthdays${cid}`, {}, { bypassCache: isParent })
    data.value = res
  } catch (_) {
    // Keep silent if offline or unauthenticated
  } finally {
    loading.value = false
  }
}

watch(activeStudentKey, () => {
  if ((authStore.userRole || authStore.user?.role) === 'parent') {
    fetchBirthdays()
  }
})

const toggleOpen = () => {
  isOpen.value = !isOpen.value
  if (isOpen.value && !data.value) {
    fetchBirthdays()
  }
}

const handleGlobalClick = (e: MouseEvent) => {
  if (containerRef.value && !containerRef.value.contains(e.target as Node)) {
    isOpen.value = false
  }
}

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') isOpen.value = false
}

onMounted(() => {
  fetchBirthdays()
  pollTimer = setInterval(fetchBirthdays, 10 * 60 * 1000)
  window.addEventListener('click', handleGlobalClick)
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer)
  window.removeEventListener('click', handleGlobalClick)
  window.removeEventListener('keydown', handleKeydown)
})
</script>
