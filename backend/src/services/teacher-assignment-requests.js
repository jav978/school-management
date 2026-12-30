const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')

class TeacherAssignmentRequestsService {
  constructor(db) {
    this.db = db
  }

  async _resolveTeacherForUser(user) {
    if (!user) return null
    let teacher = await this.db('school.teachers')
      .where({ user_id: user.id, is_deleted: false })
      .first()
    if (!teacher && user.email) {
      teacher = await this.db('school.teachers')
        .whereRaw('LOWER(email) = ?', [String(user.email).toLowerCase()])
        .andWhere('is_deleted', false)
        .first()
    }
    return teacher || null
  }

  async find(params) {
    const user = params?.user
    const statusFilter = params?.query?.status

    let q = this.db('school.teacher_assignment_requests as r')
      .leftJoin('school.users as u', 'u.id', 'r.user_id')
      .leftJoin('school.teachers as t', 't.id', 'r.teacher_id')
      .leftJoin('school.classes as c', 'c.id', 'r.class_id')
      .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
      .leftJoin('school.subjects as s', 's.id', 'r.subject_id')
      .leftJoin('school.users as rev', 'rev.id', 'r.reviewed_by')
      .where('r.is_deleted', false)
      .select(
        'r.*',
        'u.email as user_email',
        'u.username as user_username',
        't.first_name as teacher_first_name',
        't.last_name as teacher_last_name',
        'c.name as class_name',
        'c.section',
        'g.name as grade_name',
        's.name as subject_name',
        's.code as subject_code',
        'rev.username as reviewer_username',
        'rev.email as reviewer_email'
      )

    if (user?.role === 'teacher') {
      q = q.where('r.user_id', user.id)
    }

    if (statusFilter && ['pending', 'approved', 'rejected'].includes(statusFilter)) {
      q = q.where('r.status', statusFilter)
    }

    const data = await q.orderByRaw("CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END").orderBy('r.created_at', 'desc')
    return { total: data.length, data }
  }

  async create(data, params) {
    const user = params?.user
    if (!user) throw new Forbidden('Autenticación requerida.')

    const classId = Number(data?.class_id)
    const subjectId = Number(data?.subject_id)
    const notes = String(data?.notes || '').trim()

    if (!classId || !subjectId) {
      throw new BadRequest('Debe seleccionar un grado/sección y una materia.')
    }

    const teacher = await this._resolveTeacherForUser(user)

    // Prevent duplicate pending request for same user + class + subject
    const dup = await this.db('school.teacher_assignment_requests')
      .where({
        user_id: user.id,
        class_id: classId,
        subject_id: subjectId,
        status: 'pending',
        is_deleted: false
      })
      .first()
    if (dup) {
      throw new BadRequest('Ya tienes una solicitud pendiente para esta materia y sección.')
    }

    // Prevent requesting an already assigned course for this teacher
    if (teacher) {
      const existingCourse = await this.db('school.class_subjects')
        .where({ class_id: classId, subject_id: subjectId, teacher_id: teacher.id })
        .first()
      if (existingCourse) {
        throw new BadRequest('Esta materia y sección ya se encuentra asignada a tu carga académica.')
      }
    }

    const [created] = await this.db('school.teacher_assignment_requests')
      .insert({
        teacher_id: teacher?.id || null,
        user_id: user.id,
        class_id: classId,
        subject_id: subjectId,
        status: 'pending',
        notes: notes || null
      })
      .returning('*')

    return created
  }

