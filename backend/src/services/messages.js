const { KnexService } = require('@feathersjs/knex')
const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const crypto = require('crypto')
const { authenticateHook } = require('../hooks/auth')

/**
 * Mensajes dentro de una conversación.
 *
 * Aislamiento estricto: un mensaje solo es visible para los participantes de
 * su conversación. Cada envío genera acuses de lectura (`message_receipts`)
 * para el resto de participantes.
 */
class MessagesService extends KnexService {
  async _assertParticipant(db, conversationId, userId) {
    if (!userId) return null
    const participant = await db('school.conversation_participants')
      .where({ conversation_id: conversationId, user_id: userId, is_deleted: false })
      .whereNull('left_at')
      .first()
    return participant || null
  }

  async find(params) {
    const db = this.getModel(params)
    const user = params?.user
    if (!user) {
      return { total: 0, limit: 50, skip: 0, data: [] }
    }

    const query = { ...(params?.query || {}) }
    const limit = Math.min(Math.max(Number(query.$limit || 50), 1), 200)
    const skip = Math.max(Number(query.$skip || 0), 0)

    let knexQuery = db('school.messages as m')
      .join('school.conversation_participants as cp', function () {
        this.on('cp.conversation_id', 'm.conversation_id').andOnVal('cp.user_id', '=', user.id)
      })
      .where('m.is_deleted', false)
      .where('cp.is_deleted', false)
      .whereNull('cp.left_at')

    if (query.conversation_id) {
      knexQuery = knexQuery.where('m.conversation_id', Number(query.conversation_id))
    }
    if (query.sender_id) {
      knexQuery = knexQuery.where('m.sender_id', Number(query.sender_id))
    }
    if (query.is_system_msg !== undefined) {
      knexQuery = knexQuery.where('m.is_system_msg', query.is_system_msg === true || query.is_system_msg === 'true')
    }

    const counter = await knexQuery.clone().clearSelect().clearOrder().count({ count: 'm.id' }).first()
    const total = Number(counter?.count || 0)

    const data = await knexQuery
      .select('m.*')
      .orderBy('m.created_at', 'desc')
      .limit(limit)
      .offset(skip)

    return { total, limit, skip, data }
  }

  async get(id, params) {
    const db = this.getModel(params)
    const user = params?.user
    if (!user) {
      throw new NotFound('Mensaje no encontrado')
    }

    const message = await db('school.messages').where({ id, is_deleted: false }).first()
    if (!message) {
      throw new NotFound(`Mensaje con id ${id} no encontrado`)
    }

    const participant = await this._assertParticipant(db, message.conversation_id, user.id)
    if (!participant) {
      throw new NotFound(`Mensaje con id ${id} no encontrado`)
    }

    const receipts = await db('school.message_receipts')
      .where({ message_id: id })
      .select('recipient_id', 'delivered_at', 'read_at')

    return { ...message, receipts }
  }

  async create(data, params) {
    const db = this.getModel(params)
    const user = params?.user
    if (!user) {
      throw new Forbidden('Debe iniciar sesión para enviar mensajes.')
    }

    const conversationId = Number(data.conversation_id)
    if (!conversationId) {
      throw new BadRequest('conversation_id es requerido.')
    }
    if (!data.body || !String(data.body).trim()) {
      throw new BadRequest('El cuerpo del mensaje es requerido.')
    }

    const participant = await this._assertParticipant(db, conversationId, user.id)
    if (!participant) {
      throw new Forbidden('No formas parte de esta conversación.')
    }

    const [created] = await db('school.messages')
      .insert({
        uuid: crypto.randomUUID(),
        conversation_id: conversationId,
        sender_id: user.id,
        body: String(data.body).trim(),
        body_html: data.body_html || null,
        attachments: typeof data.attachments === 'object' ? JSON.stringify(data.attachments) : data.attachments || '[]',
        status: 'sent',
        is_system_msg: false,
        reply_to_id: data.reply_to_id || null,
        created_at: new Date(),
        created_by: user.id,
        is_deleted: false,
        version: 1
      })
      .returning('*')

    // Acuses de lectura para el resto de participantes.
    const recipients = await db('school.conversation_participants')
      .where({ conversation_id: conversationId, is_deleted: false })
      .whereNot('user_id', user.id)
      .select('user_id')

    if (recipients.length) {
      await db('school.message_receipts').insert(
        recipients.map((r) => ({
          message_id: created.id,
          recipient_id: r.user_id,
          delivered_at: new Date(),
          read_at: null,
          created_at: new Date(),
          created_by: user.id,
          is_deleted: false,
          version: 1
        }))
      )
    }

    await db('school.conversations')
      .where({ id: conversationId })
      .update({ last_message_at: new Date(), updated_at: new Date() })

    return created
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const user = params?.user
    if (!user) {
      throw new NotFound('Mensaje no encontrado')
    }

    const existing = await db('school.messages').where({ id, is_deleted: false }).first()
    if (!existing) {
      throw new NotFound(`Mensaje con id ${id} no encontrado`)
    }

    const participant = await this._assertParticipant(db, existing.conversation_id, user.id)
    if (!participant) {
      throw new NotFound(`Mensaje con id ${id} no encontrado`)
    }
    if (existing.sender_id !== user.id) {
      throw new Forbidden('Solo el autor puede editar su mensaje.')
    }

    const patchData = { updated_at: new Date(), updated_by: user.id }
    if (data.body !== undefined) {
      patchData.body = String(data.body).trim()
      patchData.edited_at = new Date()
    }
    if (data.body_html !== undefined) patchData.body_html = data.body_html

    const [updated] = await db('school.messages').where({ id }).update(patchData).returning('*')
    return updated
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const user = params?.user
    if (!user) {
      throw new NotFound('Mensaje no encontrado')
    }

    const existing = await db('school.messages').where({ id, is_deleted: false }).first()
    if (!existing) {
      throw new NotFound(`Mensaje con id ${id} no encontrado`)
    }

    const participant = await this._assertParticipant(db, existing.conversation_id, user.id)
    if (!participant) {
      throw new NotFound(`Mensaje con id ${id} no encontrado`)
    }
    if (existing.sender_id !== user.id && !participant.is_admin) {
      throw new Forbidden('Solo el autor o un administrador de la conversación puede eliminar el mensaje.')
    }

    const [removed] = await db('school.messages')
      .where({ id })
      .update({ is_deleted: true, deleted_at: new Date(), deleted_by: user.id })
      .returning('*')
    return removed
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.messages',
    paginate: {
      default: 50,
      max: 200
    }
  }

  app.use('messages', new MessagesService(options))

  const service = app.service('messages')

  service.hooks({
    before: {
      all: [authenticateHook],
      find: [authenticateHook],
      get: [authenticateHook],
      create: [authenticateHook],
      update: [authenticateHook],
      patch: [authenticateHook],
      remove: [authenticateHook]
    }
  })
}
