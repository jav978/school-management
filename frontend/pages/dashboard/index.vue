<template>
  <div class="space-y-6">
    <!-- Top Operational Context Bar -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold font-display text-slate-900 dark:text-slate-50 tracking-tight">
          {{ pageTitle }}
        </h1>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>{{ formattedCurrentDate }}</span>
          <span v-if="stats?.academic_context?.academic_year" class="font-medium text-slate-700 dark:text-slate-300">
            Año escolar {{ stats.academic_context.academic_year.name }}
          </span>
          <span v-if="stats?.academic_context?.term" class="px-2 py-0.5 rounded-md bg-amber-100/80 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-medium">
            {{ stats.academic_context.term.name }}
          </span>
          <span v-if="stats?.academic_context?.exchange_rate" class="text-xs tabular-nums text-slate-500 dark:text-slate-400">
            Tasa BCV: Bs. {{ stats.academic_context.exchange_rate.rate.toFixed(2) }}
          </span>
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          @click="loadStats"
          :disabled="loading"
          class="btn-secondary"
        >
          <ui-icon name="refresh" size="sm" :class="{ 'animate-spin': loading }" />
          <span>Actualizar</span>
        </button>
        <NuxtLink
          v-if="isAdminOrCoord"
          to="/students/enrollment-form"
          class="btn-primary"
        >
          <ui-icon name="plus" size="sm" />
          <span>Nueva inscripción</span>
        </NuxtLink>
      </div>
    </div>

    <!-- Error Banner -->
    <div
      v-if="loadError"
      role="alert"
      class="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 px-4 py-3 rounded-xl text-sm flex items-center justify-between gap-4"
    >
      <span>{{ loadError }}</span>
      <button type="button" @click="loadStats" class="text-xs font-semibold underline cursor-pointer">Reintentar</button>
    </div>

    <!-- Loading Skeleton -->
    <div v-if="loading && !stats" class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <div v-for="i in 4" :key="i" class="surface-card p-5 animate-pulse space-y-3">
        <div class="h-3.5 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
        <div class="h-8 w-20 bg-slate-200 dark:bg-slate-800 rounded" />
        <div class="h-3 w-36 bg-slate-100 dark:bg-slate-800/70 rounded" />
      </div>
    </div>

    <!-- ADMIN / COORDINATOR / CONTROL DE ESTUDIOS / TEACHER VIEW -->
    <template v-else-if="stats && !isStudentOrParent">
      <!-- KPI Strip (Pure numbers, tabular-nums, no clutter) -->
      <section aria-label="Indicadores principales" class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <NuxtLink to="/students" class="surface-card glass-card-hover p-5 block">
          <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span class="text-sm font-medium">Estudiantes activos</span>
            <ui-icon name="students" size="md" />
          </div>
          <p class="mt-2.5 text-3xl font-semibold font-display text-slate-900 dark:text-slate-50 tabular-nums">
            {{ stats.kpis.students_total }}
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {{ stats.kpis.classes_total }} secciones · {{ stats.kpis.parents_total }} representantes
          </p>
        </NuxtLink>

        <NuxtLink to="/teachers" class="surface-card glass-card-hover p-5 block">
          <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span class="text-sm font-medium">Docentes y personal</span>
            <ui-icon name="teachers" size="md" />
          </div>
          <p class="mt-2.5 text-3xl font-semibold font-display text-slate-900 dark:text-slate-50 tabular-nums">
            {{ stats.kpis.teachers_total + stats.kpis.staff_total }}
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {{ stats.kpis.teachers_total }} docentes · {{ stats.kpis.staff_total }} administrativos · {{ stats.kpis.subjects_total }} materias
          </p>
        </NuxtLink>

        <NuxtLink to="/attendance" class="surface-card glass-card-hover p-5 block">
          <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span class="text-sm font-medium">Asistencia registrada</span>
            <ui-icon name="attendance" size="md" />
          </div>
          <p class="mt-2.5 text-3xl font-semibold font-display text-slate-900 dark:text-slate-50 tabular-nums">
            {{ stats.kpis.attendance_rate }}%
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Promedio evaluaciones: {{ stats.kpis.average_grade }} pts · {{ stats.kpis.open_incidents }} incidencias abiertas
          </p>
        </NuxtLink>

        <NuxtLink to="/finance" class="surface-card glass-card-hover p-5 block">
          <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span class="text-sm font-medium">Recaudación verificada</span>
            <ui-icon name="finance" size="md" />
          </div>
          <p class="mt-2.5 text-3xl font-semibold font-display text-emerald-700 dark:text-emerald-400 tabular-nums">
            ${{ formatMoney(stats.kpis.total_revenue_usd) }}
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {{ stats.kpis.verified_payments_count }} pagos confirmados · ${{ formatMoney(stats.kpis.pending_revenue_usd) }} pendientes
          </p>
        </NuxtLink>
      </section>

      <!-- Main Visual Moment + Demographic & Attendance Breakdown (Asymmetric 8/4 grid) -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <!-- Primary Chart: Monthly Financial Collections -->
        <section class="lg:col-span-8 surface-card p-5 flex flex-col justify-between">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
            <div>
              <h2 class="text-base font-semibold font-display text-slate-900 dark:text-slate-50">
                Flujo mensual de recaudación (USD)
              </h2>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Montos reales registrados en PostgreSQL por mes de pago
              </p>
            </div>
            <div class="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span class="inline-flex items-center gap-1.5">
                <span class="w-2.5 h-2.5 rounded-xs bg-blue-900 dark:bg-blue-500" />
                Verificado
              </span>
              <span class="inline-flex items-center gap-1.5">
                <span class="w-2.5 h-2.5 rounded-xs bg-slate-300 dark:bg-slate-600" />
                Pendiente
              </span>
            </div>
          </div>

          <div class="h-56 flex items-end justify-between gap-2 pt-4 border-b border-slate-200 dark:border-slate-800">
            <div
              v-for="(m, idx) in stats.monthly_finance"
              :key="idx"
              class="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group"
              :title="`${monthNames[idx]}: $${formatMoney(m.verified_usd)} verificado / $${formatMoney(m.pending_usd)} pendiente`"
            >
              <div class="w-full flex items-end justify-center gap-1 h-44">
                <div
                  class="w-full max-w-[16px] rounded-t-sm bg-blue-900 dark:bg-blue-500 transition-opacity group-hover:opacity-85"
                  :style="{ height: barHeight(m.verified_usd) }"
                />
                <div
                  class="w-full max-w-[16px] rounded-t-sm bg-slate-300 dark:bg-slate-600 transition-opacity group-hover:opacity-85"
                  :style="{ height: barHeight(m.pending_usd) }"
                />
              </div>
              <span class="text-[11px] text-slate-500 dark:text-slate-400 pb-2 tabular-nums">
                {{ monthNames[idx] }}
              </span>
            </div>
          </div>

          <div class="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Aulas operativas: <strong class="text-slate-700 dark:text-slate-200 tabular-nums">{{ stats.kpis.rooms_total }}</strong></span>
            <span>Tareas activas: <strong class="text-slate-700 dark:text-slate-200 tabular-nums">{{ stats.kpis.assignments_total }}</strong></span>
            <NuxtLink to="/reports" class="font-medium text-blue-900 dark:text-blue-400 hover:underline">
              Ver reportes consolidados
            </NuxtLink>
          </div>
        </section>

        <!-- Secondary Panel: Demographics & Attendance Bars -->
        <section class="lg:col-span-4 surface-card p-5 space-y-5">
          <div>
            <h2 class="text-base font-semibold font-display text-slate-900 dark:text-slate-50">
              Composición estudiantil
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Distribución real de matrícula activa
            </p>
          </div>

          <div class="space-y-3">
            <div>
              <div class="flex justify-between text-xs mb-1">
                <span class="text-slate-600 dark:text-slate-300">Femenino</span>
                <span class="font-medium tabular-nums text-slate-900 dark:text-slate-100">
                  {{ stats.demographics.female }} ({{ pct(stats.demographics.female, stats.kpis.students_total) }}%)
                </span>
              </div>
              <div class="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div class="h-full bg-blue-900 dark:bg-blue-500 rounded-full" :style="{ width: `${pct(stats.demographics.female, stats.kpis.students_total)}%` }" />
              </div>
            </div>

            <div>
              <div class="flex justify-between text-xs mb-1">
                <span class="text-slate-600 dark:text-slate-300">Masculino</span>
                <span class="font-medium tabular-nums text-slate-900 dark:text-slate-100">
                  {{ stats.demographics.male }} ({{ pct(stats.demographics.male, stats.kpis.students_total) }}%)
                </span>
              </div>
              <div class="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div class="h-full bg-amber-600 dark:bg-amber-500 rounded-full" :style="{ width: `${pct(stats.demographics.male, stats.kpis.students_total)}%` }" />
              </div>
            </div>
          </div>

          <div class="pt-4 border-t border-slate-200 dark:border-slate-800">
            <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">Resumen de asistencia</h3>
            <dl class="grid grid-cols-2 gap-2.5 text-xs">
              <div class="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <dt class="text-slate-500 dark:text-slate-400">Presentes</dt>
                <dd class="mt-0.5 text-base font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">{{ stats.attendance.present }}</dd>
              </div>
              <div class="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <dt class="text-slate-500 dark:text-slate-400">Ausentes</dt>
                <dd class="mt-0.5 text-base font-semibold tabular-nums text-rose-600 dark:text-rose-400">{{ stats.attendance.absent }}</dd>
              </div>
              <div class="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <dt class="text-slate-500 dark:text-slate-400">Retrasos</dt>
                <dd class="mt-0.5 text-base font-semibold tabular-nums text-amber-700 dark:text-amber-400">{{ stats.attendance.late }}</dd>
              </div>
              <div class="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <dt class="text-slate-500 dark:text-slate-400">Justificados</dt>
                <dd class="mt-0.5 text-base font-semibold tabular-nums text-slate-700 dark:text-slate-200">{{ stats.attendance.excused }}</dd>
              </div>
            </dl>
          </div>
        </section>
      </div>

      <!-- Operational Feed: Announcements & Upcoming Exams / Recent Audit -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <!-- Real Announcements -->
        <section class="surface-card p-5">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-semibold font-display text-slate-900 dark:text-slate-50">
              Circulares y avisos recientes
            </h2>
            <NuxtLink to="/communication" class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline">
              Gestionar avisos
            </NuxtLink>
          </div>

          <ui-empty-state
            v-if="!stats.announcements?.length"
            icon="communication"
            title="Sin circulares publicadas"
            message="Publica avisos desde el módulo de Comunicación para mantener informada a la comunidad."
          />

          <ul v-else class="divide-y divide-slate-200 dark:divide-slate-800">
            <li v-for="ann in stats.announcements" :key="ann.id" class="py-3 first:pt-0 last:pb-0">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="text-sm font-medium text-slate-900 dark:text-slate-100">{{ ann.title }}</p>
                  <p class="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">{{ ann.body }}</p>
                </div>
                <span class="text-xs text-slate-400 tabular-nums flex-shrink-0">
                  {{ formatDate(ann.published_at || ann.created_at) }}
                </span>
              </div>
            </li>
          </ul>
        </section>

        <!-- Real Recent Audit / Upcoming Exams -->
        <section class="surface-card p-5">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-semibold font-display text-slate-900 dark:text-slate-50">
              {{ isAdminOrCoord ? 'Actividad reciente de auditoría' : 'Próximas evaluaciones' }}
            </h2>
            <NuxtLink
              :to="isAdminOrCoord ? '/audit-logs' : '/exams'"
              class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline"
            >
              Ver historial
            </NuxtLink>
          </div>

          <template v-if="isAdminOrCoord">
            <ui-empty-state
              v-if="!stats.recent_audit?.length"
              icon="audit"
              title="Sin eventos recientes"
              message="Los cambios en calificaciones, pagos, estudiantes y respaldos aparecerán aquí."
            />
            <ul v-else class="divide-y divide-slate-200 dark:divide-slate-800">
              <li v-for="log in stats.recent_audit" :key="log.id" class="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3 text-xs">
                <div class="min-w-0">
                  <p class="font-medium text-slate-900 dark:text-slate-100">
                    {{ log.action }} · <span class="font-mono text-slate-600 dark:text-slate-300">{{ log.table_name }}</span>
                  </p>
                  <p class="text-slate-500 dark:text-slate-400 truncate mt-0.5">{{ log.notes || log.email }}</p>
                </div>
                <span class="text-slate-400 tabular-nums flex-shrink-0">{{ formatDate(log.occurred_at) }}</span>
              </li>
            </ul>
          </template>

          <template v-else>
            <ui-empty-state
              v-if="!stats.upcoming_exams?.length"
              icon="exams"
              title="Sin evaluaciones programadas"
              message="Crea evaluaciones desde el módulo de Exámenes."
            />
            <ul v-else class="divide-y divide-slate-200 dark:divide-slate-800">
              <li v-for="ex in stats.upcoming_exams" :key="ex.id" class="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs">
                <div class="min-w-0">
                  <p class="font-medium text-slate-900 dark:text-slate-100 truncate">{{ ex.title }}</p>
                  <p class="text-slate-500 dark:text-slate-400 mt-0.5">Puntaje máximo: {{ ex.total_marks }}</p>
                </div>
                <span class="text-slate-500 dark:text-slate-300 tabular-nums flex-shrink-0">{{ formatDate(ex.exam_date) }}</span>
              </li>
            </ul>
          </template>
        </section>
      </div>
    </template>

    <!-- STUDENT / PARENT PERSONALIZED VIEW (100% REAL DATA) -->
    <template v-else-if="stats && isStudentOrParent">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="surface-card p-5">
          <p class="text-sm font-medium text-slate-500 dark:text-slate-400">Estudiantes vinculados</p>
          <p class="mt-2 text-3xl font-semibold font-display tabular-nums text-slate-900 dark:text-slate-50">
            {{ stats.personal?.students?.length || 0 }}
          </p>
        </div>
        <div class="surface-card p-5">
          <p class="text-sm font-medium text-slate-500 dark:text-slate-400">Evaluaciones registradas</p>
          <p class="mt-2 text-3xl font-semibold font-display tabular-nums text-slate-900 dark:text-slate-50">
            {{ stats.personal?.recent_grades?.length || 0 }}
          </p>
        </div>
        <div class="surface-card p-5">
          <p class="text-sm font-medium text-slate-500 dark:text-slate-400">Cuotas pendientes</p>
          <p class="mt-2 text-3xl font-semibold font-display tabular-nums text-slate-900 dark:text-slate-50">
            {{ pendingPersonalFees }}
          </p>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section class="surface-card p-5">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-semibold font-display">Calificaciones recientes</h2>
            <NuxtLink to="/grades" class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline">Ver todas</NuxtLink>
          </div>
          <ui-empty-state
            v-if="!stats.personal?.recent_grades?.length"
            icon="grades"
            title="Sin calificaciones registradas"
            message="Las evaluaciones calificadas aparecerán automáticamente aquí."
          />
          <ul v-else class="divide-y divide-slate-200 dark:divide-slate-800">
            <li v-for="g in stats.personal.recent_grades" :key="g.id" class="py-2.5 flex items-center justify-between text-sm">
              <div>
                <p class="font-medium text-slate-900 dark:text-slate-100">{{ g.exam_title || 'Evaluación' }}</p>
                <p class="text-xs text-slate-500">{{ formatDate(g.exam_date) }}</p>
              </div>
              <span class="font-semibold tabular-nums text-blue-900 dark:text-blue-400">
                {{ g.marks_obtained }} / {{ g.total_marks }}
              </span>
            </li>
          </ul>
        </section>

        <section class="surface-card p-5">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-semibold font-display">Bloques de horario</h2>
            <NuxtLink to="/schedules" class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline">Horario completo</NuxtLink>
          </div>
          <ui-empty-state
            v-if="!stats.personal?.today_schedule?.length"
            icon="schedules"
            title="Sin horario asignado"
            message="Consulta el horario semanal completo desde el menú lateral."
          />
          <ul v-else class="divide-y divide-slate-200 dark:divide-slate-800">
            <li v-for="slot in stats.personal.today_schedule" :key="slot.id" class="py-2.5 flex items-center justify-between text-sm">
              <div>
                <p class="font-medium text-slate-900 dark:text-slate-100">{{ slot.subject_name || 'Asignatura' }}</p>
                <p class="text-xs text-slate-500">{{ slot.room_name || 'Aula' }} · {{ slot.day_of_week }}</p>
              </div>
              <span class="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                {{ String(slot.start_time || '').slice(0, 5) }} - {{ String(slot.end_time || '').slice(0, 5) }}
              </span>
            </li>
          </ul>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/composables/useApi'

