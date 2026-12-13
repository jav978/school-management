const { KnexService } = require('@feathersjs/knex')
const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const crypto = require('crypto')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')

class AttendanceService extends KnexService {
  async _getTeacherForUser(db, user) {
    if (!user || user.role !== 'teacher') return null
    return await db('school.teachers')
      .where(function () {
        this.where({ user_id: user.id }).orWhere({ email_personal: user.email })
      })
      .andWhere({ is_deleted: false })
      .first()
  }

  async _getAllowedClassIdsForTeacher(db, teacherId) {
    const homeroomClasses = await db('school.classes')
      .where({ homeroom_teacher_id: teacherId, is_deleted: false })
      .select('id')
      .catch(() => [])

    const subjectClasses = await db('school.class_subjects')
      .where({ teacher_id: teacherId, is_deleted: false })
      .select('class_id')
      .catch(() => [])

    const scheduleClasses = await db('school.schedules')
      .where({ teacher_id: teacherId, is_deleted: false })
      .select('class_id')
      .catch(() => [])

    const ids = new Set([
      ...homeroomClasses.map(c => c.id),
      ...subjectClasses.map(c => c.class_id),
      ...scheduleClasses.map(c => c.class_id).filter(Boolean)
    ])
    return Array.from(ids)
  }

  async find(params) {
    const db = this.getModel(params)
    const query = { ...params?.query }

    let knexQuery = db('school.attendance as a')
      .leftJoin('school.students as s', 'a.student_id', 's.id')
      .leftJoin('school.classes as cl', 'a.class_id', 'cl.id')
      .leftJoin('school.teachers as t', 'a.teacher_id', 't.id')
      .where('a.is_deleted', false)
      .select(
        'a.*',
        's.first_name as student_first_name',
        's.last_name as student_last_name',
        's.student_id as student_code',
        's.id_document as student_cedula',
        'cl.name as class_name',
        'cl.section as class_section',
        't.first_name as teacher_first_name',
        't.last_name as teacher_last_name'
      )

    // Aislamiento Contextual por Rol (Row-Level Authorization)
    if (params?.provider && params?.user) {
      const user = params.user
      const role = user.role

      if (role === 'student') {
        // Estudiante: solo puede consultar su propio historial de asistencia
        const student = await db('school.students')
          .where({ user_id: user.id, is_deleted: false })
          .first()
        if (!student) {
          return { total: 0, limit: query.$limit || 100, skip: 0, data: [] }
        }
        knexQuery = knexQuery.where('a.student_id', student.id)
      } else if (role === 'parent') {
        // Representante: solo puede consultar la asistencia de sus representados vinculados
        const parent = await db('school.parents')
          .where(function () {
            this.where({ user_id: user.id }).orWhere({ email_primary: user.email })
          })
          .first()
        if (!parent) {
          return { total: 0, limit: query.$limit || 100, skip: 0, data: [] }
        }
        const linked = await db('school.student_parents')
          .where({ parent_id: parent.id, is_deleted: false })
          .select('student_id')
        const studentIds = linked.map(l => l.student_id)
        if (studentIds.length === 0) {
          return { total: 0, limit: query.$limit || 100, skip: 0, data: [] }
        }
        knexQuery = knexQuery.whereIn('a.student_id', studentIds)
      } else if (role === 'teacher') {
        // Docente: solo consulta asistencias de las secciones asignadas a su carga docente
        const teacher = await this._getTeacherForUser(db, user)
        if (!teacher) {
          return { total: 0, limit: query.$limit || 100, skip: 0, data: [] }
        }
        const allowedClasses = await this._getAllowedClassIdsForTeacher(db, teacher.id)
        if (allowedClasses.length > 0) {
          knexQuery = knexQuery.where(function () {
            this.whereIn('a.class_id', allowedClasses)
              .orWhere('a.teacher_id', teacher.id)
          })
        } else {
          knexQuery = knexQuery.where('a.teacher_id', teacher.id)
        }
      }
      // admin, control_estudio y coordinator conservan consulta institucional completa
    }

    if (query.class_id) {
      knexQuery = knexQuery.where('a.class_id', query.class_id)
    }
    if (query.student_id) {
      knexQuery = knexQuery.where('a.student_id', query.student_id)
    }
    if (query.attendance_date) {
      knexQuery = knexQuery.where('a.attendance_date', query.attendance_date)
    }
    if (query.status) {
      knexQuery = knexQuery.where('a.status', query.status)
    }

    const data = await knexQuery.orderBy('a.attendance_date', 'desc').orderBy('a.id', 'desc')
    return {
      total: data.length,
      limit: query.$limit || 100,
      skip: query.$skip || 0,
      data
    }
  }

