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

  // Role-scoped safe contacts directory for Teacher <-> Parent/Student communication
  const { getTeacherClassSubjects } = require('../lib/teacher-scope')
  app.use('message-contacts', {
    async find(params) {
      const db = app.get('knexClient')
      const user = params?.user
      if (!user) return { data: [] }

      const contacts = []
      const seen = new Set([Number(user.id)])
      const pushContact = (u, roleLabel, contextLabel) => {
        if (!u || !u.id || seen.has(Number(u.id))) return
        seen.add(Number(u.id))
        contacts.push({
          user_id: Number(u.id),
          name: u.full_name || u.username || u.email,
          email: u.email,
          role: u.role,
          role_label: roleLabel,
          context: contextLabel
        })
      }

      // Always include active coordinators / admin support
      const coords = await db('school.users')
        .where({ is_deleted: false, is_active: true })
        .whereRaw('role::text = ANY(?)', [['admin', 'coordinator', 'control_estudio', 'staff']])
        .select('id', 'username', 'email', 'role')
        .limit(10)
      for (const c of coords) {
        pushContact(c, c.role === 'admin' ? 'Dirección / Admin' : 'Coordinación', 'Soporte institucional')
      }

      if (user.role === 'teacher') {
        const assigned = await getTeacherClassSubjects(db, user)
        const classIds = [...new Set(assigned.map(a => a.class_id).filter(Boolean))]
        if (classIds.length) {
          const students = await db('school.students as st')
            .leftJoin('school.users as u', 'u.id', 'st.user_id')
            .leftJoin('school.classes as cl', 'cl.id', 'st.current_class_id')
            .whereIn('st.current_class_id', classIds)
            .andWhere('st.is_deleted', false)
            .select('st.id as student_id', 'st.first_name', 'st.last_name', 'cl.name as class_name', 'u.id', 'u.username', 'u.email', 'u.role')
          for (const s of students) {
            if (s.id) pushContact({ ...s, full_name: `${s.first_name} ${s.last_name}` }, 'Estudiante', s.class_name || 'Sección asignada')
          }
          const stIds = students.map(s => s.student_id)
          if (stIds.length) {
            const parents = await db('school.student_parents as sp')
              .join('school.parents as p', 'p.id', 'sp.parent_id')
              .join('school.users as u', 'u.id', 'p.user_id')
              .join('school.students as st', 'st.id', 'sp.student_id')
              .whereIn('sp.student_id', stIds)
              .select('u.id', 'u.username', 'u.email', 'u.role', 'p.first_name', 'p.last_name', 'st.first_name as st_first', 'st.last_name as st_last')
            for (const p of parents) {
              pushContact({ ...p, full_name: `${p.first_name} ${p.last_name}` }, 'Representante', `Rep. de ${p.st_first} ${p.st_last}`)
            }
          }
        }
      } else if (user.role === 'student' || user.role === 'parent') {
        let classIds = []
        if (user.role === 'student') {
          const st = await db('school.students').where({ user_id: user.id }).first()
          if (st?.current_class_id) classIds = [st.current_class_id]
        } else {
          const par = await db('school.parents').where({ user_id: user.id }).first()
          if (par) {
            const rows = await db('school.student_parents as sp')
              .join('school.students as st', 'st.id', 'sp.student_id')
              .where('sp.parent_id', par.id)
              .select('st.current_class_id')
            classIds = [...new Set(rows.map(r => r.current_class_id).filter(Boolean))]
          }
        }
        if (classIds.length) {
          const teachers = await db('school.class_subjects as cs')
            .join('school.teachers as t', 't.id', 'cs.teacher_id')
            .join('school.users as u', 'u.id', 't.user_id')
            .join('school.subjects as sub', 'sub.id', 'cs.subject_id')
            .whereIn('cs.class_id', classIds)
            .andWhere('cs.is_deleted', false)
            .select('u.id', 'u.username', 'u.email', 'u.role', 't.first_name', 't.last_name', 'sub.name as subject_name')
          for (const t of teachers) {
            pushContact({ ...t, full_name: `Prof. ${t.first_name} ${t.last_name}` }, 'Docente', t.subject_name)
          }
        }
      } else {
        // Admin / coordinator sees all active teacher & parent accounts
        const allUsers = await db('school.users')
          .where({ is_deleted: false, is_active: true })
          .whereRaw('role::text = ANY(?)', [['teacher', 'parent', 'student']])
          .select('id', 'username', 'email', 'role')
          .limit(50)
        for (const u of allUsers) pushContact(u, u.role, 'Comunidad educativa')
      }

      return { total: contacts.length, data: contacts }
    }
  })

  app.service('message-contacts').hooks({
    before: { all: [authenticateHook] }
  })
}