const authStore = useAuthStore()
const api = useApi()

const stats = ref<any>(null)
const loading = ref(true)
const loadError = ref('')

const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

const currentRole = computed(() => authStore.userRole || authStore.user?.role || '')
const isAdminOrCoord = computed(() => ['admin', 'coordinator', 'control_estudio'].includes(currentRole.value))
const isStudentOrParent = computed(() => ['student', 'parent'].includes(currentRole.value))

const pageTitle = computed(() => {
  if (currentRole.value === 'parent') return 'Portal de Representantes'
  if (currentRole.value === 'student') return 'Portal Estudiantil'
  if (currentRole.value === 'teacher') return 'Panel Docente'
  return 'Panel Institucional'
})

const formattedCurrentDate = computed(() => {
  const now = new Date()
  const str = now.toLocaleDateString('es-VE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return str.charAt(0).toUpperCase() + str.slice(1)
})

const maxMonthlyVal = computed(() => {
  const list = stats.value?.monthly_finance || []
  let max = 1
  for (const m of list) {
    max = Math.max(max, Number(m.verified_usd || 0), Number(m.pending_usd || 0))
  }
  return max
})

const pendingPersonalFees = computed(() => {
  const fees = stats.value?.personal?.fees || []
  return fees.filter((f: any) => ['pending', 'overdue', 'partial'].includes(f.status)).length
})

const barHeight = (val: number) => {
  const n = Number(val || 0)
  if (n <= 0) return '3px'
  return `${Math.max(8, Math.round((n / maxMonthlyVal.value) * 100))}%`
}

const pct = (part: number, total: number) => {
  if (!total) return 0
  return Math.round((part / total) * 100)
}

const formatMoney = (val: number) => Number(val || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const formatDate = (iso?: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return String(iso)
  return d.toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' })
}

const loadStats = async () => {
  loading.value = true
  loadError.value = ''
  try {
    stats.value = await api.get('dashboard-stats')
  } catch (err: any) {
    loadError.value = err?.data?.message || err?.message || 'No se pudieron cargar las métricas del panel.'
  } finally {
    loading.value = false
  }
}

onMounted(loadStats)
</script>
