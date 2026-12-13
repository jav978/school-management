const { KnexService } = require('@feathersjs/knex')
const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { validateEvaluationPlan } = require('../lib/evaluation-weights')

class AcademicPlanningsService extends KnexService {
  async _getTeacherForUser(db, user) {
    if (!user || user.role !== 'teacher') return null
    const teacher = await db('school.teachers')
      .where(function () {
        this.where({ user_id: user.id }).orWhere({ email_personal: user.email })
      })
      .andWhere({ is_deleted: false })
      .first()
    return teacher || null
  }

  _validateEvaluationPlan(evaluationPlan, targetStatus) {
    const { valid, errors } = validateEvaluationPlan(evaluationPlan, {
      requireFull: targetStatus === 'aprobada'
    })
    if (!valid) {
      throw new BadRequest(errors[0])
    }
  }

  _sanitizePlanning(data, isCreate = false) {
    const clean = { ...data }
    delete clean.submission_date
    if (isCreate) {
      delete clean.id
      clean.institution_id = clean.institution_id || 1
      if (clean.is_deleted === undefined) clean.is_deleted = false
    }

    if (clean.teacher_id === '' || clean.teacher_id === undefined) {
      if (isCreate) clean.teacher_id = null
    } else {
      const parsed = parseInt(clean.teacher_id, 10)
      clean.teacher_id = isNaN(parsed) ? null : parsed
    }

    if (clean.subject_id === '' || clean.subject_id === undefined) {
      if (isCreate) clean.subject_id = null
    } else {
      const parsed = parseInt(clean.subject_id, 10)
      clean.subject_id = isNaN(parsed) ? null : parsed
    }

    // JSON fields
    const jsonFields = ['general_objectives', 'weekly_planning', 'evaluation_plan']
    for (const f of jsonFields) {
      if (clean[f] !== undefined && clean[f] !== null) {
        if (typeof clean[f] === 'string') {
          try {
            clean[f] = JSON.parse(clean[f])
          } catch (e) {
            clean[f] = []
          }
        }
        clean[f] = JSON.stringify(clean[f])
      }
    }
    return clean
  }

  async find(params) {
    const db = this.getModel(params)
    const query = { ...params?.query }
    if (query.is_deleted === undefined) {
      query.is_deleted = false
    }

    const user = params?.user
    const role = user?.role

    // Contextual Row-Level Authorization para Docentes
    if (params?.provider && user && role === 'teacher') {
      const teacher = await this._getTeacherForUser(db, user)
      if (!teacher) {
        return { total: 0, limit: query.$limit || 20, skip: query.$skip || 0, data: [] }
      }

      // Los docentes consultan sus propias planificaciones (borradores y aprobadas)
      // y planificaciones institucionales ya aprobadas o finalizadas.
      // Jamás tienen acceso a borradores privados de otros colegas.
      let knexQuery = db('school.academic_plannings')
        .where('is_deleted', false)
        .where(function () {
          this.where({ teacher_id: teacher.id })
            .orWhereIn('status', ['aprobada', 'finalizada'])
        })

      if (query.subject_id) knexQuery = knexQuery.where('subject_id', query.subject_id)
      if (query.period) knexQuery = knexQuery.where('period', query.period)
      if (query.status) knexQuery = knexQuery.where('status', query.status)
      if (query.grade) knexQuery = knexQuery.where('grade', query.grade)

      const data = await knexQuery.orderBy('created_at', 'desc')
      return {
        total: data.length,
        limit: query.$limit || data.length,
        skip: query.$skip || 0,
        data
      }
    }

    return super.find({ ...params, query })
  }

  async get(id, params) {
    const db = this.getModel(params)
    const record = await super.get(id, params)
    if (!record || record.is_deleted) {
      throw new NotFound('Planificación académica no encontrada.')
    }

    const user = params?.user
    const role = user?.role

    if (params?.provider && user && role === 'teacher') {
      const teacher = await this._getTeacherForUser(db, user)
      // Si está en borrador y no pertenece al docente solicitante, se bloquea el acceso
      if (record.status === 'borrador' && (!teacher || record.teacher_id !== teacher.id)) {
        throw new Forbidden('No tienes permiso para consultar el borrador de otro docente.')
      }
    }

    return record
  }

