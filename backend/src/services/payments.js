const { KnexService } = require('@feathersjs/knex')
const { BadRequest } = require('@feathersjs/errors')
const crypto = require('crypto')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { capturePreviousState, recordAuditLog } = require('../hooks/audit')
const { scopeToOwnedStudents, verifyOwnedStudentResult } = require('../hooks/ownership')

const ALLOWED_COLUMNS = [
  'id', 'payer_first_name', 'payer_last_name', 'payer_id_card',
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

    if (query.status) {
      knexQuery = knexQuery.where('status', query.status)
    }
    if (query.payment_type) {
      knexQuery = knexQuery.where('payment_type', query.payment_type)
    }
    if (query.payer_id_card) {
      knexQuery = knexQuery.where('payer_id_card', query.payer_id_card)
    }
    if (query.student_id !== undefined) {
      if (typeof query.student_id === 'object' && Array.isArray(query.student_id.$in)) {
        knexQuery = knexQuery.whereIn('student_id', query.student_id.$in)
      } else {
        knexQuery = knexQuery.where('student_id', query.student_id)
      }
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
    const payment = await db('school.payments').where('id', id).first()
    if (!payment || payment.is_deleted) {
      throw new BadRequest(`Pago no encontrado con id ${id}`)
    }
    return formatPaymentResponse(payment)
  }

  async create(data, params) {
    const db = this.getModel(params)

    if (!data.payer_first_name) throw new BadRequest('El nombre del pagador es requerido')
    if (!data.payer_last_name) throw new BadRequest('El apellido del pagador es requerido')
    if (!data.payer_id_card) throw new BadRequest('La cédula o documento de identidad es requerido')
    if (!data.amount) throw new BadRequest('El monto es requerido')
    if (!data.reference_number) throw new BadRequest('El número de referencia es requerido')

    const id = data.id || `PAY-${Date.now().toString().slice(-6)}`
    
    // Check reference duplication
    const existing = await db('school.payments')
      .where({ reference_number: data.reference_number })
      .first()
      .catch(() => null)

    if (existing && !existing.is_deleted) {
      throw new BadRequest(`Ya existe un pago registrado con el número de referencia ${data.reference_number}`)
    }

    let paymentType = String(data.payment_type || 'pago movil').trim().toLowerCase()
    const validTypes = ['pago movil', 'transferencia', 'efectivo', 'paypal', 'binance', 'zinli', 'zelle', 'otro']
    if (!validTypes.includes(paymentType)) {
      paymentType = 'transferencia'
    }

    let status = data.status || 'verificado'
    const validStatuses = ['pendiente', 'verificado', 'rechazado']
    if (!validStatuses.includes(status)) {
      status = 'verificado'
    }

    // Role security: Parents can never self-verify payments; they are strictly 'pendiente'
    const callerRole = params?.user?.role || data?.caller_role
    if (callerRole === 'parent') {
      status = 'pendiente'
    }

    const rawPayload = {
      id,
      student_id: data.student_id ? Number(data.student_id) : null,
      payer_first_name: data.payer_first_name.trim(),
      payer_last_name: data.payer_last_name.trim(),
      payer_id_card: data.payer_id_card.trim().toUpperCase(),
      payer_phone: data.payer_phone || null,
      payer_email: data.payer_email || null,
      amount: Number(data.amount),
      currency: data.currency || 'USD',
      amount_bs: data.amount_bs !== undefined && data.amount_bs !== '' ? Number(data.amount_bs) : null,
      exchange_rate: data.exchange_rate !== undefined && data.exchange_rate !== '' ? Number(data.exchange_rate) : null,
      payment_method: data.payment_method || (paymentType === 'pago movil' ? 'pago_movil' : paymentType),
      payment_type: paymentType,
      reference_number: data.reference_number.trim(),
      bank_origin: data.bank_origin || data.bank_name || 'Banesco',
      bank_destination: data.bank_destination || null,
      payment_date: data.payment_date || new Date().toISOString().split('T')[0],
      status,
      notes: data.notes || data.admin_notes || null,
      is_deleted: false,
      created_date: new Date().toISOString().split('T')[0],
      created_at: new Date(),
      updated_at: new Date()
    }

    const payload = sanitizePayload(rawPayload)
    const [inserted] = await db('school.payments').insert(payload).returning('*')
    if (inserted?.status === 'verificado' && inserted?.student_id) {
      await this._reconcileStudentFees(db, inserted.student_id, Number(inserted.amount || 0))
    }
    return formatPaymentResponse(inserted)
  }

  async _reconcileStudentFees(db, studentId, amountUsd) {
    if (!studentId || !amountUsd || amountUsd <= 0) return
    try {
      let remaining = Number(amountUsd)
      const openFees = await db('school.student_fees')
        .where({ student_id: studentId, is_deleted: false })
        .whereIn('status', ['overdue', 'pending', 'partial'])
        .orderBy('due_date', 'asc')

      for (const fee of openFees) {
        if (remaining <= 0.009) break
        const due = Math.max(0, Number(fee.amount || 0) - Number(fee.discount_amount || 0))
        const paid = Number(fee.paid_amount || 0)
        const owed = Math.max(0, due - paid)
        if (owed <= 0.009) continue

        const apply = Math.min(remaining, owed)
        const nextPaid = Number((paid + apply).toFixed(2))
        const nextStatus = nextPaid + 0.01 >= due ? 'paid' : 'partial'
        await db('school.student_fees')
          .where({ id: fee.id })
          .update({
            paid_amount: nextPaid,
            is_paid: nextStatus === 'paid',
            status: nextStatus,
            paid_at: nextStatus === 'paid' ? new Date() : fee.paid_at,
            updated_at: new Date()
          })
        remaining = Number((remaining - apply).toFixed(2))
      }
    } catch (err) {
      console.error('[Payments Reconcile Warning]:', err?.message || err)
    }
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const previous = await db('school.payments').where({ id }).first()
    const patchRaw = { ...data }
    if (patchRaw.bank_name !== undefined && patchRaw.bank_origin === undefined) {
      patchRaw.bank_origin = patchRaw.bank_name
    }
    if (patchRaw.admin_notes !== undefined && patchRaw.notes === undefined) {
      patchRaw.notes = patchRaw.admin_notes
    }
    patchRaw.updated_at = new Date()

    const patchData = sanitizePayload(patchRaw)
    const [updated] = await db('school.payments').where({ id }).update(patchData).returning('*')
    if (
      updated &&
      updated.status === 'verificado' &&
      previous?.status !== 'verificado' &&
      updated.student_id
    ) {
      await this._reconcileStudentFees(db, updated.student_id, Number(updated.amount || 0))
    }
    return formatPaymentResponse(updated)
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const existing = await db('school.payments').where({ id }).first()
    if (!existing) {
      throw new BadRequest(`Pago no encontrado con id ${id}`)
    }
    const [disabled] = await db('school.payments')
      .where({ id })
      .update({
        is_deleted: true,
        status: 'rechazado',
        deleted_at: new Date(),
        deleted_by: params?.user?.id || null,
        updated_at: new Date(),
        notes: [existing.notes, '[DESHABILITADO PARA AUDITORÍA]'].filter(Boolean).join(' ')
      })
      .returning('*')
    return formatPaymentResponse(disabled || existing)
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
      find: [restrictToRoles('admin', 'parent', 'staff'), scopeToOwnedStudents('student_id')],
      get: [restrictToRoles('admin', 'parent', 'staff'), scopeToOwnedStudents('student_id')],
      create: [restrictToRoles('admin', 'parent', 'staff')],
      update: [restrictToRoles('admin', 'staff'), capturePreviousState('payments')],
      patch: [restrictToRoles('admin', 'staff'), capturePreviousState('payments')],
      remove: [restrictToRoles('admin'), capturePreviousState('payments')]
    },
    after: {
      get: [verifyOwnedStudentResult('student_id')],
      create: [recordAuditLog('payments')],
      update: [recordAuditLog('payments')],
      patch: [recordAuditLog('payments')],
      remove: [recordAuditLog('payments')]
    }
  })
}
