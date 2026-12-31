const { KnexService } = require('@feathersjs/knex')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')

class ExamQuestionsService extends KnexService {
  async find(params) {
    const query = { ...(params?.query || {}) }
    if (query.is_deleted === undefined) query.is_deleted = false
    if (!query.$sort) query.$sort = { order_num: 1, id: 1 }
    const result = await super.find({ ...params, query })

    // Never expose correct answers or pedagogical solutions to students before they answer
    if (params?.user?.role === 'student' && Array.isArray(result?.data)) {
      result.data = result.data.map(q => {
        const copy = { ...q }
        delete copy.correct_answer
        delete copy.explanation
        if (copy.payload && typeof copy.payload === 'object') {
          const safePayload = { ...copy.payload }
          delete safePayload.blanks
          delete safePayload.solution
          delete safePayload.correct_order
          delete safePayload.answer_map
          copy.payload = safePayload
        }
        return copy
      })
    }
    return result
  }

  async create(data, params) {
    const db = this.getModel(params)
    const payload = { ...data }
    if (payload.time_limit_seconds !== undefined) {
      payload.time_limit_seconds = Math.max(10, Math.min(300, Number(payload.time_limit_seconds) || 60))
    }
    if (payload.order_num === undefined || payload.order_num === null) {
      const maxRow = await db('school.exam_questions')
        .where({ exam_id: Number(payload.exam_id), is_deleted: false })
        .max('order_num as max_order')
        .first()
      payload.order_num = Number(maxRow?.max_order || 0) + 1
    }
    return super.create(payload, params)
  }

  async patch(id, data, params) {
    const db = this.getModel(params)

    // Batch drag & drop reorder: PATCH /exam-questions/reorder { ordered_ids: [3, 1, 2], exam_id: 5 }
    if (String(id) === 'reorder' && Array.isArray(data?.ordered_ids)) {
      const ids = data.ordered_ids.map(Number).filter(n => Number.isFinite(n) && n > 0)
      const examId = data.exam_id ? Number(data.exam_id) : null
      await db.transaction(async (trx) => {
        for (let i = 0; i < ids.length; i++) {
          let q = trx('school.exam_questions').where({ id: ids[i], is_deleted: false })
          if (examId) q = q.andWhere({ exam_id: examId })
          await q.update({ order_num: i + 1, updated_at: trx.fn.now() })
        }
      })
      return { ok: true, ordered_ids: ids }
    }

    const payload = { ...data }
    if (payload.time_limit_seconds !== undefined) {
      payload.time_limit_seconds = Math.max(10, Math.min(300, Number(payload.time_limit_seconds) || 60))
    }
    return super.patch(id, payload, params)
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const [disabled] = await db('school.exam_questions')
      .where({ id: Number(id) })
      .update({
        is_deleted: true,
        deleted_at: db.fn.now(),
        deleted_by: params?.user?.id || null,
        updated_at: db.fn.now()
      })
      .returning('*')
    return disabled || { id: Number(id), is_deleted: true, status: 'disabled' }
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.exam_questions',
    paginate: {
      default: 50,
      max: 100
    }
  }

  app.use('exam-questions', new ExamQuestionsService(options))

  const service = app.service('exam-questions')

  service.hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student')],
      get: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student')],
      create: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      update: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      patch: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      remove: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')]
    }
  })
}