  async create(data, params) {
    const db = this.getModel(params)
    const user = params?.user
    const role = user?.role

    const clean = this._sanitizePlanning(data, true)

    if (params?.provider && user) {
      if (role === 'teacher') {
        const teacher = await this._getTeacherForUser(db, user)
        if (!teacher) {
          throw new Forbidden('Perfil docente no encontrado para este usuario.')
        }
        // Forzar autoría del docente autenticado
        clean.teacher_id = teacher.id
        // Los docentes inician planificaciones siempre en estado borrador
        clean.status = 'borrador'
      } else if (!['admin', 'control_estudio', 'coordinator'].includes(role)) {
        throw new Forbidden('No tienes permisos para crear planificaciones académicas.')
      }
    }

    this._validateEvaluationPlan(clean.evaluation_plan, clean.status)

    return super.create(clean, params)
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const user = params?.user
    const role = user?.role

    const existing = await db('school.academic_plannings').where({ id, is_deleted: false }).first()
    if (!existing) {
      throw new NotFound('Planificación académica no encontrada.')
    }

    const clean = this._sanitizePlanning(data, false)

    if (params?.provider && user) {
      if (role === 'teacher') {
        const teacher = await this._getTeacherForUser(db, user)
        if (!teacher || existing.teacher_id !== teacher.id) {
          throw new Forbidden('No tienes permiso para modificar la planificación de otro docente.')
        }
        // Evitar transferencia de autoría
        delete clean.teacher_id

        // Un docente no puede auto-aprobarse ni finalizar la planificación
        if (clean.status && ['aprobada', 'finalizada'].includes(clean.status)) {
          throw new Forbidden('La aprobación o finalización de planificaciones está reservada exclusivamente a Coordinación Pedagógica y Dirección.')
        }

        // Si una planificación aprobada es modificada por el docente, regresa a borrador para re-revisión
        if (existing.status === 'aprobada' && !clean.status) {
          clean.status = 'borrador'
        }
      } else if (!['admin', 'control_estudio', 'coordinator'].includes(role)) {
        throw new Forbidden('No tienes permisos para modificar planificaciones académicas.')
      }
    }

    const targetStatus = clean.status || existing.status
    const targetEvalPlan = clean.evaluation_plan !== undefined ? clean.evaluation_plan : existing.evaluation_plan
    this._validateEvaluationPlan(targetEvalPlan, targetStatus)

    clean.updated_at = new Date()
    return super.patch(id, clean, params)
  }

  async update(id, data, params) {
    return this.patch(id, data, params)
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const user = params?.user
    const role = user?.role

    const existing = await db('school.academic_plannings').where({ id, is_deleted: false }).first()
    if (!existing) {
      throw new NotFound('Planificación académica no encontrada.')
    }

    if (params?.provider && user) {
      if (role === 'teacher') {
        const teacher = await this._getTeacherForUser(db, user)
        if (!teacher || existing.teacher_id !== teacher.id) {
          throw new Forbidden('No puedes eliminar la planificación de otro docente.')
        }
        if (existing.status !== 'borrador') {
          throw new Forbidden('Los docentes solo pueden descartar planificaciones en estado borrador.')
        }
      } else if (!['admin', 'control_estudio', 'coordinator'].includes(role)) {
        throw new Forbidden('No tienes permisos para eliminar planificaciones académicas.')
      }
    }

    return super.patch(id, { is_deleted: true, updated_at: new Date() }, params)
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.academic_plannings',
    paginate: {
      default: 20,
      max: 100
    }
  }

  app.use('academic-plannings', new AcademicPlanningsService(options))

  const service = app.service('academic-plannings')

  service.hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      get: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      create: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      update: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      patch: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      remove: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')]
    }
  })
}