  async approve(id, reviewNote, user) {
    const reqRow = await this.db('school.teacher_assignment_requests')
      .where({ id: Number(id), is_deleted: false })
      .first()
    if (!reqRow) throw new NotFound('Solicitud no encontrada.')
    if (reqRow.status !== 'pending') {
      throw new BadRequest('Solo se pueden aprobar solicitudes pendientes.')
    }

    let teacherId = reqRow.teacher_id
    if (!teacherId) {
      const teacher = await this.db('school.teachers')
        .where({ user_id: reqRow.user_id, is_deleted: false })
        .first()
      teacherId = teacher?.id || null
    }
    if (!teacherId) {
      throw new BadRequest('Este usuario aún no tiene un perfil docente vinculado en el módulo Docentes.')
    }

    // Upsert into school.class_subjects (grants exact course visibility!)
    const existingCs = await this.db('school.class_subjects')
      .where({ class_id: reqRow.class_id, subject_id: reqRow.subject_id })
      .first()

    if (existingCs) {
      await this.db('school.class_subjects')
        .where({ id: existingCs.id })
        .update({ teacher_id: teacherId })
    } else {
      await this.db('school.class_subjects').insert({
        class_id: reqRow.class_id,
        subject_id: reqRow.subject_id,
        teacher_id: teacherId
      })
    }

    const [updated] = await this.db('school.teacher_assignment_requests')
      .where({ id: Number(id) })
      .update({
        status: 'approved',
        reviewed_by: user?.id || null,
        reviewed_at: this.db.fn.now(),
        review_note: reviewNote ? String(reviewNote).trim() : null,
        updated_at: this.db.fn.now()
      })
      .returning('*')

    return updated
  }

  async reject(id, reviewNote, user) {
    const reqRow = await this.db('school.teacher_assignment_requests')
      .where({ id: Number(id), is_deleted: false })
      .first()
    if (!reqRow) throw new NotFound('Solicitud no encontrada.')
    if (reqRow.status !== 'pending') {
      throw new BadRequest('Solo se pueden rechazar solicitudes pendientes.')
    }

    const [updated] = await this.db('school.teacher_assignment_requests')
      .where({ id: Number(id) })
      .update({
        status: 'rejected',
        reviewed_by: user?.id || null,
        reviewed_at: this.db.fn.now(),
        review_note: reviewNote ? String(reviewNote).trim() : null,
        updated_at: this.db.fn.now()
      })
      .returning('*')

    return updated
  }
}

module.exports = function (app) {
  const db = app.get('knexClient')
  const service = new TeacherAssignmentRequestsService(db)
  app.use('teacher-assignment-requests', service)

  app.service('teacher-assignment-requests').hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      create: [restrictToRoles('teacher', 'admin', 'control_estudio', 'coordinator')]
    }
  })

  const resolveReviewer = async (req, res) => {
    const authHeader = req.headers.authorization || ''
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Autenticación requerida.' })
      return null
    }
    try {
      const payload = await app.service('authentication').verifyAccessToken(authHeader.slice(7))
      const user = await db('school.users').where({ id: payload.sub, is_deleted: false }).first()
      if (!user || !['admin', 'control_estudio', 'coordinator'].includes(user.role)) {
        res.status(403).json({ error: 'Solo Control de Estudios, Coordinación o Administración pueden aprobar o rechazar solicitudes.' })
        return null
      }
      return user
    } catch (_) {
      res.status(401).json({ error: 'Token inválido o expirado.' })
      return null
    }
  }

  app.post('/teacher-assignment-requests/:id/approve', async (req, res) => {
    try {
      const user = await resolveReviewer(req, res)
      if (!user) return
      const result = await service.approve(req.params.id, req.body?.review_note, user)
      return res.json(result)
    } catch (err) {
      const code = err?.code && Number(err.code) >= 400 && Number(err.code) < 600 ? Number(err.code) : 500
      return res.status(code).json({ error: err?.message || 'Error al aprobar la solicitud.' })
    }
  })

  app.post('/teacher-assignment-requests/:id/reject', async (req, res) => {
    try {
      const user = await resolveReviewer(req, res)
      if (!user) return
      const result = await service.reject(req.params.id, req.body?.review_note, user)
      return res.json(result)
    } catch (err) {
      const code = err?.code && Number(err.code) >= 400 && Number(err.code) < 600 ? Number(err.code) : 500
      return res.status(code).json({ error: err?.message || 'Error al rechazar la solicitud.' })
    }
  })
}
