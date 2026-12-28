const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { getTeacherClassSubjects } = require('../lib/teacher-scope')

class VideoExamsService {
  constructor(db) {
    this.db = db
  }

  async find(params) {
    const query = params?.query || {}
    const user = params?.user

    let q = this.db('school.video_exams as ve')
      .leftJoin('school.class_subjects as cs', 'cs.id', 've.class_subject_id')
      .leftJoin('school.classes as c', 'c.id', 'cs.class_id')
      .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
      .leftJoin('school.subjects as s', 's.id', 'cs.subject_id')
      .where('ve.is_deleted', false)
      .select(
        've.*',
        'c.id as class_id',
        'c.name as class_name',
        'g.name as grade_name',
        'g.education_level',
        's.name as subject_name',
        's.code as subject_code'
      )

    if (user?.role === 'teacher') {
      const assigned = await getTeacherClassSubjects(this.db, user)
      const ids = assigned.map(a => a.id)
      q = q.whereIn('ve.class_subject_id', ids.length ? ids : [-1])
    } else if (user?.role === 'student') {
      const st = await this.db('school.students').where({ user_id: user.id }).first()
      q = q.where('cs.class_id', st?.current_class_id || -1).andWhere('ve.status', '!=', 'borrador')
    } else if (user?.role === 'parent') {
      const parent = await this.db('school.parents').where({ user_id: user.id }).first()
      const links = parent ? await this.db('school.student_parents').where({ parent_id: parent.id }).select('student_id') : []
      const stIds = links.map(l => l.student_id)
      const sts = stIds.length ? await this.db('school.students').whereIn('id', stIds).select('current_class_id') : []
      const cIds = [...new Set(sts.map(s => s.current_class_id).filter(Boolean))]
      q = q.whereIn('cs.class_id', cIds.length ? cIds : [-1]).andWhere('ve.status', '!=', 'borrador')
    }

    if (query.class_subject_id) q = q.where('ve.class_subject_id', Number(query.class_subject_id))
    if (query.moment) q = q.where('ve.moment', Number(query.moment))

    const rows = await q.orderBy('ve.created_at', 'desc')

    // Attach submission counts
    const examIds = rows.map(r => r.id)
    const countMap = {}
    if (examIds.length > 0) {
      const cnts = await this.db('school.video_exam_submissions')
        .whereIn('video_exam_id', examIds)
        .groupBy('video_exam_id')
        .select('video_exam_id')
        .count('id as cnt')
      for (const c of cnts) countMap[c.video_exam_id] = Number(c.cnt || 0)
    }

    const data = rows.map(r => ({ ...r, submissions_count: countMap[r.id] || 0 }))
    return { total: data.length, data }
  }

  async create(data, params) {
    const user = params?.user
    const csId = Number(data.class_subject_id)
    if (!csId) throw new BadRequest('Debe seleccionar una cátedra y sección.')
    if (!String(data.title || '').trim()) throw new BadRequest('El título del videoexamen es obligatorio.')

    if (user?.role === 'teacher') {
      const assigned = await getTeacherClassSubjects(this.db, user)
      if (!assigned.some(a => String(a.id) === String(csId))) {
        throw new Forbidden('No tienes asignada esta cátedra/sección.')
      }
    }

    const cs = await this.db('school.class_subjects as cs')
      .leftJoin('school.classes as c', 'c.id', 'cs.class_id')
      .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
      .where('cs.id', csId)
      .select('g.grading_mode')
      .first()

    const year = await this.db('school.academic_years').orderBy('is_current', 'desc').orderBy('id', 'asc').first()

    const [created] = await this.db('school.video_exams')
      .insert({
        class_subject_id: csId,
        plan_item_id: data.plan_item_id ? Number(data.plan_item_id) : null,
        academic_year_id: year?.id || null,
        moment: [1, 2, 3].includes(Number(data.moment)) ? Number(data.moment) : 1,
        title: String(data.title).trim(),
        instructions: String(data.instructions || '').trim() || null,
        prompt_video_url: String(data.prompt_video_url || '').trim() || null,
        live_meeting_url: String(data.live_meeting_url || '').trim() || null,
        max_duration_seconds: Math.max(30, Math.min(1800, Number(data.max_duration_seconds || 300))),
        due_date: data.due_date || null,
        max_points: Number(data.max_points || 20),
        grading_mode: cs?.grading_mode === 'qualitative' ? 'qualitative' : 'quantitative',
        status: data.status || 'publicado',
        created_by: user?.id || null
      })
      .returning('*')

    return created
  }

  async patch(id, data) {
    const existing = await this.db('school.video_exams').where({ id: Number(id), is_deleted: false }).first()
    if (!existing) throw new NotFound('Videoexamen no encontrado')
    const payload = { updated_at: this.db.fn.now() }
    for (const k of ['title', 'instructions', 'prompt_video_url', 'live_meeting_url', 'due_date', 'status']) {
      if (data[k] !== undefined) payload[k] = data[k] || null
    }
    if (data.moment !== undefined) payload.moment = Number(data.moment)
    if (data.max_points !== undefined) payload.max_points = Number(data.max_points)
    if (data.max_duration_seconds !== undefined) payload.max_duration_seconds = Number(data.max_duration_seconds)
    const [updated] = await this.db('school.video_exams').where({ id: Number(id) }).update(payload).returning('*')
    return updated
  }

