const { KnexService } = require('@feathersjs/knex')
const { BadRequest, NotFound } = require('@feathersjs/errors')
const { z } = require('zod')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { validateZod } = require('../hooks/validation')
const { capturePreviousState, recordAuditLog } = require('../hooks/audit')
const { scopeToOwnedStudents, verifyOwnedStudentResult } = require('../hooks/ownership')
const { getGraceDays, evaluateStudentsSolvencyMap, evaluateStudentSolvency } = require('../lib/solvency')

const studentFeeSchema = z.object({
  student_id: z.coerce.number().int().positive('Estudiante requerido'),
  fee_type_id: z.coerce.number().int().positive('Concepto de arancel requerido'),
  academic_year_id: z.coerce.number().int().positive('Año escolar requerido').optional().nullable(),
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
    const limit = Math.min(Math.max(parseInt(query.$limit || '50', 10) || 50, 1), 200)
    const skip = Math.max(parseInt(query.$skip || '0', 10) || 0, 0)

    let q = db('school.student_fees as sf')
      .leftJoin('school.students as s', 's.id', 'sf.student_id')
      .leftJoin('school.classes as cl', 'cl.id', 's.current_class_id')
      .leftJoin('school.fee_types as ft', 'ft.id', 'sf.fee_type_id')
      .where('sf.is_deleted', false)
      .select(
        'sf.*',
        's.first_name as student_first_name',
        's.last_name as student_last_name',
        's.student_id as student_code',
        's.national_id as student_dni',
        'cl.name as class_name',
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
    const rawData = await q.orderBy('sf.due_date', 'desc').orderBy('sf.id', 'desc').limit(limit).offset(skip)
    const data = rawData.map(r => ({
      ...r,
      amount_due: Number(r.amount || 0),
      amount_paid: Number(r.paid_amount || 0),
      discount: Number(r.discount_amount || 0)
    }))
    return { total, limit, skip, data }
  }

  async _buildSolvencyRoster(db, query = {}) {
    const graceDays = await getGraceDays(db)
    const students = await db('school.students as s')
      .leftJoin('school.classes as c', 'c.id', 's.current_class_id')
      .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
      .where('s.is_deleted', false)
      .andWhere('s.status', 'active')
      .orderBy('g.order_num', 'asc')
      .orderBy('s.last_name', 'asc')
      .orderBy('s.first_name', 'asc')
      .select(
        's.id',
        's.student_id as student_code',
        's.first_name',
        's.last_name',
        's.national_id',
        's.current_class_id',
        'c.name as class_name',
        'g.name as grade_name'
      )

    const studentIds = students.map(s => s.id)
    const [solvencyMap, parentLinks] = await Promise.all([
      evaluateStudentsSolvencyMap(db, studentIds, graceDays),
      studentIds.length > 0
        ? db('school.student_parents as sp')
            .join('school.parents as p', 'p.id', 'sp.parent_id')
            .whereIn('sp.student_id', studentIds)
            .andWhere('p.is_deleted', false)
            .select('sp.student_id', 'p.id as parent_id', 'p.first_name', 'p.last_name', 'p.phone_mobile as phone', 'p.email_primary as email', 'p.national_id')
        : []
    ])

    const parentByStudent = new Map()
    for (const pl of parentLinks) {
      if (!parentByStudent.has(pl.student_id)) {
        parentByStudent.set(pl.student_id, {
          id: pl.parent_id,
          full_name: `${pl.first_name || ''} ${pl.last_name || ''}`.trim(),
          phone: pl.phone || '',
          email: pl.email || '',
          national_id: pl.national_id || ''
        })
      }
    }

    const normalizeSearch = (val) =>
      String(val || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
    const searchNorm = normalizeSearch(query.search)
    const searchTokens = searchNorm ? searchNorm.split(/\s+/).filter(Boolean) : []
    const statusFilter = String(query.status || '').trim().toLowerCase()
    const classIdFilter = query.class_id ? Number(query.class_id) : null

    const summary = {
      total_students: students.length,
      solvente: 0,
      en_gracia: 0,
      prorroga: 0,
      exonerado: 0,
      moroso: 0,
      bloqueo_manual: 0,
      total_pending_usd: 0,
      total_overdue_usd: 0
    }

    const rows = []
    for (const st of students) {
      const solv = solvencyMap.get(st.id)
      const parent = parentByStudent.get(st.id) || null
      if (summary[solv.status] !== undefined) summary[solv.status]++
      summary.total_pending_usd += Number(solv.pending_balance || 0)
      summary.total_overdue_usd += Number(solv.overdue_balance || 0)

      if (classIdFilter && Number(st.current_class_id) !== classIdFilter) continue
      if (statusFilter && statusFilter !== 'all') {
        if (statusFilter === 'insolvente' && solv.is_solvent) continue
        if (statusFilter === 'al_dia' && !solv.is_solvent) continue
        if (!['insolvente', 'al_dia'].includes(statusFilter) && solv.status !== statusFilter) continue
      }
      if (searchTokens.length > 0) {
        const rawHay = `${st.last_name} ${st.first_name} ${st.student_code} ${st.national_id} ${st.class_name || ''} ${parent?.full_name || ''} ${parent?.national_id || ''}`
        const hay = normalizeSearch(rawHay)
        const hayCompact = hay.replace(/[^a-z0-9]/g, '')
        const matches = searchTokens.every(tok => {
          if (hay.includes(tok)) return true
          const tokCompact = tok.replace(/[^a-z0-9]/g, '')
          return tokCompact.length > 0 && hayCompact.includes(tokCompact)
        })
        if (!matches) continue
      }

      rows.push({
        student_id: st.id,
        student_code: st.student_code,
        full_name: `${st.last_name || ''} ${st.first_name || ''}`.trim(),
        national_id: st.national_id || '',
        class_id: st.current_class_id,
        class_name: st.class_name || st.grade_name || 'Sin grado',
        parent,
        ...solv
      })
    }

    summary.total_pending_usd = Number(summary.total_pending_usd.toFixed(2))
    summary.total_overdue_usd = Number(summary.total_overdue_usd.toFixed(2))

    return {
      grace_days: graceDays,
      summary,
      total: rows.length,
      data: rows
    }
  }

  async create(data, params) {
    const db = this.getModel(params)
    const user = params?.user

    // 1. Semáforo de Solvencia (admin & staff)
    if (data.action === 'solvency_roster') {
      return this._buildSolvencyRoster(db, data)
    }

    // 2. Actualizar días de gracia globales (admin & staff)
    if (data.action === 'update_grace_days') {
      const days = Math.min(60, Math.max(0, Math.floor(Number(data.grace_days))))
      if (!Number.isFinite(days)) throw new BadRequest('Días de gracia inválidos (0 a 60).')
      const inst = await db('school.institutions').where({ id: 1 }).first()
      let st = {}
      try {
        st = typeof inst?.settings === 'string' ? JSON.parse(inst.settings) : (inst?.settings || {})
      } catch (_) {}
      st.solvency_grace_days = days
      await db('school.institutions').where({ id: 1 }).update({ settings: JSON.stringify(st), updated_at: db.fn.now() })
      return { success: true, grace_days: days }
    }

    // 3. Otorgar Prórroga / Exoneración / Bloqueo Manual (admin & staff)
    if (data.action === 'grant_override') {
      const studentId = Number(data.student_id)
      const overrideType = String(data.override_type || '').trim()
      const reason = String(data.reason || '').trim()
      if (!studentId) throw new BadRequest('student_id es requerido.')
      if (!['prorroga', 'exonerado', 'bloqueo_manual'].includes(overrideType)) {
        throw new BadRequest('Tipo de excepción inválido. Use prorroga, exonerado o bloqueo_manual.')
      }
      if (!reason || reason.length < 4) {
        throw new BadRequest('Debe indicar un motivo detallado para auditoría.')
      }
      if (overrideType === 'prorroga' && !data.valid_until) {
        throw new BadRequest('Para una prórroga temporal debe indicar la fecha límite (valid_until).')
      }

      // Deactivate any previous active overrides for this student (soft archive)
      await db('school.student_solvency_overrides')
        .where({ student_id: studentId, is_active: true })
        .update({ is_active: false, revoked_by: user?.id || null, revoked_at: db.fn.now(), updated_at: db.fn.now() })

      const exemptionCategory = overrideType === 'exonerado'
        ? String(data.exemption_category || 'caso_especial').trim()
        : null
      const allowedCategories = ['hijo_trabajador', 'hijo_docente', 'beca_externa', 'caso_especial']
      const safeCategory = allowedCategories.includes(exemptionCategory) ? exemptionCategory : 'caso_especial'

      const [created] = await db('school.student_solvency_overrides')
        .insert({
          student_id: studentId,
          override_type: overrideType,
          exemption_category: overrideType === 'exonerado' ? safeCategory : null,
          valid_until: data.valid_until || null,
          reason,
          is_active: true,
          granted_by: user?.id || null
        })
        .returning('*')

      // Persist permanent exemption classification on school.students for roster & bulk billing
      if (overrideType === 'exonerado') {
        await db('school.students')
          .where({ id: studentId })
          .update({
            fee_exemption_type: safeCategory,
            fee_exemption_notes: reason,
            scholarship: safeCategory === 'beca_externa' ? true : db.raw('scholarship'),
            scholarship_details: safeCategory === 'beca_externa' ? reason : db.raw('scholarship_details'),
            updated_at: db.fn.now()
          })
      }

      const updatedSolvency = await evaluateStudentSolvency(db, studentId)
      return { success: true, override: created, solvency: updatedSolvency }
    }

    // 4. Revocar excepción activa
    if (data.action === 'revoke_override') {
      const studentId = Number(data.student_id)
      if (!studentId) throw new BadRequest('student_id es requerido.')
      await db('school.student_solvency_overrides')
        .where({ student_id: studentId, is_active: true })
        .update({ is_active: false, revoked_by: user?.id || null, revoked_at: db.fn.now(), updated_at: db.fn.now() })
      await db('school.students')
        .where({ id: studentId })
        .update({ fee_exemption_type: 'none', fee_exemption_notes: null, updated_at: db.fn.now() })
      const updatedSolvency = await evaluateStudentSolvency(db, studentId)
      return { success: true, solvency: updatedSolvency }
    }

    // 5. Generación masiva de mensualidades / cuotas (con prevención de duplicados por fecha + arancel)
    if (data.action === 'generate_bulk') {
      const feeType = await db('school.fee_types').where({ id: Number(data.fee_type_id), is_deleted: false }).first()
      if (!feeType) throw new NotFound('Tipo de arancel no encontrado.')
      if (!data.due_date) throw new BadRequest('La fecha de vencimiento es obligatoria.')

      let yearId = data.academic_year_id ? Number(data.academic_year_id) : null
      if (!yearId) {
        const curYr = await db('school.academic_years').where({ is_deleted: false }).orderBy('is_current', 'desc').orderBy('id', 'desc').first()
        yearId = curYr?.id || null
      }

      let stQuery = db('school.students')
        .where({ is_deleted: false, status: 'active' })
        .select('id', 'fee_exemption_type', 'scholarship')
      if (data.class_id) stQuery = stQuery.andWhere('current_class_id', Number(data.class_id))
      const students = await stQuery
      if (students.length === 0) throw new BadRequest('No hay estudiantes activos para generar cuotas.')

      const existing = await db('school.student_fees')
        .where({ fee_type_id: feeType.id, due_date: data.due_date, is_deleted: false })
        .select('student_id')
      const existingSet = new Set(existing.map(e => Number(e.student_id)))

      // Skip students with active 'exonerado' overrides or permanent exemption (hijo trabajador/docente/becado)
      const activeExemptOverrides = await db('school.student_solvency_overrides')
        .where({ is_active: true, override_type: 'exonerado' })
        .select('student_id')
      const exemptSet = new Set(activeExemptOverrides.map(o => Number(o.student_id)))
      for (const st of students) {
        if ((st.fee_exemption_type && st.fee_exemption_type !== 'none') || st.scholarship === true) {
          exemptSet.add(Number(st.id))
        }
      }

      const amountDue = data.amount_override !== undefined && data.amount_override !== '' && Number(data.amount_override) >= 0
        ? Number(data.amount_override)
        : Number(feeType.amount || 0)

      const skippedExempt = students.filter(st => exemptSet.has(Number(st.id)) && !existingSet.has(Number(st.id))).length
      const toInsert = students
        .filter(st => !existingSet.has(Number(st.id)) && !exemptSet.has(Number(st.id)))
        .map(st => ({
          student_id: st.id,
          fee_type_id: feeType.id,
          academic_year_id: yearId,
          amount: amountDue,
          currency: 'USD',
          discount_amount: 0,
          paid_amount: 0,
          is_paid: false,
          due_date: data.due_date,
          status: 'pending',
          notes: data.notes || `${feeType.name} — Vence ${data.due_date}`,
          created_by: user?.id || null
        }))

      if (toInsert.length === 0) {
        return {
          success: true,
          generated: 0,
          created_count: 0,
          skipped_duplicates: students.length - skippedExempt,
          skipped_exempt: skippedExempt,
          skipped_count: students.length,
          message: skippedExempt > 0
            ? `No se generaron cuotas nuevas (${skippedExempt} exonerado(s)/becado(s) omitidos).`
            : 'Todos los estudiantes seleccionados ya tenían esta cuota generada.'
        }
      }

      const inserted = await db('school.student_fees').insert(toInsert).returning('*')
      return {
        success: true,
        generated: inserted.length,
        created_count: inserted.length,
        skipped_duplicates: students.length - inserted.length - skippedExempt,
        skipped_exempt: skippedExempt,
        skipped_count: students.length - inserted.length,
        data: inserted
      }
    }

    // Standard single student fee creation
    let academicYearId = data.academic_year_id ? Number(data.academic_year_id) : null
    if (!academicYearId) {
      const curYr = await db('school.academic_years').where({ is_deleted: false }).orderBy('is_current', 'desc').orderBy('id', 'desc').first()
      academicYearId = curYr?.id || null
    }
    const rowToInsert = {
      student_id: Number(data.student_id),
      fee_type_id: Number(data.fee_type_id),
      academic_year_id: academicYearId,
      term_id: data.term_id ? Number(data.term_id) : null,
      amount: Number(data.amount_due ?? data.amount ?? 0),
      currency: data.currency || 'USD',
      discount_amount: Number(data.discount ?? data.discount_amount ?? 0),
      paid_amount: Number(data.amount_paid ?? data.paid_amount ?? 0),
      is_paid: data.status === 'paid',
      due_date: data.due_date,
      status: data.status || 'pending',
      payment_method: data.payment_method || null,
      transaction_id: data.transaction_ref || data.transaction_id || null,
      notes: data.notes || null,
      created_by: user?.id || null
    }
    const [created] = await db('school.student_fees').insert(rowToInsert).returning('*')
    return {
      ...created,
      amount_due: Number(created.amount || 0),
      amount_paid: Number(created.paid_amount || 0),
      discount: Number(created.discount_amount || 0)
    }
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const patchPayload = { updated_at: db.fn.now(), updated_by: params?.user?.id || null }
    if (data.amount_due !== undefined || data.amount !== undefined) patchPayload.amount = Number(data.amount_due ?? data.amount)
    if (data.discount !== undefined || data.discount_amount !== undefined) patchPayload.discount_amount = Number(data.discount ?? data.discount_amount)
    if (data.amount_paid !== undefined || data.paid_amount !== undefined) patchPayload.paid_amount = Number(data.amount_paid ?? data.paid_amount)
    if (data.due_date !== undefined) patchPayload.due_date = data.due_date
    if (data.status !== undefined) {
      patchPayload.status = data.status
      patchPayload.is_paid = data.status === 'paid'
      if (data.status === 'paid') patchPayload.paid_at = db.fn.now()
    }
    if (data.notes !== undefined) patchPayload.notes = data.notes
    const [updated] = await db('school.student_fees').where({ id }).update(patchPayload).returning('*')
    if (!updated) throw new NotFound('Cuota no encontrada')
    return {
      ...updated,
      amount_due: Number(updated.amount || 0),
      amount_paid: Number(updated.paid_amount || 0),
      discount: Number(updated.discount_amount || 0)
    }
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

const CUSTOM_FEE_ACTIONS = new Set(['solvency_roster', 'update_grace_days', 'grant_override', 'revoke_override', 'generate_bulk'])

module.exports = function (app) {
  app.use('student-fees', new StudentFeesService({
    Model: app.get('knexClient'),
    name: 'school.student_fees',
    paginate: { default: 50, max: 200 }
  }))

  app.service('student-fees').hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'staff', 'parent', 'student'), scopeToOwnedStudents('student_id')],
      get: [restrictToRoles('admin', 'staff', 'parent', 'student'), scopeToOwnedStudents('student_id')],
      create: [
        restrictToRoles('admin', 'staff'),
        async (context) => {
          if (CUSTOM_FEE_ACTIONS.has(context.data?.action)) return context
          return validateZod(studentFeeSchema)(context)
        }
      ],
      patch: [restrictToRoles('admin', 'staff'), capturePreviousState('student_fees')],
      remove: [restrictToRoles('admin', 'staff'), capturePreviousState('student_fees')]
    },
    after: {
      get: [verifyOwnedStudentResult('student_id')],
      create: [recordAuditLog('student_fees')],
      patch: [recordAuditLog('student_fees')],
      remove: [recordAuditLog('student_fees')]
    }
  })
}
