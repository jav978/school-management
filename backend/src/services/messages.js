const { KnexService } = require('@feathersjs/knex')
const { Forbidden, NotFound } = require('@feathersjs/errors')
const { z } = require('zod')
const { authenticateHook } = require('../hooks/auth')
const { validateZod } = require('../hooks/validation')

const createMessageSchema = z.object({
  conversation_id: z.coerce.number().int().positive().optional().nullable(),
  receiver_id: z.coerce.number().int().positive().optional().nullable(),
  subject: z.string().trim().min(1, 'El asunto es obligatorio').max(255).optional(),
  body: z.string().trim().min(1, 'El mensaje no puede estar vacío').max(5000).optional(),
  content: z.string().trim().min(1, 'El contenido no puede estar vacío').max(5000).optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  attachments: z.any().optional()
}).refine(d => Boolean(d.body || d.content), {
  message: 'Debe incluir el contenido del mensaje.',
  path: ['body']
})

const patchMessageSchema = z.object({
  status: z.enum(['sent', 'delivered', 'read', 'deleted', 'archived']).optional(),
  is_read: z.boolean().optional(),
  is_deleted: z.boolean().optional()
})

class MessagesService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const user = params?.user
    const query = { ...params?.query }
    const limit = Math.min(Math.max(parseInt(query.$limit || '20', 10) || 20, 1), 100)
    const skip = Math.max(parseInt(query.$skip || '0', 10) || 0, 0)

    let q = db('school.messages as m')
      .leftJoin('school.users as su', 'su.id', 'm.sender_id')
      .where('m.is_deleted', false)
      .select(
        'm.*',
        'su.username as sender_username',
        'su.email as sender_email',
        'su.role as sender_role'
      )

    // Enforce user ownership scoping unless admin/coordinator
    if (user && !['admin', 'coordinator'].includes(user.role)) {
      q = q.where(function () {
        this.where('m.sender_id', user.id)
          .orWhereIn('m.conversation_id', function () {
            this.select('conversation_id')
              .from('school.conversation_participants')
              .where('user_id', user.id)
          })
      })
    }

    if (query.conversation_id) {
      q = q.where('m.conversation_id', query.conversation_id)
    }

    const totalRow = await q.clone().clearSelect().count('m.id as cnt').first()
    const total = parseInt(totalRow?.cnt || '0', 10)
    const data = await q.orderBy('m.created_at', 'desc').limit(limit).offset(skip)

    return { total, limit, skip, data }
  }

  async get(id, params) {
    const db = this.getModel(params)
    const user = params?.user
    const msg = await db('school.messages').where({ id, is_deleted: false }).first()
    if (!msg) throw new NotFound('Mensaje no encontrado')

    if (user && !['admin', 'coordinator'].includes(user.role) && msg.sender_id !== user.id) {
      const participant = msg.conversation_id
        ? await db('school.conversation_participants')
            .where({ conversation_id: msg.conversation_id, user_id: user.id })
            .first()
        : null
      if (!participant) {
        throw new Forbidden('No tiene permiso para ver este mensaje')
      }
    }
    return msg
  }

  async create(data, params) {
    const db = this.getModel(params)
    const user = params?.user
    let conversationId = data.conversation_id || null

    if (!conversationId) {
      const [conv] = await db('school.conversations')
        .insert({
          institution_id: user?.institution_id || 1,
          subject: data.subject || 'Mensaje escolar',
          is_group: false,
          created_by: user?.id || null
        })
        .returning('id')
      conversationId = conv.id

      const participants = [{ conversation_id: conversationId, user_id: user.id }]
      if (data.receiver_id && Number(data.receiver_id) !== Number(user.id)) {
        participants.push({ conversation_id: conversationId, user_id: Number(data.receiver_id) })
      }
      await db('school.conversation_participants').insert(participants).onConflict().ignore()
    }

    const [created] = await db('school.messages')
      .insert({
        conversation_id: conversationId,
        sender_id: user?.id,
        body: data.body || data.content,
        attachments: data.attachments ? JSON.stringify(data.attachments) : '[]',
        created_by: user?.id || null
      })
      .returning('*')

    return created
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const msg = await this.get(id, params)
    const update = { updated_at: db.fn.now(), updated_by: params?.user?.id || null }
    if (data.is_deleted !== undefined) update.is_deleted = Boolean(data.is_deleted)
    const [updated] = await db('school.messages').where({ id: msg.id }).update(update).returning('*')
    return updated
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const msg = await this.get(id, params)
    if (params?.user && params.user.role !== 'admin' && msg.sender_id !== params.user.id) {
      throw new Forbidden('Solo el remitente o un administrador puede eliminar este mensaje')
    }
    const [removed] = await db('school.messages')
      .where({ id: msg.id })
      .update({ is_deleted: true, deleted_at: db.fn.now(), deleted_by: params?.user?.id || null })
      .returning('*')
    return removed
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.messages',
    paginate: { default: 20, max: 100 }
  }

  app.use('messages', new MessagesService(options))

  app.service('messages').hooks({
    before: {
      all: [authenticateHook],
      create: [validateZod(createMessageSchema)],
      patch: [validateZod(patchMessageSchema)]
    }
  })
}
