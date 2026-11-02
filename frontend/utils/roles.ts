export const ROLES = [
  'admin',
  'control_estudio',
  'coordinator',
  'teacher',
  'parent',
  'student'
] as const

export type Role = typeof ROLES[number]

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Administrador',
  control_estudio: 'Control de Estudios',
  coordinator: 'Coordinación Pedagógica',
  teacher: 'Docente',
  parent: 'Representante',
  student: 'Estudiante'
}

export const ROLE_BADGE_CLASSES: Record<Role, string> = {
  admin: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20',
  control_estudio: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20',
  coordinator: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20',
  teacher: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20',
  parent: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20',
  student: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
}

export const formatRole = (role?: string | null): string => {
  if (!role) return 'Usuario'
  return ROLE_LABELS[role as Role] || role
}

export const getRoleBadge = (role?: string | null): string => {
  if (!role) return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
  return ROLE_BADGE_CLASSES[role as Role] || 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
}

