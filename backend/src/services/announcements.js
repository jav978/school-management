const { KnexService } = require('@feathersjs/knex')
const { BadRequest } = require('@feathersjs/errors')
const crypto = require('crypto')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { resolveAudience, filterByAudience, describeAudience, TARGET_TYPES, PRIVILEGED_ROLES } = require('../lib/audience')

const PUBLISH_ROLES = ['admin', 'control_estudio', 'coordinator']

/**
 * Contexto de audiencia del observador, resuelto contra la base de datos.
 * Contiene las secciones y grados a los que tiene acceso para que un
 * comunicado dirigido a "sección X" o "grado Y" se le muestre.
 */
async function buildViewerContext(db, user) {
  const ctx = { id: user ? user.id : null, role: user ? String(user.role || '').toLowerCase() : '', classIds: [], gradeIds: [] }
  if (!user) return ctx

  if (ctx.role === 'student') {
    const student = await db('school.students').where({ user_id: user.id, is_deleted: false }).first()
    if (student) {
      if (student.current_class_id) ctx.classIds.push(student.current_class_id)
      if (student.current_grade_id) ctx.gradeIds.push(student.current_grade_id)
    }
    return ctx
  }

  if (ctx.role === 'parent') {
    const parent = await db('school.parents')
      .where(function () {
        this.where({ user_id: user.id }).orWhere({ email_primary: user.email })
      })
      .first()
    if (!parent) return ctx

    const links = await db('school.student_parents')
      .where({ parent_id: parent.id, is_deleted: false })
      .select('student_id')
    if (!links.length) return ctx

    const students = await db('school.students')
      .whereIn('id', links.map((l) => l.student_id))
      .where({ is_deleted: false })
      .select('id', 'current_class_id', 'current_grade_id')

    for (const student of students) {
      if (student.current_class_id) ctx.classIds.push(student.current_class_id)
      if (student.current_grade_id) ctx.gradeIds.push(student.current_grade_id)
    }
    return ctx
  }

  if (ctx.role === 'teacher') {
    const teacher = await db('school.teachers')
      .where(function () {
        this.where({ user_id: user.id }).orWhere({ email_personal: user.email })
      })
      .andWhere({ is_deleted: false })
      .first()
    if (!teacher) return ctx

    const assignments = await db('school.class_subjects')
      .where({ teacher_id: teacher.id, is_active: true })
      .select('class_id')
    const classIds = [...new Set(assignments.map((a) => a.class_id))]
    if (!classIds.length) return ctx

    const classes = await db('school.classes')
      .whereIn('id', classIds)
      .select('id', 'grade_id')
    ctx.classIds = classes.map((c) => c.id)
    ctx.gradeIds = [...new Set(classes.map((c) => c.grade_id).filter(Boolean))]
    return ctx
  }

  return ctx
}

/**
 * Normaliza y valida la audiencia solicitada para un comunicado.
 */
function normalizeTargets(targets) {
  if (!targets) return []
  if (!Array.isArray(targets)) {
    throw new BadRequest('La audiencia del comunicado debe ser un arreglo.')
  }
  const list = []
  for (const target of targets) {
    const type = String((target && (target.target_type || target.type)) || '').trim().toLowerCase()
    if (!TARGET_TYPES.includes(type)) {
      throw new BadRequest(`Tipo de audiencia no válido: ${type}. Valores permitidos: ${TARGET_TYPES.join(', ')}.`)
    }
    const id = target.target_id !== undefined && target.target_id !== null ? target.target_id : target.id
    if (type !== 'all' && (id === undefined || id === null || id === '')) {
      throw new BadRequest(`La audiencia "${type}" requiere un identificador de destino.`)
    }
    list.push({ target_type: type, target_id: type === 'all' ? null : id })
  }
  return list
}

