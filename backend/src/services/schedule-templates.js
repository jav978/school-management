const { KnexService } = require('@feathersjs/knex')
const { authenticateHook, restrictToAdmin, restrictToRoles } = require('../hooks/auth')

class ScheduleTemplatesService extends KnexService {
  async find(params) {
    const query = { ...(params?.query || {}) }
    if (query.is_deleted === undefined) query.is_deleted = false
    return super.find({ ...params, query })
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const [disabled] = await db('school.schedule_templates')
      .where({ id: Number(id) })
      .update({
        is_deleted: true,
        is_active: false,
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
    name: 'school.schedule_templates',
    paginate: {
      default: 10,
      max: 50
    }
  }

  app.use('schedule-templates', new ScheduleTemplatesService(options))

  const service = app.service('schedule-templates')

  service.hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'teacher')],
      get: [restrictToRoles('admin', 'teacher')],
      create: [restrictToRoles('admin', 'teacher')],
      update: [restrictToRoles('admin', 'teacher')],
      patch: [restrictToRoles('admin', 'teacher')],
      remove: [restrictToAdmin]
    }
  })
}
