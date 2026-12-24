const { KnexService } = require('@feathersjs/knex')
const { BadRequest, NotFound } = require('@feathersjs/errors')
const { z } = require('zod')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { validateZod } = require('../hooks/validation')
const { capturePreviousState, recordAuditLog } = require('../hooks/audit')
const { scopeToOwnedStudents, verifyOwnedStudentResult } = require('../hooks/ownership')

const studentFeeSchema = z.object({
  student_id: z.coerce.number().int().positive('Estudiante requerido'),
  fee_type_id: z.coerce.number().int().positive('Concepto de arancel requerido'),
  academic_year_id: z.coerce.number().int().positive('Año escolar requerido'),
  term_id: z.coerce.number().int().positive().optional().nullable(),
  amount_due: z.coerce.number().min(0),
  discount: z.coerce.number().min(0).default(0),
  amount_paid: z.coerce.number().min(0).default(0),
  due_date: z.string().trim().min(4, 'Fecha de vencimiento requerida'),
  status: z.enum(['pending', 'partial', 'paid', 'overdue', 'waived']).default('pending'),
  payment_method: z.string().trim().max(50).optional().nullable(),
  transaction_ref: z.string().trim().max(120).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable()
})

class StudentFeesService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const query = { ...params?.query }
    const limit = Math.min(Math.max(parseInt(query.$limit || '50', 10) || 50, 1), 100)
    const skip = Math.max(parseInt(query.$skip || '0', 10) || 0, 0)

    let q = db('school.student_fees as sf')
      .leftJoin('school.students as s', 's.id', 'sf.student_id')
      .leftJoin('school.fee_types as ft', 'ft.id', 'sf.fee_type_id')
      .where('sf.is_deleted', false)
      .select(
        'sf.*',
        's.first_name as student_first_name',
        's.last_name as student_last_name',
        's.student_id as student_code',
        'ft.name as fee_name',
        'ft.currency as fee_currency'
      )

    if (query.student_id) q = q.where('sf.student_id', query.student_id)
    if (query.status) q = q.where('sf.status', query.status)
    if (query.academic_year_id) q = q.where('sf.academic_year_id', query.academic_year_id)

    const user = params?.user
    if (user?.role === 'parent') {
      const parent = await db('school.parents').where({ user_id: user.id }).first()
      const links = parent ? await db('school.student_parents').where({ parent_id: parent.id }).select('student_id') : []
      q = q.whereIn('sf.student_id', links.length > 0 ? links.map(l => l.student_id) : [-1])
    } else if (user?.role === 'student') {
      const st = await db('school.students').where({ user_id: user.id }).first()
      q = q.where('sf.student_id', st ? st.id : -1)
    }

    const totalRow = await q.clone().clearSelect().count('sf.id as cnt').first()
    const total = parseInt(totalRow?.cnt || '0', 10)
    const data = await q.orderBy('sf.due_date', 'desc').limit(limit).offset(skip)
    return { total, limit, skip, data }
  }

  async create(data, params) {
    const db = this.getModel(params)
    // Bulk generation mode: { action: 'generate_bulk', fee_type_id, academic_year_id, due_date, notes }
    if (data.action === 'generate_bulk') {
      const feeType = await db('school.fee_types').where({ id: data.fee_type_id, is_deleted: false }).first()
      if (!feeType) throw new NotFound('Tipo de arancel no encontrado')
      const students = await db('school.students').where({ is_deleted: false, status: 'active' }).select('id')
      if (students.length === 0) throw new BadRequest('No hay estudiantes activos para generar cuotas')

      const rows = students.map(st => ({
        student_id: st.id,
        fee_type_id: feeType.id,
        academic_year_id: data.academic_year_id,
        amount_due: feeType.amount,
        discount: 0,
        amount_paid: 0,
        due_date: data.due_date,
        status: 'pending',
        notes: data.notes || `Cuota generada: ${feeType.name}`,
        created_by: params?.user?.id || null
      }))
      const inserted = await db('school.student_fees').insert(rows).returning('*')
      return { success: true, generated: inserted.length, data: inserted }
    }

    const [created] = await db('school.student_fees')
      .insert({ ...data, created_by: params?.user?.id || null })
      .returning('*')
    return created
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const [removed] = await db('school.student_fees')
      .where({ id })
      .update({ is_deleted: true, deleted_at: db.fn.now(), deleted_by: params?.user?.id || null })
      .returning('*')
    return removed
  }
}

module.exports = function (app) {
  app.use('student-fees', new StudentFeesService({
    Model: app.get('knexClient'),
    name: 'school.student_fees',
    paginate: { default: 50, max: 100 }
  }))

  app.service('student-fees').hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'parent', 'student'), scopeToOwnedStudents('student_id')],
      get: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'parent', 'student'), scopeToOwnedStudents('student_id')],
      create: [
        restrictToRoles('admin', 'coordinator'),
        async (context) => {
          if (context.data?.action === 'generate_bulk') return context
          return validateZod(studentFeeSchema)(context)
        }
      ],
      patch: [restrictToRoles('admin', 'coordinator'), validateZod(studentFeeSchema), capturePreviousState('student_fees')],
      remove: [restrictToRoles('admin'), capturePreviousState('student_fees')]
    },
    after: {
      get: [verifyOwnedStudentResult('student_id')],
      create: [recordAuditLog('student_fees')],
      patch: [recordAuditLog('student_fees')],
      remove: [recordAuditLog('student_fees')]
    }
  })
}
