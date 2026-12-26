const { KnexService } = require('@feathersjs/knex')
const { authenticateHook, restrictToAdmin, restrictToRoles } = require('../hooks/auth')

class ExamQuestionsService extends KnexService {
  async find(params) {
    const query = { ...(params?.query || {}) }
    if (query.is_deleted === undefined) query.is_deleted = false
    return super.find({ ...params, query })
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
      default: 10,
      max: 50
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
