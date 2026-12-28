const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { resolveTeacherId, getTeacherClassSubjects, getTeacherCapabilities } = require('../lib/teacher-scope')
const { evaluateStudentsSolvencyMap } = require('../lib/solvency')

async function assertTeacherSpecialistBoletaAccess(context) {
  if (!context.params?.provider) return context
  const user = context.params?.user
  if (user?.role === 'teacher') {
    const db = context.app.get('knexClient')
    const caps = await getTeacherCapabilities(db, user)
    if (!caps.can_access_specialist_boletas) {
      throw new Forbidden('Boletas de Especialistas solo está habilitado para docentes que imparten Educación Inicial o Primaria (Preescolar a 6to Grado).')
    }
    context.params._teacherCapabilities = caps
  }
  return context
}

class SpecialistReportCardsService {
  constructor(db) {
    this.db = db
  }

  async find(params) {
    const query = params?.query || {}
    const user = params?.user

    let q = this.db('school.specialist_report_cards as src')
      .leftJoin('school.students as st', 'st.id', 'src.student_id')
      .leftJoin('school.classes as c', 'c.id', 'src.class_id')
      .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
      .leftJoin('school.teachers as t', 't.id', 'src.teacher_id')
      .leftJoin('school.academic_attachments as aa', function () {
        this.on('aa.id', '=', 'src.attachment_id').andOnVal('aa.is_deleted', '=', false)
      })
      .where('src.is_deleted', false)
      .select(
        'src.*',
        'st.first_name as student_first_name',
        'st.last_name as student_last_name',
        'st.national_id as student_dni',
        'st.student_id as student_code',
        'c.name as class_name',
        'g.name as grade_name',
        'g.education_level',
        't.first_name as teacher_first_name',
        't.last_name as teacher_last_name',
        'aa.file_name as attachment_file_name',
        'aa.mime_type as attachment_mime_type',
        'aa.file_size as attachment_file_size',
        'aa.external_url as attachment_external_url'
      )

    if (user?.role === 'teacher') {
      const teacherId = await resolveTeacherId(this.db, user)
      const assigned = await getTeacherClassSubjects(this.db, teacherId)
      const basicClassIds = [...new Set(
        assigned
          .filter(a => ['inicial', 'primaria'].includes(a.education_level))
          .map(a => a.class_id)
          .filter(Boolean)
      )]
      q = q.where(function () {
        this.whereNull('g.education_level').orWhereIn('g.education_level', ['inicial', 'primaria'])
      }).andWhere(function () {
        this.where('src.created_by', user.id)
        if (teacherId) this.orWhere('src.teacher_id', teacherId)
        if (basicClassIds.length) this.orWhereIn('src.class_id', basicClassIds)
      })
    } else if (user?.role === 'student') {
      const st = await this.db('school.students').where({ user_id: user.id }).first()
      q = q.where('src.status', 'publicada').andWhere(function () {
        this.where('src.student_id', st ? st.id : -1)
        if (st?.current_class_id) {
          this.orWhere(function () {
            this.whereNull('src.student_id').andWhere('src.class_id', st.current_class_id)
          })
        }
      })
    } else if (user?.role === 'parent') {
      const parent = await this.db('school.parents').where({ user_id: user.id }).first()
      const links = parent ? await this.db('school.student_parents').where({ parent_id: parent.id }).select('student_id') : []
      const ids = links.map(l => l.student_id)
      q = q.where('src.status', 'publicada').whereIn('src.student_id', ids.length ? ids : [-1])
    }

    if (query.moment) q = q.where('src.moment', Number(query.moment))
    if (query.class_id) q = q.where('src.class_id', Number(query.class_id))
    if (query.specialist_area) q = q.whereILike('src.specialist_area', `%${query.specialist_area}%`)

    const rawRows = await q.orderBy('src.updated_at', 'desc').orderBy('src.id', 'desc')
    const enforceSolvency = ['parent', 'student'].includes(user?.role)
    if (!enforceSolvency) {
      return { total: rawRows.length, data: rawRows }
    }

    const stIds = rawRows.map(r => r.student_id).filter(Boolean)
    const solvMap = await evaluateStudentsSolvencyMap(this.db, stIds)
    const data = rawRows.map(r => {
      const solv = solvMap.get(Number(r.student_id))
      const blocked = solv ? !solv.is_solvent : false
      return {
        ...r,
        solvency_blocked: blocked,
        solvency: solv || null,
        competencies_snapshot: blocked ? [] : r.competencies_snapshot,
        final_literal: blocked ? null : r.final_literal,
        qualitative_summary: blocked ? null : r.qualitative_summary,
        attachment_id: blocked ? null : r.attachment_id,
        attachment_external_url: blocked ? null : r.attachment_external_url
      }
    })
    return { total: data.length, data }
  }

