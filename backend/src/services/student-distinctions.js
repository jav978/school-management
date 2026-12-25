const { BadRequest, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { getTeacherClassSubjects } = require('../lib/teacher-scope')

class StudentDistinctionsService {
  constructor(db) {
    this.db = db
  }

  async find(params) {
    const query = params?.query || {}
    const user = params?.user

    let q = this.db('school.student_distinctions as sd')
      .leftJoin('school.students as st', 'st.id', 'sd.student_id')
      .leftJoin('school.classes as c', 'c.id', 'sd.class_id')
      .leftJoin('school.class_subjects as cs', 'cs.id', 'sd.class_subject_id')
      .leftJoin('school.subjects as sub', 'sub.id', 'cs.subject_id')
      .leftJoin('school.users as u', 'u.id', 'sd.awarded_by')
      .leftJoin('school.teachers as t', 't.user_id', 'sd.awarded_by')
      .where('sd.is_deleted', false)
      .select(
        'sd.*',
        'st.first_name as student_first_name',
        'st.last_name as student_last_name',
        'st.national_id as student_dni',
        'st.student_id as student_code',
        'c.name as class_name',
        'sub.name as subject_name',
        't.first_name as awarded_by_first_name',
        't.last_name as awarded_by_last_name',
        'u.username as awarded_by_username',
        'u.email as awarded_by_email'
      )

    if (user?.role === 'teacher') {
      const assigned = await getTeacherClassSubjects(this.db, user)
      const classIds = [...new Set(assigned.map(a => a.class_id).filter(Boolean))]
      q = q.where(function () {
        this.where('sd.awarded_by', user.id)
        if (classIds.length > 0) this.orWhereIn('sd.class_id', classIds)
      })
    } else if (user?.role === 'student') {
      const st = await this.db('school.students').where({ user_id: user.id }).first()
      q = q.where('sd.student_id', st ? st.id : -1)
    } else if (user?.role === 'parent') {
      const parent = await this.db('school.parents').where({ user_id: user.id }).first()
      const links = parent ? await this.db('school.student_parents').where({ parent_id: parent.id }).select('student_id') : []
      const ids = links.map(l => l.student_id)
      q = q.whereIn('sd.student_id', ids.length ? ids : [-1])
    }

    if (query.moment) q = q.where('sd.moment', Number(query.moment))
    if (query.category) q = q.where('sd.category', query.category)
    if (query.class_id) q = q.where('sd.class_id', Number(query.class_id))
    if (query.student_id) q = q.where('sd.student_id', Number(query.student_id))

    const data = await q.orderBy('sd.awarded_at', 'desc').orderBy('sd.id', 'desc')
    return { total: data.length, data }
  }

  async create(data, params) {
    const studentId = Number(data.student_id)
    if (!studentId) throw new BadRequest('Debe seleccionar un estudiante.')
    if (!String(data.title || '').trim()) throw new BadRequest('El título de la distinción es obligatorio.')

    const student = await this.db('school.students').where({ id: studentId, is_deleted: false }).first()
    if (!student) throw new NotFound('Estudiante no encontrado')

    const currentYear = await this.db('school.academic_years')
      .orderBy('is_current', 'desc')
      .orderBy('id', 'asc')
      .first()

    const [created] = await this.db('school.student_distinctions')
      .insert({
        student_id: studentId,
        class_id: data.class_id ? Number(data.class_id) : (student.current_class_id || null),
        class_subject_id: data.class_subject_id ? Number(data.class_subject_id) : null,
        academic_year_id: currentYear?.id || null,
        moment: [1, 2, 3].includes(Number(data.moment)) ? Number(data.moment) : 1,
        category: String(data.category || 'excelencia_academica'),
        title: String(data.title).trim(),
        reason: String(data.reason || '').trim() || null,
        awarded_by: params?.user?.id || null
      })
      .returning('*')

    return created
  }

  async patch(id, data) {
    const existing = await this.db('school.student_distinctions').where({ id: Number(id), is_deleted: false }).first()
    if (!existing) throw new NotFound('Distinción no encontrada')
    const payload = {}
    if (data.title !== undefined) payload.title = String(data.title).trim()
    if (data.category !== undefined) payload.category = String(data.category)
    if (data.moment !== undefined && [1, 2, 3].includes(Number(data.moment))) payload.moment = Number(data.moment)
    if (data.reason !== undefined) payload.reason = String(data.reason || '').trim() || null
    const [updated] = await this.db('school.student_distinctions').where({ id: Number(id) }).update(payload).returning('*')
    return updated
  }

  async remove(id) {
    const [removed] = await this.db('school.student_distinctions')
      .where({ id: Number(id) })
      .update({ is_deleted: true })
      .returning('*')
    if (!removed) throw new NotFound('Distinción no encontrada')
    return removed
  }
}

module.exports = function (app) {
  app.use('student-distinctions', new StudentDistinctionsService(app.get('knexClient')))

  app.service('student-distinctions').hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher', 'parent', 'student')],
      create: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')],
      patch: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')],
      remove: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')]
    }
  })
}
