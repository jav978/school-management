const { KnexService } = require('@feathersjs/knex')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')

class ClassesService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const query = { ...params?.query }
    let q = db('school.classes as cl')
      .leftJoin('school.grades as g', 'g.id', 'cl.grade_id')
      .where('cl.is_deleted', false)
      .select(
        'cl.*',
        'g.name as grade_name',
        'g.education_level',
        'g.grading_mode'
      )
    if (query.grade_id) q = q.where('cl.grade_id', Number(query.grade_id))
    if (query.academic_year_id) q = q.where('cl.academic_year_id', Number(query.academic_year_id))
    const data = await q.orderBy('g.education_level', 'asc').orderBy('cl.name', 'asc')
    return { total: data.length, limit: 100, skip: 0, data }
  }

  async get(id, params) {
    return super.get(id, params)
  }

  async create(data, params) {
    return super.create(data, params)
  }

  async patch(id, data, params) {
    return super.patch(id, data, params)
  }

  async remove(id, params) {
    return super.patch(id, { is_deleted: true, deleted_at: new Date() }, params)
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.classes',
    paginate: {
      default: 50,
      max: 100
    }
  }

  app.use('classes', new ClassesService(options))

  const service = app.service('classes')

  service.hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent', 'staff')],
      get: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent', 'staff')],
      create: [restrictToRoles('admin', 'control_estudio', 'coordinator')],
      update: [restrictToRoles('admin', 'control_estudio', 'coordinator')],
      patch: [restrictToRoles('admin', 'control_estudio', 'coordinator')],
      remove: [restrictToRoles('admin', 'control_estudio', 'coordinator')]
    }
  })
}
