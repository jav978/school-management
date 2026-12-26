const { KnexService } = require('@feathersjs/knex')
const { Forbidden, NotFound } = require('@feathersjs/errors')
const { z } = require('zod')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { validateZod } = require('../hooks/validation')
const { capturePreviousState, recordAuditLog } = require('../hooks/audit')
const { getTeacherCapabilities } = require('../lib/teacher-scope')

async function assertTeacherBehaviorAccess(context) {
  if (!context.params?.provider) return context
  const user = context.params?.user
  if (user?.role === 'teacher') {
    const db = context.app.get('knexClient')
    const caps = await getTeacherCapabilities(db, user)
    if (!caps.can_access_behavior) {
      throw new Forbidden('Convivencia Escolar e Incidencias es exclusivo para Profesores Guía y docentes de aula/planta.')
    }
    context.params._teacherCapabilities = caps
  }
  return context
}

const incidentSchema = z.object({
  scope: z.enum(['student', 'classroom']).optional().default('student'),
  student_id: z.coerce.number().int().positive().optional().nullable(),
  class_id: z.coerce.number().int().positive().optional().nullable(),
  class_subject_id: z.coerce.number().int().positive().optional().nullable(),
  academic_year_id: z.coerce.number().int().positive().optional().nullable(),
  incident_date: z.string().trim().min(4, 'Fecha inválida').optional(),
  incident_type: z.enum(['conducta', 'uniforme', 'retraso_reiterado', 'reconocimiento', 'citacion', 'aula']).default('conducta'),
  severity: z.enum(['positiva', 'leve', 'moderada', 'grave']).default('leve'),
  title: z.string().trim().min(3, 'El título debe tener al menos 3 caracteres').max(200),
  description: z.string().trim().min(5, 'Describa el incidente con al menos 5 caracteres').max(3000),
  action_taken: z.string().trim().max(2000).optional().nullable(),
  parent_notified: z.boolean().optional().default(false),
  status: z.enum(['abierta', 'en_seguimiento', 'resuelta', 'archivada']).default('abierta')
}).refine(d => d.scope === 'classroom' || Boolean(d.student_id), {
  message: 'Debe seleccionar un estudiante para incidencias individuales.',
  path: ['student_id']
})

class DisciplinaryIncidentsService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const query = { ...params?.query }
    const limit = Math.min(Math.max(parseInt(query.$limit || '30', 10) || 30, 1), 100)
    const skip = Math.max(parseInt(query.$skip || '0', 10) || 0, 0)

    let q = db('school.disciplinary_incidents as di')
      .leftJoin('school.students as s', 's.id', 'di.student_id')
      .leftJoin('school.classes as c', 'c.id', 'di.class_id')
      .leftJoin('school.users as u', 'u.id', 'di.reported_by')
      .where('di.is_deleted', false)
      .select(
        'di.*',
        's.first_name as student_first_name',
        's.last_name as student_last_name',
        's.student_id as student_code',
        'c.name as class_name',
        'u.username as reporter_username',
        'u.email as reporter_email'
      )

    if (query.scope) q = q.where('di.scope', query.scope)
    if (query.class_id) q = q.where('di.class_id', Number(query.class_id))

    if (query.student_id) q = q.where('di.student_id', query.student_id)
    if (query.severity) q = q.where('di.severity', query.severity)
    if (query.status) q = q.where('di.status', query.status)
    if (query.incident_type) q = q.where('di.incident_type', query.incident_type)

    // Parents, students, and homeroom/classroom teachers see strictly scoped incidents
    const user = params?.user
    if (user?.role === 'teacher') {
      const caps = params._teacherCapabilities || await getTeacherCapabilities(db, user)
      const scopedClassIds = caps.homeroom_class?.id
        ? [caps.homeroom_class.id]
        : (caps.assigned_class_ids || [])
      const scopedStudents = scopedClassIds.length > 0
        ? await db('school.students').whereIn('current_class_id', scopedClassIds).andWhere('is_deleted', false).select('id')
        : []
      const scopedStudentIds = scopedStudents.map(s => s.id)
      q = q.where(function () {
        this.where('di.reported_by', user.id)
        if (scopedClassIds.length) this.orWhereIn('di.class_id', scopedClassIds)
        if (scopedStudentIds.length) this.orWhereIn('di.student_id', scopedStudentIds)
      })
    } else if (user?.role === 'student') {
      const st = await db('school.students').where({ user_id: user.id }).first()
      q = q.where('di.student_id', st ? st.id : -1)
    } else if (user?.role === 'parent') {
      const parent = await db('school.parents').where({ user_id: user.id }).first()
      const links = parent ? await db('school.student_parents').where({ parent_id: parent.id }).select('student_id') : []
      const ids = links.map(l => l.student_id)
      q = q.whereIn('di.student_id', ids.length > 0 ? ids : [-1])
    }

    const totalRow = await q.clone().clearSelect().count('di.id as cnt').first()
    const total = parseInt(totalRow?.cnt || '0', 10)
    const data = await q.orderBy('di.incident_date', 'desc').orderBy('di.id', 'desc').limit(limit).offset(skip)

    return { total, limit, skip, data }
  }

  async create(data, params) {
    const db = this.getModel(params)
    const [created] = await db('school.disciplinary_incidents')
      .insert({
        ...data,
        institution_id: params?.user?.institution_id || 1,
        reported_by: params?.user?.id || null,
        parent_notified_at: data.parent_notified ? db.fn.now() : null
      })
      .returning('*')
    return created
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const existing = await db('school.disciplinary_incidents').where({ id, is_deleted: false }).first()
    if (!existing) throw new NotFound('Incidencia no encontrada')

    const payload = { ...data, updated_at: db.fn.now() }
    if (data.parent_notified && !existing.parent_notified) {
      payload.parent_notified_at = db.fn.now()
    }
    const [updated] = await db('school.disciplinary_incidents').where({ id }).update(payload).returning('*')
    return updated
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const [removed] = await db('school.disciplinary_incidents')
      .where({ id })
      .update({ is_deleted: true, updated_at: db.fn.now() })
      .returning('*')
    if (!removed) throw new NotFound('Incidencia no encontrada')
    return removed
  }
}

module.exports = function (app) {
  app.use('disciplinary-incidents', new DisciplinaryIncidentsService({
    Model: app.get('knexClient'),
    name: 'school.disciplinary_incidents',
    paginate: { default: 30, max: 100 }
  }))

  app.service('disciplinary-incidents').hooks({
    before: {
      all: [authenticateHook, assertTeacherBehaviorAccess],
      create: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher'), validateZod(incidentSchema)],
      patch: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher'), validateZod(incidentSchema), capturePreviousState('disciplinary_incidents')],
      remove: [restrictToRoles('admin', 'coordinator'), capturePreviousState('disciplinary_incidents')]
    },
    after: {
      create: [recordAuditLog('disciplinary_incidents')],
      patch: [recordAuditLog('disciplinary_incidents')],
      remove: [recordAuditLog('disciplinary_incidents')]
    }
  })
}