  async get(id, params) {
    const db = this.getModel(params)
    const record = await db('school.attendance as a')
      .leftJoin('school.students as s', 'a.student_id', 's.id')
      .leftJoin('school.classes as cl', 'a.class_id', 'cl.id')
      .leftJoin('school.teachers as t', 'a.teacher_id', 't.id')
      .where({ 'a.id': id, 'a.is_deleted': false })
      .select(
        'a.*',
        's.first_name as student_first_name',
        's.last_name as student_last_name',
        's.student_id as student_code',
        'cl.name as class_name',
        't.first_name as teacher_first_name',
        't.last_name as teacher_last_name'
      )
      .first()

    if (!record) {
      throw new NotFound('Registro de asistencia no encontrado o eliminado.')
    }

    if (params?.provider && params?.user) {
      const user = params.user
      const role = user.role

      if (role === 'student') {
        const student = await db('school.students').where({ user_id: user.id, is_deleted: false }).first()
        if (!student || record.student_id !== student.id) {
          throw new Forbidden('No tienes autorización para consultar la asistencia de otro estudiante.')
        }
      } else if (role === 'parent') {
        const parent = await db('school.parents')
          .where(function () {
            this.where({ user_id: user.id }).orWhere({ email_primary: user.email })
          })
          .first()
        if (!parent) throw new Forbidden('Perfil de representante no encontrado.')
        const linked = await db('school.student_parents')
          .where({ parent_id: parent.id, is_deleted: false })
          .select('student_id')
        const studentIds = linked.map(l => l.student_id)
        if (!studentIds.includes(record.student_id)) {
          throw new Forbidden('No tienes autorización para consultar la asistencia de un alumno no vinculado a tu perfil.')
        }
      } else if (role === 'teacher') {
        const teacher = await this._getTeacherForUser(db, user)
        if (!teacher) throw new Forbidden('Perfil docente no encontrado.')
        const allowedClasses = await this._getAllowedClassIdsForTeacher(db, teacher.id)
        const isAllowed = allowedClasses.includes(record.class_id) || record.teacher_id === teacher.id
        if (!isAllowed) {
          throw new Forbidden('No tienes autorización para consultar asistencias de una sección no asignada.')
        }
      }
    }

    return record
  }

