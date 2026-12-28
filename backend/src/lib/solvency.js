/**
 * Shared Institutional Solvency Engine
 * Single source of truth for computing whether a student/family is solvent
 * to view Grades (/grades), Report Cards (/boletas) and Specialist Boletas.
 *
 * Rules (approved by institution):
 * - Applies ONLY to Calificaciones, Boletas and Boletas de Especialistas for 'parent' and 'student'.
 * - Convivencia (behavior), Asistencia, Horarios, Tareas, Útiles and Avisos ALWAYS remain accessible.
 * - Automatic lock when any unpaid fee exceeds due_date + grace_days (default 5 days).
 * - Immediate automatic unlock upon payment verification (payments._reconcileStudentFees)
 *   OR active administrative override ('exonerado' or 'prorroga' with valid_until >= today).
 */

const DEFAULT_GRACE_DAYS = 5

const SOLVENCY_LOCK_MESSAGE =
  'Su cuenta presenta mensualidades vencidas pendientes de conciliación. ' +
  'Para consultar las calificaciones y boletas mientras regulariza su solvencia, ' +
  'diríjase personalmente al departamento de Control de Estudios o reporte su pago en el módulo de Finanzas.'

function parseJsonSafe(raw, fallback = {}) {
  if (!raw) return fallback
  if (typeof raw === 'object') return raw
  try {
    return JSON.parse(raw)
  } catch (_) {
    return fallback
  }
}

async function getGraceDays(db) {
  try {
    const inst = await db('school.institutions').where({ id: 1 }).select('settings').first()
    const st = parseJsonSafe(inst?.settings, {})
    const n = Number(st.solvency_grace_days)
    if (Number.isFinite(n) && n >= 0 && n <= 60) return Math.floor(n)
  } catch (_) {}
  return DEFAULT_GRACE_DAYS
}

function addDaysToIsoDate(dateVal, days) {
  const d = dateVal instanceof Date ? new Date(dateVal.getTime()) : new Date(String(dateVal).slice(0, 10) + 'T23:59:59Z')
  if (Number.isNaN(d.getTime())) return null
  d.setUTCDate(d.getUTCDate() + days)
  return d
}

/**
 * Evaluate solvency for a batch of studentIds efficiently (1 query for fees + 1 for overrides).
 * Returns Map<number, SolvencyResult>.
 */
