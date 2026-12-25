const { KnexService } = require('@feathersjs/knex')
const { NotFound } = require('@feathersjs/errors')
const { z } = require('zod')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { validateZod } = require('../hooks/validation')
const { capturePreviousState, recordAuditLog } = require('../hooks/audit')
const {
  resolveTeacherId,
  normalizeQualitativeCode,
  qualitativeCodeToPoints,
  suggestMppeLiteralFromQualitative
} = require('../lib/teacher-scope')

const assignmentSchema = z.object({
  class_subject_id: z.coerce.number().int().positive().optional().nullable(),
  term_id: z.coerce.number().int().positive().optional().nullable(),
  title: z.string().trim().min(3, 'El título de la tarea es obligatorio').max(200),
  description: z.string().trim().max(4000).optional().nullable(),
  assignment_type: z.enum(['homework', 'project', 'lab', 'research', 'presentation']).default('homework'),
  assigned_date: z.string().trim().optional(),
  due_date: z.string().trim().min(4, 'La fecha de entrega es obligatoria'),
  total_marks: z.coerce.number().min(1).max(100).default(20),
  weight_percent: z.coerce.number().min(0).max(100).default(10),
  allow_late: z.boolean().default(true),
  is_published: z.boolean().default(true)
})

const submissionSchema = z.object({
  assignment_id: z.coerce.number().int().positive().optional(),
  student_id: z.coerce.number().int().positive().optional(),
  text_content: z.string().trim().max(5000).optional().nullable(),
  file_urls: z.array(z.string()).optional().default([]),
  marks_obtained: z.coerce.number().min(0).max(100).optional().nullable(),
  grading_mode: z.enum(['quantitative', 'qualitative']).optional(),
  qualitative_code: z.enum(['C', 'P', 'I']).optional().nullable(),
  mppe_literal: z.enum(['A', 'B', 'C', 'D', 'E']).optional().nullable(),
  pedagogical_observation: z.string().trim().max(2000).optional().nullable(),
  feedback: z.string().trim().max(2000).optional().nullable(),
  status: z.enum(['pending', 'submitted', 'late', 'graded', 'resubmit']).optional()
})

class AssignmentsService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const query = { ...params?.query }
    const limit = Math.min(Math.max(parseInt(query.$limit || '30', 10) || 30, 1), 100)
    const skip = Math.max(parseInt(query.$skip || '0', 10) || 0, 0)

    let q = db('school.assignments as a')
      .leftJoin('school.class_subjects as cs', 'cs.id', 'a.class_subject_id')
      .leftJoin('school.subjects as s', 's.id', 'cs.subject_id')
      .leftJoin('school.classes as c', 'c.id', 'cs.class_id')
      .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
      .leftJoin('school.teachers as t', 't.id', 'cs.teacher_id')
      .where('a.is_deleted', false)
      .select(
        'a.*',
        's.name as subject_name',
        's.code as subject_code',
        'c.id as class_id',
        'c.name as class_name',
        'g.name as grade_name',
        'g.education_level',
        'g.grading_mode',
        't.first_name as teacher_first_name',
        't.last_name as teacher_last_name'
      )

    if (params?.user?.role === 'teacher') {
      const teacherId = await resolveTeacherId(db, params.user)
      q = q.where('cs.teacher_id', teacherId || -1)
    } else if (query.teacher_id) {
      q = q.where('cs.teacher_id', query.teacher_id)
    }

    if (query.term_id) q = q.where('a.term_id', query.term_id)
    if (query.class_subject_id) q = q.where('a.class_subject_id', query.class_subject_id)
    if (query.assignment_type) q = q.where('a.assignment_type', query.assignment_type)
    if (params?.user && ['student', 'parent'].includes(params.user.role)) {
      q = q.where('a.is_published', true)
    }

    const totalRow = await q.clone().clearSelect().count('a.id as cnt').first()
    const total = parseInt(totalRow?.cnt || '0', 10)
    const rows = await q.orderBy('a.due_date', 'asc').limit(limit).offset(skip)

    // Attach submission counts
    const ids = rows.map(r => r.id)
    const countMap = {}
    if (ids.length > 0) {
      const counts = await db('school.assignment_submissions')
        .whereIn('assignment_id', ids)
        .where({ is_deleted: false })
        .groupBy('assignment_id')
        .select('assignment_id')
        .count('id as total')
        .select(db.raw("COUNT(*) FILTER (WHERE status = 'graded') as graded"))
      for (const c of counts) {
        countMap[c.assignment_id] = {
          submitted: parseInt(c.total || '0', 10),
          graded: parseInt(c.graded || '0', 10)
        }
      }
    }

    return {
      total,
      limit,
      skip,
      data: rows.map(r => ({
        ...r,
        submissions_count: countMap[r.id]?.submitted || 0,
        graded_count: countMap[r.id]?.graded || 0
      }))
    }
  }

  async create(data, params) {
    const db = this.getModel(params)
    // Ensure valid class_subject_id and teacher_id fallback if omitted
    let csId = data.class_subject_id
    if (!csId) {
      const firstCs = await db('school.class_subjects').where({ is_deleted: false }).first()
      csId = firstCs?.id || null
    }
    let termId = data.term_id
    if (!termId) {
      const curTerm = await db('school.terms').where({ is_deleted: false, is_current: true }).first()
        || await db('school.terms').where({ is_deleted: false }).first()
      termId = curTerm?.id || null
    }
    const [created] = await db('school.assignments')
      .insert({
        ...data,
        class_subject_id: csId,
        term_id: termId,
        assigned_date: data.assigned_date || new Date().toISOString().slice(0, 10),
        created_by: params?.user?.id || null
      })
      .returning('*')
    return created
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const [removed] = await db('school.assignments')
      .where({ id })
      .update({ is_deleted: true, deleted_at: db.fn.now(), deleted_by: params?.user?.id || null })
      .returning('*')
    if (!removed) throw new NotFound('Tarea no encontrada')
    return removed
  }
}

