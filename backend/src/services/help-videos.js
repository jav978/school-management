const { BadRequest, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')

class HelpVideosService {
  constructor(db) {
    this.db = db
  }

  async find(params) {
    const query = params?.query || {}
    const user = params?.user
    const isAdmin = user?.role === 'admin' || user?.role === 'coordinator'

    let q = this.db('school.help_videos').where('is_deleted', false)
    if (!isAdmin || query.active_only === 'true') {
      q = q.where('is_active', true)
    }
    if (query.module_key) {
      q = q.where('module_key', String(query.module_key).trim())
    }
    if (user?.role && !isAdmin) {
      q = q.whereRaw('? = ANY(target_roles)', [user.role])
    } else if (query.role) {
      q = q.whereRaw('? = ANY(target_roles)', [String(query.role).trim()])
    }

    const data = await q.orderBy('sort_order', 'asc').orderBy('id', 'asc')
    return { total: data.length, data }
  }

  async create(data, params) {
    if (!String(data.module_key || '').trim()) throw new BadRequest('module_key es obligatorio')
    if (!String(data.title || '').trim()) throw new BadRequest('El título es obligatorio')

    const roles = Array.isArray(data.target_roles) && data.target_roles.length
      ? data.target_roles.map(String)
      : ['admin', 'teacher', 'parent', 'student']
    const steps = Array.isArray(data.steps_summary) ? data.steps_summary : []

    const [created] = await this.db('school.help_videos')
      .insert({
        module_key: String(data.module_key).trim(),
        target_roles: roles,
        title: String(data.title).trim(),
        description: String(data.description || '').trim() || null,
        video_url: String(data.video_url || '').trim(),
        duration_label: String(data.duration_label || '3 min').trim(),
        steps_summary: JSON.stringify(steps),
        sort_order: Number(data.sort_order || 1),
        is_active: data.is_active !== undefined ? Boolean(data.is_active) : true,
        created_by: params?.user?.id || null
      })
      .returning('*')

    return created
  }

  async patch(id, data) {
    const existing = await this.db('school.help_videos').where({ id: Number(id) }).first()
    if (!existing) throw new NotFound('Video de ayuda no encontrado')
    const payload = { updated_at: this.db.fn.now() }
    if (data.module_key !== undefined) payload.module_key = String(data.module_key).trim()
    if (data.title !== undefined) payload.title = String(data.title).trim()
    if (data.description !== undefined) payload.description = String(data.description || '').trim() || null
    if (data.video_url !== undefined) payload.video_url = String(data.video_url || '').trim()
    if (data.duration_label !== undefined) payload.duration_label = String(data.duration_label || '3 min').trim()
    if (data.target_roles !== undefined && Array.isArray(data.target_roles)) payload.target_roles = data.target_roles.map(String)
    if (data.steps_summary !== undefined && Array.isArray(data.steps_summary)) payload.steps_summary = JSON.stringify(data.steps_summary)
    if (data.sort_order !== undefined) payload.sort_order = Number(data.sort_order)
    if (data.is_active !== undefined) payload.is_active = Boolean(data.is_active)

    const [updated] = await this.db('school.help_videos').where({ id: Number(id) }).update(payload).returning('*')
    return updated
  }

  async remove(id, params) {
    const [disabled] = await this.db('school.help_videos')
      .where({ id: Number(id), is_deleted: false })
      .update({
        is_deleted: true,
        is_active: false,
        deleted_at: this.db.fn.now(),
        deleted_by: params?.user?.id || null,
        updated_at: this.db.fn.now()
      })
      .returning('*')
    if (!disabled) throw new NotFound('Video de ayuda no encontrado')
    return { ...disabled, status: 'disabled', message: 'Video deshabilitado y conservado para auditoría.' }
  }
}

module.exports = function (app) {
  app.use('help-videos', new HelpVideosService(app.get('knexClient')))

  app.service('help-videos').hooks({
    before: {
      all: [authenticateHook],
      create: [restrictToRoles('admin', 'coordinator')],
      patch: [restrictToRoles('admin', 'coordinator')],
      remove: [restrictToRoles('admin', 'coordinator')]
    }
  })
}
