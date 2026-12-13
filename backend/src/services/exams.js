const { KnexService } = require('@feathersjs/knex')
const crypto = require('crypto')
const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')

class ExamsService extends KnexService {
  async _getTeacherForUser(db, user) {
    if (!user || user.role !== 'teacher') return null
    return await db('school.teachers')
      .where(function () {
        this.where({ user_id: user.id }).orWhere({ email_personal: user.email })
      })
      .andWhere({ is_deleted: false })
      .first()
  }

  async find(params) {
    const db = this.getModel(params)
    const query = { ...params?.query }

    let knexQuery = db('school.exams as e')
      .leftJoin('school.class_subjects as cs', 'e.class_subject_id', 'cs.id')
      .leftJoin('school.classes as cl', 'cs.class_id', 'cl.id')
      .leftJoin('school.subjects as sub', 'cs.subject_id', 'sub.id')
      .leftJoin('school.teachers as t', 'cs.teacher_id', 't.id')
      .leftJoin('school.terms as term', 'e.term_id', 'term.id')
      .where('e.is_deleted', false)
      .select(
        'e.*',
        'cs.teacher_id as teacher_id',
        'cl.name as class_name',
        'cl.id as class_id',
        'sub.name as subject_name',
        'sub.code as subject_code',
        'sub.color_hex as subject_color',
        'term.name as term_name',
        'term.is_active as term_is_active',
        't.first_name as teacher_first_name',
        't.last_name as teacher_last_name'
      )

    // Aislamiento de Seguridad por Rol
    if (params?.provider && params?.user) {
      const user = params.user
      const role = user.role

      if (role === 'student') {
        // Estudiante: solo ve exámenes asignados al curso/sección en el que está matriculado
        const student = await db('school.students')
          .where({ user_id: user.id, is_deleted: false })
          .first()
        if (!student || !student.current_class_id) {
          return { total: 0, limit: 100, skip: 0, data: [] }
        }
        knexQuery = knexQuery.where('cs.class_id', student.current_class_id)
      } else if (role === 'parent') {
        // Representante: solo ve exámenes correspondientes a los cursos de sus representados
        const parent = await db('school.parents')
          .where(function () {
            this.where({ user_id: user.id }).orWhere({ email_primary: user.email })
          })
          .first()
        if (!parent) {
          return { total: 0, limit: 100, skip: 0, data: [] }
        }
        const linked = await db('school.student_parents')
          .where({ parent_id: parent.id, is_deleted: false })
          .select('student_id')
        const studentIds = linked.map(l => l.student_id)
        if (studentIds.length === 0) {
          return { total: 0, limit: 100, skip: 0, data: [] }
        }
        const students = await db('school.students')
          .whereIn('id', studentIds)
          .where({ is_deleted: false })
          .select('current_class_id')
        const classIds = students.map(s => s.current_class_id).filter(Boolean)
        if (classIds.length === 0) {
          return { total: 0, limit: 100, skip: 0, data: [] }
        }
        knexQuery = knexQuery.whereIn('cs.class_id', classIds)
      } else if (role === 'teacher') {
        // Docente: visualiza los exámenes de las materias asignadas a su titularidad
        const teacher = await this._getTeacherForUser(db, user)
        if (!teacher) {
          return { total: 0, limit: 100, skip: 0, data: [] }
        }
        knexQuery = knexQuery.where('cs.teacher_id', teacher.id)
      }
      // admin, control_estudio y coordinator conservan consulta institucional completa
    }

    if (query.class_id) {
      knexQuery = knexQuery.where('cs.class_id', query.class_id)
    }
    if (query.term_id) {
      knexQuery = knexQuery.where('e.term_id', query.term_id)
    }
    if (query.exam_type) {
      knexQuery = knexQuery.where('e.exam_type', query.exam_type)
    }

    const data = await knexQuery.orderBy('e.exam_date', 'desc')
    return {
      total: data.length,
      limit: query.$limit || 100,
      skip: query.$skip || 0,
      data
    }
  }

  async get(id, params) {
    const db = this.getModel(params)
    const exam = await db('school.exams as e')
      .leftJoin('school.class_subjects as cs', 'e.class_subject_id', 'cs.id')
      .leftJoin('school.classes as cl', 'cs.class_id', 'cl.id')
      .leftJoin('school.subjects as sub', 'cs.subject_id', 'sub.id')
      .leftJoin('school.teachers as t', 'cs.teacher_id', 't.id')
      .leftJoin('school.terms as term', 'e.term_id', 'term.id')
      .where({ 'e.id': id, 'e.is_deleted': false })
      .select(
        'e.*',
        'cs.teacher_id as teacher_id',
        'cl.name as class_name',
        'cl.id as class_id',
        'sub.name as subject_name',
        'sub.code as subject_code',
        'sub.color_hex as subject_color',
        'term.name as term_name',
        'term.is_active as term_is_active',
        't.first_name as teacher_first_name',
        't.last_name as teacher_last_name'
      )
      .first()

    if (!exam) {
      throw new NotFound('Examen no encontrado o eliminado.')
    }

    if (params?.provider && params?.user) {
      const user = params.user
      const role = user.role

      if (role === 'student') {
        const student = await db('school.students')
          .where({ user_id: user.id, is_deleted: false })
          .first()
        if (!student || student.current_class_id !== exam.class_id) {
          throw new Forbidden('No tienes autorización para consultar exámenes de otra sección.')
        }
      } else if (role === 'teacher') {
        const teacher = await this._getTeacherForUser(db, user)
        if (!teacher || (exam.teacher_id && exam.teacher_id !== teacher.id)) {
          throw new Forbidden('No tienes autorización para consultar exámenes de otra asignatura.')
        }
      }
    }

    return exam
  }

