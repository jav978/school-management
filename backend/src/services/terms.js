const { KnexService } = require('@feathersjs/knex')
const { NotFound } = require('@feathersjs/errors')
const { z } = require('zod')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { validateZod } = require('../hooks/validation')
const { capturePreviousState, recordAuditLog } = require('../hooks/audit')

const termSchema = z.object({
  academic_year_id: z.coerce.number().int().positive('Debe seleccionar un año escolar'),
  name: z.string().trim().min(2, 'Nombre del lapso obligatorio').max(80),
  term_type: z.enum(['semester', 'trimester', 'quarter', 'annual']).default('trimester'),
  start_date: z.string().trim().min(4, 'Fecha de inicio obligatoria'),
  end_date: z.string().trim().min(4, 'Fecha de cierre obligatoria'),
  order_num: z.coerce.number().int().min(1).max(6).default(1),
  is_current: z.boolean().optional().default(false),
  is_active: z.boolean().optional().default(true)
})

class TermsService extends KnexService {
  async find(params) {
    const query = { ...params?.query }
    if (query.is_deleted === undefined) query.is_deleted = false
    return super.find({ ...params, query })
  }

  async create(data, params) {
    const db = this.getModel(params)
    return await db.transaction(async trx => {
      if (data.is_current) {
        await trx('school.terms').where({ academic_year_id: data.academic_year_id }).update({ is_current: false })
      }
      const [created] = await trx('school.terms')
        .insert({ ...data, created_by: params?.user?.id || null })
        .returning('*')
      return created
    })
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const existing = await db('school.terms').where({ id, is_deleted: false }).first()
    if (!existing) throw new NotFound('Lapso / período no encontrado')

    return await db.transaction(async trx => {
      if (data.is_current === true) {
        await trx('school.terms').where({ academic_year_id: existing.academic_year_id }).update({ is_current: false })
      }
      const [updated] = await trx('school.terms')
        .where({ id })
        .update({ ...data, updated_at: trx.fn.now(), updated_by: params?.user?.id || null })
        .returning('*')
      return updated
    })
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const [removed] = await db('school.terms')
      .where({ id })
      .update({ is_deleted: true, is_current: false, deleted_at: db.fn.now(), deleted_by: params?.user?.id || null })
      .returning('*')
    return removed
  }
}

module.exports = function (app) {
  app.use('terms', new TermsService({
    Model: app.get('knexClient'),
    name: 'school.terms',
    paginate: { default: 30, max: 50 }
  }))

  app.service('terms').hooks({
    before: {
      all: [authenticateHook],
      create: [restrictToRoles('admin', 'coordinator', 'control_estudio'), validateZod(termSchema)],
      patch: [restrictToRoles('admin', 'coordinator', 'control_estudio'), validateZod(termSchema), capturePreviousState('terms')],
      remove: [restrictToRoles('admin'), capturePreviousState('terms')]
    },
    after: {
      create: [recordAuditLog('terms')],
      patch: [recordAuditLog('terms')],
      remove: [recordAuditLog('terms')]
    }
  })
}
