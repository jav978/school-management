<template>
  <aside
    class="h-full w-full bg-[var(--bg-surface)] text-[var(--text-main)] border-r border-[var(--border-color)] flex flex-col justify-between"
    aria-label="Navegación principal"
  >
    <div class="flex-1 flex flex-col min-h-0">
      <!-- Institutional Brand Header -->
      <div class="px-4 h-16 border-b border-[var(--border-color)] flex items-center justify-between gap-2 flex-shrink-0">
        <NuxtLink to="/dashboard" class="flex items-center gap-3 min-w-0 flex-1 rounded-lg focus-visible:outline-none">
          <div class="w-9 h-9 rounded-lg bg-[var(--bg-alt)] p-1 flex items-center justify-center flex-shrink-0 border border-[var(--border-color)] overflow-hidden">
            <img
              :src="resolvePhotoUrl(institution.logo_url) || '/logocolegio.png'"
              :alt="institution.name || 'Logo U.E. Santa Luisa'"
              data-testid="sidebar-logo"
              class="w-full h-full object-contain"
            />
          </div>
          <div class="flex flex-col min-w-0 flex-1">
            <span
              data-testid="sidebar-school-name"
              class="text-sm font-semibold font-display text-slate-900 dark:text-slate-50 leading-tight truncate"
            >
              {{ institution.name || 'U.E. Colegio Santa Luisa' }}
            </span>
            <span
              data-testid="sidebar-system-subtitle"
              class="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5"
            >
              {{ roleScopeLabel }}
            </span>
          </div>
        </NuxtLink>

        <button
          type="button"
          aria-label="Cerrar menú lateral"
          @click="$emit('close')"
          class="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <ui-icon name="x" size="md" />
        </button>
      </div>

      <!-- Domain-Grouped Role-Delimited Navigation Menu -->
      <nav class="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        <div v-for="section in visibleSections" :key="section.id" class="space-y-1">
          <p
            v-if="section.title"
            class="px-2.5 pb-1 text-xs font-medium text-slate-500 dark:text-slate-400 select-none"
          >
            {{ section.title }}
          </p>

          <NuxtLink
            v-for="item in section.items"
            :key="item.path"
            :to="item.path"
            class="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-heading)] transition-colors duration-150"
            active-class="!bg-[var(--primary-soft)] !text-[var(--info)] font-semibold"
          >
            <ui-icon :name="item.icon" size="md" class="opacity-80 flex-shrink-0" />
            <span class="truncate">{{ t(item.key, item.fallback) }}</span>
          </NuxtLink>
        </div>
      </nav>
    </div>

    <!-- Clean NexusAcademix Footer + Role-Scoped Manual Link -->
    <div class="px-3 py-2.5 border-t border-[var(--border-color)] space-y-2 flex-shrink-0">
      <a
        :href="roleManualUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[var(--primary)] bg-[var(--primary-soft)] hover:opacity-90 transition-opacity"
      >
        <span class="inline-flex items-center gap-2 truncate">
          <ui-icon name="documentation" size="sm" class="flex-shrink-0" />
          <span class="truncate">Manual ({{ roleManualLabel }})</span>
        </span>
        <ui-icon name="arrowRight" size="xs" class="flex-shrink-0 opacity-80" />
      </a>
      <div class="px-1 flex items-center justify-between text-xs text-[var(--text-muted)]">
        <span>NexusAcademix · 2026–2027</span>
        <span class="tabular-nums font-medium">v2.2</span>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useLanguage } from '~/composables/useLanguage'
import { useInstitution } from '~/composables/useInstitution'
import { useActiveStudent } from '~/composables/useActiveStudent'
import { resolvePhotoUrl } from '~/composables/usePhotoUrl'

defineEmits(['close'])

const authStore = useAuthStore()
const { t } = useLanguage()
const { activeStudent } = useActiveStudent()
const { institution, videoExamsEnabled, fetchInstitution } = useInstitution()

onMounted(() => {
  fetchInstitution()
})

interface NavItem {
  path: string
  key: string
  fallback: string
  icon: string
  roles: string[]
  teacherCapability?: 'can_access_supplies' | 'can_access_behavior' | 'can_access_specialist_boletas' | 'is_homeroom_or_classroom'
}

interface NavSection {
  id: string
  title: string
  items: NavItem[]
}

const currentRole = computed(() => authStore.userRole || authStore.user?.role || '')
const caps = computed<Record<string, any>>(() => authStore.user?.capabilities || {})