  async create(data, params) {
    const db = this.getModel(params)
    const user = params?.user
    const role = user?.role

    if (params?.provider && user) {
      if (['student', 'parent'].includes(role)) {
        throw new Forbidden('No tienes permisos para asentar o registrar asistencias escolares.')
      }
    }

    // Soporte para registro individual o masivo
    const records = Array.isArray(data) ? data : (data.records || [data])
    if (!records || records.length === 0) {
      throw new BadRequest('No se proporcionaron registros de asistencia.')
    }

    let resolvedTeacherId = null
    let teacherProfile = null

    if (params?.provider && user && role === 'teacher') {
      teacherProfile = await this._getTeacherForUser(db, user)
      if (!teacherProfile) {
        throw new Forbidden('Perfil docente no encontrado para este usuario.')
      }
      resolvedTeacherId = teacherProfile.id

      // Validar que el docente tenga asignada la sección / curso
      const allowedClasses = await this._getAllowedClassIdsForTeacher(db, teacherProfile.id)
      for (const item of records) {
        if (!item.class_id) throw new BadRequest('class_id es requerido para registrar asistencia.')
        if (allowedClasses.length > 0 && !allowedClasses.includes(Number(item.class_id))) {
          throw new Forbidden(`No tienes autorización para registrar asistencia en la sección con ID ${item.class_id}.`)
        }
      }
    } else {
      const sampleClassId = records[0]?.class_id
      if (sampleClassId) {
        const cls = await db('school.classes').where({ id: sampleClassId }).first().catch(() => null)
        resolvedTeacherId = cls?.homeroom_teacher_id
      }
      if (!resolvedTeacherId) {
        const defaultTeacher = await db('school.teachers').where({ is_deleted: false }).first().catch(() => null)
        resolvedTeacherId = defaultTeacher ? defaultTeacher.id : 1
      }
    }

    const validStatuses = ['present', 'absent', 'late', 'excused', 'half_day']

    const formattedRecords = records.map(item => {
      if (!item.student_id) throw new BadRequest('student_id es requerido para registrar asistencia.')
      if (!item.class_id) throw new BadRequest('class_id es requerido para registrar asistencia.')
      if (!item.attendance_date) throw new BadRequest('attendance_date es requerido para registrar asistencia.')

      let status = item.status || 'present'
      if (status === 'justified') status = 'excused'
      if (!validStatuses.includes(status)) {
        status = 'present'
      }

      const formattedDate = typeof item.attendance_date === 'string'
        ? item.attendance_date.split('T')[0]
        : new Date(item.attendance_date).toISOString().split('T')[0]

      const isExcused = item.is_excused !== undefined ? Boolean(item.is_excused) : (status === 'excused')
      const minutesLate = item.minutes_late !== undefined ? item.minutes_late : (status === 'late' ? 15 : 0)

      return {
        uuid: crypto.randomUUID(),
        student_id: item.student_id,
        class_id: item.class_id,
        teacher_id: resolvedTeacherId,
        attendance_date: formattedDate,
        status,
        notes: item.notes || null,
        excuse_reason: item.excuse_reason || null,
        excuse_document: item.excuse_document || null,
        is_excused: isExcused,
        minutes_late: minutesLate,
        parent_notified: false,
        created_at: new Date(),
        updated_at: new Date(),
        is_deleted: false,
        version: 1
      }
    })

    return await db.transaction(async (trx) => {
      const results = await trx('school.attendance')
        .insert(formattedRecords)
        .onConflict(['student_id', 'class_id', 'attendance_date'])
        .merge({
          status: trx.raw('EXCLUDED.status'),
          notes: trx.raw('EXCLUDED.notes'),
          excuse_reason: trx.raw('EXCLUDED.excuse_reason'),
          excuse_document: trx.raw('EXCLUDED.excuse_document'),
          is_excused: trx.raw('EXCLUDED.is_excused'),
          minutes_late: trx.raw('EXCLUDED.minutes_late'),
          teacher_id: trx.raw('EXCLUDED.teacher_id'),
          updated_at: new Date(),
          version: trx.raw('COALESCE(school.attendance.version, 1) + 1')
        })
        .returning('*')

      if (Array.isArray(data)) {
        return results
      }
      return data.records ? { saved: results.length, records: results } : results[0]
    })
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const user = params?.user
    const role = user?.role

    const existing = await db('school.attendance').where({ id, is_deleted: false }).first()
    if (!existing) {
      throw new NotFound('Registro de asistencia no encontrado o eliminado.')
    }

    if (params?.provider && user) {
      if (role === 'student') {
        throw new Forbidden('Los estudiantes no tienen permisos para modificar registros de asistencia.')
      }

      if (role === 'parent') {
        // Los representantes solo pueden justificar inasistencias de sus propios hijos
        const parent = await db('school.parents')
          .where(function () {
            this.where({ user_id: user.id }).orWhere({ email_primary: user.email })
          })
          .first()
        if (!parent) throw new Forbidden('Perfil de representante no encontrado.')
        const linked = await db('school.student_parents')
          .where({ parent_id: parent.id, is_deleted: false })
          .select('student_id')
        const studentIds = linked.map(l => l.student_id)
        if (!studentIds.includes(existing.student_id)) {
          throw new Forbidden('No tienes autorización para justificar la inasistencia de otro alumno.')
        }

        // Padres solo pueden adjuntar motivo o comprobante
        const allowedParentFields = ['excuse_reason', 'excuse_document']
        const sanitizedPatch = {}
        for (const f of allowedParentFields) {
          if (data[f] !== undefined) sanitizedPatch[f] = data[f]
        }
        sanitizedPatch.updated_at = new Date()
        const [updated] = await db('school.attendance').where({ id }).update(sanitizedPatch).returning('*')
        return updated
      }

      if (role === 'teacher') {
        const teacher = await this._getTeacherForUser(db, user)
        if (!teacher) throw new Forbidden('Perfil docente no encontrado.')
        const allowedClasses = await this._getAllowedClassIdsForTeacher(db, teacher.id)
        const isAllowed = allowedClasses.includes(existing.class_id) || existing.teacher_id === teacher.id
        if (!isAllowed) {
          throw new Forbidden('No tienes autorización para modificar la asistencia de una sección no asignada.')
        }
      }
    }

    const patchData = { ...data, updated_at: new Date() }
    if (patchData.status === 'justified') {
      patchData.status = 'excused'
      patchData.is_excused = true
    }
    delete patchData.id
    delete patchData.uuid
    delete patchData.created_at

    const [updated] = await db('school.attendance').where({ id }).update(patchData).returning('*')
    return updated
  }

  async update(id, data, params) {
    return this.patch(id, data, params)
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const user = params?.user
    const role = user?.role

    const existing = await db('school.attendance').where({ id, is_deleted: false }).first()
    if (!existing) {
      throw new NotFound('Registro de asistencia no encontrado o ya eliminado.')
    }

    if (params?.provider && user) {
      if (['student', 'parent'].includes(role)) {
        throw new Forbidden('No tienes permisos para eliminar registros de asistencia.')
      }

      if (role === 'teacher') {
        const teacher = await this._getTeacherForUser(db, user)
        if (!teacher) throw new Forbidden('Perfil docente no encontrado.')
        const allowedClasses = await this._getAllowedClassIdsForTeacher(db, teacher.id)
        const isAllowed = allowedClasses.includes(existing.class_id) || existing.teacher_id === teacher.id
        if (!isAllowed) {
          throw new Forbidden('No tienes autorización para eliminar la asistencia de una sección no asignada.')
        }
      }
    }

    const [removed] = await db('school.attendance')
      .where({ id })
      .update({ is_deleted: true, deleted_at: new Date() })
      .returning('*')
    return removed
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.attendance',
    paginate: {
      default: 50,
      max: 200
    }
  }

  app.use('attendance', new AttendanceService(options))

  const service = app.service('attendance')

  service.hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent')],
      get: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent')],
      create: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      update: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      patch: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'parent')],
      remove: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')]
    }
  })
}
