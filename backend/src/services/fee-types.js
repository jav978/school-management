const { KnexService } = require('@feathersjs/knex')
const { z } = require('zod')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { validateZod } = require('../hooks/validation')
const { capturePreviousState, recordAuditLog } = require('../hooks/audit')

const feeTypeSchema = z.object({
  name: z.string().trim().min(2, 'El nombre del arancel es obligatorio').max(120),
  description: z.string().trim().max(500).optional().nullable(),
  amount: z.coerce.number().min(0, 'El monto no puede ser negativo'),
  currency: z.string().trim().min(3).max(3).default('USD'),
  frequency: z.enum(['monthly', 'annual', 'one_time', 'term']).default('monthly'),
  is_mandatory: z.boolean().default(true),
  is_active: z.boolean().default(true)
})

class FeeTypesService extends KnexService {
  async find(params) {
    const query = { ...params?.query }
    if (query.is_deleted === undefined) query.is_deleted = false
    return super.find({ ...params, query })
  }

  async create(data, params) {
    const db = this.getModel(params)
    const [created] = await db('school.fee_types')
      .insert({
        ...data,
        institution_id: params?.user?.institution_id || 1,
        created_by: params?.user?.id || null
      })
      .returning('*')
    return created
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const [removed] = await db('school.fee_types')
      .where({ id })
      .update({ is_deleted: true, deleted_at: db.fn.now(), deleted_by: params?.user?.id || null })
      .returning('*')
    return removed
  }
}

module.exports = function (app) {
  app.use('fee-types', new FeeTypesService({
    Model: app.get('knexClient'),
    name: 'school.fee_types',
    paginate: { default: 50, max: 100 }
  }))

  app.service('fee-types').hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'staff', 'parent')],
      get: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'staff', 'parent')],
      create: [restrictToRoles('admin', 'coordinator'), validateZod(feeTypeSchema)],
      patch: [restrictToRoles('admin', 'coordinator'), validateZod(feeTypeSchema), capturePreviousState('fee_types')],
      remove: [restrictToRoles('admin'), capturePreviousState('fee_types')]
    },
    after: {
      create: [recordAuditLog('fee_types')],
      patch: [recordAuditLog('fee_types')],
      remove: [recordAuditLog('fee_types')]
    }
  })
}