  async remove(id) {
    const [removed] = await this.db('school.video_exams')
      .where({ id: Number(id) })
      .update({ is_deleted: true, updated_at: this.db.fn.now() })
      .returning('*')
    if (!removed) throw new NotFound('Videoexamen no encontrado')
    return removed
  }
}

class VideoExamSubmissionsService {
  constructor(db) {
    this.db = db
  }

  async find(params) {
    const query = params?.query || {}
    const user = params?.user

    let q = this.db('school.video_exam_submissions as ves')
      .leftJoin('school.students as st', 'st.id', 'ves.student_id')
      .leftJoin('school.academic_attachments as aa', 'aa.id', 'ves.attachment_id')
      .select(
        'ves.*',
        'st.first_name as student_first_name',
        'st.last_name as student_last_name',
        'st.national_id as student_dni',
        'st.student_id as student_code',
        'aa.file_name as attachment_file_name',
        'aa.mime_type as attachment_mime_type'
      )

    if (query.video_exam_id) q = q.where('ves.video_exam_id', Number(query.video_exam_id))
    if (user?.role === 'student') {
      const st = await this.db('school.students').where({ user_id: user.id }).first()
      q = q.where('ves.student_id', st ? st.id : -1)
    }

    const data = await q.orderBy('ves.submitted_at', 'desc')
    return { total: data.length, data }
  }

  async create(data, params) {
    const user = params?.user
    const examId = Number(data.video_exam_id)
    if (!examId) throw new BadRequest('video_exam_id es obligatorio')

    let studentId = data.student_id ? Number(data.student_id) : null
    if (user?.role === 'student') {
      const st = await this.db('school.students').where({ user_id: user.id }).first()
      if (!st) throw new BadRequest('Perfil de estudiante no encontrado')
      studentId = st.id
    }
    if (!studentId) throw new BadRequest('student_id es obligatorio')

    const videoUrl = String(data.video_url || '').trim() || null
    const attachmentId = data.attachment_id ? Number(data.attachment_id) : null
    if (!videoUrl && !attachmentId) {
      throw new BadRequest('Debe incluir un enlace de video o subir una grabación.')
    }

    const [saved] = await this.db('school.video_exam_submissions')
      .insert({
        video_exam_id: examId,
        student_id: studentId,
        video_url: videoUrl,
        attachment_id: attachmentId,
        student_notes: String(data.student_notes || '').trim() || null,
        status: 'entregado',
        submitted_at: this.db.fn.now()
      })
      .onConflict(['video_exam_id', 'student_id'])
      .merge({
        video_url: videoUrl,
        attachment_id: attachmentId,
        student_notes: String(data.student_notes || '').trim() || null,
        status: 'entregado',
        submitted_at: this.db.fn.now()
      })
      .returning('*')

    return saved
  }

  async patch(id, data, params) {
    const existing = await this.db('school.video_exam_submissions').where({ id: Number(id) }).first()
    if (!existing) throw new NotFound('Entrega de videoexamen no encontrada')

    const payload = {
      status: 'calificado',
      graded_at: this.db.fn.now(),
      graded_by: params?.user?.id || null
    }
    if (data.score !== undefined && data.score !== '') payload.score = Number(data.score)
    if (data.qualitative_code !== undefined) payload.qualitative_code = String(data.qualitative_code || '').trim().toUpperCase() || null
    if (data.teacher_feedback !== undefined) payload.teacher_feedback = String(data.teacher_feedback || '').trim() || null

    const [updated] = await this.db('school.video_exam_submissions')
      .where({ id: Number(id) })
      .update(payload)
      .returning('*')

    return updated
  }
}

async function assertVideoExamsEnabled(context) {
  if (!context.params?.provider) return context
  const db = context.app.get('knexClient')
  const inst = await db('school.institutions').where({ id: 1, is_deleted: false }).first()
  let settings = inst?.settings || {}
  if (typeof settings === 'string') {
    try { settings = JSON.parse(settings) } catch (_) { settings = {} }
  }
  if (settings.video_exams_enabled !== true) {
    throw new Forbidden('El módulo de Videoexámenes está deshabilitado en la configuración del CRM.')
  }
  return context
}

module.exports = function (app) {
  const db = app.get('knexClient')
  app.use('video-exams', new VideoExamsService(db))
  app.use('video-exam-submissions', new VideoExamSubmissionsService(db))

  app.service('video-exams').hooks({
    before: {
      all: [authenticateHook, assertVideoExamsEnabled],
      find: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher', 'parent', 'student')],
      create: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')],
      patch: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')],
      remove: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')]
    }
  })

  app.service('video-exam-submissions').hooks({
    before: {
      all: [authenticateHook, assertVideoExamsEnabled],
      find: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher', 'parent', 'student')],
      create: [restrictToRoles('admin', 'coordinator', 'teacher', 'student')],
      patch: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')]
    }
  })
}