const roleScopeLabel = computed(() => {
  const r = currentRole.value
  if (r === 'admin') return 'Superusuario · Dirección'
  if (r === 'control_estudio') return 'Control de Estudios'
  if (r === 'coordinator') return 'Coordinación Académica'
  if (r === 'staff') return 'Administración y Cobranzas'
  if (r === 'teacher') {
    if (caps.value?.homeroom_class?.grade_name) {
      return `Prof. Guía · ${caps.value.homeroom_class.grade_name}`
    }
    if (caps.value?.is_classroom_teacher) return 'Docente de Aula'
    return 'Docente Especialista'
  }
  if (r === 'parent') return 'Portal Representante'
  if (r === 'student') return 'Portal Estudiantil'
  return institution.value?.system_subtitle || 'Gestión Escolar'
})

const navSections: NavSection[] = [
  {
    id: 'home',
    title: '',
    items: [
      { path: '/dashboard', key: 'dashboard', fallback: 'Panel Principal', icon: 'dashboard', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] }
    ]
  },
  {
    id: 'community',
    title: 'Comunidad escolar',
    items: [
      { path: '/students', key: 'students', fallback: 'Estudiantes', icon: 'students', roles: ['admin', 'control_estudio', 'coordinator', 'teacher', 'staff'] },
      { path: '/parents', key: 'parents', fallback: 'Representantes', icon: 'parents', roles: ['admin', 'control_estudio', 'coordinator', 'staff'] },
      { path: '/teachers', key: 'teachers', fallback: 'Docentes', icon: 'teachers', roles: ['admin', 'control_estudio', 'coordinator'] },
      { path: '/staff', key: 'staff', fallback: 'Personal y RRHH', icon: 'staff', roles: ['admin'] }
    ]
  },
  {
    id: 'academic',
    title: 'Gestión académica',
    items: [
      { path: '/academic-years', key: 'academicYears', fallback: 'Años y Lapsos', icon: 'academicYears', roles: ['admin', 'control_estudio'] },
      { path: '/subjects', key: 'subjects', fallback: 'Materias y Cátedras', icon: 'subjects', roles: ['admin', 'control_estudio', 'coordinator', 'teacher', 'student'] },
      { path: '/teacher-requests', key: 'teacherRequests', fallback: 'Solicitudes de Carga', icon: 'checkSquare', roles: ['admin', 'control_estudio', 'coordinator', 'teacher'] },
      { path: '/classrooms', key: 'classrooms', fallback: 'Aulas y Secciones', icon: 'classrooms', roles: ['admin', 'control_estudio'] },
      { path: '/schedules', key: 'schedules', fallback: 'Horarios', icon: 'schedules', roles: ['admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] },
      { path: '/calendar', key: 'calendar', fallback: 'Calendario MPPE', icon: 'calendar', roles: ['admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] },
      { path: '/planning', key: 'planning', fallback: 'Planificación', icon: 'planning', roles: ['admin', 'coordinator', 'teacher'] },
      { path: '/instruments', key: 'instruments', fallback: 'Instrumentos Evaluativos', icon: 'fileText', roles: ['admin', 'control_estudio', 'coordinator', 'teacher'] },
      { path: '/assignments', key: 'assignments', fallback: 'Tareas y Entregas', icon: 'assignments', roles: ['admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] },
      { path: '/exams', key: 'exams', fallback: 'Exámenes', icon: 'exams', roles: ['admin', 'coordinator', 'teacher', 'student'] },
      { path: '/video-exams', key: 'videoExams', fallback: 'Videoexámenes', icon: 'video', roles: ['admin', 'coordinator', 'teacher', 'student', 'parent'] }
    ]
  },
  {
    id: 'evaluation',
    title: 'Evaluación y documentos',
    items: [
      { path: '/grades', key: 'grades', fallback: 'Calificaciones', icon: 'grades', roles: ['admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] },
      { path: '/distinctions', key: 'distinctions', fallback: 'Sobresalientes', icon: 'trophy', roles: ['admin', 'control_estudio', 'coordinator'] },
      { path: '/attendance', key: 'attendance', fallback: 'Asistencia', icon: 'attendance', roles: ['admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] },
      {
        path: '/behavior',
        key: 'behavior',
        fallback: 'Convivencia Escolar',
        icon: 'behavior',
        roles: ['admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'],
        teacherCapability: 'can_access_behavior'
      },
      {
        path: '/boletas',
        key: 'boletas',
        fallback: 'Boletas de Notas',
        icon: 'boletas',
        roles: ['admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'],
        teacherCapability: 'is_homeroom_or_classroom'
      },
      {
        path: '/specialist-boletas',
        key: 'specialistBoletas',
        fallback: 'Boletas Especialistas',
        icon: 'paperclip',
        roles: ['admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'],
        teacherCapability: 'can_access_specialist_boletas'
      },
      { path: '/certificates', key: 'certificates', fallback: 'Diplomas y Constancias', icon: 'certificates', roles: ['admin', 'control_estudio'] },
      { path: '/certificaciones-emg', key: 'certificacionesEmg', fallback: 'Certif. Notas EMG (31059)', icon: 'fileText', roles: ['admin', 'control_estudio'] },
      { path: '/idcards', key: 'idcards', fallback: 'Carnets Escolares', icon: 'idcards', roles: ['admin', 'control_estudio'] },
      {
        path: '/supplies',
        key: 'supplies',
        fallback: 'Útiles Escolares',
        icon: 'supplies',
        roles: ['admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'],
        teacherCapability: 'can_access_supplies'
      }
    ]
  },
  {
    id: 'communication_reports',
    title: 'Comunicación y reportes',
    items: [
      { path: '/finance', key: 'finance', fallback: 'Finanzas y Cobranzas', icon: 'finance', roles: ['admin', 'staff', 'parent'] },
      { path: '/communication', key: 'communication', fallback: 'Avisos y Mensajería', icon: 'communication', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] },
      { path: '/help', key: 'help', fallback: 'Videos de Ayuda', icon: 'video', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] },
      { path: '/marco-legal', key: 'legalLibrary', fallback: 'Marco Legal y Actas', icon: 'shieldCheck', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] },
      { path: '/reports', key: 'reports', fallback: 'Reportes PDF', icon: 'reports', roles: ['admin', 'control_estudio', 'coordinator'] },
      { path: '/feedback', key: 'feedback', fallback: 'Satisfacción', icon: 'feedback', roles: ['admin', 'coordinator'] }
    ]
  },
  {
    id: 'system',
    title: 'Dirección y sistema',
    items: [
      { path: '/users', key: 'users', fallback: 'Usuarios y 2FA', icon: 'users', roles: ['admin'] },
      { path: '/audit-logs', key: 'auditLogs', fallback: 'Auditoría', icon: 'audit', roles: ['admin'] },
      { path: '/backups', key: 'backups', fallback: 'Respaldos y Datos', icon: 'backups', roles: ['admin', 'control_estudio'] },
      { path: '/settings', key: 'settings', fallback: 'Configuración', icon: 'settings', roles: ['admin'] },
      { path: '/documentation', key: 'documentation', fallback: 'Documentación', icon: 'documentation', roles: ['admin', 'control_estudio', 'coordinator'] }
    ]
  }
]

function teacherCanSeeItem(item: NavItem): boolean {
  if (!item.teacherCapability) return true
  const c = caps.value || {}
  if (item.teacherCapability === 'is_homeroom_or_classroom') {
    return Boolean(c.is_homeroom_teacher || c.is_classroom_teacher)
  }
  return Boolean(c[item.teacherCapability])
}

const roleManualUrl = computed(() => {
  const role = currentRole.value || 'student'
  const map: Record<string, string> = {
    student: '/manual/estudiante/inicio/',
    parent: '/manual/representante/inicio/',
    teacher: '/manual/docente/inicio/',
    control_estudio: '/manual/control-estudio/visto-bueno/',
    coordinator: '/manual/control-estudio/visto-bueno/',
    staff: '/manual/administrador/finanzas-respaldos/',
    admin: '/manual/'
  }
  return map[role] || '/manual/'
})

const roleManualLabel = computed(() => {
  const role = currentRole.value || 'student'
  const map: Record<string, string> = {
    student: 'Estudiante',
    parent: 'Representante',
    teacher: 'Docente',
    control_estudio: 'Control Est.',
    coordinator: 'Coordinación',
    staff: 'Administración',
    admin: 'Todo'
  }
  return map[role] || 'Guía'
})

const visibleSections = computed(() => {
  const role = currentRole.value
  return navSections
    .map(sec => ({
      ...sec,
      items: sec.items.filter(item => {
        if (item.path === '/video-exams' && !videoExamsEnabled.value) return false
        if (item.path === '/help' && institution.value?.settings?.help_videos_enabled !== true) return false
        if (item.path === '/specialist-boletas' && ['parent', 'student'].includes(role) && activeStudent?.value?.level === 'media') {
          return false
        }
        if (role === 'admin') return true
        if (!item.roles.includes(role)) return false
        if (role === 'teacher') return teacherCanSeeItem(item)
        return true
      })
    }))
    .filter(sec => sec.items.length > 0)
})
</script>
