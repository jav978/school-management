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
  // IMPORTANT: Register /exchange-rates/bcv-live BEFORE app.use('exchange-rates', ...)
  // so Express does NOT treat 'bcv-live' as a Feathers /:id route requiring auth!
  let bcvCache = { fetchedAt: 0, payload: null }
  const CACHE_TTL_MS = 10 * 60 * 1000 // 10 minutes

  app.get('/exchange-rates/bcv-live', async (req, res) => {
    const db = app.get('knexClient')
    const force = req.query.force === '1' || req.query.force === 'true'

    if (!force && bcvCache.payload && Date.now() - bcvCache.fetchedAt < CACHE_TTL_MS) {
      return res.json({ ...bcvCache.payload, cached: true })
    }

    const fetchJson = async (url) => {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 5000)
      try {
        const resp = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } })
        if (!resp.ok) return null
        return await resp.json()
      } catch (_) {
        return null
      } finally {
        clearTimeout(timer)
      }
    }

    const [usdRes, eurRes] = await Promise.all([
      fetchJson('https://ve.dolarapi.com/v1/dolares/oficial'),
      fetchJson('https://ve.dolarapi.com/v1/euros/oficial')
    ])

    let usdRate = Number(usdRes?.promedio || usdRes?.venta || 0) || null
    let eurRate = Number(eurRes?.promedio || eurRes?.venta || 0) || null
    let source = 'BCV Oficial (tiempo real)'
    let updatedAt = usdRes?.fechaActualizacion || eurRes?.fechaActualizacion || new Date().toISOString()

    // Fallback to latest saved DB rate if external API is unreachable
    if (!usdRate) {
      const dbUsd = await db('school.exchange_rates')
        .where({ is_deleted: false, is_active: true, currency_from: 'USD' })
        .orderBy('effective_date', 'desc')
        .orderBy('id', 'desc')
        .first()
        .catch(() => null)
      if (dbUsd?.rate) {
        usdRate = Number(dbUsd.rate)
        source = 'BCV (última tasa guardada)'
        updatedAt = dbUsd.effective_date || dbUsd.updated_at || updatedAt
      }
    }

    if (!eurRate && usdRate) {
      const dbEur = await db('school.exchange_rates')
        .where({ is_deleted: false, is_active: true, currency_from: 'EUR' })
        .orderBy('effective_date', 'desc')
        .orderBy('id', 'desc')
        .first()
        .catch(() => null)
      eurRate = dbEur?.rate ? Number(dbEur.rate) : null
    }

    const payload = {
      usd_ves: usdRate ? Number(usdRate.toFixed(4)) : null,
      eur_ves: eurRate ? Number(eurRate.toFixed(4)) : null,
      source,
      updated_at: updatedAt,
      live: Boolean(usdRes?.promedio || eurRes?.promedio),
      cached: false
    }

    if (payload.usd_ves || payload.eur_ves) {
      bcvCache = { fetchedAt: Date.now(), payload }
    }

    return res.json(payload)
  })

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
