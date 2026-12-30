const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const XLSX = require('xlsx')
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

const VALID_EVAL_STATUSES = new Set(['programada', 'aplicada', 'no_aplicada', 'reprogramada', 'dividida'])
const VALID_OBS_CATEGORIES = new Set(['no_aplicada', 'reprogramada', 'division', 'ponderacion', 'general'])

function round2(n) {
  return Number(Number(n || 0).toFixed(2))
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

    // Special action: split an existing evaluation into 2 planned evaluations + save justification
    if (data?.action === 'split_item') {
      const itemId = Number(data.item_id)
      if (!itemId) throw new BadRequest('Debe especificar item_id para dividir la evaluación.')
      const existing = await this.db('school.evaluation_plan_items')
        .where({ id: itemId, is_deleted: false })
        .first()
      if (!existing) throw new NotFound('Evaluación no encontrada.')

      await this._assertAccess(user, existing.class_subject_id)

      const siblingItems = await this.db('school.evaluation_plan_items')
        .where({ class_subject_id: existing.class_subject_id, moment: existing.moment, is_deleted: false })
        .orderBy('slot_index', 'asc')
      const usedSlots = new Set(siblingItems.map(i => Number(i.slot_index)))
      let nextSlot = 1
      while (usedSlots.has(nextSlot) && nextSlot <= 10) nextSlot++
      if (nextSlot > 10) {
        throw new BadRequest('No hay espacios disponibles (máximo 10 evaluaciones por momento) para dividir esta evaluación.')
      }

      const origPts = round2(existing.max_points)
      const origPct = round2(existing.weight_percent || origPts * 5)

      let p1Pts = data.part1_points !== undefined && data.part1_points !== '' ? round2(data.part1_points) : null
      let p2Pts = data.part2_points !== undefined && data.part2_points !== '' ? round2(data.part2_points) : null
      let p1Pct = data.part1_percent !== undefined && data.part1_percent !== '' ? round2(data.part1_percent) : null
      let p2Pct = data.part2_percent !== undefined && data.part2_percent !== '' ? round2(data.part2_percent) : null

      if (p1Pct !== null && p2Pct !== null && (p1Pts === null || p2Pts === null)) {
        p1Pts = round2(p1Pct / 5)
        p2Pts = round2(p2Pct / 5)
      } else if (p1Pts !== null && p2Pts !== null && (p1Pct === null || p2Pct === null)) {
        p1Pct = round2(p1Pts * 5)
        p2Pct = round2(p2Pts * 5)
      } else if (p1Pts === null && p2Pts === null) {
        p1Pts = round2(origPts / 2)
        p2Pts = round2(origPts - p1Pts)
        p1Pct = round2(origPct / 2)
        p2Pct = round2(origPct - p1Pct)
      }

      if (p1Pts <= 0 || p2Pts <= 0 || p1Pct <= 0 || p2Pct <= 0) {
        throw new BadRequest('Ambas partes deben tener una ponderación mayor a cero.')
      }
      if (origPts > 0 && Math.abs((p1Pts + p2Pts) - origPts) > 0.15) {
        throw new BadRequest(`La suma de ambas partes (${round2(p1Pts + p2Pts)} pts) debe equivaler a los ${origPts} pts originales.`)
      }

      const part1Title = String(data.part1_title || `${existing.topic_competency} (Parte 1)`).trim()
      const part2Title = String(data.part2_title || `${existing.topic_competency} (Parte 2)`).trim()
      const part1Activity = String(data.part1_activity ?? existing.activity_name ?? '').trim() || null
      const part2Activity = String(data.part2_activity ?? existing.activity_name ?? '').trim() || null
      const reason = String(data.observation_text || '').trim() ||
        `Evaluación dividida de ${origPct}% (${origPts} pts) en dos evaluaciones de ${p1Pct}% (${p1Pts} pts) y ${p2Pct}% (${p2Pts} pts).`

      const [updatedPart1] = await this.db('school.evaluation_plan_items')
        .where({ id: existing.id })
        .update({
          topic_competency: part1Title,
          short_label: deriveShortLabel(data.part1_short_label, part1Title),
          activity_name: part1Activity,
          max_points: p1Pts,
          weight_percent: p1Pct,
          observation_note: reason,
          updated_at: this.db.fn.now()
        })
        .returning('*')

      const [createdPart2] = await this.db('school.evaluation_plan_items')
        .insert({
          class_subject_id: existing.class_subject_id,
          academic_year_id: existing.academic_year_id,
          moment: existing.moment,
          slot_index: nextSlot,
          item_code: generateItemCode(),
          topic_competency: part2Title,
          short_label: deriveShortLabel(data.part2_short_label, part2Title),
          activity_name: part2Activity,
          max_points: p2Pts,
          weight_percent: p2Pct,
          evaluation_date: data.part2_date || existing.evaluation_date || null,
          is_active_in_calc: existing.is_active_in_calc !== false,
          eval_status: 'programada',
          observation_note: reason,
          parent_item_id: existing.id,
          created_by: user?.id || null
        })
        .returning('*')

      const [obsRow] = await this.db('school.gradebook_observations')
        .insert({
          class_subject_id: existing.class_subject_id,
          moment: existing.moment,
          plan_item_id: existing.id,
          category: 'division',
          observation_text: reason,
          created_by: user?.id || null
        })
        .returning('*')

      return {
        split: true,
        part1: updatedPart1,
        part2: createdPart2,
        observation: obsRow
      }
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
      throw new BadRequest('El máximo permitido por momento es de 10 evaluaciones.')
    }

    const currentYear = await this.db('school.academic_years')
      .orderBy('is_current', 'desc')
      .orderBy('id', 'asc')
      .first()

    const maxPoints = Number(data.max_points || 0)
    const weightPercent = data.weight_percent !== undefined && data.weight_percent !== ''
      ? Number(data.weight_percent)
      : Number(((maxPoints / 20) * 100).toFixed(2))
    const evalStatus = VALID_EVAL_STATUSES.has(String(data.eval_status || '')) ? String(data.eval_status) : 'programada'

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
        eval_status: evalStatus,
        observation_note: String(data.observation_note || '').trim() || null,
        parent_item_id: data.parent_item_id ? Number(data.parent_item_id) : null,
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
    if (data.eval_status !== undefined && VALID_EVAL_STATUSES.has(String(data.eval_status))) {
      payload.eval_status = String(data.eval_status)
    }
    if (data.observation_note !== undefined) {
      payload.observation_note = String(data.observation_note || '').trim() || null
    }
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

    // Optional automatic observation log when weighting or status changed with a reason
    if (data.log_observation && String(data.observation_note || '').trim()) {
      const cat = VALID_OBS_CATEGORIES.has(String(data.observation_category || ''))
        ? String(data.observation_category)
        : (payload.eval_status === 'no_aplicada' ? 'no_aplicada' : payload.eval_status === 'reprogramada' ? 'reprogramada' : 'ponderacion')
      await this.db('school.gradebook_observations').insert({
        class_subject_id: existing.class_subject_id,
        moment: existing.moment,
        plan_item_id: existing.id,
        category: cat,
        observation_text: String(data.observation_note).trim(),
        created_by: params?.user?.id || null
      })
    }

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

class GradebookObservationsService {
  constructor(db, planService) {
    this.db = db
    this.planService = planService
  }

  async find(params) {
    const query = params?.query || {}
    const user = params?.user
    const classSubjectId = Number(query.class_subject_id)
    const moment = query.moment ? Number(query.moment) : null
    if (!classSubjectId) throw new BadRequest('Debe especificar class_subject_id')

    await this.planService._assertAccess(user, classSubjectId)

    let q = this.db('school.gradebook_observations as obs')
      .leftJoin('school.users as u', 'u.id', 'obs.created_by')
      .leftJoin('school.teachers as t', 't.user_id', 'obs.created_by')
      .leftJoin('school.evaluation_plan_items as epi', 'epi.id', 'obs.plan_item_id')
      .where('obs.class_subject_id', classSubjectId)
      .where('obs.is_deleted', false)
      .select(
        'obs.*',
        'epi.topic_competency as plan_item_title',
        'epi.slot_index as plan_item_slot',
        't.first_name as author_first_name',
        't.last_name as author_last_name',
        'u.username as author_username'
      )
      .orderBy('obs.created_at', 'desc')

    if (moment && [1, 2, 3].includes(moment)) {
      q = q.where('obs.moment', moment)
    }

    const rows = await q
    const data = rows.map(r => ({
      ...r,
      author_name: `${r.author_first_name || ''} ${r.author_last_name || ''}`.trim() || r.author_username || 'Docente'
    }))

    return { total: data.length, data }
  }

  async create(data, params) {
    const user = params?.user
    const classSubjectId = Number(data.class_subject_id)
    const moment = [1, 2, 3].includes(Number(data.moment)) ? Number(data.moment) : 1
    const text = String(data.observation_text || '').trim()
    if (!classSubjectId) throw new BadRequest('Debe especificar class_subject_id')
    if (!text) throw new BadRequest('La observación no puede estar vacía.')

    await this.planService._assertAccess(user, classSubjectId)

    const category = VALID_OBS_CATEGORIES.has(String(data.category || '')) ? String(data.category) : 'general'
    const planItemId = data.plan_item_id ? Number(data.plan_item_id) : null

    const [created] = await this.db('school.gradebook_observations')
      .insert({
        class_subject_id: classSubjectId,
        moment,
        plan_item_id: planItemId,
        category,
        observation_text: text,
        created_by: user?.id || null
      })
      .returning('*')

    // Sync evaluation status if tied to a specific planned evaluation
    if (planItemId && ['no_aplicada', 'reprogramada'].includes(category)) {
      const updateFields = {
        eval_status: category,
        observation_note: text,
        updated_at: this.db.fn.now()
      }
      if (data.exclude_from_calc === true) {
        updateFields.is_active_in_calc = false
      }
      await this.db('school.evaluation_plan_items')
        .where({ id: planItemId, class_subject_id: classSubjectId, is_deleted: false })
        .update(updateFields)
    }

    const author = user?.id
      ? await this.db('school.teachers').where({ user_id: user.id }).first()
      : null
    const authorName = author
      ? `${author.first_name || ''} ${author.last_name || ''}`.trim()
      : (user?.username || 'Docente')

    return {
      ...created,
      author_name: authorName
    }
  }

  async remove(id, params) {
    const existing = await this.db('school.gradebook_observations')
      .where({ id: Number(id), is_deleted: false })
      .first()
    if (!existing) throw new NotFound('Observación no encontrada')

    await this.planService._assertAccess(params?.user, existing.class_subject_id)

    const [removed] = await this.db('school.gradebook_observations')
      .where({ id: Number(id) })
      .update({ is_deleted: true })
      .returning('*')
    return removed
  }
}

module.exports = function (app) {
  const db = app.get('knexClient')
  const planService = new EvaluationPlanItemsService(db)
  app.use('evaluation-plan-items', planService)
  app.use('gradebook-observations', new GradebookObservationsService(db, planService))

  app.service('evaluation-plan-items').hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher', 'parent', 'student')],
      create: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')],
      patch: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')],
      remove: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')]
    }
  })

  app.service('gradebook-observations').hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')],
      create: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')],
      remove: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')]
    }
  })

  const resolvePlanUser = async (req, res) => {
    const authHeader = req.headers.authorization || ''
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Autenticación requerida.' })
      return null
    }
    try {
      const payload = await app.service('authentication').verifyAccessToken(authHeader.slice(7))
      const user = await db('school.users').where({ id: payload.sub, is_deleted: false }).first()
      if (!user || !['admin', 'coordinator', 'control_estudio', 'teacher'].includes(user.role)) {
        res.status(403).json({ error: 'No autorizado para gestionar plantillas de planificación.' })
        return null
      }
      return user
    } catch (_) {
      res.status(401).json({ error: 'Token inválido o expirado.' })
      return null
    }
  }

  // Official Excel Template for Evaluation Plan / Projects
  app.get('/evaluation-plan-items/template', async (req, res) => {
    try {
      const user = await resolvePlanUser(req, res)
      if (!user) return

      const classSubjectId = Number(req.query.class_subject_id)
      const moment = Math.min(3, Math.max(1, Number(req.query.moment || 1)))
      if (!classSubjectId) {
        return res.status(400).json({ error: 'Se requiere class_subject_id.' })
      }

      const cs = await planService._assertAccess(user, classSubjectId)
      const existing = await planService.find({ user, query: { class_subject_id: classSubjectId, moment } })
      const items = existing?.data || []

      const headerRow = ['N°', 'Fecha (AAAA-MM-DD)', 'Tema / Proyecto', 'Actividad Evaluativa', 'Instrumento / Estrategia', 'Ponderación (%)', 'Puntos (base 20)']
      const rows = items.length > 0
        ? items.map((it, idx) => [
          idx + 1,
          it.evaluation_date ? String(it.evaluation_date).slice(0, 10) : '',
          it.topic_competency || '',
          it.activity_name || '',
          it.technique_instrument || '',
          Number(it.weight_percent || 0),
          Number(it.max_points || 0)
        ])
        : [
          [1, '2026-10-15', 'Ejemplo: Proyecto de Investigación', 'Informe y exposición', 'Rúbrica', 20, 4]
        ]

      const ws = XLSX.utils.aoa_to_sheet([
        ['NEXUS ACADEMIX · PLANTILLA OFICIAL DE PLANIFICACIÓN Y PROYECTOS'],
        [`Materia: ${cs.subject_name || ''}`, `Sección: ${cs.class_name || ''}`, `Momento: ${moment}°`],
        [],
        headerRow,
        ...rows
      ])
      ws['!cols'] = [{ wch: 5 }, { wch: 18 }, { wch: 36 }, { wch: 28 }, { wch: 24 }, { wch: 16 }, { wch: 16 }]

      const wsInfo = XLSX.utils.aoa_to_sheet([
        ['INSTRUCCIONES DE PLANIFICACIÓN — NEXUS ACADEMIX'],
        ['1. No elimine la fila de encabezados (Fila 4).'],
        ['2. Use el formato de fecha AAAA-MM-DD (ej. 2026-10-15).'],
        ['3. La suma total de ponderaciones del momento no puede exceder 100% (20 puntos).'],
        ['4. No duplique la misma combinación de Fecha + Tema / Proyecto en el mismo momento.']
      ])
      wsInfo['!cols'] = [{ wch: 88 }]

      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Planificación')
      XLSX.utils.book_append_sheet(wb, wsInfo, 'Instrucciones')
      const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      res.setHeader('Content-Disposition', `attachment; filename="Plantilla_Planificacion_M${moment}.xlsx"`)
      return res.send(buf)
    } catch (err) {
      const code = err?.code && Number(err.code) >= 400 && Number(err.code) < 600 ? Number(err.code) : 500
      return res.status(code).json({ error: err?.message || 'Error al generar plantilla de planificación.' })
    }
  })

  // Bulk Excel/CSV Import for Evaluation Plan / Projects with Anti-Duplication & 100% Cap Validation
  app.post('/evaluation-plan-items/import', async (req, res) => {
    try {
      const user = await resolvePlanUser(req, res)
      if (!user) return

      const classSubjectId = Number(req.body?.class_subject_id)
      const moment = Math.min(3, Math.max(1, Number(req.body?.moment || 1)))
      const dryRun = req.body?.dry_run !== false
      const contentBase64 = String(req.body?.content_base64 || '')

      if (!classSubjectId || !contentBase64) {
        return res.status(400).json({ error: 'Se requiere class_subject_id y el archivo codificado en base64.' })
      }

      const cs = await planService._assertAccess(user, classSubjectId)
      const existingRows = await db('school.evaluation_plan_items')
        .where({ class_subject_id: classSubjectId, moment, is_deleted: false })
      const existingKeys = new Set(
        existingRows.map(r => `${String(r.evaluation_date || '').slice(0, 10)}|${String(r.topic_competency || '').trim().toLowerCase()}`)
      )
      const existingPct = existingRows.reduce((sum, r) => sum + Number(r.weight_percent || 0), 0)

      const rawBase64 = contentBase64.includes(',') ? contentBase64.split(',').pop() : contentBase64
      const buf = Buffer.from(rawBase64, 'base64')
      const wb = XLSX.read(buf, { type: 'buffer' })
      const sheetName = wb.SheetNames.includes('Planificación') ? 'Planificación' : wb.SheetNames[0]
      const matrix = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' })

      let headerIdx = -1
      for (let i = 0; i < Math.min(10, matrix.length); i++) {
        const line = (matrix[i] || []).map(v => String(v || '').trim().toUpperCase())
        if (line.some(c => c.includes('TEMA') || c.includes('PROYECTO') || c.includes('PONDERAC'))) {
          headerIdx = i
          break
        }
      }
      if (headerIdx < 0) {
        return res.status(400).json({ error: 'Formato no reconocido. Use la Plantilla Oficial de Planificación.' })
      }

      const headers = (matrix[headerIdx] || []).map(v => String(v || '').trim().toUpperCase())
      const dateCol = headers.findIndex(h => h.includes('FECHA'))
      const topicCol = headers.findIndex(h => h.includes('TEMA') || h.includes('PROYECTO'))
      const actCol = headers.findIndex(h => h.includes('ACTIVIDAD'))
      const instCol = headers.findIndex(h => h.includes('INSTRUMENTO') || h.includes('ESTRATEGIA'))
      const pctCol = headers.findIndex(h => h.includes('PONDERAC') || h.includes('%'))
      const ptsCol = headers.findIndex(h => h.includes('PUNTOS'))

      const seenInFile = new Map()
      const errors = []
      const toCreate = []
      let addedPct = 0
      let duplicatesCount = 0

      for (let r = headerIdx + 1; r < matrix.length; r++) {
        const rowArr = matrix[r] || []
        const excelRow = r + 1
        const topic = topicCol >= 0 ? String(rowArr[topicCol] ?? '').trim() : ''
        const dateRaw = dateCol >= 0 ? String(rowArr[dateCol] ?? '').trim().slice(0, 10) : ''
        if (!topic && !dateRaw) continue

        if (!topic) {
          errors.push({ row: excelRow, column: 'Tema / Proyecto', value: '(vacío)', reason: 'El tema o proyecto es obligatorio.' })
          continue
        }

        const key = `${dateRaw}|${topic.toLowerCase()}`
        if (seenInFile.has(key)) {
          duplicatesCount++
          errors.push({ row: excelRow, column: 'Duplicado', value: topic, reason: `Evaluación duplicada: ya aparece en la fila ${seenInFile.get(key)}.` })
          continue
        }
        if (existingKeys.has(key)) {
          duplicatesCount++
          errors.push({ row: excelRow, column: 'Duplicado', value: topic, reason: 'Esta evaluación ya existe en la planificación de este momento.' })
          continue
        }
        seenInFile.set(key, excelRow)

        let pct = pctCol >= 0 && String(rowArr[pctCol]).trim() !== '' ? Number(String(rowArr[pctCol]).replace(',', '.')) : 0
        let pts = ptsCol >= 0 && String(rowArr[ptsCol]).trim() !== '' ? Number(String(rowArr[ptsCol]).replace(',', '.')) : 0
        if (Number.isNaN(pct) || pct < 0 || pct > 100) {
          errors.push({ row: excelRow, column: 'Ponderación (%)', value: String(rowArr[pctCol]), reason: 'Debe ser un número entre 0 y 100.' })
          continue
        }
        if (!pts && pct > 0) pts = round2((pct / 100) * 20)
        if (!pct && pts > 0) pct = round2((pts / 20) * 100)
        addedPct += pct

        toCreate.push({
          class_subject_id: classSubjectId,
          moment,
          evaluation_date: /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : null,
          topic_competency: topic,
          activity_name: actCol >= 0 ? String(rowArr[actCol] ?? '').trim() : '',
          technique_instrument: instCol >= 0 ? String(rowArr[instCol] ?? '').trim() : '',
          weight_percent: pct,
          max_points: pts
        })
      }

      if (cs.grading_mode !== 'qualitative' && existingPct + addedPct > 100.01) {
        errors.push({
          row: 'Total',
          column: 'Ponderación (%)',
          value: `${round2(existingPct + addedPct)}%`,
          reason: `Excede el 100% del momento (actual: ${round2(existingPct)}%, nuevo archivo: ${round2(addedPct)}%).`
        })
      }

      if (dryRun) {
        return res.json({
          dry_run: true,
          ok: errors.length === 0,
          valid_items: toCreate.length,
          added_percent: round2(addedPct),
          total_percent_after: round2(existingPct + addedPct),
          duplicates_count: duplicatesCount,
          errors,
          preview_items: toCreate
        })
      }

      if (errors.length > 0) {
        return res.status(400).json({ dry_run: false, ok: false, error: 'Corrija los errores antes de importar.', errors })
      }

      const created = []
      for (const item of toCreate) {
        created.push(await planService.create(item, { user }))
      }
      return res.json({ dry_run: false, ok: true, created_count: created.length, items: created })
    } catch (err) {
      const code = err?.code && Number(err.code) >= 400 && Number(err.code) < 600 ? Number(err.code) : 500
      return res.status(code).json({ error: err?.message || 'Error al importar planificación.' })
    }
  })
}
