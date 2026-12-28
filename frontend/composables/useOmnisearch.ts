import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useApi } from '~/composables/useApi'
import { useAuthStore } from '~/stores/auth'

export interface SearchResultItem {
  id: string | number
  title: string
  subtitle: string
  badge?: string
  category: 'module' | 'student' | 'teacher' | 'subject'
  categoryLabel: string
  icon: string
  path: string
  allowedRoles?: string[]
  meta?: any
}

export function normalizeSearchText(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function scoreMultiTokenMatch(haystackRaw: string, queryNorm: string, tokens: string[]): number {
  const hay = normalizeSearchText(haystackRaw)
  if (!hay || tokens.length === 0) return 0
  // Every typed token must match somewhere in the normalized haystack
  for (const tok of tokens) {
    if (!hay.includes(tok)) return 0
  }
  let score = 10
  if (hay.startsWith(queryNorm)) score += 60
  else if (hay.includes(queryNorm)) score += 35
  // Bonus when every token matches at a word start
  const words = hay.split(' ')
  const prefixHits = tokens.filter(tok => words.some(w => w.startsWith(tok))).length
  score += prefixHits * 12
  return score
}

// Role-aware system modules catalog (matches Sidebar.vue & auth.global.ts)
const systemModules: SearchResultItem[] = [
  {
    id: 'mod-dashboard',
    title: 'Panel Principal / Dashboard',
    subtitle: 'Métricas institucionales, semáforo de solvencia y accesos rápidos',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'dashboard',
    path: '/dashboard'
  },
  {
    id: 'mod-students',
    title: 'Estudiantes y Nómina Activa',
    subtitle: 'Matrícula oficial, expedientes, grados y fichas académicas',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'students',
    path: '/students',
    allowedRoles: ['admin', 'control_estudio', 'coordinator', 'teacher', 'staff']
  },
  {
    id: 'mod-enrollment',
    title: 'Planilla Oficial de Matrícula',
    subtitle: 'Formulario de inscripción escolar con foto carnet oficial MPPE',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'fileText',
    path: '/students/enrollment-form',
    allowedRoles: ['admin', 'control_estudio']
  },
  {
    id: 'mod-parents',
    title: 'Padres y Representantes',
    subtitle: 'Directorio de representantes legales, teléfonos y vínculos familiares',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'user',
    path: '/parents',
    allowedRoles: ['admin', 'control_estudio', 'coordinator', 'staff']
  },
  {
    id: 'mod-teachers',
    title: 'Cuerpo Docente',
    subtitle: 'Profesores titulares, cátedras y especialidades',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'teachers',
    path: '/teachers',
    allowedRoles: ['admin', 'control_estudio', 'coordinator']
  },
  {
    id: 'mod-staff',
    title: 'Personal Administrativo y Obrero',
    subtitle: 'Control de nómina interna y personal de apoyo',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'staff',
    path: '/staff',
    allowedRoles: ['admin']
  },
  {
    id: 'mod-schedules',
    title: 'Horarios Escolares',
    subtitle: 'Cronograma semanal, bloques de 45 min y carga horaria',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'schedules',
    path: '/schedules'
  },
  {
    id: 'mod-grades',
    title: 'Calificaciones y Registro Lineal',
    subtitle: 'Escala vigesimal 0–20, cualitativa C/P/I y sábana PDF',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'grades',
    path: '/grades',
    allowedRoles: ['admin', 'control_estudio', 'coordinator', 'teacher', 'parent', 'student']
  },
  {
    id: 'mod-attendance',
    title: 'Control de Asistencia',
    subtitle: 'Pase de lista diario, tardanzas e inasistencias',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'attendance',
    path: '/attendance'
  },
  {
    id: 'mod-behavior',
    title: 'Convivencia Escolar e Incidencias',
    subtitle: 'Seguimiento conductual, reportes de aula y acuerdos',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'behavior',
    path: '/behavior'
  },
  {
    id: 'mod-boletas',
    title: 'Boletas de Calificaciones',
    subtitle: 'Boletines oficiales con verificación QR y PDF vectorial',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'boletas',
    path: '/boletas',
    allowedRoles: ['admin', 'control_estudio', 'coordinator', 'teacher', 'parent', 'student']
  },
  {
    id: 'mod-specialist-boletas',
    title: 'Boletas de Especialistas',
    subtitle: 'Informes cualitativos de Educación Inicial y Primaria (1° a 6° Grado)',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'paperclip',
    path: '/specialist-boletas',
    allowedRoles: ['admin', 'control_estudio', 'coordinator', 'teacher', 'parent', 'student']
  },
  {
    id: 'mod-subjects',
    title: 'Materias y Cátedras',
    subtitle: 'Asignaturas curriculares por grado y año escolar',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'subjects',
    path: '/subjects'
  },
  {
    id: 'mod-planning',
    title: 'Planificación Académica',
    subtitle: 'Planes de evaluación, ponderaciones y carpeta pedagógica PDF',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'planning',
    path: '/planning',
    allowedRoles: ['admin', 'coordinator', 'teacher']
  },
  {
    id: 'mod-instruments',
    title: 'Instrumentos Evaluativos MPPE',
    subtitle: 'Rúbricas, escalas de estimación y listas de cotejo',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'clipboard',
    path: '/instruments',
    allowedRoles: ['admin', 'control_estudio', 'coordinator', 'teacher']
  },
  {
    id: 'mod-assignments',
    title: 'Tareas y Entregas',
    subtitle: 'Actividades académicas asignadas y entregas estudiantiles',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'assignments',
    path: '/assignments'
  },
  {
    id: 'mod-exams',
    title: 'Generador de Exámenes',
    subtitle: 'Evaluaciones, pruebas escritas y ponderaciones',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'exams',
    path: '/exams',
    allowedRoles: ['admin', 'coordinator', 'teacher']
  },
  {
    id: 'mod-certificates',
    title: 'Certificados de Notas EMG 31059',
    subtitle: 'Certificación oficial MPPE formato Oficio con QR',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'award',
    path: '/certificates',
    allowedRoles: ['admin', 'control_estudio']
  },
  {
    id: 'mod-idcards',
    title: 'Carnets Escolares',
    subtitle: 'Credenciales estudiantiles con foto y código QR',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'idcards',
    path: '/idcards',
    allowedRoles: ['admin', 'control_estudio']
  },
  {
    id: 'mod-reports',
    title: 'Reportes Institucionales PDF',
    subtitle: 'Emisión oficial A4, estadísticas y actas',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'reports',
    path: '/reports',
    allowedRoles: ['admin', 'control_estudio', 'coordinator']
  },
  {
    id: 'mod-finance',
    title: 'Finanzas, Cobranzas y Solvencia',
    subtitle: 'Conciliación de pagos, semáforo de solvencia, mensualidades y recibos A4',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'finance',
    path: '/finance',
    allowedRoles: ['admin', 'staff', 'parent']
  },
  {
    id: 'mod-communication',
    title: 'Avisos y Cartelera Escolar',
    subtitle: 'Circulares, mensajería interna y anuncios',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'communication',
    path: '/communication'
  },
  {
    id: 'mod-users',
    title: 'Usuarios y Accesos (2FA)',
    subtitle: 'Gestión de cuentas, activación familiar y Telegram 2FA',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'users',
    path: '/users',
    allowedRoles: ['admin']
  },
  {
    id: 'mod-backups',
    title: 'Respaldos y Migración SQL/Excel',
    subtitle: 'Exportación e importación controlada de base de datos',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'database',
    path: '/backups',
    allowedRoles: ['admin']
  },
  {
    id: 'mod-settings',
    title: 'Configuración Institucional',
    subtitle: 'Datos del plantel, branding multi-colegio y parámetros',
    category: 'module',
    categoryLabel: 'Módulo',
    icon: 'settings',
    path: '/settings',
    allowedRoles: ['admin']
  }
]

// Shared reactive index state across Header desktop/mobile instances
const query = ref('')
const isLoading = ref(false)
const studentsCache = ref<any[]>([])
const teachersCache = ref<any[]>([])
const subjectsCache = ref<any[]>([])
const classMap = ref<Record<number, string>>({})
const loadedForUserKey = ref<string>('')

export const useOmnisearch = () => {
  const router = useRouter()
  const api = useApi()
  const authStore = useAuthStore()

  const currentRole = computed(() => authStore.userRole || authStore.user?.role || '')
  const currentUserKey = computed(() => `${authStore.user?.id || 'anon'}:${currentRole.value}`)

  const allowedModules = computed(() => {
    const role = currentRole.value
    return systemModules.filter(m => !m.allowedRoles || !role || m.allowedRoles.includes(role))
  })

  const preloadIndex = async (force = false) => {
    if (!authStore.isLoggedIn) return
    if (!force && loadedForUserKey.value === currentUserKey.value && studentsCache.value.length > 0) return

    isLoading.value = true
    try {
      const role = currentRole.value
      const canLoadTeachers = ['admin', 'control_estudio', 'coordinator'].includes(role)
      const canLoadStudents = ['admin', 'control_estudio', 'coordinator', 'teacher', 'staff', 'parent', 'student'].includes(role)

      const [resClasses, resStudents, resTeachers, resSubjects] = await Promise.allSettled([
        api.get('classes?$limit=100').catch(() => ({ data: [] })),
        canLoadStudents ? api.get('students?$limit=500').catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
        canLoadTeachers ? api.get('teachers?$limit=200').catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
        api.get('subjects?$limit=200').catch(() => ({ data: [] }))
      ])

      const nextClassMap: Record<number, string> = {}
      if (resClasses.status === 'fulfilled' && resClasses.value) {
        const rawCl = resClasses.value.data || resClasses.value || []
        if (Array.isArray(rawCl)) {
          for (const c of rawCl) {
            if (c?.id) nextClassMap[Number(c.id)] = c.name || c.grade_name || ''
          }
        }
      }
      classMap.value = nextClassMap

      if (resStudents.status === 'fulfilled' && resStudents.value) {
        const raw = resStudents.value.data || resStudents.value
        studentsCache.value = Array.isArray(raw) ? raw : []
      }

      if (resTeachers.status === 'fulfilled' && resTeachers.value) {
        const raw = resTeachers.value.data || resTeachers.value
        teachersCache.value = Array.isArray(raw) ? raw : []
      }

      if (resSubjects.status === 'fulfilled' && resSubjects.value) {
        const raw = resSubjects.value.data || resSubjects.value
        subjectsCache.value = Array.isArray(raw) ? raw : []
      }

      loadedForUserKey.value = currentUserKey.value
    } catch (_) {
      // Graceful fallback
    } finally {
      isLoading.value = false
    }
  }

  // Automatically reload index if user logs in / switches role
  watch(currentUserKey, (nextKey, prevKey) => {
    if (nextKey !== prevKey && authStore.isLoggedIn) {
      studentsCache.value = []
      teachersCache.value = []
      subjectsCache.value = []
      loadedForUserKey.value = ''
      preloadIndex(true)
    }
  })

  const searchResults = computed(() => {
    const qNorm = normalizeSearchText(query.value)
    const tokens = qNorm ? qNorm.split(' ').filter(Boolean) : []

    if (tokens.length === 0) {
      const quickMods = allowedModules.value.slice(0, 5)
      return {
        modules: quickMods,
        students: [] as SearchResultItem[],
        teachers: [] as SearchResultItem[],
        subjects: [] as SearchResultItem[],
        flat: quickMods,
        total: quickMods.length
      }
    }

    // 1. Students (exhaustively by first_name, middle_name, last_name, C.I., code, grade/class/section)
    const role = currentRole.value
    const matchedStudents: SearchResultItem[] = studentsCache.value
      .map(s => {
        const gradeLabel = s.class_name || classMap.value[Number(s.current_class_id)] || s.grade_level || s.grade || ''
        const fullName = [s.first_name, s.middle_name, s.last_name].filter(Boolean).join(' ')
        const reversedName = [s.last_name, s.first_name, s.middle_name].filter(Boolean).join(' ')
        const hay = `${fullName} ${reversedName} ${s.national_id || ''} ${s.student_id || ''} ${gradeLabel} ${s.section || ''}`
        const score = scoreMultiTokenMatch(hay, qNorm, tokens)
        return { s, gradeLabel, score }
      })
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map(({ s, gradeLabel }) => {
        const displayName = `${s.last_name || ''}, ${[s.first_name, s.middle_name].filter(Boolean).join(' ')}`.replace(/^,\s*/, '').trim() || 'Estudiante'
        const targetPath = ['parent', 'student'].includes(role)
          ? `/grades?student_id=${s.id}`
          : `/students?search=${encodeURIComponent(`${s.first_name || ''} ${s.last_name || ''}`.trim() || s.national_id || '')}`
        return {
          id: `stu-${s.id}`,
          title: displayName,
          subtitle: `${gradeLabel || 'Matrícula Activa'} · C.I: ${s.national_id || 'S/N'} · Cód: ${s.student_id || s.id}`,
          badge: gradeLabel || undefined,
          category: 'student' as const,
          categoryLabel: 'Estudiante',
          icon: 'students',
          path: targetPath,
          meta: s
        }
      })

    // 2. Teachers (accent-insensitive multi-token: first_name, last_name, C.I., department, specialization)
    const matchedTeachers: SearchResultItem[] = teachersCache.value
      .map(t => {
        const fullName = `${t.first_name || ''} ${t.last_name || ''}`.trim()
        const hay = `${fullName} ${t.last_name || ''} ${t.first_name || ''} ${t.national_id || ''} ${t.department || ''} ${t.specialization || ''} ${t.email || ''}`
        const score = scoreMultiTokenMatch(hay, qNorm, tokens)
        return { t, fullName, score }
      })
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map(({ t, fullName }) => ({
        id: `tea-${t.id}`,
        title: `Prof. ${fullName}`,
        subtitle: `${t.specialization || t.department || 'Docente Titular'} · C.I: ${t.national_id || 'S/N'}`,
        category: 'teacher' as const,
        categoryLabel: 'Docente',
        icon: 'teachers',
        path: `/teachers?search=${encodeURIComponent(t.last_name || t.first_name || '')}`,
        meta: t
      }))

    // 3. Subjects (name, code, department)
    const matchedSubjects: SearchResultItem[] = subjectsCache.value
      .map(sub => {
        const hay = `${sub.name || ''} ${sub.code || ''} ${sub.department || ''} ${sub.description || ''}`
        const score = scoreMultiTokenMatch(hay, qNorm, tokens)
        return { sub, score }
      })
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map(({ sub }) => ({
        id: `sub-${sub.id}`,
        title: sub.name || 'Asignatura',
        subtitle: `Código: ${sub.code || '—'}${sub.department ? ` · ${sub.department}` : ''}`,
        category: 'subject' as const,
        categoryLabel: 'Materia',
        icon: 'subjects',
        path: `/subjects?search=${encodeURIComponent(sub.name || '')}`,
        meta: sub
      }))

    // 4. Modules (role-filtered)
    const matchedModules = allowedModules.value
      .map(m => ({ m, score: scoreMultiTokenMatch(`${m.title} ${m.subtitle}`, qNorm, tokens) }))
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map(x => x.m)

    // Prioritize Students first when searching people/grades, then Teachers, Subjects, Modules
    const flat: SearchResultItem[] = [
      ...matchedStudents,
      ...matchedTeachers,
      ...matchedSubjects,
      ...matchedModules
    ]

    return {
      students: matchedStudents,
      teachers: matchedTeachers,
      subjects: matchedSubjects,
      modules: matchedModules,
      flat,
      total: flat.length
    }
  })

  const selectResult = (result: SearchResultItem) => {
    query.value = ''
    router.push(result.path)
  }

  return {
    query,
    searchQuery: query,
    isLoading,
    searchResults,
    preloadIndex,
    selectResult
  }
}