  async create(data, params) {
    const db = this.getModel(params)
    const user = params?.user
    const role = user?.role

    if (!data.title || !String(data.title).trim()) {
      throw new BadRequest('El título del examen es obligatorio.')
    }
    if (!data.class_subject_id) {
      throw new BadRequest('class_subject_id es obligatorio.')
    }
    if (!data.exam_date) {
      throw new BadRequest('La fecha del examen es obligatoria.')
    }

    const cs = await db('school.class_subjects as cs')
      .leftJoin('school.classes as cl', 'cs.class_id', 'cl.id')
      .leftJoin('school.subjects as sub', 'cs.subject_id', 'sub.id')
      .where({ 'cs.id': data.class_subject_id })
      .select('cs.*', 'cl.name as class_name', 'sub.name as subject_name')
      .first()

    if (!cs) {
      throw new BadRequest('La asignatura/sección especificada no existe.')
    }

    if (params?.provider && user) {
      if (['student', 'parent'].includes(role)) {
        throw new Forbidden('No tienes permisos para programar exámenes.')
      }

      if (role === 'teacher') {
        const teacher = await this._getTeacherForUser(db, user)
        if (!teacher) {
          throw new Forbidden('Perfil docente no encontrado para este usuario.')
        }

        // Validación de titularidad: el docente solo puede crear exámenes en sus materias asignadas
        if (cs.teacher_id && cs.teacher_id !== teacher.id) {
          throw new Forbidden('No tienes autorización para programar exámenes en una asignatura no asignada a tu perfil docente.')
        }
      }
    }

    // Validación de lapso escolar activo
    if (data.term_id) {
      const term = await db('school.terms').where({ id: data.term_id }).first()
      if (term && term.is_active === false) {
        throw new Forbidden(`El lapso académico (${term.name || 'Lapso'}) se encuentra cerrado. No se pueden programar evaluaciones.`)
      }
    }

    const payload = {
      ...data,
      total_marks: Number(data.total_marks) || 20,
      uuid: crypto.randomUUID(),
      created_at: new Date(),
      is_deleted: false,
      version: 1
    }
    const [inserted] = await db('school.exams').insert(payload).returning('*')
    return inserted
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const user = params?.user
    const role = user?.role

    const existing = await db('school.exams as e')
      .leftJoin('school.class_subjects as cs', 'e.class_subject_id', 'cs.id')
      .leftJoin('school.terms as term', 'e.term_id', 'term.id')
      .where({ 'e.id': id, 'e.is_deleted': false })
      .select(
        'e.*',
        'cs.teacher_id',
        'term.is_active as term_is_active',
        'term.name as term_name'
      )
      .first()

    if (!existing) {
      throw new NotFound('Examen no encontrado o eliminado.')
    }

    if (params?.provider && user) {
      if (['student', 'parent'].includes(role)) {
        throw new Forbidden('No tienes permisos para modificar exámenes.')
      }

      if (role === 'teacher') {
        const teacher = await this._getTeacherForUser(db, user)
        if (!teacher || (existing.teacher_id && existing.teacher_id !== teacher.id)) {
          throw new Forbidden('No tienes autorización para modificar un examen de otro docente.')
        }

        if (existing.term_is_active === false) {
          throw new Forbidden(`El lapso escolar (${existing.term_name || 'Lapso'}) se encuentra cerrado.`)
        }

        if (data.class_subject_id && data.class_subject_id !== existing.class_subject_id) {
          const targetCs = await db('school.class_subjects').where({ id: data.class_subject_id }).first()
          if (!targetCs || (targetCs.teacher_id && targetCs.teacher_id !== teacher.id)) {
            throw new Forbidden('No puedes reasignar el examen a una materia no impartida por ti.')
          }
        }
      }
    }

    const patchData = { ...data, updated_at: new Date() }
    delete patchData.id
    delete patchData.uuid

    const [updated] = await db('school.exams').where({ id }).update(patchData).returning('*')
    return updated
  }

  async update(id, data, params) {
    return this.patch(id, data, params)
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const user = params?.user
    const role = user?.role

    const existing = await db('school.exams as e')
      .leftJoin('school.class_subjects as cs', 'e.class_subject_id', 'cs.id')
      .leftJoin('school.terms as term', 'e.term_id', 'term.id')
      .where({ 'e.id': id, 'e.is_deleted': false })
      .select('e.*', 'cs.teacher_id', 'term.is_active as term_is_active')
      .first()

    if (!existing) {
      throw new NotFound('Examen no encontrado o ya eliminado.')
    }

    if (params?.provider && user) {
      if (['student', 'parent'].includes(role)) {
        throw new Forbidden('No tienes permisos para eliminar exámenes.')
      }

      if (role === 'teacher') {
        const teacher = await this._getTeacherForUser(db, user)
        if (!teacher || (existing.teacher_id && existing.teacher_id !== teacher.id)) {
          throw new Forbidden('No tienes autorización para eliminar un examen de otro docente.')
        }

        if (existing.term_is_active === false) {
          throw new Forbidden('No puedes eliminar evaluaciones de un lapso escolar cerrado.')
        }
      }
    }

    const [removed] = await db('school.exams')
      .where({ id })
      .update({ is_deleted: true, deleted_at: new Date() })
      .returning('*')
    return removed
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.exams',
    paginate: {
      default: 50,
      max: 100
    }
  }

  app.use('exams', new ExamsService(options))

  const service = app.service('exams')

  service.hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent')],
      get: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent')],
      create: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      update: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      patch: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      remove: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')]
    }
  })
}
