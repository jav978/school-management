const { Forbidden } = require('@feathersjs/errors')

/**
 * Resolves the student IDs owned by a logged-in student or parent user.
 * Returns null for privileged roles (admin, control_estudio, coordinator, teacher, staff)
 * so they keep institution-wide visibility.
 */
async function resolveScopedStudentIds(db, user) {
  if (!user) return []
  const role = user.role
  if (!['student', 'parent'].includes(role)) {
    return null
  }

  if (role === 'student') {
    const row = await db('school.students')
      .where({ user_id: user.id, is_deleted: false })
      .select('id')
      .first()
    return row ? [row.id] : []
  }

  if (role === 'parent') {
    const parent = await db('school.parents')
      .where({ user_id: user.id, is_deleted: false })
      .select('id')
      .first()
    if (!parent) return []
    const links = await db('school.student_parents')
      .where({ parent_id: parent.id })
      .select('student_id')
    return links.map(l => l.student_id)
  }

  return []
}

/**
 * Feathers before-hook that prevents IDOR on student-scoped resources
 * (`find` and `get`) when called by `student` or `parent` roles.
 */
function scopeToOwnedStudents(columnName = 'student_id') {
  return async (context) => {
    if (!context.params?.provider) return context
    const user = context.params?.user
    if (!user || !['student', 'parent'].includes(user.role)) return context

    const db = context.app.get('knexClient')
    const allowedIds = await resolveScopedStudentIds(db, user)
    context.params._scopedStudentIds = allowedIds

    if (context.method === 'find') {
      const query = { ...(context.params.query || {}) }
      if (allowedIds.length === 0) {
        query[columnName] = -1
      } else if (query[columnName] !== undefined) {
        const requested = Number(query[columnName])
        if (!allowedIds.includes(requested)) {
          throw new Forbidden('No tienes permiso para consultar registros de otro estudiante.')
        }
      } else if (allowedIds.length === 1) {
        query[columnName] = allowedIds[0]
      } else {
        query[columnName] = { $in: allowedIds }
      }
      context.params.query = query
    }

    return context
  }
}

/**
 * Feathers after-hook for `get` to guarantee the fetched record belongs
 * to the logged-in student or parent.
 */
function verifyOwnedStudentResult(columnName = 'student_id') {
  return async (context) => {
    if (!context.params?.provider) return context
    const user = context.params?.user
    if (!user || !['student', 'parent'].includes(user.role)) return context

    const record = context.result
    if (!record) return context

    const db = context.app.get('knexClient')
    const allowedIds = context.params._scopedStudentIds ?? (await resolveScopedStudentIds(db, user))
    const targetId = Number(record[columnName])

    if (!allowedIds.includes(targetId)) {
      throw new Forbidden('No tienes permiso para acceder a este registro.')
    }
    return context
  }
}

module.exports = {
  resolveScopedStudentIds,
  scopeToOwnedStudents,
  verifyOwnedStudentResult
}
