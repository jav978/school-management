<template>
  <aside
    class="h-full w-full bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between"
    aria-label="Navegación principal"
  >
    <div class="flex-1 flex flex-col min-h-0">
      <!-- Institutional Brand Header -->
      <div class="px-4 h-16 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-shrink-0">
        <NuxtLink to="/dashboard" class="flex items-center gap-3 min-w-0 flex-1 rounded-lg focus-visible:outline-none">
          <div class="w-9 h-9 rounded-lg bg-slate-50 dark:bg-slate-800 p-1 flex items-center justify-center flex-shrink-0 border border-slate-200 dark:border-slate-700 overflow-hidden">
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
              {{ institution.system_subtitle || 'Gestión Escolar' }}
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

      <!-- Domain-Grouped Navigation Menu -->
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
            class="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white transition-colors duration-150"
            active-class="bg-blue-900/10 dark:bg-blue-500/15 !text-blue-900 dark:!text-blue-300 font-semibold"
          >
            <ui-icon :name="item.icon" size="md" class="opacity-80" />
            <span class="truncate">{{ t(item.key, item.fallback) }}</span>
          </NuxtLink>
        </div>
      </nav>
    </div>

    <!-- Clean Institutional Footer -->
    <div class="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 flex-shrink-0">
      <span>MPPE · Local</span>
      <span class="tabular-nums font-medium">v2.0</span>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useLanguage } from '~/composables/useLanguage'
import { useInstitution } from '~/composables/useInstitution'
import { resolvePhotoUrl } from '~/composables/usePhotoUrl'

defineEmits(['close'])

const authStore = useAuthStore()
const { t } = useLanguage()
const { institution, fetchInstitution } = useInstitution()

onMounted(() => {
  fetchInstitution()
})

interface NavItem {
  path: string
  key: string
  fallback: string
  icon: string
  roles: string[]
}

interface NavSection {
  id: string
  title: string
  items: NavItem[]
}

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
      { path: '/students', key: 'students', fallback: 'Estudiantes', icon: 'students', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher'] },
      { path: '/parents', key: 'parents', fallback: 'Representantes', icon: 'parents', roles: ['admin', 'staff', 'control_estudio', 'coordinator'] },
      { path: '/teachers', key: 'teachers', fallback: 'Docentes', icon: 'teachers', roles: ['admin', 'staff', 'control_estudio', 'coordinator'] },
      { path: '/staff', key: 'staff', fallback: 'Personal', icon: 'staff', roles: ['admin', 'staff', 'control_estudio', 'coordinator'] }
    ]
  },
  {
    id: 'academic',
    title: 'Gestión académica',
    items: [
      { path: '/academic-years', key: 'academicYears', fallback: 'Años y Lapsos', icon: 'academicYears', roles: ['admin', 'staff', 'control_estudio', 'coordinator'] },
      { path: '/subjects', key: 'subjects', fallback: 'Materias', icon: 'subjects', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher', 'student'] },
      { path: '/classrooms', key: 'classrooms', fallback: 'Aulas', icon: 'classrooms', roles: ['admin', 'staff', 'control_estudio', 'coordinator'] },
      { path: '/schedules', key: 'schedules', fallback: 'Horarios', icon: 'schedules', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] },
      { path: '/planning', key: 'planning', fallback: 'Planificación', icon: 'planning', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher'] },
      { path: '/assignments', key: 'assignments', fallback: 'Tareas y Entregas', icon: 'assignments', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] },
      { path: '/exams', key: 'exams', fallback: 'Exámenes', icon: 'exams', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher'] },
      { path: '/video-exams', key: 'videoExams', fallback: 'Videoexámenes', icon: 'video', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] }
    ]
  },
  {
    id: 'evaluation',
    title: 'Evaluación y documentos',
    items: [
      { path: '/grades', key: 'grades', fallback: 'Calificaciones', icon: 'grades', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] },
      { path: '/distinctions', key: 'distinctions', fallback: 'Estudiantes Sobresalientes', icon: 'trophy', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] },
      { path: '/attendance', key: 'attendance', fallback: 'Asistencia', icon: 'attendance', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] },
      { path: '/behavior', key: 'behavior', fallback: 'Incidencias y Convivencia', icon: 'behavior', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] },
      { path: '/boletas', key: 'boletas', fallback: 'Boletas de Notas', icon: 'boletas', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] },
      { path: '/specialist-boletas', key: 'specialistBoletas', fallback: 'Boletas Especialistas', icon: 'paperclip', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] },
      { path: '/certificates', key: 'certificates', fallback: 'Diplomas y Certificados', icon: 'certificates', roles: ['admin', 'staff', 'control_estudio', 'coordinator'] },
      { path: '/idcards', key: 'idcards', fallback: 'Carnets Escolares', icon: 'idcards', roles: ['admin', 'staff', 'control_estudio', 'coordinator'] },
      { path: '/supplies', key: 'supplies', fallback: 'Útiles Escolares', icon: 'supplies', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] }
    ]
  },
  {
    id: 'admin',
    title: 'Administración',
    items: [
      { path: '/finance', key: 'finance', fallback: 'Finanzas y Cobranzas', icon: 'finance', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'parent'] },
      { path: '/communication', key: 'communication', fallback: 'Comunicación y Avisos', icon: 'communication', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] },
      { path: '/help', key: 'help', fallback: 'Videos de Ayuda', icon: 'video', roles: ['admin', 'staff', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'] },
      { path: '/reports', key: 'reports', fallback: 'Reportes', icon: 'reports', roles: ['admin', 'staff', 'control_estudio', 'coordinator'] },
      { path: '/feedback', key: 'feedback', fallback: 'Satisfacción', icon: 'feedback', roles: ['admin', 'staff', 'control_estudio', 'coordinator'] }
    ]
  },
  {
    id: 'system',
    title: 'Sistema',
    items: [
      { path: '/users', key: 'users', fallback: 'Usuarios y Roles', icon: 'users', roles: ['admin'] },
      { path: '/audit-logs', key: 'auditLogs', fallback: 'Auditoría', icon: 'audit', roles: ['admin', 'control_estudio', 'coordinator'] },
      { path: '/backups', key: 'backups', fallback: 'Respaldos', icon: 'backups', roles: ['admin'] },
      { path: '/settings', key: 'settings', fallback: 'Configuración', icon: 'settings', roles: ['admin', 'coordinator'] },
      { path: '/documentation', key: 'documentation', fallback: 'Documentación', icon: 'documentation', roles: ['admin', 'control_estudio', 'coordinator'] }
    ]
  }
]

const currentRole = computed(() => authStore.userRole || authStore.user?.role || '')

const visibleSections = computed(() => {
  const role = currentRole.value
  return navSections
    .map(sec => ({
      ...sec,
      items: sec.items.filter(item => role === 'admin' || item.roles.includes(role))
    }))
    .filter(sec => sec.items.length > 0)
})
</script>
