const { KnexService } = require('@feathersjs/knex')
const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const crypto = require('crypto')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { toGradeLetter, isPassing } = require('../lib/grading-scale')

class GradesService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const query = { ...params?.query }

    let knexQuery = db('school.exam_results as er')
      .join('school.exams as e', 'er.exam_id', 'e.id')
      .join('school.students as s', 'er.student_id', 's.id')
      .leftJoin('school.class_subjects as cs', 'e.class_subject_id', 'cs.id')
      .leftJoin('school.classes as cl', 'cs.class_id', 'cl.id')
      .leftJoin('school.subjects as sub', 'cs.subject_id', 'sub.id')
      .leftJoin('school.teachers as t', 'cs.teacher_id', 't.id')
      .leftJoin('school.terms as term', 'e.term_id', 'term.id')
      .where('er.is_deleted', false)
      .select(
        'er.id',
        'er.uuid',
        'er.exam_id',
        'er.student_id',
        'er.marks_obtained',
        'er.total_marks',
        'er.percentage',
        'er.grade_letter',
        'er.is_passed',
        'er.is_absent',
        'er.remarks',
        'er.graded_at',
        's.student_id as student_code',
        's.first_name as student_first_name',
        's.last_name as student_last_name',
        's.user_id as student_user_id',
        'cl.id as class_id',
        'cl.name as class_name',
        'cl.section as class_section',
        'sub.name as subject_name',
        'sub.code as subject_code',
        'sub.color_hex as subject_color',
        'e.title as exam_title',
        'e.exam_type',
        'e.exam_date',
        'e.passing_marks',
        'term.id as term_id',
        'term.name as term_name',
        'term.is_active as term_is_active',
        't.id as teacher_id',
        't.first_name as teacher_first_name',
        't.last_name as teacher_last_name'
      )

    // Aislamiento estricto por Rol (Contextual Row-Level Authorization)
    if (params?.provider && params?.user) {
      const user = params.user
      const role = user.role

      if (role === 'student') {
        // Estudiante: solo puede ver sus propias calificaciones
        const student = await db('school.students')
          .where({ user_id: user.id, is_deleted: false })
          .first()
        if (!student) {
          return { total: 0, limit: 100, skip: 0, data: [] }
        }
        knexQuery = knexQuery.where('er.student_id', student.id)
      } else if (role === 'parent') {
        // Representante: solo puede ver las calificaciones de sus representados vinculados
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
        knexQuery = knexQuery.whereIn('er.student_id', studentIds)
      } else if (role === 'teacher') {
        // Docente: solo puede consultar calificaciones de sus asignaturas asignadas
        const teacher = await db('school.teachers')
          .where(function () {
            this.where({ user_id: user.id }).orWhere({ email_personal: user.email })
          })
          .first()
        if (!teacher) {
          return { total: 0, limit: 100, skip: 0, data: [] }
        }
        knexQuery = knexQuery.where('cs.teacher_id', teacher.id)
      }
      // admin, control_estudio y coordinator tienen acceso institucional completo
    }

    if (query.class_id) {
      knexQuery = knexQuery.where('cs.class_id', query.class_id)
    }
    if (query.exam_id) {
      knexQuery = knexQuery.where('er.exam_id', query.exam_id)
    }
    if (query.term_id) {
      knexQuery = knexQuery.where('e.term_id', query.term_id)
    }
    if (query.exam_type) {
      knexQuery = knexQuery.where('e.exam_type', query.exam_type)
    }
    if (query.student_id) {
      knexQuery = knexQuery.where('er.student_id', query.student_id)
    }

    const data = await knexQuery.orderBy([
      { column: 'e.exam_date', order: 'desc' },
      { column: 's.last_name', order: 'asc' }
    ])

    return {
      total: data.length,
      limit: 100,
      skip: 0,
      data
    }
  }

  async get(id, params) {
    const db = this.getModel(params)
    const record = await db('school.exam_results as er')
      .join('school.exams as e', 'er.exam_id', 'e.id')
      .join('school.students as s', 'er.student_id', 's.id')
      .leftJoin('school.class_subjects as cs', 'e.class_subject_id', 'cs.id')
      .leftJoin('school.classes as cl', 'cs.class_id', 'cl.id')
      .leftJoin('school.subjects as sub', 'cs.subject_id', 'sub.id')
      .leftJoin('school.terms as term', 'e.term_id', 'term.id')
      .where({ 'er.id': id, 'er.is_deleted': false })
      .select(
        'er.*',
        's.first_name as student_first_name',
        's.last_name as student_last_name',
        's.user_id as student_user_id',
        'e.title as exam_title',
        'cs.teacher_id',
        'e.term_id',
        'term.name as term_name',
        'term.is_active as term_is_active'
      )
      .first()

    if (!record) {
      throw new NotFound(`Calificación no encontrada con id ${id}`)
    }

    // Aislamiento estricto por Rol en Get individual
    if (params?.provider && params?.user) {
      const user = params.user
      const role = user.role

      if (role === 'student') {
        const myStudent = await db('school.students').where({ user_id: user.id, is_deleted: false }).first()
        if (!myStudent || myStudent.id !== record.student_id) {
          throw new Forbidden('No tienes autorización para consultar calificaciones de otro estudiante.')
        }
      } else if (role === 'parent') {
        const parent = await db('school.parents')
          .where(function () {
            this.where({ user_id: user.id }).orWhere({ email_primary: user.email })
          })
          .first()
        if (!parent) {
          throw new Forbidden('Perfil de representante no localizado.')
        }
        const hasAccess = await db('school.student_parents')
          .where({ parent_id: parent.id, student_id: record.student_id, is_deleted: false })
          .first()
        if (!hasAccess) {
          throw new Forbidden('No tienes autorización para consultar calificaciones de este estudiante.')
        }
      } else if (role === 'teacher') {
        const teacher = await db('school.teachers')
          .where(function () {
            this.where({ user_id: user.id }).orWhere({ email_personal: user.email })
          })
          .first()
        if (!teacher || (record.teacher_id && record.teacher_id !== teacher.id)) {
          throw new Forbidden('No tienes autorización para consultar calificaciones de una materia que no impartes.')
        }
      }
    }

    return record
  }

  async create(data, params) {
    if (!data.exam_id) throw new BadRequest('exam_id es requerido')
    if (!data.student_id) throw new BadRequest('student_id es requerido')
    if (data.marks_obtained === undefined) throw new BadRequest('marks_obtained es requerido')

    const db = this.getModel(params)

    // Validar existencia de la evaluación y datos del curso/lapso
    const examInfo = await db('school.exams as e')
      .leftJoin('school.class_subjects as cs', 'e.class_subject_id', 'cs.id')
      .leftJoin('school.terms as term', 'e.term_id', 'term.id')
      .where({ 'e.id': data.exam_id, 'e.is_deleted': false })
      .select(
        'e.*',
        'cs.teacher_id',
        'cs.class_id',
        'term.is_active as term_is_active',
        'term.name as term_name'
      )
      .first()

    if (!examInfo) {
      throw new BadRequest(`La evaluación con id ${data.exam_id} no existe o fue eliminada`)
    }

    let gradedBy = 1

    if (params?.provider && params?.user) {
      const user = params.user
      const role = user.role

      if (['student', 'parent'].includes(role)) {
        throw new Forbidden('No tienes autorización para asentar calificaciones.')
      }

      if (role === 'teacher') {
        const teacher = await db('school.teachers')
          .where(function () {
            this.where({ user_id: user.id }).orWhere({ email_personal: user.email })
          })
          .first()

        if (!teacher) {
          throw new Forbidden('No se encontró el perfil docente asociado al usuario.')
        }

        // 1. Autorización contextual: El docente debe ser el titular de la materia
        if (examInfo.teacher_id && examInfo.teacher_id !== teacher.id) {
          throw new Forbidden('No tienes autorización para asentar calificaciones en una asignatura que no tienes asignada.')
        }

        // 2. Control de lapso: Solo se pueden cargar notas si el lapso está activo/abierto
        if (examInfo.term_is_active === false) {
          throw new Forbidden(`El lapso académico (${examInfo.term_name || 'Lapso'}) se encuentra cerrado. Las calificaciones deben ser procesadas por Control de Estudios.`)
        }

        gradedBy = teacher.id
      } else {
        gradedBy = user.id
      }
    }

    const marks = Number(data.marks_obtained)
    const total = Number(data.total_marks || 20)

    let gradeLetter = data.grade_letter
    if (!gradeLetter) {
      gradeLetter = toGradeLetter(marks, total)
    }

    const isPassed = data.is_passed !== undefined ? Boolean(data.is_passed) : isPassing(marks, total)

    let attemptNumber = data.attempt_number
    if (!attemptNumber) {
      const last = await db('school.exam_results')
        .where({ exam_id: data.exam_id, student_id: data.student_id })
        .max('attempt_number as max_attempt')
        .first()
      attemptNumber = (last?.max_attempt ? Number(last.max_attempt) : 0) + 1
    }

    const payload = {
      uuid: crypto.randomUUID(),
      exam_id: data.exam_id,
      student_id: data.student_id,
      marks_obtained: marks,
      total_marks: total,
      grade_letter: gradeLetter,
      is_passed: isPassed,
      attempt_number: attemptNumber,
      is_absent: Boolean(data.is_absent),
      remarks: data.remarks || null,
      graded_by: gradedBy,
      graded_at: new Date(),
      created_at: new Date(),
      is_deleted: false,
      version: 1
    }

    const [inserted] = await db('school.exam_results').insert(payload).returning('*')
    return inserted
  }

  async patch(id, data, params) {
    const db = this.getModel(params)

    // Obtener la calificación existente con su evaluación, materia y lapso
    const existing = await db('school.exam_results as er')
      .join('school.exams as e', 'er.exam_id', 'e.id')
      .leftJoin('school.class_subjects as cs', 'e.class_subject_id', 'cs.id')
      .leftJoin('school.terms as term', 'e.term_id', 'term.id')
      .where({ 'er.id': id, 'er.is_deleted': false })
      .select(
        'er.*',
        'cs.teacher_id',
        'term.is_active as term_is_active',
        'term.name as term_name'
      )
      .first()

    if (!existing) {
      throw new NotFound(`Calificación no encontrada con id ${id}`)
    }

    const patchData = { ...data, updated_at: new Date() }
    
    // Proteger columnas generadas y llaves primarias
    delete patchData.percentage
    delete patchData.id
    delete patchData.uuid

    if (params?.provider && params?.user) {
      const user = params.user
      const role = user.role

      if (['student', 'parent'].includes(role)) {
        throw new Forbidden('No tienes autorización para modificar calificaciones.')
      }

      if (role === 'teacher') {
        const teacher = await db('school.teachers')
          .where(function () {
            this.where({ user_id: user.id }).orWhere({ email_personal: user.email })
          })
          .first()

        if (!teacher) {
          throw new Forbidden('No se encontró el perfil docente asociado al usuario.')
        }

        // 1. Autorización contextual: El docente solo puede editar notas de sus asignaturas
        if (existing.teacher_id && existing.teacher_id !== teacher.id) {
          throw new Forbidden('No tienes autorización para modificar calificaciones de una asignatura que no tienes asignada.')
        }

        // 2. Control de lapso: Solo se pueden corregir notas si el lapso está abierto
        if (existing.term_is_active === false) {
          throw new Forbidden(`El lapso académico (${existing.term_name || 'Lapso'}) se encuentra cerrado. Las modificaciones extemporáneas deben ser procesadas por Control de Estudios.`)
        }

        // 3. Sanitizar: el profesor no puede transferir la nota a otro alumno o examen
        delete patchData.student_id
        delete patchData.exam_id
      }

      patchData.updated_by = user.id
    }

    if (patchData.marks_obtained !== undefined) {
      const marks = Number(patchData.marks_obtained)
      const total = Number(patchData.total_marks || existing.total_marks || 20)
      if (!patchData.grade_letter) {
        patchData.grade_letter = toGradeLetter(marks, total)
      }
      if (patchData.is_passed === undefined) {
        patchData.is_passed = isPassing(marks, total)
      }
    }

    const [updated] = await db('school.exam_results').where({ id }).update(patchData).returning('*')
    return updated
  }

  async remove(id, params) {
    const db = this.getModel(params)

    const existing = await db('school.exam_results as er')
      .join('school.exams as e', 'er.exam_id', 'e.id')
      .leftJoin('school.class_subjects as cs', 'e.class_subject_id', 'cs.id')
      .leftJoin('school.terms as term', 'e.term_id', 'term.id')
      .where({ 'er.id': id, 'er.is_deleted': false })
      .select(
        'er.*',
        'cs.teacher_id',
        'term.is_active as term_is_active',
        'term.name as term_name'
      )
      .first()

    if (!existing) {
      throw new NotFound(`Calificación no encontrada con id ${id}`)
    }

    let deletedBy = null

    if (params?.provider && params?.user) {
      const user = params.user
      const role = user.role

      if (['student', 'parent'].includes(role)) {
        throw new Forbidden('No tienes autorización para eliminar calificaciones.')
      }

      if (role === 'teacher') {
        const teacher = await db('school.teachers')
          .where(function () {
            this.where({ user_id: user.id }).orWhere({ email_personal: user.email })
          })
          .first()

        if (!teacher || (existing.teacher_id && existing.teacher_id !== teacher.id)) {
          throw new Forbidden('No tienes autorización para eliminar calificaciones de una asignatura que no tienes asignada.')
        }

        if (existing.term_is_active === false) {
          throw new Forbidden(`El lapso académico (${existing.term_name || 'Lapso'}) se encuentra cerrado. Las anulaciones de notas deben ser tramitadas por Control de Estudios.`)
        }
      }

      deletedBy = user.id
    }

    const [removed] = await db('school.exam_results')
      .where({ id })
      .update({
        is_deleted: true,
        deleted_at: new Date(),
        deleted_by: deletedBy
      })
      .returning('*')

    return removed
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.exam_results',
    paginate: {
      default: 50,
      max: 100
    }
  }

  app.use('grades', new GradesService(options))

  const service = app.service('grades')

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
