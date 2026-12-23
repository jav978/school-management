const { KnexService } = require('@feathersjs/knex')
const { Forbidden, NotFound } = require('@feathersjs/errors')
const { z } = require('zod')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { validateZod } = require('../hooks/validation')

const createNotificationSchema = z.object({
  user_id: z.coerce.number().int().positive(),
  title: z.string().trim().min(1, 'El título es obligatorio').max(200),
  body: z.string().trim().min(1, 'El mensaje es obligatorio').max(2000),
  notif_type: z.string().trim().max(50).optional().default('system'),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional().default('normal'),
  link_url: z.string().trim().max(500).optional().nullable(),
  entity_type: z.string().trim().max(60).optional().nullable(),
  entity_id: z.coerce.number().int().optional().nullable()
})

const patchNotificationSchema = z.object({
  is_read: z.boolean().optional(),
  is_deleted: z.boolean().optional()
})

class NotificationsService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const user = params?.user
    const query = { ...params?.query }
    const limit = Math.min(Math.max(parseInt(query.$limit || '20', 10) || 20, 1), 100)
    const skip = Math.max(parseInt(query.$skip || '0', 10) || 0, 0)

    let q = db('school.notifications').where('is_deleted', false)

    // Strict user scoping: users only see their own notifications (admin may pass ?user_id=X)
    if (user && user.role !== 'admin') {
      q = q.where('user_id', user.id)
    } else if (query.user_id) {
      q = q.where('user_id', query.user_id)
    } else if (user) {
      q = q.where('user_id', user.id)
    }

    if (query.is_read !== undefined) {
      q = q.where('is_read', query.is_read === true || query.is_read === 'true')
    }

    const totalRow = await q.clone().count('id as cnt').first()
    const unreadRow = await db('school.notifications')
      .where({ is_deleted: false, is_read: false, user_id: user?.id || 0 })
      .count('id as cnt')
      .first()

    const data = await q.orderBy('created_at', 'desc').limit(limit).offset(skip)

    return {
      total: parseInt(totalRow?.cnt || '0', 10),
      unread_count: parseInt(unreadRow?.cnt || '0', 10),
      limit,
      skip,
      data
    }
  }

  async get(id, params) {
    const db = this.getModel(params)
    const notif = await db('school.notifications').where({ id, is_deleted: false }).first()
    if (!notif) throw new NotFound('Notificación no encontrada')
    if (params?.user && params.user.role !== 'admin' && notif.user_id !== params.user.id) {
      throw new Forbidden('No autorizado para consultar esta notificación')
    }
    return notif
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    if (id === 'mark-all-read') {
      const userId = params?.user?.id
      await db('school.notifications')
        .where({ user_id: userId, is_read: false, is_deleted: false })
        .update({ is_read: true, read_at: db.fn.now(), updated_at: db.fn.now() })
      return { success: true, marked_all_read: true }
    }

    const notif = await this.get(id, params)
    const update = { updated_at: db.fn.now() }
    if (data.is_read !== undefined) {
      update.is_read = Boolean(data.is_read)
      update.read_at = data.is_read ? db.fn.now() : null
    }
    if (data.is_deleted !== undefined) {
      update.is_deleted = Boolean(data.is_deleted)
    }
    const [updated] = await db('school.notifications').where({ id: notif.id }).update(update).returning('*')
    return updated
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const notif = await this.get(id, params)
    const [removed] = await db('school.notifications')
      .where({ id: notif.id })
      .update({ is_deleted: true, deleted_at: db.fn.now() })
      .returning('*')
    return removed
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.notifications',
    paginate: { default: 20, max: 100 }
  }

  app.use('notifications', new NotificationsService(options))

  app.service('notifications').hooks({
    before: {
      all: [authenticateHook],
      create: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher'), validateZod(createNotificationSchema)],
      patch: [validateZod(patchNotificationSchema)]
    }
  })
}
