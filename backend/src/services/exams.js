const { KnexService } = require('@feathersjs/knex')
const crypto = require('crypto')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { resolveTeacherId } = require('../lib/teacher-scope')

const ALLOWED_EXAM_COLUMNS = new Set([
  'class_subject_id', 'term_id', 'title', 'description', 'exam_type',
  'exam_date', 'start_time', 'end_time', 'duration_minutes', 'room_id',
  'total_marks', 'passing_marks', 'weight_percent', 'instructions',
  'syllabus_topics', 'is_published', 'results_published', 'allow_retake',
  'max_retakes', 'is_online', 'online_link', 'status', 'notes',
  'is_deleted', 'deleted_at', 'deleted_by', 'cover_image_url',
  'language', 'delivery_mode', 'gamified_settings', 'live_room_code'
])

function normalizeExamPayload(data = {}) {
  const out = {}
  for (const [key, val] of Object.entries(data)) {
    if (!ALLOWED_EXAM_COLUMNS.has(key)) continue
    if (key === 'gamified_settings' && val && typeof val === 'object') {
      out[key] = JSON.stringify(val)
    } else if (val !== undefined) {
      out[key] = val
    }
  }
  return out
}

class ExamsService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const query = { ...params?.query }
    const user = params?.user

    let knexQuery = db('school.exams as e')
      .leftJoin('school.class_subjects as cs', 'e.class_subject_id', 'cs.id')
      .leftJoin('school.classes as cl', 'cs.class_id', 'cl.id')
      .leftJoin('school.grades as g', 'cl.grade_id', 'g.id')
      .leftJoin('school.subjects as sub', 'cs.subject_id', 'sub.id')
      .leftJoin('school.teachers as t', 'cs.teacher_id', 't.id')
      .leftJoin('school.terms as term', 'e.term_id', 'term.id')
      .where('e.is_deleted', false)
      .select(
        'e.*',
        'cl.name as class_name',
        'cl.id as class_id',
        'g.name as grade_name',
        'g.education_level',
        'g.grading_mode',
        'sub.name as subject_name',
        'sub.code as subject_code',
        'sub.color_hex as subject_color',
        'term.name as term_name',
        't.first_name as teacher_first_name',
        't.last_name as teacher_last_name'
      )

    if (user?.role === 'teacher') {
      const teacherId = await resolveTeacherId(db, user)
      knexQuery = knexQuery.where('cs.teacher_id', teacherId || -1)
    } else if (user?.role === 'student') {
      const st = await db('school.students')
        .where(function () {
          this.where({ user_id: user.id }).orWhereRaw('LOWER(email_personal) = ?', [String(user.email || '').toLowerCase()])
        })
        .first()
      knexQuery = knexQuery
        .where('cs.class_id', st?.current_class_id || -1)
        .andWhere('e.is_published', true)
    } else if (user?.role === 'parent') {
      const parent = await db('school.parents')
        .where(function () {
          this.where({ user_id: user.id }).orWhereRaw('LOWER(email_primary) = ?', [String(user.email || '').toLowerCase()])
        })
        .first()
      const links = parent
        ? await db('school.student_parents').where({ parent_id: parent.id, is_deleted: false }).select('student_id')
        : []
      const stIds = links.map(l => l.student_id)
      const sts = stIds.length
        ? await db('school.students').whereIn('id', stIds).andWhere('is_deleted', false).select('current_class_id')
        : []
      const cIds = [...new Set(sts.map(s => s.current_class_id).filter(Boolean))]
      knexQuery = knexQuery
        .whereIn('cs.class_id', cIds.length ? cIds : [-1])
        .andWhere('e.is_published', true)
    }

    if (query.class_id) knexQuery = knexQuery.where('cs.class_id', query.class_id)
    if (query.class_subject_id) knexQuery = knexQuery.where('e.class_subject_id', query.class_subject_id)
    if (query.term_id) knexQuery = knexQuery.where('e.term_id', query.term_id)
    if (query.exam_type) knexQuery = knexQuery.where('e.exam_type', query.exam_type)
    if (query.delivery_mode) knexQuery = knexQuery.where('e.delivery_mode', query.delivery_mode)

    const rows = await knexQuery.orderBy('e.exam_date', 'desc').orderBy('e.id', 'desc')

    // Enrich with question count, total time estimate & feedback count
    const examIds = rows.map(r => r.id)
    const statsMap = {}
    if (examIds.length > 0) {
      const stats = await db('school.exam_questions')
        .whereIn('exam_id', examIds)
        .andWhere('is_deleted', false)
        .groupBy('exam_id')
        .select('exam_id')
        .count('id as questions_count')
        .sum('time_limit_seconds as total_seconds')
        .select(db.raw("COUNT(id) FILTER (WHERE COALESCE(TRIM(explanation), '') <> '') as feedback_count"))
      for (const s of stats) {
        statsMap[s.exam_id] = {
          questions_count: Number(s.questions_count || 0),
          total_seconds: Number(s.total_seconds || 0),
          feedback_count: Number(s.feedback_count || 0)
        }
      }
    }

    const data = rows.map(r => ({
      ...r,
      ...(statsMap[r.id] || { questions_count: 0, total_seconds: 0, feedback_count: 0 })
    }))

    return {
      total: data.length,
      limit: 100,
      skip: 0,
      data
    }
  }

  async create(data, params) {
    const db = this.getModel(params)

    // Duplicate exam + all active questions into a new draft
    if (data?.action === 'duplicate' && data?.source_exam_id) {
      const source = await db('school.exams')
        .where({ id: Number(data.source_exam_id), is_deleted: false })
        .first()
      if (!source) {
        throw new Error('Examen origen no encontrado.')
      }
      const { id, uuid, created_at, updated_at, deleted_at, deleted_by, live_room_code, ...copyFields } = source
      const [cloned] = await db('school.exams')
        .insert({
          ...normalizeExamPayload(copyFields),
          title: `${source.title} (Copia)`,
          is_published: false,
          live_room_code: null,
          uuid: crypto.randomUUID(),
          created_at: new Date(),
          is_deleted: false,
          version: 1
        })
        .returning('*')

      const srcQuestions = await db('school.exam_questions')
        .where({ exam_id: source.id, is_deleted: false })
        .orderBy('order_num', 'asc')
        .orderBy('id', 'asc')

      if (srcQuestions.length > 0) {
        const qRows = srcQuestions.map((q, idx) => ({
          exam_id: cloned.id,
          question_text: q.question_text,
          question_type: q.question_type,
          options: typeof q.options === 'object' ? JSON.stringify(q.options) : q.options,
          correct_answer: q.correct_answer,
          marks: q.marks,
          order_num: idx + 1,
          explanation: q.explanation,
          time_limit_seconds: q.time_limit_seconds || 60,
          media_url: q.media_url || null,
          payload: typeof q.payload === 'object' ? JSON.stringify(q.payload) : (q.payload || '{}'),
          points_speed_bonus: q.points_speed_bonus || 0,
          is_deleted: false,
          version: 1,
          created_at: new Date()
        }))
        await db('school.exam_questions').insert(qRows)
      }
      return cloned
    }

    const payload = {
      ...normalizeExamPayload(data),
      uuid: crypto.randomUUID(),
      created_at: new Date(),
      is_deleted: false,
      version: 1
    }
    const [inserted] = await db('school.exams').insert(payload).returning('*')
    return inserted
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const patchData = { ...normalizeExamPayload(data), updated_at: new Date() }
    const [updated] = await db('school.exams').where({ id }).update(patchData).returning('*')
    return updated
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const [removed] = await db('school.exams').where({ id }).update({ is_deleted: true, deleted_at: new Date() }).returning('*')
    return removed
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.exams',
    paginate: {
      default: 50,
      max: 100
    }
  }

  app.use('exams', new ExamsService(options))

  const service = app.service('exams')

  service.hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent')],
      get: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent')],
      create: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      update: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      patch: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      remove: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')]
    }
  })
}