class AnnouncementsService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const query = { ...(params?.query || {}) }

    const limit = Math.min(Math.max(Number(query.$limit || 50), 1), 100)
    const skip = Math.max(Number(query.$skip || 0), 0)

    let knexQuery = db('school.announcements as a')
      .leftJoin('school.users as u', 'a.author_id', 'u.id')
      .where('a.is_deleted', false)

    // Los borradores solo son visibles para quienes gestionan la cartelera
    // y solo si se piden explícitamente.
    const role = String(params?.user?.role || '').toLowerCase()
    const canManage = PRIVILEGED_ROLES.includes(role)
    if (!canManage || query.include_drafts !== true) {
      knexQuery = knexQuery.where('a.is_published', true)
    }

    // Los comunicados expirados dejan de estar visibles.
    knexQuery = knexQuery.where(function () {
      this.whereNull('a.expires_at').orWhere('a.expires_at', '>', new Date())
    })

    if (query.priority) knexQuery = knexQuery.where('a.priority', query.priority)
    if (query.is_pinned !== undefined) knexQuery = knexQuery.where('a.is_pinned', query.is_pinned)
    if (query.search) {
      knexQuery = knexQuery.where(function () {
        this.whereILike('a.title', `%${query.search}%`).orWhereILike('a.body', `%${query.search}%`)
      })
    }

    const totalCandidates = await knexQuery.clone().clearSelect().clearOrder().count({ count: 'a.id' }).first()
    const totalCandidatesCount = Number(totalCandidates?.count || 0)

    const rows = await knexQuery
      .select('a.*', 'u.username as author_username', 'u.role as author_role')
      .orderBy([
        { column: 'a.is_pinned', order: 'desc' },
        { column: 'a.created_at', order: 'desc' }
      ])
      .limit(limit)
      .offset(skip)

    // Segmentación por audiencia: cada comunicado se filtra según sus targets.
    const ids = rows.map((row) => row.id)
    const targetsRows = ids.length
      ? await db('school.announcement_targets').whereIn('announcement_id', ids)
      : []

    const targetsByAnnouncement = {}
    for (const target of targetsRows) {
      if (!targetsByAnnouncement[target.announcement_id]) targetsByAnnouncement[target.announcement_id] = []
      targetsByAnnouncement[target.announcement_id].push(target)
    }

    const viewer = await buildViewerContext(db, params?.user)
    const visible = filterByAudience(rows, targetsByAnnouncement, viewer)

    const data = visible.map((item) => ({
      ...item,
      author_first_name: item.author_username || 'Dirección',
      author_last_name: 'Académica',
      author_department: 'Coordinación',
      audience: describeAudience(targetsByAnnouncement[item.id] || []),
      targets: targetsByAnnouncement[item.id] || []
    }))

    return {
      total: totalCandidatesCount,
      limit,
      skip,
      data
    }
  }

  async get(id, params) {
    const db = this.getModel(params)
    const announcement = await db('school.announcements as a')
      .leftJoin('school.users as u', 'a.author_id', 'u.id')
      .where('a.id', id)
      .where('a.is_deleted', false)
      .select('a.*', 'u.username as author_username', 'u.role as author_role')
      .first()

    if (!announcement) {
      throw new BadRequest(`Aviso con id ${id} no encontrado`)
    }

    const targets = await db('school.announcement_targets').where({ announcement_id: id })
    const viewer = await buildViewerContext(db, params?.user)
    const audience = resolveAudience(targets, viewer)
    if (!audience.visible) {
      throw new BadRequest('Este comunicado no está dirigido a tu rol o sección.')
    }

    return {
      ...announcement,
      author_first_name: announcement.author_username || 'Dirección',
      author_last_name: 'Académica',
      author_department: 'Coordinación',
      audience: describeAudience(targets),
      targets
    }
  }

  async create(data, params) {
    const db = this.getModel(params)

    if (!data.title) throw new BadRequest('El título del aviso es requerido')
    if (!data.body) throw new BadRequest('El contenido del aviso es requerido')

    const targets = normalizeTargets(data.targets || data.audience)

    const user = params?.user || (await db('school.users').where({ role: 'admin' }).first()) || (await db('school.users').first())
    const authorId = data.author_id || (user ? user.id : 1)
    const inst = (await db('school.institutions').first()) || { id: 1 }

    let priority = data.priority || 'normal'
    if (!['low', 'normal', 'high', 'urgent'].includes(priority)) {
      priority = 'normal'
    }

    const isPublished = data.is_published !== undefined ? Boolean(data.is_published) : true

    const payload = {
      institution_id: inst.id,
      author_id: authorId,
      title: data.title.trim(),
      body: data.body.trim(),
      priority,
      is_published: isPublished,
      published_at: isPublished ? new Date() : null,
      expires_at: data.expires_at || null,
      is_pinned: Boolean(data.is_pinned),
      send_push: Boolean(data.send_push),
      send_email: Boolean(data.send_email),
      send_sms: Boolean(data.send_sms),
      view_count: 0,
      created_at: new Date(),
      created_by: authorId,
      is_deleted: false,
      version: 1
    }

    const inserted = await db('school.announcements').insert(payload).returning('*')
    const row = Array.isArray(inserted) ? inserted[0] : inserted

    if (targets.length) {
      await db('school.announcement_targets').insert(
        targets.map((target) => ({
          announcement_id: row.id,
          target_type: target.target_type,
          target_id: target.target_id,
          created_at: new Date(),
          created_by: authorId,
          is_deleted: false,
          version: 1
        }))
      )
    }

    return {
      ...row,
      author_first_name: user?.username || 'Dirección',
      author_last_name: 'Académica',
      author_department: 'Coordinación',
      audience: describeAudience(targets),
      targets
    }
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const existing = await db('school.announcements').where({ id, is_deleted: false }).first()
    if (!existing) {
      throw new BadRequest(`Aviso con id ${id} no encontrado`)
    }

    const clean = {}
    const patchable = ['title', 'body', 'priority', 'is_pinned', 'is_published', 'expires_at', 'send_push', 'send_email', 'send_sms']
    for (const key of patchable) {
      if (data[key] !== undefined) {
        clean[key] = data[key]
      }
    }
    if (clean.is_published === true && !existing.published_at) {
      clean.published_at = new Date()
    }
    if (clean.title) clean.title = String(clean.title).trim()
    if (clean.body) clean.body = String(clean.body).trim()
    clean.updated_at = new Date()
    clean.updated_by = params?.user?.id || null

    const updated = await db('school.announcements').where({ id }).update(clean).returning('*')
    const row = Array.isArray(updated) ? updated[0] : updated

    if (data.targets !== undefined || data.audience !== undefined) {
      const targets = normalizeTargets(data.targets || data.audience)
      await db('school.announcement_targets').where({ announcement_id: id }).delete()
      if (targets.length) {
        await db('school.announcement_targets').insert(
          targets.map((target) => ({
            announcement_id: id,
            target_type: target.target_type,
            target_id: target.target_id,
            created_at: new Date(),
            created_by: params?.user?.id || null,
            is_deleted: false,
            version: 1
          }))
        )
      }
    }

    return { ...row, audience: describeAudience(data.targets || data.audience) }
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const removed = await db('school.announcements')
      .where({ id })
      .update({
        is_deleted: true,
        deleted_at: new Date(),
        deleted_by: params?.user?.id || null
      })
      .returning('*')
    return Array.isArray(removed) ? removed[0] : removed
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.announcements',
    paginate: {
      default: 50,
      max: 100
    }
  }

  app.use('announcements', new AnnouncementsService(options))

  const service = app.service('announcements')

  service.hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent')],
      get: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent')],
      create: [restrictToRoles('admin', 'control_estudio', 'coordinator')],
      update: [restrictToRoles('admin', 'control_estudio', 'coordinator')],
      patch: [restrictToRoles('admin', 'control_estudio', 'coordinator')],
      remove: [restrictToRoles('admin', 'control_estudio', 'coordinator')]
    }
  })
}

module.exports.PUBLISH_ROLES = PUBLISH_ROLES
module.exports.buildViewerContext = buildViewerContext
module.exports.normalizeTargets = normalizeTargets