async function evaluateStudentsSolvencyMap(db, studentIds = [], explicitGraceDays = null) {
  const uniqueIds = [...new Set((studentIds || []).map(Number).filter(Boolean))]
  const resultMap = new Map()
  if (uniqueIds.length === 0) return resultMap

  const graceDays = explicitGraceDays !== null ? explicitGraceDays : await getGraceDays(db)
  const now = new Date()
  const todayIso = now.toISOString().slice(0, 10)

  let fees = []
  let overrides = []
  try {
    fees = await db('school.student_fees')
      .whereIn('student_id', uniqueIds)
      .andWhere('is_deleted', false)
      .andWhere(function () {
        this.where('is_paid', false).orWhereNull('is_paid')
      })
      .whereIn('status', ['pending', 'partial', 'overdue'])
      .select('id', 'student_id', 'amount', 'discount_amount', 'paid_amount', 'due_date', 'status', 'is_paid', 'notes')
  } catch (_) {}

  try {
    overrides = await db('school.student_solvency_overrides')
      .whereIn('student_id', uniqueIds)
      .andWhere('is_active', true)
      .orderBy('created_at', 'desc')
      .select('id', 'student_id', 'override_type', 'valid_until', 'reason', 'created_at')
  } catch (_) {}

  const feesByStudent = new Map()
  for (const f of fees) {
    const sid = Number(f.student_id)
    if (!feesByStudent.has(sid)) feesByStudent.set(sid, [])
    feesByStudent.get(sid).push(f)
  }

  const overrideByStudent = new Map()
  for (const ov of overrides) {
    const sid = Number(ov.student_id)
    if (!overrideByStudent.has(sid)) overrideByStudent.set(sid, ov)
  }

  for (const sid of uniqueIds) {
    const stFees = feesByStudent.get(sid) || []
    let pendingBalance = 0
    let overdueBalance = 0
    let overdueFeesCount = 0
    let pendingFeesCount = 0
    let oldestOverdueDate = null

    for (const f of stFees) {
      if (f.is_paid) continue
      const netDue = Math.max(0, Number(f.amount || 0) - Number(f.discount_amount || 0))
      const paid = Math.max(0, Number(f.paid_amount || 0))
      const owed = Math.max(0, netDue - paid)
      if (owed <= 0.01) continue

      pendingBalance += owed
      pendingFeesCount++

      const deadlineWithGrace = f.due_date ? addDaysToIsoDate(f.due_date, graceDays) : null
      const isPastGrace = deadlineWithGrace ? now > deadlineWithGrace : f.status === 'overdue'

      if (isPastGrace) {
        overdueBalance += owed
        overdueFeesCount++
        const isoDue = f.due_date ? new Date(f.due_date).toISOString().slice(0, 10) : null
        if (isoDue && (!oldestOverdueDate || isoDue < oldestOverdueDate)) {
          oldestOverdueDate = isoDue
        }
      }
    }

    pendingBalance = Number(pendingBalance.toFixed(2))
    overdueBalance = Number(overdueBalance.toFixed(2))

    const ov = overrideByStudent.get(sid) || null
    let effectiveOverride = null
    if (ov) {
      const validUntilIso = ov.valid_until ? new Date(ov.valid_until).toISOString().slice(0, 10) : null
      if (ov.override_type === 'exonerado' || ov.override_type === 'bloqueo_manual') {
        effectiveOverride = { ...ov, valid_until: validUntilIso }
      } else if (ov.override_type === 'prorroga' && (!validUntilIso || validUntilIso >= todayIso)) {
        effectiveOverride = { ...ov, valid_until: validUntilIso }
      }
    }

    let isSolvent = overdueFeesCount === 0
    let status = 'solvente'

    if (effectiveOverride?.override_type === 'bloqueo_manual') {
      isSolvent = false
      status = 'bloqueo_manual'
    } else if (effectiveOverride?.override_type === 'exonerado') {
      isSolvent = true
      status = 'exonerado'
    } else if (effectiveOverride?.override_type === 'prorroga') {
      isSolvent = true
      status = 'prorroga'
    } else if (overdueFeesCount > 0) {
      isSolvent = false
      status = 'moroso'
    } else if (pendingFeesCount > 0) {
      isSolvent = true
      status = 'en_gracia'
    }

    resultMap.set(sid, {
      student_id: sid,
      is_solvent: isSolvent,
      status,
      grace_days: graceDays,
      pending_balance: pendingBalance,
      overdue_balance: overdueBalance,
      pending_fees_count: pendingFeesCount,
      overdue_fees_count: overdueFeesCount,
      oldest_overdue_date: oldestOverdueDate,
      override: effectiveOverride,
      lock_message: isSolvent ? '' : SOLVENCY_LOCK_MESSAGE
    })
  }

  return resultMap
}

async function evaluateStudentSolvency(db, studentId) {
  if (!studentId) {
    return {
      student_id: null,
      is_solvent: true,
      status: 'solvente',
      grace_days: DEFAULT_GRACE_DAYS,
      pending_balance: 0,
      overdue_balance: 0,
      pending_fees_count: 0,
      overdue_fees_count: 0,
      oldest_overdue_date: null,
      override: null,
      lock_message: ''
    }
  }
  const map = await evaluateStudentsSolvencyMap(db, [Number(studentId)])
  return map.get(Number(studentId))
}

/**
 * Resolve all student records owned by a 'parent' or 'student' user.
 */
async function resolveOwnedStudentsWithMeta(db, user) {
  if (!user) return []
  if (user.role === 'student') {
    const st = await db('school.students as s')
      .leftJoin('school.classes as c', 'c.id', 's.current_class_id')
      .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
      .where('s.user_id', user.id)
      .andWhere('s.is_deleted', false)
      .select('s.id', 's.first_name', 's.last_name', 's.student_id as student_code', 's.national_id', 's.current_class_id', 'c.name as class_name', 'c.section', 'g.name as grade_name', 'g.grading_mode')
      .first()
    return st ? [st] : []
  }
  if (user.role === 'parent') {
    const parent = await db('school.parents').where({ user_id: user.id, is_deleted: false }).first()
    if (!parent) return []
    const rows = await db('school.student_parents as sp')
      .join('school.students as s', 's.id', 'sp.student_id')
      .leftJoin('school.classes as c', 'c.id', 's.current_class_id')
      .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
      .where('sp.parent_id', parent.id)
      .andWhere('s.is_deleted', false)
      .orderBy('s.last_name', 'asc')
      .orderBy('s.first_name', 'asc')
      .select('s.id', 's.first_name', 's.last_name', 's.student_id as student_code', 's.national_id', 's.current_class_id', 'c.name as class_name', 'c.section', 'g.name as grade_name', 'g.grading_mode')
    return rows
  }
  return []
}

module.exports = {
  DEFAULT_GRACE_DAYS,
  SOLVENCY_LOCK_MESSAGE,
  getGraceDays,
  evaluateStudentsSolvencyMap,
  evaluateStudentSolvency,
  resolveOwnedStudentsWithMeta
}
