const { KnexService } = require('@feathersjs/knex')
const { authenticateHook, restrictToAdmin, restrictToRoles } = require('../hooks/auth')
const { resolveTeacherId } = require('../lib/teacher-scope')

class AcademicPlanningsService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const query = { ...params?.query }
    const user = params?.user

    let q = db('school.academic_plannings as ap')
      .leftJoin('school.subjects as sub', 'sub.id', 'ap.subject_id')
      .leftJoin('school.teachers as t', 't.id', 'ap.teacher_id')
      .leftJoin('school.class_subjects as cs', 'cs.id', 'ap.class_subject_id')
      .leftJoin('school.classes as cl', 'cl.id', 'cs.class_id')
      .leftJoin('school.grades as g', 'g.id', 'cl.grade_id')
      .where('ap.is_deleted', false)
      .select(
        'ap.*',
        'sub.name as subject_name',
        'sub.code as subject_code',
        'cl.name as class_name',
        'g.education_level as resolved_education_level',
        'g.grading_mode as resolved_grading_mode',
        't.first_name as teacher_first_name',
        't.last_name as teacher_last_name'
      )

    if (user?.role === 'teacher') {
      const teacherId = await resolveTeacherId(db, user)
      q = q.where('ap.teacher_id', teacherId || -1)
    } else if (query.teacher_id) {
      q = q.where('ap.teacher_id', Number(query.teacher_id))
    }

    if (query.subject_id) q = q.where('ap.subject_id', Number(query.subject_id))
    if (query.period) q = q.where('ap.period', query.period)
    if (query.status) q = q.where('ap.status', query.status)

    const rows = await q.orderBy('ap.updated_at', 'desc').limit(100)
    const data = rows.map(r => ({
      ...r,
      education_level: r.resolved_education_level || r.education_level || 'media_general',
      grading_mode: r.resolved_grading_mode || r.grading_mode || 'quantitative',
      teacher_name: [r.teacher_first_name, r.teacher_last_name].filter(Boolean).join(' ')
    }))

    return { total: data.length, limit: 100, skip: 0, data }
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

    if (clean.class_subject_id === '' || clean.class_subject_id === undefined) {
      if (isCreate) clean.class_subject_id = null
    } else if (clean.class_subject_id !== null) {
      const parsed = parseInt(clean.class_subject_id, 10)
      clean.class_subject_id = isNaN(parsed) ? null : parsed
    }

    if (clean.grading_mode && !['quantitative', 'qualitative'].includes(clean.grading_mode)) {
      clean.grading_mode = 'quantitative'
    }
    if (clean.education_level && !['inicial', 'primaria', 'media_general'].includes(clean.education_level)) {
      clean.education_level = 'media_general'
    }

    // Remove joined virtual fields before Knex insert/update
    delete clean.subject_name
    delete clean.subject_code
    delete clean.class_name
    delete clean.resolved_education_level
    delete clean.resolved_grading_mode
    delete clean.teacher_first_name
    delete clean.teacher_last_name
    delete clean.teacher_name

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

  async create(data, params) {
    const db = this.getModel(params)
    const sanitized = this._sanitizePlanning(data, true)
    if (params?.user?.role === 'teacher') {
      const resolvedId = await resolveTeacherId(db, params.user)
      if (resolvedId) sanitized.teacher_id = resolvedId
    }
    if (sanitized.class_subject_id) {
      const cs = await db('school.class_subjects as cs')
        .join('school.classes as cl', 'cl.id', 'cs.class_id')
        .join('school.grades as g', 'g.id', 'cl.grade_id')
        .where('cs.id', sanitized.class_subject_id)
        .select('cs.subject_id', 'cs.teacher_id', 'cl.section', 'g.name as grade_name', 'g.education_level', 'g.grading_mode')
        .first()
      if (cs) {
        sanitized.subject_id = sanitized.subject_id || cs.subject_id
        sanitized.teacher_id = sanitized.teacher_id || cs.teacher_id
        sanitized.grade = sanitized.grade || cs.grade_name
        sanitized.section = sanitized.section || cs.section
        sanitized.education_level = cs.education_level
        sanitized.grading_mode = cs.grading_mode
      }
    }
    return super.create(sanitized, params)
  }

  async patch(id, data, params) {
    const sanitized = this._sanitizePlanning(data, false)
    sanitized.updated_at = new Date()
    return super.patch(id, sanitized, params)
  }

  async remove(id, params) {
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
      remove: [restrictToRoles('admin', 'control_estudio')]
    }
  })
}