class AssignmentSubmissionsService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const query = { ...params?.query }
    let q = db('school.assignment_submissions as sub')
      .leftJoin('school.students as s', 's.id', 'sub.student_id')
      .where('sub.is_deleted', false)
      .select('sub.*', 's.first_name as student_first_name', 's.last_name as student_last_name', 's.student_id as student_code')
    if (query.assignment_id) q = q.where('sub.assignment_id', query.assignment_id)
    if (query.student_id) q = q.where('sub.student_id', query.student_id)
    const data = await q.orderBy('sub.submitted_at', 'desc')
    return { total: data.length, data }
  }

  async create(data, params) {
    const db = this.getModel(params)
    const [created] = await db('school.assignment_submissions')
      .insert({
        assignment_id: data.assignment_id,
        student_id: data.student_id,
        text_content: data.text_content || null,
        file_urls: JSON.stringify(data.file_urls || []),
        status: data.status || 'submitted',
        submitted_at: db.fn.now(),
        created_by: params?.user?.id || null
      })
      .onConflict(['assignment_id', 'student_id'])
      .merge({
        text_content: data.text_content || null,
        file_urls: JSON.stringify(data.file_urls || []),
        status: data.status || 'submitted',
        submitted_at: db.fn.now(),
        updated_at: db.fn.now()
      })
      .returning('*')
    return created
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const update = { ...data, updated_at: db.fn.now(), updated_by: params?.user?.id || null }
    delete update.text_content
    if (data.qualitative_code) {
      const qCode = normalizeQualitativeCode(data.qualitative_code)
      if (qCode) {
        update.grading_mode = 'qualitative'
        update.qualitative_code = qCode
        update.mppe_literal = data.mppe_literal || suggestMppeLiteralFromQualitative(qCode)
        update.marks_obtained = data.marks_obtained ?? qualitativeCodeToPoints(qCode)
        update.grade_letter = update.mppe_literal
        update.status = 'graded'
        update.graded_at = db.fn.now()
        update.graded_by = params?.user?.id || null
      }
    } else if (data.marks_obtained !== undefined && data.marks_obtained !== null) {
      update.grading_mode = data.grading_mode || 'quantitative'
      update.status = 'graded'
      update.graded_at = db.fn.now()
      update.graded_by = params?.user?.id || null
    }
    const [updated] = await db('school.assignment_submissions').where({ id }).update(update).returning('*')
    if (!updated) throw new NotFound('Entrega no encontrada')
    return updated
  }
}

module.exports = function (app) {
  const knex = app.get('knexClient')

  app.use('assignments', new AssignmentsService({
    Model: knex,
    name: 'school.assignments',
    paginate: { default: 30, max: 100 }
  }))

  app.service('assignments').hooks({
    before: {
      all: [authenticateHook],
      create: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher'), validateZod(assignmentSchema)],
      patch: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher'), validateZod(assignmentSchema), capturePreviousState('assignments')],
      remove: [restrictToRoles('admin', 'coordinator', 'teacher'), capturePreviousState('assignments')]
    },
    after: {
      create: [recordAuditLog('assignments')],
      patch: [recordAuditLog('assignments')],
      remove: [recordAuditLog('assignments')]
    }
  })

  app.use('assignment-submissions', new AssignmentSubmissionsService({
    Model: knex,
    name: 'school.assignment_submissions',
    paginate: { default: 50, max: 100 }
  }))

  app.service('assignment-submissions').hooks({
    before: {
      all: [authenticateHook],
      create: [validateZod(submissionSchema)],
      patch: [restrictToRoles('admin', 'coordinator', 'teacher'), validateZod(submissionSchema)]
    }
  })
}
