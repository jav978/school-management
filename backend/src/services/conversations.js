const { KnexService } = require('@feathersjs/knex')
const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const crypto = require('crypto')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')

/**
 * Conversaciones (mensajería directa / grupos).
 *
 * Aislamiento estricto por participant: un usuario solo ve las conversaciones
 * en las que participa. Los mensajes se aislan por la misma regla
 * (ver `messages.js`), y la lectura se apoya en `message_receipts`.
 */
class ConversationsService extends KnexService {
  async _participant(db, conversationId, userId) {
    if (!userId) return null
    return db('school.conversation_participants')
      .where({ conversation_id: conversationId, user_id: userId, is_deleted: false })
      .first()
  }

  async find(params) {
    const db = this.getModel(params)
    const user = params?.user
    if (!user) {
      return { total: 0, limit: 50, skip: 0, data: [] }
    }

    const query = { ...(params?.query || {}) }
    const limit = Math.min(Math.max(Number(query.$limit || 50), 1), 100)
    const skip = Math.max(Number(query.$skip || 0), 0)

    let knexQuery = db('school.conversations as c')
      .join('school.conversation_participants as cp', function () {
        this.on('cp.conversation_id', 'c.id').andOnVal('cp.user_id', '=', user.id)
      })
      .where('c.is_deleted', false)
      .where('cp.is_deleted', false)
      .whereNull('cp.left_at')

    if (query.is_group !== undefined) {
      knexQuery = knexQuery.where('c.is_group', query.is_group === true || query.is_group === 'true')
    }
    if (query.search) {
      knexQuery = knexQuery.where(function () {
        this.whereILike('c.subject', `%${query.search}%`).orWhereILike('c.group_name', `%${query.search}%`)
      })
    }

    const counter = await knexQuery.clone().clearSelect().clearOrder().count({ count: 'c.id' }).first()
    const total = Number(counter?.count || 0)

    const rows = await knexQuery
      .select('c.*')
      .orderBy([
        { column: 'c.last_message_at', order: 'desc', nulls: 'last' },
        { column: 'c.created_at', order: 'desc' }
      ])
      .limit(limit)
      .offset(skip)

    const ids = rows.map((r) => r.id)
    const participants = ids.length
      ? await db('school.conversation_participants')
        .whereIn('conversation_id', ids)
        .where({ is_deleted: false })
        .select('conversation_id', 'user_id', 'is_admin', 'last_read_at')
      : []

    const unread = ids.length
      ? await db('school.messages as m')
        .join('school.conversation_participants as cp', function () {
          this.on('cp.conversation_id', 'm.conversation_id').andOnVal('cp.user_id', '=', user.id)
        })
        .whereIn('m.conversation_id', ids)
        .whereNot('m.sender_id', user.id)
        .where('m.is_deleted', false)
        .whereNotExists(
          db('school.message_receipts as r')
            .whereRaw('r.message_id = m.id')
            .whereRaw('r.recipient_id = ?', [user.id])
            .whereNotNull('r.read_at')
            .select(db.raw(1))
        )
        .count({ count: 'm.id' })
        .groupBy('m.conversation_id')
      : []

    const unreadByConversation = {}
    for (const row of unread) unreadByConversation[row.conversation_id] = Number(row.count)

    const data = rows.map((row) => ({
      ...row,
      participants: participants.filter((p) => p.conversation_id === row.id),
      participant_count: participants.filter((p) => p.conversation_id === row.id).length,
      unread_count: unreadByConversation[row.id] || 0
    }))

    return { total, limit, skip, data }
  }

  async get(id, params) {
    const db = this.getModel(params)
    const user = params?.user
    if (!user) {
      throw new NotFound('Conversación no encontrada')
    }

    const conversation = await db('school.conversations').where({ id, is_deleted: false }).first()
    if (!conversation) {
      throw new NotFound(`Conversación con id ${id} no encontrada`)
    }

    const participant = await this._participant(db, id, user.id)
    if (!participant) {
      throw new NotFound(`Conversación con id ${id} no encontrada`)
    }

    const participants = await db('school.conversation_participants')
      .where({ conversation_id: id, is_deleted: false })
      .select('conversation_id', 'user_id', 'is_admin', 'last_read_at')

    return { ...conversation, participants, is_admin: Boolean(participant.is_admin) }
  }

