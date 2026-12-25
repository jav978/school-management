const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { getTeacherClassSubjects } = require('../lib/teacher-scope')

function generateItemCode() {
  return String(Math.floor(100000 + Math.random() * 900000))
}

function deriveShortLabel(text = '', fallback = '') {
  const clean = String(text || fallback || '').trim()
  if (!clean) return 'Evaluación'
  return clean.length > 22 ? clean.slice(0, 22).trim() : clean
}

class EvaluationPlanItemsService {
  constructor(db) {
    this.db = db
  }

  async _assertAccess(user, classSubjectId) {
    if (!classSubjectId) throw new BadRequest('Debe especificar class_subject_id')
    if (user?.role === 'teacher') {
      const assigned = await getTeacherClassSubjects(this.db, user)
      const ok = assigned.some(cs => String(cs.id) === String(classSubjectId))
      if (!ok) throw new Forbidden('No tienes asignada esta cátedra/sección.')
    }
    const cs = await this.db('school.class_subjects as cs')
      .leftJoin('school.classes as c', 'c.id', 'cs.class_id')
      .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
      .leftJoin('school.subjects as s', 's.id', 'cs.subject_id')
      .where('cs.id', classSubjectId)
      .select(
        'cs.id',
        'cs.class_id',
        'cs.subject_id',
        'cs.teacher_id',
        'c.name as class_name',
        'c.section',
        'g.name as grade_name',
        'g.education_level',
        'g.grading_mode',
        's.name as subject_name',
        's.code as subject_code'
      )
      .first()
    if (!cs) throw new NotFound('Cátedra/sección no encontrada')
    return cs
  }

  async find(params) {
    const query = params?.query || {}
    const user = params?.user
    const classSubjectId = query.class_subject_id ? Number(query.class_subject_id) : null
    const moment = query.moment ? Number(query.moment) : null

    if (classSubjectId) {
      await this._assertAccess(user, classSubjectId)
    }

    let q = this.db('school.evaluation_plan_items as epi')
      .leftJoin('school.users as u', 'u.id', 'epi.created_by')
      .leftJoin('school.teachers as t', 't.user_id', 'epi.created_by')
      .leftJoin('school.academic_attachments as aa', function () {
        this.on('aa.id', '=', 'epi.instrument_attachment_id').andOnVal('aa.is_deleted', '=', false)
      })
      .where('epi.is_deleted', false)
      .select(
        'epi.*',
        't.first_name as creator_first_name',
        't.last_name as creator_last_name',
        'u.username as creator_username',
        'u.email as creator_email',
        'aa.file_name as instrument_file_name',
        'aa.mime_type as instrument_mime_type',
        'aa.file_size as instrument_file_size',
        'aa.external_url as instrument_external_url'
      )

    if (user?.role === 'teacher' && !classSubjectId) {
      const assigned = await getTeacherClassSubjects(this.db, user)
      const ids = assigned.map(c => c.id)
      q = q.whereIn('epi.class_subject_id', ids.length ? ids : [-1])
    }

    if (classSubjectId) q = q.where('epi.class_subject_id', classSubjectId)
    if (moment && [1, 2, 3].includes(moment)) q = q.where('epi.moment', moment)

    const data = await q.orderBy('epi.moment', 'asc').orderBy('epi.slot_index', 'asc').orderBy('epi.id', 'asc')

    // Compute counts per moment & point/percent totals if class_subject_id given
    let moment_counts = { 1: 0, 2: 0, 3: 0 }
    if (classSubjectId) {
      const countRows = await this.db('school.evaluation_plan_items')
        .where({ class_subject_id: classSubjectId, is_deleted: false })
        .groupBy('moment')
        .select('moment')
        .count('id as cnt')
      for (const r of countRows) {
        moment_counts[Number(r.moment)] = Number(r.cnt || 0)
      }
    }

    const activeItems = data.filter(i => i.is_active_in_calc !== false)
    const totalPoints = Number(activeItems.reduce((s, i) => s + Number(i.max_points || 0), 0).toFixed(2))
    const totalPercent = Number(activeItems.reduce((s, i) => s + Number(i.weight_percent || 0), 0).toFixed(2))
    const remainingPoints = Number(Math.max(0, 20 - totalPoints).toFixed(2))
    const remainingPercent = Number(Math.max(0, 100 - totalPercent).toFixed(2))

    return {
      total: data.length,
      data,
      moment_counts,
      summary: {
        evaluated_points: totalPoints,
        evaluated_percent: totalPercent,
        total_points: 20,
        total_percent: 100,
        remaining_points: remainingPoints,
        remaining_percent: remainingPercent
      }
    }
  }

