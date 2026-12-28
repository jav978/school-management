const { KnexService } = require('@feathersjs/knex')
const { BadRequest, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { capturePreviousState, recordAuditLog } = require('../hooks/audit')
const { scopeToOwnedStudents, verifyOwnedStudentResult } = require('../hooks/ownership')
const { evaluateStudentSolvency, evaluateStudentsSolvencyMap } = require('../lib/solvency')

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

    const studentIds = rows.map(rc => rc.student_id).filter(Boolean)
    const solvMap = await evaluateStudentsSolvencyMap(db, studentIds)

    const enriched = rows.map((rc) => {
      const solvency = solvMap.get(Number(rc.student_id)) || {
        is_solvent: rc.is_solvent !== false,
        status: 'solvente',
        pending_balance: 0,
        overdue_balance: 0,
        overdue_fees_count: 0,
        lock_message: ''
      }
      const blocked = enforceSolvency && !solvency.is_solvent
      return {
        ...rc,
        is_solvent: solvency.is_solvent,
        solvency_status: solvency.status,
        pending_balance: solvency.pending_balance,
        overdue_balance: solvency.overdue_balance,
        overdue_fees_count: solvency.overdue_fees_count,
        solvency_blocked: blocked,
        solvency_message: blocked ? solvency.lock_message : '',
        can_download_official: !blocked,
        // Mask grades, averages, and official verification code when insolvent (strict server-side lock)
        subjects: blocked ? [] : rc.subjects,
        subject_grades: blocked ? '[]' : rc.subject_grades,
        final_average: blocked ? null : rc.final_average,
        final_letter: blocked ? null : rc.final_letter,
        verification_code: blocked ? null : rc.verification_code
      }
    })

    if (Array.isArray(result)) return enriched
    return { ...result, data: enriched }
  }

  async get(id, params) {
    const db = this.getModel(params)
    const rc = await db('school.report_cards').where({ id, is_deleted: false }).first()
    if (!rc) throw new NotFound('Boleta no encontrada')

    const role = params?.user?.role
    const solvency = await evaluateStudentSolvency(db, rc.student_id)
    const blocked = ['parent', 'student'].includes(role) && !solvency.is_solvent

    return {
      ...rc,
      is_solvent: solvency.is_solvent,
      solvency_status: solvency.status,
      pending_balance: solvency.pending_balance,
      overdue_balance: solvency.overdue_balance,
      overdue_fees_count: solvency.overdue_fees_count,
      solvency_blocked: blocked,
      solvency_message: blocked ? solvency.lock_message : '',
      can_download_official: !blocked,
      subjects: blocked ? [] : rc.subjects,
      subject_grades: blocked ? '[]' : rc.subject_grades,
      final_average: blocked ? null : rc.final_average,
      final_letter: blocked ? null : rc.final_letter,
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
    paginate: { default: 50, max: 600 }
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
