/**
 * Resolución de audiencia para comunicados institucionales (M15).
 *
 * La tabla `school.announcement_targets` define a quién va cada circular:
 *   all            -> toda la comunidad autenticada
 *   role           -> usuarios con ese rol (target_id = rol)
 *   class          -> estudiantes y docentes de esa sección (target_id = class_id)
 *   grade          -> estudiantes y docentes de ese grado (target_id = grade_id)
 *   specific_user  -> un usuario puntual (target_id = users.id)
 *
 * Un comunicado sin targets es institucional: visible para toda la comunidad
 * autenticada (comportamiento histórico, se conserva por compatibilidad).
 *
 * Lógica pura: sin acceso a base de datos. Cubierta por tests unitarios.
 */

const TARGET_TYPES = ['all', 'role', 'class', 'grade', 'specific_user']

/** Roles de gestión que ven todos los comunicados por ser sus emisores. */
const PRIVILEGED_ROLES = ['admin', 'control_estudio', 'coordinator']

const asArray = (value) => {
  if (value === undefined || value === null) return []
  return Array.isArray(value) ? value : [value]
}

const sameId = (a, b) => String(a) === String(b)

/**
 * Extrae el tipo y el id de un target, tolerando variantes de nombre de campo.
 */
const normalizeTarget = (target) => {
  if (!target) return null
  const type = String(target.target_type || target.type || '').trim().toLowerCase()
  if (!TARGET_TYPES.includes(type)) return null
  const id = target.target_id !== undefined && target.target_id !== null
    ? target.target_id
    : target.id
  return { type, id: id === null || id === undefined ? null : id }
}

/**
 * Construye el contexto del observador a partir de sus relaciones en BD.
 */
const buildViewerContext = (viewer = {}) => ({
  id: viewer.id ?? null,
  role: String(viewer.role || '').toLowerCase(),
  classIds: asArray(viewer.classIds).map(Number).filter((n) => Number.isFinite(n)),
  gradeIds: asArray(viewer.gradeIds).map(Number).filter((n) => Number.isFinite(n))
})

/**
 * ¿Puede el observador ver el comunicado con estos targets?
 * @returns {{ visible: boolean, reason: string }}
 */
const resolveAudience = (targets, viewer) => {
  const ctx = buildViewerContext(viewer)

  // Roles de gestión: acceso total (son los autores/controladores de la cartelera).
  if (PRIVILEGED_ROLES.includes(ctx.role)) {
    return { visible: true, reason: 'privileged_role' }
  }

  const list = asArray(targets).map(normalizeTarget).filter(Boolean)

  // Sin segmentación => comunicado institucional.
  if (!list.length) {
    return { visible: true, reason: 'institutional' }
  }

  for (const target of list) {
    if (target.type === 'all') {
      return { visible: true, reason: 'target_all' }
    }
    if (target.type === 'role' && sameId(target.id, ctx.role)) {
      return { visible: true, reason: 'target_role' }
    }
    if (target.type === 'class' && ctx.classIds.includes(Number(target.id))) {
      return { visible: true, reason: 'target_class' }
    }
    if (target.type === 'grade' && ctx.gradeIds.includes(Number(target.id))) {
      return { visible: true, reason: 'target_grade' }
    }
    if (target.type === 'specific_user' && sameId(target.id, ctx.id)) {
      return { visible: true, reason: 'target_user' }
    }
  }

  return { visible: false, reason: 'not_targeted' }
}

/**
 * Filtra un listado de comunicados según la audiencia de cada uno.
 * @param {Array} announcements Objetos con `id` y opcionalmente `targets`
 * @param {Array} targetsByAnnouncement  { [announcementId]: targets[] }
 * @param {Object} viewer
 */
const filterByAudience = (announcements, targetsByAnnouncement, viewer) => {
  const list = asArray(announcements)
  const map = targetsByAnnouncement || {}
  return list.filter((announcement) => {
    if (!announcement) return false
    const targets = announcement.targets || map[announcement.id] || []
    return resolveAudience(targets, viewer).visible
  })
}

/**
 * Etiqueta legible de la audiencia, para la UI de creación de circulares.
 */
const describeAudience = (targets) => {
  const list = asArray(targets).map(normalizeTarget).filter(Boolean)
  if (!list.length) return 'Toda la comunidad'
  if (list.some((t) => t.type === 'all')) return 'Toda la comunidad'

  const labels = []
  for (const target of list) {
    if (target.type === 'role') labels.push(`Rol: ${target.id}`)
    else if (target.type === 'class') labels.push(`Sección #${target.id}`)
    else if (target.type === 'grade') labels.push(`Grado #${target.id}`)
    else if (target.type === 'specific_user') labels.push(`Usuario #${target.id}`)
  }
  return labels.length ? labels.join(' · ') : 'Toda la comunidad'
}

module.exports = {
  TARGET_TYPES,
  PRIVILEGED_ROLES,
  normalizeTarget,
  buildViewerContext,
  resolveAudience,
  filterByAudience,
  describeAudience
}
