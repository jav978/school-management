const { KnexService } = require('@feathersjs/knex')
const { z } = require('zod')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { validateZod } = require('../hooks/validation')
const { recordAuditLog } = require('../hooks/audit')

const exchangeRateSchema = z.object({
  currency_from: z.string().trim().min(3).max(10).default('USD'),
  currency_to: z.string().trim().min(3).max(10).default('VES'),
  rate: z.coerce.number().positive('La tasa BCV debe ser mayor a 0'),
  source: z.string().trim().max(80).default('BCV'),
  effective_date: z.string().trim().min(4, 'Fecha efectiva requerida'),
  notes: z.string().trim().max(500).optional().nullable(),
  is_active: z.boolean().default(true)
})

class ExchangeRatesService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const data = await db('school.exchange_rates')
      .where({ is_deleted: false })
      .orderBy('effective_date', 'desc')
      .orderBy('id', 'desc')
      .limit(50)
    return { total: data.length, data }
  }

  async create(data, params) {
    const db = this.getModel(params)
    const [created] = await db('school.exchange_rates')
      .insert({ ...data, created_by: params?.user?.id || null })
      .returning('*')
    return created
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const [disabled] = await db('school.exchange_rates')
      .where({ id: Number(id) })
      .update({
        is_deleted: true,
        is_active: false,
        deleted_at: db.fn.now(),
        deleted_by: params?.user?.id || null,
        updated_at: db.fn.now()
      })
      .returning('*')
    return disabled || { id: Number(id), is_deleted: true, status: 'disabled' }
  }
}

module.exports = function (app) {
  app.use('exchange-rates', new ExchangeRatesService({
    Model: app.get('knexClient'),
    name: 'school.exchange_rates',
    paginate: { default: 30, max: 100 }
  }))

  app.service('exchange-rates').hooks({
    before: {
      all: [authenticateHook],
      create: [restrictToRoles('admin', 'coordinator'), validateZod(exchangeRateSchema)],
      patch: [restrictToRoles('admin', 'coordinator'), validateZod(exchangeRateSchema)],
      remove: [restrictToRoles('admin')]
    },
    after: {
      create: [recordAuditLog('exchange_rates')],
      patch: [recordAuditLog('exchange_rates')]
    }
  })
}
