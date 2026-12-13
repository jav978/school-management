const { KnexService } = require('@feathersjs/knex')
const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const crypto = require('crypto')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')

const ALLOWED_COLUMNS = [
  'id', 'uuid', 'payer_first_name', 'payer_last_name', 'payer_id_card',
  'payer_phone', 'payer_email', 'amount', 'currency', 'amount_bs',
  'exchange_rate', 'payment_method', 'payment_type', 'reference_number',
  'bank_origin', 'bank_destination', 'payment_date', 'status', 'notes',
  'student_id', 'created_date', 'is_deleted', 'deleted_at', 'created_at', 'updated_at'
]

function sanitizePayload(raw) {
  const clean = {}
  for (const col of ALLOWED_COLUMNS) {
    if (raw[col] !== undefined) {
      clean[col] = raw[col]
    }
  }
  return clean
}

function formatPaymentResponse(record) {
  if (!record) return record
  return {
    ...record,
    bank_name: record.bank_origin || '',
    admin_notes: record.notes || ''
  }
}

class PaymentsService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const query = { ...params?.query }

    let knexQuery = db('school.payments').where(function() {
      this.where('is_deleted', false).orWhereNull('is_deleted')
    })

    // Aislamiento estricto por Rol (Contextual Row-Level Authorization)
    if (params?.provider && params?.user) {
      const user = params.user
      const role = user.role

      if (role === 'parent') {
        const parentRecord = await db('school.parents')
          .where(function() {
            this.where({ user_id: user.id }).orWhere({ email_primary: user.email })
          })
          .first()

        if (!parentRecord) {
          return { total: 0, limit: 100, skip: 0, data: [] }
        }

        const linked = await db('school.student_parents')
          .where({ parent_id: parentRecord.id, is_deleted: false })
          .select('student_id')
        const studentIds = linked.map(l => l.student_id)

        const parentIdCard = (parentRecord.id_card || parentRecord.national_id || '').trim().toUpperCase()
        const parentEmail = (parentRecord.email_primary || user.email || '').trim().toLowerCase()

        knexQuery = knexQuery.where(function() {
          let hasClause = false
          if (parentIdCard) {
            this.orWhere(db.raw('UPPER(payer_id_card)'), parentIdCard)
            hasClause = true
          }
          if (parentEmail) {
            this.orWhere(db.raw('LOWER(payer_email)'), parentEmail)
            hasClause = true
          }
          if (studentIds.length > 0) {
            this.orWhereIn('student_id', studentIds)
            hasClause = true
          }
          if (!hasClause) {
            this.whereRaw('1 = 0')
          }
        })
      } else if (role === 'student') {
        throw new Forbidden('Los estudiantes no tienen autorización para consultar registros financieros.')
      } else if (role === 'teacher') {
        throw new Forbidden('El personal docente no tiene autorización para consultar registros financieros.')
      }
      // admin y control_estudio tienen acceso institucional completo
    }

    if (query.status) {
      knexQuery = knexQuery.where('status', query.status)
    }
    if (query.payment_type) {
      knexQuery = knexQuery.where('payment_type', query.payment_type)
    }
    if (query.payer_id_card) {
      knexQuery = knexQuery.where('payer_id_card', query.payer_id_card)
    }
    if (query.student_id) {
      knexQuery = knexQuery.where('student_id', query.student_id)
    }

    const data = await knexQuery.orderBy([
      { column: 'payment_date', order: 'desc' },
      { column: 'created_at', order: 'desc' }
    ])

    return {
      total: data.length,
      limit: 100,
      skip: 0,
      data: data.map(formatPaymentResponse)
    }
  }

  async get(id, params) {
    const db = this.getModel(params)
    const payment = await db('school.payments').where({ id, is_deleted: false }).first()
    if (!payment) {
      throw new NotFound(`Pago no encontrado con id ${id}`)
    }

    if (params?.provider && params?.user) {
      const user = params.user
      const role = user.role

      if (role === 'parent') {
        const parentRecord = await db('school.parents')
          .where(function() {
            this.where({ user_id: user.id }).orWhere({ email_primary: user.email })
          })
          .first()

        if (!parentRecord) {
          throw new Forbidden('Perfil de representante no localizado.')
        }

        const linked = await db('school.student_parents')
          .where({ parent_id: parentRecord.id, is_deleted: false })
          .select('student_id')
        const studentIds = linked.map(l => l.student_id)

        const parentIdCard = (parentRecord.id_card || parentRecord.national_id || '').trim().toUpperCase()
        const parentEmail = (parentRecord.email_primary || user.email || '').trim().toLowerCase()

        const isMyPayment = 
          (parentIdCard && payment.payer_id_card && payment.payer_id_card.toUpperCase() === parentIdCard) ||
          (parentEmail && payment.payer_email && payment.payer_email.toLowerCase() === parentEmail) ||
          (payment.student_id && studentIds.includes(payment.student_id))

        if (!isMyPayment) {
          throw new Forbidden('No tienes autorización para consultar este registro de pago.')
        }
      } else if (['student', 'teacher'].includes(role)) {
        throw new Forbidden('No tienes autorización para consultar registros financieros.')
      }
    }

    return formatPaymentResponse(payment)
  }

  async create(data, params) {
    const db = this.getModel(params)

    if (!data.payer_first_name) throw new BadRequest('El nombre del pagador es requerido')
    if (!data.payer_last_name) throw new BadRequest('El apellido del pagador es requerido')
    if (!data.payer_id_card) throw new BadRequest('La cédula o documento de identidad es requerido')
    if (data.amount === undefined || data.amount === null || Number(data.amount) <= 0) {
      throw new BadRequest('El monto debe ser mayor a cero')
    }
    if (!data.reference_number) throw new BadRequest('El número de referencia es requerido')

    const cleanRef = String(data.reference_number).trim()

    // Comprobar duplicidad de referencia activa
    const existing = await db('school.payments')
      .where({ reference_number: cleanRef })
      .andWhere(function() {
        this.where('is_deleted', false).orWhereNull('is_deleted')
      })
      .first()

    if (existing) {
      throw new BadRequest(`Ya existe un pago registrado con el número de referencia ${cleanRef}`)
    }

    const id = data.id || `PAY-${Date.now().toString().slice(-6)}`

    let paymentType = data.payment_type || 'pago movil'
    const validTypes = ['pago movil', 'transferencia', 'efectivo', 'otro']
    if (!validTypes.includes(paymentType)) {
      paymentType = 'transferencia'
    }

    let status = 'pendiente'
    let studentId = data.student_id ? Number(data.student_id) : null

    // Forzar reglas de seguridad para Parent vs Directivos
    if (params?.provider && params?.user) {
      const user = params.user
      const role = user.role

      if (['student', 'teacher'].includes(role)) {
        throw new Forbidden('No tienes autorización para registrar pagos.')
      }

      if (role === 'parent') {
        // Un representante SIEMPRE crea en estatus pendiente (inmutable por el cliente)
        status = 'pendiente'

        const parentRecord = await db('school.parents')
          .where(function() {
            this.where({ user_id: user.id }).orWhere({ email_primary: user.email })
          })
          .first()

        if (parentRecord && studentId) {
          const linked = await db('school.student_parents')
            .where({ parent_id: parentRecord.id, student_id: studentId, is_deleted: false })
            .first()
          if (!linked) {
            throw new Forbidden('No puedes asociar un pago a un estudiante que no está vinculado a tu perfil.')
          }
        }
      } else if (['admin', 'control_estudio'].includes(role)) {
        status = data.status || 'verificado'
      }
    } else {
      status = data.status || 'verificado'
    }

    const validStatuses = ['pendiente', 'verificado', 'rechazado']
    if (!validStatuses.includes(status)) {
      status = 'pendiente'
    }

    // Cálculo exacto de montos en Bolívares y tasa BCV
    const amountNum = Number(Number(data.amount).toFixed(2))
    let exchangeRate = data.exchange_rate ? Number(Number(data.exchange_rate).toFixed(4)) : null
    let amountBs = data.amount_bs ? Number(Number(data.amount_bs).toFixed(2)) : null

    if (exchangeRate && !amountBs) {
      amountBs = Number((amountNum * exchangeRate).toFixed(2))
    }

    const rawPayload = {
      id,
      uuid: crypto.randomUUID(),
      payer_first_name: String(data.payer_first_name).trim(),
      payer_last_name: String(data.payer_last_name).trim(),
      payer_id_card: String(data.payer_id_card).trim().toUpperCase(),
      payer_phone: data.payer_phone ? String(data.payer_phone).trim() : null,
      payer_email: data.payer_email ? String(data.payer_email).trim().toLowerCase() : (params?.user?.email || null),
      amount: amountNum,
      currency: data.currency || 'USD',
      amount_bs: amountBs,
      exchange_rate: exchangeRate,
      payment_method: data.payment_method || (paymentType === 'pago movil' ? 'pago_movil' : paymentType),
      payment_type: paymentType,
      reference_number: cleanRef,
      bank_origin: data.bank_origin || data.bank_name || 'Banesco',
      bank_destination: data.bank_destination || 'Banco de Venezuela',
      payment_date: data.payment_date || new Date().toISOString().split('T')[0],
      status,
      notes: data.notes || data.admin_notes || null,
      student_id: studentId,
      is_deleted: false,
      created_date: new Date().toISOString().split('T')[0],
      created_at: new Date(),
      updated_at: new Date()
    }

    const payload = sanitizePayload(rawPayload)
    const [inserted] = await db('school.payments').insert(payload).returning('*')
    return formatPaymentResponse(inserted)
  }

  async patch(id, data, params) {
    const db = this.getModel(params)

    const existing = await db('school.payments').where({ id, is_deleted: false }).first()
    if (!existing) {
      throw new NotFound(`Pago no encontrado con id ${id}`)
    }

    if (params?.provider && params?.user) {
      const role = params.user.role
      // Solo directivos pueden conciliar, cambiar estatus o modificar pagos
      if (!['admin', 'control_estudio'].includes(role)) {
        throw new Forbidden('No tienes autorización para conciliar o modificar registros de pago.')
      }
    }

    const patchRaw = { ...data }
    if (patchRaw.bank_name !== undefined && patchRaw.bank_origin === undefined) {
      patchRaw.bank_origin = patchRaw.bank_name
    }
    if (patchRaw.admin_notes !== undefined && patchRaw.notes === undefined) {
      patchRaw.notes = patchRaw.admin_notes
    }
    if (patchRaw.amount !== undefined) {
      patchRaw.amount = Number(Number(patchRaw.amount).toFixed(2))
    }
    if (patchRaw.exchange_rate !== undefined) {
      patchRaw.exchange_rate = Number(Number(patchRaw.exchange_rate).toFixed(4))
      if (patchRaw.amount !== undefined) {
        patchRaw.amount_bs = Number((patchRaw.amount * patchRaw.exchange_rate).toFixed(2))
      } else if (existing.amount) {
        patchRaw.amount_bs = Number((Number(existing.amount) * patchRaw.exchange_rate).toFixed(2))
      }
    }

    delete patchRaw.id
    delete patchRaw.uuid
    patchRaw.updated_at = new Date()

    const patchData = sanitizePayload(patchRaw)
    const [updated] = await db('school.payments').where({ id }).update(patchData).returning('*')
    return formatPaymentResponse(updated)
  }

  async remove(id, params) {
    const db = this.getModel(params)

    if (params?.provider && params?.user) {
      const role = params.user.role
      if (!['admin', 'control_estudio'].includes(role)) {
        throw new Forbidden('No tienes autorización para eliminar registros de pago.')
      }
    }

    const existing = await db('school.payments').where({ id, is_deleted: false }).first()
    if (!existing) {
      throw new NotFound(`Pago no encontrado con id ${id}`)
    }

    await db('school.payments').where({ id }).update({
      is_deleted: true,
      deleted_at: new Date(),
      updated_at: new Date()
    })
    return formatPaymentResponse(existing)
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.payments',
    paginate: {
      default: 50,
      max: 100
    }
  }

  app.use('payments', new PaymentsService(options))

  const service = app.service('payments')

  service.hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'control_estudio', 'parent')],
      get: [restrictToRoles('admin', 'control_estudio', 'parent')],
      create: [restrictToRoles('admin', 'control_estudio', 'parent')],
      update: [restrictToRoles('admin', 'control_estudio')],
      patch: [restrictToRoles('admin', 'control_estudio')],
      remove: [restrictToRoles('admin', 'control_estudio')]
    }
  })
}
