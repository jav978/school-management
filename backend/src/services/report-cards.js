const { KnexService } = require('@feathersjs/knex')
const { BadRequest, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { capturePreviousState, recordAuditLog } = require('../hooks/audit')
const { scopeToOwnedStudents, verifyOwnedStudentResult } = require('../hooks/ownership')

async function computeStudentSolvency(db, studentId, fallbackFlag = true) {
  if (!studentId) return { is_solvent: Boolean(fallbackFlag), pending_balance: 0, overdue_fees_count: 0 }
  try {
    const overdue = await db('school.student_fees')
      .where({ student_id: studentId, is_deleted: false })
      .whereIn('status', ['pending', 'overdue', 'partial'])
      .select('amount_due', 'amount_paid', 'status', 'due_date')

    if (!overdue || overdue.length === 0) {
      return { is_solvent: Boolean(fallbackFlag), pending_balance: 0, overdue_fees_count: 0 }
    }

    let pendingBalance = 0
    let overdueCount = 0
    const now = new Date()
    for (const fee of overdue) {
      const rem = Math.max(0, Number(fee.amount_due || 0) - Number(fee.amount_paid || 0))
      if (rem > 0.01) {
        pendingBalance += rem
        if (fee.status === 'overdue' || (fee.due_date && new Date(fee.due_date) < now)) {
          overdueCount++
        }
      }
    }

    const isSolvent = overdueCount === 0 && pendingBalance <= 0.01 && Boolean(fallbackFlag)
    return {
      is_solvent: isSolvent,
      pending_balance: Number(pendingBalance.toFixed(2)),
      overdue_fees_count: overdueCount
    }
  } catch (_) {
    return { is_solvent: Boolean(fallbackFlag), pending_balance: 0, overdue_fees_count: 0 }
  }
}

class ReportCardsService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const query = { ...params?.query }

    // Public QR verification: strict exact match + minimal safe verification payload only
    if (!params?.user && query.verification_code) {
      const code = String(query.verification_code).trim()
      if (!code || code.length < 4) {
        throw new BadRequest('Código de verificación inválido')
      }
      const doc = await db('school.report_cards')
        .where({ verification_code: code, is_deleted: false })
        .first()
      if (!doc) {
        return { total: 0, data: [] }
      }
      return {
        total: 1,
        data: [{
          id: doc.id,
          verification_code: doc.verification_code,
          student_name: doc.student_name,
          grade_level: doc.grade_level,
          academic_year: doc.academic_year,
          period: doc.period,
          final_average: doc.final_average,
          final_letter: doc.final_letter,
          issue_date: doc.issue_date,
          status: doc.status
        }]
      }
    }

    if (query.is_deleted === undefined) {
      query.is_deleted = false
    }

    const result = await super.find({ ...params, query })
    const rows = Array.isArray(result) ? result : (result.data || [])
    const role = params?.user?.role
    const enforceSolvency = ['parent', 'student'].includes(role)

    const enriched = await Promise.all(rows.map(async (rc) => {
      const solvency = await computeStudentSolvency(db, rc.student_id, rc.is_solvent !== false)
      const blocked = enforceSolvency && !solvency.is_solvent
      return {
        ...rc,
        is_solvent: solvency.is_solvent,
        pending_balance: solvency.pending_balance,
        overdue_fees_count: solvency.overdue_fees_count,
        solvency_blocked: blocked,
        can_download_official: !blocked,
        // Mask official verification code for insolvent parent/student views (PRD Module 12)
        verification_code: blocked ? null : rc.verification_code
      }
    }))

    if (Array.isArray(result)) return enriched
    return { ...result, data: enriched }
  }

  async get(id, params) {
    const db = this.getModel(params)
    const rc = await db('school.report_cards').where({ id, is_deleted: false }).first()
    if (!rc) throw new NotFound('Boleta no encontrada')

    const role = params?.user?.role
    const solvency = await computeStudentSolvency(db, rc.student_id, rc.is_solvent !== false)
    const blocked = ['parent', 'student'].includes(role) && !solvency.is_solvent

    return {
      ...rc,
      is_solvent: solvency.is_solvent,
      pending_balance: solvency.pending_balance,
      overdue_fees_count: solvency.overdue_fees_count,
      solvency_blocked: blocked,
      can_download_official: !blocked,
      verification_code: blocked ? null : rc.verification_code
    }
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const [removed] = await db('school.report_cards')
      .where({ id })
      .update({ is_deleted: true, deleted_at: new Date() })
      .returning('*')
    return removed
  }
}

const optionalAuthForPublicVerification = async (context) => {
  if (context.params.query?.verification_code) {
    return context
  }
  return authenticateHook(context)
}

const optionalRoleForPublicVerification = (context) => {
  if (context.params.query?.verification_code) {
    return context
  }
  return restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent')(context)
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.report_cards',
    paginate: { default: 20, max: 100 }
  }

  app.use('report-cards', new ReportCardsService(options))

  app.service('report-cards').hooks({
    before: {
      all: [],
      find: [optionalAuthForPublicVerification, optionalRoleForPublicVerification, scopeToOwnedStudents('student_id')],
      get: [authenticateHook, restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'), scopeToOwnedStudents('student_id')],
      create: [authenticateHook, restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      update: [authenticateHook, restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher'), capturePreviousState('report_cards')],
      patch: [authenticateHook, restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher'), capturePreviousState('report_cards')],
      remove: [authenticateHook, restrictToRoles('admin', 'control_estudio', 'coordinator'), capturePreviousState('report_cards')]
    },
    after: {
      get: [verifyOwnedStudentResult('student_id')],
      create: [recordAuditLog('report_cards')],
      update: [recordAuditLog('report_cards')],
      patch: [recordAuditLog('report_cards')],
      remove: [recordAuditLog('report_cards')]
    }
  })
}
