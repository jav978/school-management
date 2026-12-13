const { KnexService } = require('@feathersjs/knex')
const { BadRequest, NotFound } = require('@feathersjs/errors')
const crypto = require('crypto')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')

class SchedulesService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const query = { ...params?.query }

    let knexQuery = db('school.schedules as s')
      .where('s.is_deleted', false)
      .leftJoin('school.subjects as sub', 's.subject_id', 'sub.id')
      .leftJoin('school.teachers as t', 's.teacher_id', 't.id')
      .leftJoin('school.classrooms as c', db.raw('CAST(s.classroom_id AS TEXT) = CAST(c.id AS TEXT) OR s.classroom_id = c.room_number'))
      .select(
        's.*',
        'sub.name as subject_name',
        'sub.code as subject_code',
        'sub.color_hex as subject_color',
        't.first_name as teacher_first_name',
        't.last_name as teacher_last_name',
        db.raw("TRIM(CONCAT(t.first_name, ' ', t.last_name)) as teacher_name"),
        'c.name as classroom_name',
        'c.room_number as classroom_number'
      )

    if (query.grade) {
      knexQuery = knexQuery.where('s.grade', query.grade)
    }
    if (query.section) {
      knexQuery = knexQuery.where('s.section', query.section)
    }
    if (query.day_of_week) {
      knexQuery = knexQuery.where('s.day_of_week', query.day_of_week)
    }
    if (query.teacher_id) {
      knexQuery = knexQuery.where('s.teacher_id', query.teacher_id)
    }
    if (query.subject_id) {
      knexQuery = knexQuery.where('s.subject_id', query.subject_id)
    }

    const data = await knexQuery.orderBy([
      { column: 's.day_of_week', order: 'asc' },
      { column: 's.start_time', order: 'asc' }
    ])

    return {
      total: data.length,
      limit: params?.paginate ? (params.paginate.default || 50) : data.length,
      skip: 0,
      data
    }
  }

  async get(id, params) {
    const db = this.getModel(params)
    const schedule = await db('school.schedules as s')
      .where({ 's.id': id, 's.is_deleted': false })
      .leftJoin('school.subjects as sub', 's.subject_id', 'sub.id')
      .leftJoin('school.teachers as t', 's.teacher_id', 't.id')
      .leftJoin('school.classrooms as c', db.raw('CAST(s.classroom_id AS TEXT) = CAST(c.id AS TEXT) OR s.classroom_id = c.room_number'))
      .select(
        's.*',
        'sub.name as subject_name',
        'sub.code as subject_code',
        'sub.color_hex as subject_color',
        't.first_name as teacher_first_name',
        't.last_name as teacher_last_name',
        db.raw("TRIM(CONCAT(t.first_name, ' ', t.last_name)) as teacher_name"),
        'c.name as classroom_name',
        'c.room_number as classroom_number'
      )
      .first()

    if (!schedule) {
      throw new NotFound(`Horario con id ${id} no encontrado`)
    }
    return schedule
  }

  async create(data, params) {
    if (!data.subject_id) throw new BadRequest('subject_id es requerido')
    if (!data.teacher_id) throw new BadRequest('teacher_id es requerido')
    if (!data.day_of_week) throw new BadRequest('day_of_week es requerido')
    if (!data.start_time) throw new BadRequest('start_time es requerido')
    if (!data.end_time) throw new BadRequest('end_time es requerido')

    const db = this.getModel(params)
    const grade = data.grade || '1° Primaria'
    const section = data.section || 'A'
    const day = data.day_of_week
    const startTime = data.start_time
    const teacherId = data.teacher_id
    const classroomId = data.classroom_id || 'AULA-101'

    // 1. Conflicto de Sección/Grado: La misma sección no puede tener dos clases al mismo tiempo
    const sectionConflict = await db('school.schedules')
      .where({
        day_of_week: day,
        start_time: startTime,
        grade: grade,
        section: section,
        is_deleted: false
      })
      .first()
      .catch(() => null)

    if (sectionConflict) {
      throw new BadRequest(`Conflicto de Horario: La sección ${grade} "${section}" ya tiene una clase asignada para el ${day} a las ${startTime}`)
    }

    // 2. Conflicto de Docente: El mismo docente no puede estar en dos secciones al mismo tiempo
    const teacherConflict = await db('school.schedules')
      .where({
        day_of_week: day,
        start_time: startTime,
        teacher_id: teacherId,
        is_deleted: false
      })
      .first()
      .catch(() => null)

    if (teacherConflict) {
      throw new BadRequest(`Conflicto de Docente: El docente seleccionado ya tiene asignada otra clase el ${day} a las ${startTime}`)
    }

    // 3. Conflicto de Aula: El mismo espacio físico no puede ser usado por dos clases al mismo tiempo
    if (classroomId && classroomId !== 'virtual' && classroomId !== 'n/a') {
      const roomConflict = await db('school.schedules')
        .where({
          day_of_week: day,
          start_time: startTime,
          classroom_id: classroomId,
          is_deleted: false
        })
        .first()
        .catch(() => null)

      if (roomConflict) {
        throw new BadRequest(`Conflicto de Aula: El espacio físico "${classroomId}" ya se encuentra ocupado el ${day} a las ${startTime}`)
      }
    }

    const payload = {
      uuid: crypto.randomUUID(),
      subject_id: data.subject_id,
      teacher_id: teacherId,
      classroom_id: classroomId,
      grade: grade,
      section: section,
      day_of_week: day,
      start_time: startTime,
      end_time: data.end_time,
      semester: data.semester || '1',
      academic_year: data.academic_year || '2026-2027',
      is_deleted: false,
      is_active: true,
      created_at: new Date()
    }

    const [inserted] = await db('school.schedules').insert(payload).returning('*')
    return inserted
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const existing = await db('school.schedules').where({ id, is_deleted: false }).first()
    if (!existing) {
      throw new NotFound(`Horario con id ${id} no encontrado`)
    }

    const patchData = { ...data, updated_at: new Date() }
    delete patchData.id
    delete patchData.uuid

    // Si se actualizan día, hora, docente o aula, comprobar que no colisionen
    if (patchData.day_of_week || patchData.start_time || patchData.teacher_id || patchData.classroom_id || patchData.grade || patchData.section) {
      const day = patchData.day_of_week || existing.day_of_week
      const startTime = patchData.start_time || existing.start_time
      const grade = patchData.grade || existing.grade
      const section = patchData.section || existing.section
      const teacherId = patchData.teacher_id !== undefined ? patchData.teacher_id : existing.teacher_id
      const classroomId = patchData.classroom_id !== undefined ? patchData.classroom_id : existing.classroom_id

      // 1. Conflicto de sección
      const sectionConflict = await db('school.schedules')
        .where({ day_of_week: day, start_time: startTime, grade, section, is_deleted: false })
        .andWhereNot('id', id)
        .first()
        .catch(() => null)

      if (sectionConflict) {
        throw new BadRequest(`Conflicto de Horario: La sección ${grade} "${section}" ya tiene una clase asignada el ${day} a las ${startTime}`)
      }

      // 2. Conflicto de docente
      if (teacherId) {
        const teacherConflict = await db('school.schedules')
          .where({ day_of_week: day, start_time: startTime, teacher_id: teacherId, is_deleted: false })
          .andWhereNot('id', id)
          .first()
          .catch(() => null)

        if (teacherConflict) {
          throw new BadRequest(`Conflicto de Docente: El docente seleccionado ya tiene clase asignada el ${day} a las ${startTime}`)
        }
      }

      // 3. Conflicto de aula
      if (classroomId && classroomId !== 'virtual' && classroomId !== 'n/a') {
        const roomConflict = await db('school.schedules')
          .where({ day_of_week: day, start_time: startTime, classroom_id: classroomId, is_deleted: false })
          .andWhereNot('id', id)
          .first()
          .catch(() => null)

        if (roomConflict) {
          throw new BadRequest(`Conflicto de Aula: El espacio físico "${classroomId}" ya está ocupado el ${day} a las ${startTime}`)
        }
      }
    }

    const [updated] = await db('school.schedules').where({ id }).update(patchData).returning('*')
    return updated
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const existing = await db('school.schedules').where({ id, is_deleted: false }).first()
    if (!existing) {
      throw new NotFound(`Horario con id ${id} no encontrado`)
    }
    await db('school.schedules').where({ id }).update({
      is_deleted: true,
      is_active: false,
      deleted_at: new Date(),
      updated_at: new Date()
    })
    return { ...existing, is_deleted: true }
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.schedules',
    paginate: {
      default: 250,
      max: 500
    }
  }

  app.use('schedules', new SchedulesService(options))

  const service = app.service('schedules')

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