  async create(data, params) {
    const user = params?.user

    // Special action: duplicate all items from one moment to another
    if (data?.action === 'duplicate_moment') {
      const csId = Number(data.class_subject_id)
      const fromMoment = Number(data.from_moment)
      const toMoment = Number(data.to_moment)
      await this._assertAccess(user, csId)
      if (![1, 2, 3].includes(fromMoment) || ![1, 2, 3].includes(toMoment) || fromMoment === toMoment) {
        throw new BadRequest('Debe indicar momentos de origen y destino válidos y distintos.')
      }
      const sourceItems = await this.db('school.evaluation_plan_items')
        .where({ class_subject_id: csId, moment: fromMoment, is_deleted: false })
        .orderBy('slot_index', 'asc')
      if (sourceItems.length === 0) {
        throw new BadRequest('El momento de origen no tiene temas para duplicar.')
      }

      const existingDest = await this.db('school.evaluation_plan_items')
        .where({ class_subject_id: csId, moment: toMoment, is_deleted: false })
      const usedSlots = new Set(existingDest.map(i => Number(i.slot_index)))
      const inserted = []

      for (const item of sourceItems) {
        let slot = Number(item.slot_index)
        while (usedSlots.has(slot) && slot <= 10) slot++
        if (slot > 10) break
        usedSlots.add(slot)
        const [row] = await this.db('school.evaluation_plan_items')
          .insert({
            class_subject_id: csId,
            academic_year_id: item.academic_year_id,
            moment: toMoment,
            slot_index: slot,
            item_code: generateItemCode(),
            topic_competency: item.topic_competency,
            short_label: item.short_label,
            activity_name: item.activity_name,
            max_points: item.max_points,
            weight_percent: item.weight_percent,
            evaluation_date: item.evaluation_date,
            is_active_in_calc: item.is_active_in_calc,
            created_by: user?.id || null
          })
          .returning('*')
        inserted.push(row)
      }
      return { duplicated: inserted.length, data: inserted }
    }

    const csId = Number(data.class_subject_id)
    await this._assertAccess(user, csId)
    const moment = [1, 2, 3].includes(Number(data.moment)) ? Number(data.moment) : 1
    if (!String(data.topic_competency || '').trim()) {
      throw new BadRequest('El tema o competencia es obligatorio.')
    }

    // Determine slot_index (1..10)
    const existing = await this.db('school.evaluation_plan_items')
      .where({ class_subject_id: csId, moment, is_deleted: false })
      .orderBy('slot_index', 'asc')
    const usedSlots = new Set(existing.map(i => Number(i.slot_index)))
    let slotIndex = data.slot_index ? Number(data.slot_index) : 1
    if (!data.slot_index || usedSlots.has(slotIndex)) {
      slotIndex = 1
      while (usedSlots.has(slotIndex) && slotIndex <= 10) slotIndex++
    }
    if (slotIndex > 10) {
      throw new BadRequest('El máximo permitido por momento es de 10 temas/competencias (C1–C10).')
    }

    const currentYear = await this.db('school.academic_years')
      .orderBy('is_current', 'desc')
      .orderBy('id', 'asc')
      .first()

    const maxPoints = Number(data.max_points || 0)
    const weightPercent = data.weight_percent !== undefined && data.weight_percent !== ''
      ? Number(data.weight_percent)
      : Number(((maxPoints / 20) * 100).toFixed(2))

    const [created] = await this.db('school.evaluation_plan_items')
      .insert({
        class_subject_id: csId,
        academic_year_id: data.academic_year_id || currentYear?.id || null,
        moment,
        slot_index: slotIndex,
        item_code: String(data.item_code || generateItemCode()).slice(0, 20),
        topic_competency: String(data.topic_competency).trim(),
        short_label: deriveShortLabel(data.short_label, data.topic_competency),
        activity_name: String(data.activity_name || '').trim() || null,
        max_points: maxPoints,
        weight_percent: weightPercent,
        evaluation_date: data.evaluation_date || null,
        is_active_in_calc: data.is_active_in_calc !== undefined ? Boolean(data.is_active_in_calc) : true,
        instrument_attachment_id: data.instrument_attachment_id || null,
        created_by: user?.id || null
      })
      .returning('*')

    return created
  }

  async patch(id, data, params) {
    const existing = await this.db('school.evaluation_plan_items')
      .where({ id: Number(id), is_deleted: false })
      .first()
    if (!existing) throw new NotFound('Tema/competencia no encontrado')

    await this._assertAccess(params?.user, existing.class_subject_id)

    const payload = { updated_at: this.db.fn.now() }
    if (data.topic_competency !== undefined) payload.topic_competency = String(data.topic_competency).trim()
    if (data.short_label !== undefined) payload.short_label = deriveShortLabel(data.short_label, payload.topic_competency || existing.topic_competency)
    if (data.activity_name !== undefined) payload.activity_name = String(data.activity_name || '').trim() || null
    if (data.max_points !== undefined) payload.max_points = Number(data.max_points || 0)
    if (data.weight_percent !== undefined) payload.weight_percent = Number(data.weight_percent || 0)
    if (data.evaluation_date !== undefined) payload.evaluation_date = data.evaluation_date || null
    if (data.is_active_in_calc !== undefined) payload.is_active_in_calc = Boolean(data.is_active_in_calc)
    if (data.slot_index !== undefined && Number(data.slot_index) >= 1 && Number(data.slot_index) <= 10) {
      payload.slot_index = Number(data.slot_index)
    }
    if (data.instrument_attachment_id !== undefined) {
      payload.instrument_attachment_id = data.instrument_attachment_id ? Number(data.instrument_attachment_id) : null
    }

    const [updated] = await this.db('school.evaluation_plan_items')
      .where({ id: Number(id) })
      .update(payload)
      .returning('*')
    return updated
  }

  async remove(id, params) {
    const existing = await this.db('school.evaluation_plan_items')
      .where({ id: Number(id), is_deleted: false })
      .first()
    if (!existing) throw new NotFound('Tema/competencia no encontrado')

    await this._assertAccess(params?.user, existing.class_subject_id)

    const [removed] = await this.db('school.evaluation_plan_items')
      .where({ id: Number(id) })
      .update({ is_deleted: true, updated_at: this.db.fn.now() })
      .returning('*')
    return removed
  }
}

module.exports = function (app) {
  app.use('evaluation-plan-items', new EvaluationPlanItemsService(app.get('knexClient')))

  app.service('evaluation-plan-items').hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher', 'parent', 'student')],
      create: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')],
      patch: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')],
      remove: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')]
    }
  })
}
