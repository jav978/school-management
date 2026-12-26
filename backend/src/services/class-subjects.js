const { KnexService } = require('@feathersjs/knex')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { resolveTeacherId } = require('../lib/teacher-scope')

class ClassSubjectsService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const query = { ...params?.query }
    const user = params?.user

    let q = db('school.class_subjects as cs')
      .join('school.classes as cl', 'cl.id', 'cs.class_id')
      .join('school.grades as g', 'g.id', 'cl.grade_id')
      .join('school.subjects as sub', 'sub.id', 'cs.subject_id')
      .leftJoin('school.terms as term', 'term.id', 'cs.term_id')
      .leftJoin('school.teachers as t', 't.id', 'cs.teacher_id')
      .where('cs.is_deleted', false)
      .andWhere('cs.is_active', true)
      .select(
        'cs.id',
        'cs.class_id',
        'cs.subject_id',
        'cs.teacher_id',
        'cs.term_id',
        'cs.hours_week',
        'cl.name as class_name',
        'cl.section as class_section',
        'g.id as grade_id',
        'g.name as grade_name',
        'g.education_level',
        'g.grading_mode',
        'sub.name as subject_name',
        'sub.code as subject_code',
        'term.name as term_name',
        't.first_name as teacher_first_name',
        't.last_name as teacher_last_name'
      )

    if (user?.role === 'teacher') {
      const teacherId = await resolveTeacherId(db, user)
      q = q.where('cs.teacher_id', teacherId || -1)
    } else if (query.teacher_id) {
      q = q.where('cs.teacher_id', Number(query.teacher_id))
    }

    if (query.class_id) q = q.where('cs.class_id', Number(query.class_id))
    if (query.subject_id) q = q.where('cs.subject_id', Number(query.subject_id))
    if (query.term_id) q = q.where('cs.term_id', Number(query.term_id))
    if (query.education_level) q = q.where('g.education_level', query.education_level)
    if (query.grading_mode) q = q.where('g.grading_mode', query.grading_mode)

    const rows = await q.orderBy('g.education_level', 'asc').orderBy('cl.name', 'asc').orderBy('sub.name', 'asc')

    // Enrich with student counts per class
    const classIds = [...new Set(rows.map(r => r.class_id))]
    const stuCountMap = {}
    if (classIds.length > 0) {
      const counts = await db('school.students')
        .whereIn('current_class_id', classIds)
        .andWhere('is_deleted', false)
        .groupBy('current_class_id')
        .select('current_class_id')
        .count('id as total')
      for (const c of counts) {
        stuCountMap[c.current_class_id] = parseInt(c.total || '0', 10)
      }
    }

    const data = rows.map(r => ({
      ...r,
      teacher_name: [r.teacher_first_name, r.teacher_last_name].filter(Boolean).join(' ') || 'Sin docente',
      students_count: stuCountMap[r.class_id] || 0
    }))

    return { total: data.length, data }
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const [disabled] = await db('school.class_subjects')
      .where({ id: Number(id) })
      .update({
        is_deleted: true,
        is_active: false,
        deleted_at: db.fn.now(),
        deleted_by: params?.user?.id || null,
        updated_at: db.fn.now()
      })
      .returning('*')
    return disabled || { id: Number(id), is_deleted: true, status: 'disabled' }
  }
}

class GradeScalesService {
  constructor(app) {
    this.app = app
  }

  async find() {
    const db = this.app.get('knexClient')
    const [scales, gradeLevels] = await Promise.all([
      db('school.grade_scales')
        .where({ is_deleted: false })
        .orderBy('scale_type', 'asc')
        .orderBy('grade_point', 'desc')
        .select('id', 'scale_type', 'code', 'name', 'min_percent', 'max_percent', 'grade_letter', 'grade_point', 'description'),
      db('school.grades')
        .where({ is_deleted: false, is_active: true })
        .orderBy('education_level', 'asc')
        .orderBy('order_num', 'asc')
        .select('id', 'name', 'order_num', 'education_level', 'grading_mode', 'description')
    ])

    return {
      quantitative_20: scales.filter(s => s.scale_type === 'quantitative_20'),
      qualitative_cpi: scales.filter(s => s.scale_type === 'qualitative_cpi'),
      literal_mppe: scales.filter(s => s.scale_type === 'literal_mppe'),
      grade_levels: gradeLevels
    }
  }
}

module.exports = function (app) {
  app.use('class-subjects', new ClassSubjectsService({
    Model: app.get('knexClient'),
    name: 'school.class_subjects',
    paginate: { default: 50, max: 200 }
  }))

  app.service('class-subjects').hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'staff', 'teacher', 'student', 'parent')],
      get: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'staff', 'teacher', 'student', 'parent')],
      create: [restrictToRoles('admin', 'control_estudio', 'coordinator')],
      patch: [restrictToRoles('admin', 'control_estudio', 'coordinator')],
      remove: [restrictToRoles('admin', 'control_estudio')]
    }
  })

  app.use('grade-scales', new GradeScalesService(app))
  app.service('grade-scales').hooks({
    before: {
      all: [authenticateHook]
    }
  })
}
