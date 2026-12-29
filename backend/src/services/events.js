const { KnexService } = require('@feathersjs/knex')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')

class EventsService extends KnexService {
  async find(params) {
    const query = { ...params?.query }
    if (query.is_deleted === undefined) {
      query.is_deleted = false
    }
    return super.find({ ...params, query })
  }

  async create(data, params) {
    const payload = {
      ...data,
      institution_id: Number(data.institution_id || params?.user?.institution_id || 1),
      is_published: data.is_published !== undefined ? Boolean(data.is_published) : true,
      is_public: data.is_public !== undefined ? Boolean(data.is_public) : true,
      all_day: data.all_day !== undefined ? Boolean(data.all_day) : true,
      created_by: params?.user?.id || null
    }
    if (Array.isArray(payload.tags)) {
      payload.tags = JSON.stringify(payload.tags)
    }
    return super.create(payload, params)
  }

  async patch(id, data, params) {
    const payload = { ...data, updated_by: params?.user?.id || null }
    if (Array.isArray(payload.tags)) {
      payload.tags = JSON.stringify(payload.tags)
    }
    return super.patch(id, payload, params)
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const [removed] = await db('school.events')
      .where({ id })
      .update({ is_deleted: true, deleted_at: new Date(), deleted_by: params?.user?.id || null })
      .returning('*')
    return removed
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.events',
    paginate: {
      default: 100,
      max: 500
    }
  }

  app.use('events', new EventsService(options))

  const service = app.service('events')

  service.hooks({
    before: {
      all: [authenticateHook],
      create: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      update: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      patch: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      remove: [restrictToRoles('admin', 'control_estudio', 'coordinator')]
    }
  })
}