  async create(data, params) {
    const user = params?.user
    const teacherId = user?.role === 'teacher' ? await resolveTeacherId(this.db, user) : (data.teacher_id ? Number(data.teacher_id) : null)
    const moment = [1, 2, 3].includes(Number(data.moment)) ? Number(data.moment) : 1
    const currentYear = await this.db('school.academic_years').orderBy('is_current', 'desc').orderBy('id', 'asc').first()

    // Action: generate directly from Linear Gradebook C1..C10 competencies
    let competenciesSnapshot = Array.isArray(data.competencies_snapshot) ? data.competencies_snapshot : []
    let finalLiteral = data.final_literal || null

    if (data.action === 'generate_from_gradebook' && data.class_subject_id && data.student_id) {
      const csId = Number(data.class_subject_id)
      const stId = Number(data.student_id)
      const [planItems, entries, summary] = await Promise.all([
        this.db('school.evaluation_plan_items')
          .where({ class_subject_id: csId, moment, is_deleted: false })
          .orderBy('slot_index', 'asc'),
        this.db('school.linear_gradebook_entries')
          .where({ class_subject_id: csId, student_id: stId, moment }),
        this.db('school.linear_gradebook_summaries')
          .where({ class_subject_id: csId, student_id: stId, moment })
          .first()
      ])
      const entryMap = {}
      for (const e of entries) entryMap[Number(e.slot_index)] = e.raw_value || ''
      competenciesSnapshot = planItems.map(it => ({
        code: `C${it.slot_index}`,
        competency: it.topic_competency,
        value: entryMap[Number(it.slot_index)] || 'NE'
      }))
      if (!finalLiteral && summary?.mppe_literal) finalLiteral = summary.mppe_literal
    }

    const area = String(data.specialist_area || '').trim()
    if (!area) throw new BadRequest('El área especialista (ej. Computación, Inglés, Ed. Física) es obligatoria.')

    let classId = data.class_id ? Number(data.class_id) : null
    if (!classId && data.class_subject_id) {
      const cs = await this.db('school.class_subjects').where({ id: Number(data.class_subject_id) }).first()
      if (cs) classId = cs.class_id
    }

    // Validate level is Inicial or Primaria when classId is specified
    if (classId) {
      const cls = await this.db('school.classes as c')
        .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
        .where('c.id', classId)
        .select('g.education_level', 'g.grading_mode')
        .first()
      if (cls && cls.education_level === 'media_general') {
        throw new BadRequest('Las boletas de especialistas aplican exclusivamente desde Educación Inicial hasta 6to Grado de Primaria.')
      }
    }

    const [created] = await this.db('school.specialist_report_cards')
      .insert({
        class_subject_id: data.class_subject_id ? Number(data.class_subject_id) : null,
        class_id: classId,
        student_id: data.student_id ? Number(data.student_id) : null,
        teacher_id: teacherId,
        academic_year_id: currentYear?.id || null,
        moment,
        specialist_area: area,
        mode: data.mode || (data.attachment_id && competenciesSnapshot.length ? 'hybrid' : (data.attachment_id ? 'file_upload' : 'generated_from_competencies')),
        attachment_id: data.attachment_id ? Number(data.attachment_id) : null,
        competencies_snapshot: JSON.stringify(competenciesSnapshot),
        final_literal: finalLiteral,
        observations: String(data.observations || '').trim() || null,
        status: data.status === 'publicada' ? 'publicada' : 'borrador',
        created_by: user?.id || null
      })
      .returning('*')

    return created
  }

  async patch(id, data, params) {
    const existing = await this.db('school.specialist_report_cards').where({ id: Number(id), is_deleted: false }).first()
    if (!existing) throw new NotFound('Boleta de especialista no encontrada')

    const payload = { updated_at: this.db.fn.now() }
    if (data.specialist_area !== undefined) payload.specialist_area = String(data.specialist_area).trim()
    if (data.attachment_id !== undefined) payload.attachment_id = data.attachment_id ? Number(data.attachment_id) : null
    if (data.competencies_snapshot !== undefined) payload.competencies_snapshot = JSON.stringify(data.competencies_snapshot)
    if (data.final_literal !== undefined) payload.final_literal = data.final_literal || null
    if (data.observations !== undefined) payload.observations = String(data.observations || '').trim() || null
    if (data.status !== undefined) payload.status = data.status === 'publicada' ? 'publicada' : 'borrador'

    const [updated] = await this.db('school.specialist_report_cards').where({ id: Number(id) }).update(payload).returning('*')
    return updated
  }

  async remove(id) {
    const [removed] = await this.db('school.specialist_report_cards')
      .where({ id: Number(id) })
      .update({ is_deleted: true, updated_at: this.db.fn.now() })
      .returning('*')
    if (!removed) throw new NotFound('Boleta no encontrada')
    return removed
  }
}

module.exports = function (app) {
  app.use('specialist-report-cards', new SpecialistReportCardsService(app.get('knexClient')))

  app.service('specialist-report-cards').hooks({
    before: {
      all: [authenticateHook, assertTeacherSpecialistBoletaAccess],
      find: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher', 'parent', 'student')],
      create: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')],
      patch: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')],
      remove: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')]
    }
  })
}
