const { KnexService } = require('@feathersjs/knex')
const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')

class ExamQuestionsService extends KnexService {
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

    let knexQuery = db('school.exam_questions as eq')
      .where('eq.is_deleted', false)

    if (query.exam_id) {
      knexQuery = knexQuery.where('eq.exam_id', query.exam_id)
    }

    const data = await knexQuery.orderBy('eq.order_num', 'asc')

    // Protección Anti-Fuga de Respuestas: Estudiantes y Representantes NO deben ver respuestas correctas
    if (params?.provider && params?.user) {
      const role = params.user.role
      if (['student', 'parent'].includes(role)) {
        for (const q of data) {
          delete q.correct_answer
          delete q.explanation
        }
      }
    }

    return {
      total: data.length,
      limit: query.$limit || 50,
      skip: query.$skip || 0,
      data
    }
  }

  async get(id, params) {
    const db = this.getModel(params)
    const question = await db('school.exam_questions')
      .where({ id, is_deleted: false })
      .first()

    if (!question) {
      throw new NotFound('Pregunta de examen no encontrada o eliminada.')
    }

    if (params?.provider && params?.user) {
      const role = params.user.role
      if (['student', 'parent'].includes(role)) {
        delete question.correct_answer
        delete question.explanation
      }
    }

    return question
  }

  async create(data, params) {
    const db = this.getModel(params)
    const user = params?.user
    const role = user?.role

    if (!data.exam_id) {
      throw new BadRequest('exam_id es obligatorio para registrar una pregunta.')
    }

    const exam = await db('school.exams as e')
      .leftJoin('school.class_subjects as cs', 'e.class_subject_id', 'cs.id')
      .where({ 'e.id': data.exam_id, 'e.is_deleted': false })
      .select('e.*', 'cs.teacher_id')
      .first()

    if (!exam) {
      throw new NotFound('El examen asociado no existe o fue eliminado.')
    }

    if (params?.provider && user) {
      if (['student', 'parent'].includes(role)) {
        throw new Forbidden('No tienes permisos para agregar preguntas a exámenes.')
      }

      if (role === 'teacher') {
        const teacher = await this._getTeacherForUser(db, user)
        if (!teacher || (exam.teacher_id && exam.teacher_id !== teacher.id)) {
          throw new Forbidden('No tienes autorización para agregar preguntas a un examen de otro docente.')
        }
      }
    }

    const payload = {
      ...data,
      marks: Number(data.marks) || 5,
      is_deleted: false,
      created_at: new Date(),
      version: 1
    }
    const [inserted] = await db('school.exam_questions').insert(payload).returning('*')
    return inserted
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const user = params?.user
    const role = user?.role

    const existing = await db('school.exam_questions as eq')
      .leftJoin('school.exams as e', 'eq.exam_id', 'e.id')
      .leftJoin('school.class_subjects as cs', 'e.class_subject_id', 'cs.id')
      .where({ 'eq.id': id, 'eq.is_deleted': false })
      .select('eq.*', 'cs.teacher_id')
      .first()

    if (!existing) {
      throw new NotFound('Pregunta no encontrada o eliminada.')
    }

    if (params?.provider && user) {
      if (['student', 'parent'].includes(role)) {
        throw new Forbidden('No tienes permisos para modificar preguntas.')
      }

      if (role === 'teacher') {
        const teacher = await this._getTeacherForUser(db, user)
        if (!teacher || (existing.teacher_id && existing.teacher_id !== teacher.id)) {
          throw new Forbidden('No tienes autorización para modificar preguntas de un examen de otro docente.')
        }
      }
    }

    const patchData = { ...data, updated_at: new Date() }
    delete patchData.id
    delete patchData.uuid

    const [updated] = await db('school.exam_questions').where({ id }).update(patchData).returning('*')
    return updated
  }

  async update(id, data, params) {
    return this.patch(id, data, params)
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const user = params?.user
    const role = user?.role

    const existing = await db('school.exam_questions as eq')
      .leftJoin('school.exams as e', 'eq.exam_id', 'e.id')
      .leftJoin('school.class_subjects as cs', 'e.class_subject_id', 'cs.id')
      .where({ 'eq.id': id, 'eq.is_deleted': false })
      .select('eq.*', 'cs.teacher_id')
      .first()

    if (!existing) {
      throw new NotFound('Pregunta no encontrada o ya eliminada.')
    }

    if (params?.provider && user) {
      if (['student', 'parent'].includes(role)) {
        throw new Forbidden('No tienes permisos para eliminar preguntas.')
      }

      if (role === 'teacher') {
        const teacher = await this._getTeacherForUser(db, user)
        if (!teacher || (existing.teacher_id && existing.teacher_id !== teacher.id)) {
          throw new Forbidden('No tienes autorización para eliminar preguntas de un examen de otro docente.')
        }
      }
    }

    const [removed] = await db('school.exam_questions')
      .where({ id })
      .update({ is_deleted: true, deleted_at: new Date() })
      .returning('*')
    return removed
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.exam_questions',
    paginate: {
      default: 20,
      max: 100
    }
  }

  app.use('exam-questions', new ExamQuestionsService(options))

  const service = app.service('exam-questions')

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