  async create(data, params) {
    const db = this.getModel(params)
    const user = params?.user
    if (!user) {
      throw new Forbidden('Debe iniciar sesión para crear una conversación.')
    }

    const requested = Array.isArray(data.user_ids) ? data.user_ids.map(Number) : []
    const participantIds = [...new Set([user.id, ...requested.filter((id) => Number.isFinite(id))])]

    if (!data.subject && !data.group_name && participantIds.length < 2) {
      throw new BadRequest('Indica al menos un destinatario o un asunto para la conversación.')
    }
    if (data.is_group && !data.group_name) {
      throw new BadRequest('El nombre del grupo es requerido.')
    }

    const [created] = await db('school.conversations')
      .insert({
        uuid: crypto.randomUUID(),
        subject: data.subject ? String(data.subject).trim() : null,
        is_group: Boolean(data.is_group),
        group_name: data.group_name ? String(data.group_name).trim() : null,
        created_by: user.id,
        last_message_at: null,
        created_at: new Date(),
        is_deleted: false,
        version: 1
      })
      .returning('*')

    await db('school.conversation_participants').insert(
      participantIds.map((participantId) => ({
        conversation_id: created.id,
        user_id: participantId,
        joined_at: new Date(),
        is_admin: participantId === user.id,
        is_muted: false,
        created_at: new Date(),
        created_by: user.id,
        is_deleted: false,
        version: 1
      }))
    )

    return { ...created, participants: participantIds.map((id) => ({ user_id: id, is_admin: id === user.id })) }
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const user = params?.user
    if (!user) {
      throw new NotFound('Conversación no encontrada')
    }

    const participant = await this._participant(db, id, user.id)
    if (!participant) {
      throw new NotFound(`Conversación con id ${id} no encontrada`)
    }
    if (!participant.is_admin && Number(data.created_by || 0) !== user.id) {
      throw new Forbidden('Solo el creador o un administrador del grupo puede modificar la conversación.')
    }

    const patchData = { updated_at: new Date(), updated_by: user.id }
    if (data.subject !== undefined) patchData.subject = String(data.subject).trim()
    if (data.group_name !== undefined) patchData.group_name = String(data.group_name).trim()

    const [updated] = await db('school.conversations').where({ id }).update(patchData).returning('*')
    return updated
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const user = params?.user
    if (!user) {
      throw new NotFound('Conversación no encontrada')
    }

    const conversation = await db('school.conversations').where({ id, is_deleted: false }).first()
    if (!conversation) {
      throw new NotFound(`Conversación con id ${id} no encontrada`)
    }

    const participant = await this._participant(db, id, user.id)
    if (!participant) {
      throw new NotFound(`Conversación con id ${id} no encontrada`)
    }
    if (!participant.is_admin && conversation.created_by !== user.id) {
      throw new Forbidden('Solo el creador o un administrador del grupo puede eliminar la conversación.')
    }

    const [removed] = await db('school.conversations')
      .where({ id })
      .update({ is_deleted: true, deleted_at: new Date(), deleted_by: user.id })
      .returning('*')
    return removed
  }

  /**
   * Mensajes de una conversación (solo participantes).
   * Expuesto como método propio del servicio (`methods: ['listMessages']`).
   */
  async listMessages(data, params) {
    const db = this.getModel(params)
    const user = params?.user
    if (!user) {
      throw new Forbidden('Debe iniciar sesión para leer los mensajes.')
    }

    // El método propio se expone en GET /conversations/listMessages,
    // por lo que el identificador llega en la query string.
    const conversationId = Number(
      data?.conversation_id ??
      params?.query?.conversation_id ??
      params?.route?.conversation_id
    )
    if (!conversationId || Number.isNaN(conversationId)) {
      throw new BadRequest('conversation_id es requerido.')
    }

    const participant = await db('school.conversation_participants')
      .where({ conversation_id: conversationId, user_id: user.id, is_deleted: false })
      .first()
    if (!participant) {
      throw new NotFound('Conversación no encontrada')
    }

    const limit = Math.min(Math.max(Number(data.$limit || 50), 1), 200)
    const skip = Math.max(Number(data.$skip || 0), 0)

    const messages = await db('school.messages as m')
      .where('m.conversation_id', conversationId)
      .where('m.is_deleted', false)
      .orderBy('m.created_at', 'asc')
      .limit(limit)
      .offset(skip)

    // Marca como leídos los mensajes recibidos (acuse de lectura).
    const receivedIds = messages.filter((m) => m.sender_id !== user.id).map((m) => m.id)
    if (receivedIds.length) {
      await db('school.message_receipts')
        .whereIn('message_id', receivedIds)
        .where({ recipient_id: user.id })
        .whereNull('read_at')
        .update({ read_at: new Date() })
    }

    await db('school.conversation_participants')
      .where({ conversation_id: conversationId, user_id: user.id })
      .update({ last_read_at: new Date() })

    return messages
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.conversations',
    paginate: {
      default: 50,
      max: 100
    }
  }

  app.use('conversations', new ConversationsService(options), {
    // En Feathers 5 la lista `methods` REEMPLAZA a los métodos estándar.
    methods: ['find', 'get', 'create', 'update', 'patch', 'remove', 'listMessages']
  })

  const service = app.service('conversations')

  service.hooks({
    before: {
      all: [authenticateHook],
      find: [authenticateHook],
      get: [authenticateHook],
      create: [authenticateHook],
      update: [restrictToRoles('admin', 'control_estudio', 'coordinator')],
      patch: [authenticateHook],
      remove: [authenticateHook]
    }
  })
}
