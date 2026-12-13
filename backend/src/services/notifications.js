const { KnexService } = require('@feathersjs/knex')
const { BadRequest, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')

/**
 * Notificaciones de la campana de alertas.
 *
 * Aislamiento estricto: cada usuario solo puede consultar, marcar como leídas
 * o eliminar sus propias notificaciones. La creación y la consulta de las
 * notificaciones de terceros quedan reservadas a los roles de gestión.
 */
class NotificationsService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const query = { ...(params?.query || {}) }
    const user = params?.user

    if (!user) {
      return { total: 0, limit: 50, skip: 0, data: [] }
    }

    const limit = Math.min(Math.max(Number(query.$limit || 50), 1), 200)
    const skip = Math.max(Number(query.$skip || 0), 0)

    let knexQuery = db('school.notifications').where({ user_id: user.id })

    if (query.is_read !== undefined) {
      knexQuery = knexQuery.where({ is_read: query.is_read === true || query.is_read === 'true' })
    }
    if (query.type) knexQuery = knexQuery.where({ type: query.type })

    const counter = await knexQuery.clone().clearSelect().clearOrder().count({ count: 'id' }).first()
    const total = Number(counter?.count || 0)

    const data = await knexQuery
      .select('*')
      .orderBy([
        { column: 'is_read', order: 'asc' },
        { column: 'created_at', order: 'desc' }
      ])
      .limit(limit)
      .offset(skip)

    return { total, limit, skip, data }
  }

  async get(id, params) {
    const db = this.getModel(params)
    const user = params?.user
    if (!user) {
      throw new NotFound('Notificación no encontrada')
    }

    const notification = await db('school.notifications').where({ id }).first()
    if (!notification) {
      throw new NotFound(`Notificación con id ${id} no encontrada`)
    }
    if (notification.user_id !== user.id) {
      throw new NotFound(`Notificación con id ${id} no encontrada`)
    }

    return notification
  }

  async create(data, params) {
    const db = this.getModel(params)
    const user = params?.user

    if (!data.title) throw new BadRequest('El título de la notificación es requerido')

    // Un usuario solo puede crear notificaciones para sí mismo.
    const targetUserId = data.user_id !== undefined && data.user_id !== null ? Number(data.user_id) : user?.id
    if (user && targetUserId !== user.id) {
      const allowed = ['admin', 'control_estudio', 'coordinator'].includes(String(user.role || '').toLowerCase())
      if (!allowed) {
        throw new BadRequest('No puedes crear notificaciones para otro usuario.')
      }
    }

    const [inserted] = await db('school.notifications')
      .insert({
        user_id: targetUserId,
        title: data.title,
        body: data.body || null,
        type: data.type || 'info',
        priority: data.priority || 'normal',
        data: typeof data.data === 'object' ? JSON.stringify(data.data) : data.data || '{}',
        is_read: false,
        action_url: data.action_url || null,
        icon: data.icon || null,
        expires_at: data.expires_at || null,
        created_at: new Date(),
        created_by: user?.id || null,
        is_deleted: false,
        version: 1
      })
      .returning('*')

    return inserted
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const user = params?.user
    if (!user) {
      throw new NotFound('Notificación no encontrada')
    }

    const existing = await db('school.notifications').where({ id }).first()
    if (!existing || existing.user_id !== user.id) {
      throw new NotFound(`Notificación con id ${id} no encontrada`)
    }

    const patchData = { updated_at: new Date() }
    if (data.is_read !== undefined) {
      patchData.is_read = Boolean(data.is_read)
      patchData.read_at = data.is_read ? new Date() : null
    }
    if (data.title !== undefined) patchData.title = data.title
    if (data.body !== undefined) patchData.body = data.body
    if (data.data !== undefined) {
      patchData.data = typeof data.data === 'object' ? JSON.stringify(data.data) : data.data
    }
    if (data.action_url !== undefined) patchData.action_url = data.action_url

    const [updated] = await db('school.notifications').where({ id }).update(patchData).returning('*')
    return updated
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const user = params?.user
    if (!user) {
      throw new NotFound('Notificación no encontrada')
    }

    const existing = await db('school.notifications').where({ id }).first()
    if (!existing || existing.user_id !== user.id) {
      throw new NotFound(`Notificación con id ${id} no encontrada`)
    }

    const [removed] = await db('school.notifications')
      .where({ id })
      .update({ is_deleted: true, deleted_at: new Date(), deleted_by: user.id })
      .returning('*')
    return removed
  }
  /**
   * Marca como leídas todas las notificaciones del usuario autenticado.
   * Expuesta como método propio del servicio (`methods: ['markAllRead']`).
   */
  async markAllRead(data, params) {
    const db = this.getModel(params)
    const user = params?.user
    if (!user) {
      throw new BadRequest('Debe iniciar sesión para marcar notificaciones como leídas.')
    }

    const updated = await db('school.notifications')
      .where({ user_id: user.id, is_read: false })
      .update({ is_read: true, read_at: new Date(), updated_at: new Date() })

    return { marked: Number(updated || 0) }
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.notifications',
    paginate: {
      default: 50,
      max: 200
    }
  }

  app.use('notifications', new NotificationsService(options), {
    // En Feathers 5 la lista `methods` REEMPLAZA a los métodos estándar:
    // deben declararse todos para no perder create/find/patch.
    methods: ['find', 'get', 'create', 'update', 'patch', 'remove', 'markAllRead']
  })

  const service = app.service('notifications')

  service.hooks({
    before: {
      all: [authenticateHook],
      find: [authenticateHook],
      get: [authenticateHook],
      create: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent')],
      update: [restrictToRoles('admin', 'control_estudio', 'coordinator')],
      patch: [authenticateHook],
      remove: [authenticateHook]
    }
  })
}
