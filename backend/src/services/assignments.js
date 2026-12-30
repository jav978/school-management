const { KnexService } = require('@feathersjs/knex')
const { Forbidden, NotFound, BadRequest } = require('@feathersjs/errors')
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
  instructions: z.string().trim().max(4000).optional().nullable(),
  assignment_type: z.enum(['homework', 'project', 'lab', 'research', 'presentation']).default('homework'),
  assigned_date: z.string().trim().optional(),
  due_date: z.string().trim().min(4, 'La fecha de entrega es obligatoria'),
  total_marks: z.coerce.number().min(1).max(100).default(20),
  weight_percent: z.coerce.number().min(0).max(100).default(10),
  allow_late: z.boolean().default(true),
  is_published: z.boolean().default(true),
  approval_status: z.enum(['pending', 'approved']).optional(),
  required_formats: z.array(z.string()).optional(),
  rubric: z.array(z.object({
    criterion: z.string(),
    points: z.coerce.number().min(0).max(100),
    percent: z.coerce.number().min(0).max(100).optional(),
    scale: z.string().optional()
  })).optional()
})

const approveAssignmentSchema = z.object({
  approval_status: z.enum(['pending', 'approved']).optional(),
  title: z.string().trim().min(3).max(200).optional(),
  description: z.string().trim().max(4000).optional().nullable(),
  instructions: z.string().trim().max(4000).optional().nullable(),
  due_date: z.string().trim().min(4).optional(),
  total_marks: z.coerce.number().min(1).max(100).optional(),
  weight_percent: z.coerce.number().min(0).max(100).optional(),
  is_published: z.boolean().optional(),
  required_formats: z.array(z.string()).optional(),
  rubric: z.array(z.object({
    criterion: z.string(),
    points: z.coerce.number().min(0).max(100),
    percent: z.coerce.number().min(0).max(100).optional(),
    scale: z.string().optional()
  })).optional()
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

const receiptSchema = z.object({
  assignment_id: z.coerce.number().int().positive(),
  student_id: z.coerce.number().int().positive().optional().nullable(),
  action: z.enum(['viewed', 'accepted']).default('viewed')
})

async function resolveAllowedStudentIdsForUser(db, user) {
  if (!user) return []
  if (user.role === 'student') {
    const rows = await db('school.students')
      .where({ user_id: user.id, is_deleted: false })
      .select('id', 'current_class_id', 'first_name', 'last_name')
    return rows
  }
  if (user.role === 'parent') {
    const rows = await db('school.parents as p')
      .join('school.student_parents as sp', 'sp.parent_id', 'p.id')
      .join('school.students as st', 'st.id', 'sp.student_id')
      .where('p.user_id', user.id)
      .where('st.is_deleted', false)
      .select('st.id', 'st.current_class_id', 'st.first_name', 'st.last_name')
    return rows
  }
  return []
}

async function notifyStudentsAndParentsForAssignment(db, assignment) {
  try {
    if (!assignment || !assignment.is_published || !assignment.class_subject_id) return
    const cs = await db('school.class_subjects as cs')
      .join('school.classes as c', 'c.id', 'cs.class_id')
      .join('school.subjects as s', 's.id', 'cs.subject_id')
      .where('cs.id', assignment.class_subject_id)
      .select('cs.class_id', 'c.name as class_name', 's.name as subject_name')
      .first()
    if (!cs) return

    const students = await db('school.students')
      .where({ current_class_id: cs.class_id, is_deleted: false })
      .select('id', 'user_id', 'first_name', 'last_name')

    if (students.length === 0) return

    // 1. Initialize WhatsApp-style 'sent' receipt rows
    const receiptRows = students.map(st => ({
      assignment_id: assignment.id,
      student_id: st.id,
      status: 'sent'
    }))
    await db('school.assignment_receipts')
      .insert(receiptRows)
      .onConflict(['assignment_id', 'student_id'])
      .ignore()

    const dueLabel = assignment.due_date
      ? new Date(assignment.due_date).toLocaleDateString('es-VE', { day: '2-digit', month: '2-digit', year: 'numeric' })
      : ''

    // 2. Notify students with user accounts
    const notifRows = []
    for (const st of students) {
      if (st.user_id) {
        notifRows.push({
          user_id: st.user_id,
          title: `Nueva asignación de ${cs.subject_name}`,
          body: `Tienes una nueva tarea: "${assignment.title}".${dueLabel ? ` Fecha tope: ${dueLabel}.` : ''} Entra a Tareas para verla y aceptarla.`,
          type: 'assignment',
          priority: 'high',
          action_url: '/assignments',
          icon: 'assignments',
          data: JSON.stringify({ assignment_id: assignment.id, student_id: st.id, class_name: cs.class_name })
        })
      }
    }

    // 3. Notify linked parents with user accounts
    const studentIds = students.map(s => s.id)
    const parents = await db('school.student_parents as sp')
      .join('school.parents as p', 'p.id', 'sp.parent_id')
      .whereIn('sp.student_id', studentIds)
      .whereNotNull('p.user_id')
      .select('sp.student_id', 'p.user_id')

    const studentMap = Object.fromEntries(students.map(s => [s.id, s]))
    const seenParentNotif = new Set()
    for (const pr of parents) {
      const key = `${pr.user_id}-${pr.student_id}`
      if (seenParentNotif.has(key)) continue
      seenParentNotif.add(key)
      const st = studentMap[pr.student_id]
      const firstName = st?.first_name ? st.first_name.charAt(0).toUpperCase() + st.first_name.slice(1).toLowerCase() : 'tu representado'
      notifRows.push({
        user_id: pr.user_id,
        title: `Nueva tarea asignada — ${firstName} (${cs.class_name})`,
        body: `${cs.subject_name} asignó "${assignment.title}".${dueLabel ? ` Fecha tope de entrega: ${dueLabel}.` : ''}`,
        type: 'assignment',
        priority: 'normal',
        action_url: '/assignments',
        icon: 'assignments',
        data: JSON.stringify({ assignment_id: assignment.id, student_id: pr.student_id, class_name: cs.class_name })
      })
    }

    if (notifRows.length > 0) {
      await db('school.notifications').insert(notifRows)
    }
  } catch (err) {
    console.warn('Warning creating assignment receipts/notifications:', err.message)
  }
}

async function notifyStaffOnAssignmentAccepted(db, assignmentId, studentRow) {
  try {
    const info = await db('school.assignments as a')
      .join('school.class_subjects as cs', 'cs.id', 'a.class_subject_id')
      .join('school.classes as c', 'c.id', 'cs.class_id')
      .join('school.subjects as s', 's.id', 'cs.subject_id')
      .leftJoin('school.teachers as t', 't.id', 'cs.teacher_id')
      .where('a.id', assignmentId)
      .select('a.id', 'a.title', 'c.name as class_name', 's.name as subject_name', 't.user_id as teacher_user_id')
      .first()
    if (!info) return

    const recipientIds = new Set()
    if (info.teacher_user_id) recipientIds.add(info.teacher_user_id)

    const coordUsers = await db('school.users')
      .whereIn('role', ['coordinator', 'control_estudio'])
      .where({ is_active: true })
      .select('id')
    for (const u of coordUsers) recipientIds.add(u.id)

    if (recipientIds.size === 0) return

    const studentName = `${studentRow.first_name || ''} ${studentRow.last_name || ''}`.trim()
    const notifRows = [...recipientIds].map(uid => ({
      user_id: uid,
      title: `Asignación aceptada — ${info.class_name}`,
      body: `${studentName} confirmó y aceptó la tarea "${info.title}" (${info.subject_name}).`,
      type: 'assignment_accepted',
      priority: 'normal',
      action_url: '/assignments',
      icon: 'check',
      data: JSON.stringify({ assignment_id: info.id, student_id: studentRow.id, class_name: info.class_name })
    }))

    await db('school.notifications').insert(notifRows)
  } catch (err) {
    console.warn('Warning notifying staff on assignment acceptance:', err.message)
  }
}

class AssignmentsService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const query = { ...params?.query }
    const user = params?.user
    const limit = Math.min(Math.max(parseInt(query.$limit || '30', 10) || 30, 1), 100)
    const skip = Math.max(parseInt(query.$skip || '0', 10) || 0, 0)

    let q = db('school.assignments as a')
      .leftJoin('school.class_subjects as cs', 'cs.id', 'a.class_subject_id')
      .leftJoin('school.subjects as s', 's.id', 'cs.subject_id')
      .leftJoin('school.classes as c', 'c.id', 'cs.class_id')
      .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
      .leftJoin('school.teachers as t', 't.id', 'cs.teacher_id')
      .leftJoin('school.users as appu', 'appu.id', 'a.approved_by')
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
        't.last_name as teacher_last_name',
        'appu.username as approved_by_name'
      )

    let scopedStudents = []
    if (user?.role === 'teacher') {
      const teacherId = await resolveTeacherId(db, user)
      q = q.where('cs.teacher_id', teacherId || -1)
    } else if (user && ['student', 'parent'].includes(user.role)) {
      q = q.where('a.is_published', true)
      scopedStudents = await resolveAllowedStudentIdsForUser(db, user)
      if (query.student_id) {
        const reqStudentId = Number(query.student_id)
        const match = scopedStudents.filter(s => Number(s.id) === reqStudentId)
        scopedStudents = match
      }
      const allowedClassIds = [...new Set(scopedStudents.map(s => s.current_class_id).filter(Boolean))]
      if (allowedClassIds.length > 0) {
        q = q.whereIn('c.id', allowedClassIds)
      } else {
        return { total: 0, limit, skip, data: [] }
      }
    } else if (query.teacher_id) {
      q = q.where('cs.teacher_id', query.teacher_id)
    }

    if (query.term_id) q = q.where('a.term_id', query.term_id)
    if (query.class_subject_id) q = q.where('a.class_subject_id', query.class_subject_id)
    if (query.assignment_type) q = q.where('a.assignment_type', query.assignment_type)

    const totalRow = await q.clone().clearSelect().count('a.id as cnt').first()
    const total = parseInt(totalRow?.cnt || '0', 10)
    const rows = await q.orderBy('a.due_date', 'asc').limit(limit).offset(skip)

    const ids = rows.map(r => r.id)
    const countMap = {}
    const receiptSummaryMap = {}
    const myReceiptMap = {}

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

      const rCounts = await db('school.assignment_receipts')
        .whereIn('assignment_id', ids)
        .groupBy('assignment_id')
        .select('assignment_id')
        .count('id as total')
        .select(db.raw("COUNT(*) FILTER (WHERE status = 'sent') as sent_count"))
        .select(db.raw("COUNT(*) FILTER (WHERE status = 'viewed') as viewed_count"))
        .select(db.raw("COUNT(*) FILTER (WHERE status = 'accepted') as accepted_count"))
      for (const rc of rCounts) {
        receiptSummaryMap[rc.assignment_id] = {
          total_students: parseInt(rc.total || '0', 10),
          sent_count: parseInt(rc.sent_count || '0', 10),
          viewed_count: parseInt(rc.viewed_count || '0', 10),
          accepted_count: parseInt(rc.accepted_count || '0', 10)
        }
      }

      if (scopedStudents.length > 0) {
        const stIds = scopedStudents.map(s => s.id)
        const myReceipts = await db('school.assignment_receipts')
          .whereIn('assignment_id', ids)
          .whereIn('student_id', stIds)
          .select('assignment_id', 'student_id', 'status', 'viewed_at', 'accepted_at')
        for (const mr of myReceipts) {
          if (!myReceiptMap[mr.assignment_id]) myReceiptMap[mr.assignment_id] = []
          myReceiptMap[mr.assignment_id].push(mr)
        }
      }
    }

    return {
      total,
      limit,
      skip,
      data: rows.map(r => {
        const myList = myReceiptMap[r.id] || []
        const primaryReceipt = myList[0] || null
        const rc = receiptSummaryMap[r.id] || { total_students: 0, sent_count: 0, viewed_count: 0, accepted_count: 0 }
        return {
          ...r,
          submissions_count: countMap[r.id]?.submitted || 0,
          graded_count: countMap[r.id]?.graded || 0,
          receipt_summary: rc,
          my_receipt: primaryReceipt,
          my_receipts: myList
        }
      })
    }
  }

  async create(data, params) {
    const db = this.getModel(params)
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
    const isTeacher = params?.user?.role === 'teacher'
    const initialApproval = data.approval_status || (isTeacher ? 'pending' : 'approved')
    const [created] = await db('school.assignments')
      .insert({
        ...data,
        class_subject_id: csId,
        term_id: termId,
        approval_status: initialApproval,
        approved_by: initialApproval === 'approved' ? (params?.user?.id || null) : null,
        approved_at: initialApproval === 'approved' ? db.fn.now() : null,
        required_formats: JSON.stringify(data.required_formats || []),
        rubric: JSON.stringify(data.rubric || []),
        assigned_date: data.assigned_date || new Date().toISOString().slice(0, 10),
        created_by: params?.user?.id || null
      })
      .returning('*')

    if (initialApproval === 'pending') {
      try {
        const ceUsers = await db('school.users')
          .whereIn('role', ['control_estudio', 'coordinator'])
          .where({ is_active: true })
          .select('id')
        if (ceUsers.length > 0) {
          await db('school.notifications').insert(
            ceUsers.map(u => ({
              user_id: u.id,
              title: 'Tarea pendiente de visto bueno',
              body: `El docente publicó "${created.title}" y requiere aval de Control de Estudios.`,
              type: 'assignment_approval',
              priority: 'high',
              action_url: '/assignments',
              icon: 'check',
              data: JSON.stringify({ assignment_id: created.id })
            }))
          )
        }
      } catch (err) {
        console.warn('Warning notifying control_estudio:', err.message)
      }
    }

    await notifyStudentsAndParentsForAssignment(db, created)
    return created
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const user = params?.user
    const existing = await db('school.assignments').where({ id, is_deleted: false }).first()
    if (!existing) throw new NotFound('Tarea no encontrada')

    const update = { ...data, updated_at: db.fn.now(), updated_by: user?.id || null }
    if (data.required_formats) update.required_formats = JSON.stringify(data.required_formats)
    if (data.rubric) update.rubric = JSON.stringify(data.rubric)

    let justApproved = false
    if (data.approval_status === 'approved') {
      if (!['admin', 'coordinator', 'control_estudio'].includes(user?.role || '')) {
        throw new Forbidden('Solo Control de Estudios, Coordinación o Administración pueden otorgar visto bueno')
      }
      if (existing.approval_status !== 'approved') justApproved = true
      update.approved_by = user.id
      update.approved_at = db.fn.now()
    }

    const [updated] = await db('school.assignments').where({ id }).update(update).returning('*')

    if (justApproved && existing.created_by) {
      try {
        await db('school.notifications').insert({
          user_id: existing.created_by,
          title: 'Visto bueno aprobado — Control de Estudios',
          body: `Tu asignación "${updated.title}" recibió el aval de Control de Estudios.`,
          type: 'assignment_approved',
          priority: 'normal',
          action_url: '/assignments',
          icon: 'check',
          data: JSON.stringify({ assignment_id: updated.id })
        })
      } catch (_) {}
    }

    return updated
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

class AssignmentReceiptsService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const user = params?.user
    const assignmentId = Number(params?.query?.assignment_id || 0)
    if (!assignmentId) {
      return { total: 0, data: [] }
    }

    const isStaff = user && ['admin', 'coordinator', 'control_estudio', 'teacher'].includes(user.role)
    let q = db('school.assignment_receipts as r')
      .join('school.students as st', 'st.id', 'r.student_id')
      .where('r.assignment_id', assignmentId)
      .where('st.is_deleted', false)
      .select(
        'r.id',
        'r.assignment_id',
        'r.student_id',
        'r.status',
        'r.viewed_at',
        'r.accepted_at',
        'st.first_name as student_first_name',
        'st.last_name as student_last_name',
        'st.student_id as student_code'
      )

    if (!isStaff) {
      const allowed = await resolveAllowedStudentIdsForUser(db, user)
      const allowedIds = allowed.map(s => s.id)
      if (allowedIds.length === 0) return { total: 0, data: [] }
      q = q.whereIn('r.student_id', allowedIds)
    }

    const data = await q.orderByRaw("CASE r.status WHEN 'accepted' THEN 1 WHEN 'viewed' THEN 2 ELSE 3 END, st.last_name ASC, st.first_name ASC")
    return { total: data.length, data }
  }

  async create(data, params) {
    const db = this.getModel(params)
    const user = params?.user
    const assignmentId = Number(data.assignment_id)
    const action = data.action || 'viewed'

    const assignment = await db('school.assignments as a')
      .join('school.class_subjects as cs', 'cs.id', 'a.class_subject_id')
      .where('a.id', assignmentId)
      .where('a.is_deleted', false)
      .select('a.id', 'cs.class_id')
      .first()
    if (!assignment) throw new NotFound('Asignación no encontrada')

    let targetStudent = null
    if (user && ['student', 'parent'].includes(user.role)) {
      const allowed = await resolveAllowedStudentIdsForUser(db, user)
      if (data.student_id) {
        targetStudent = allowed.find(s => Number(s.id) === Number(data.student_id))
      } else {
        targetStudent = allowed.find(s => Number(s.current_class_id) === Number(assignment.class_id)) || allowed[0]
      }
      if (!targetStudent) throw new Forbidden('No tienes permiso para confirmar esta asignación')
    } else if (data.student_id) {
      targetStudent = await db('school.students').where({ id: Number(data.student_id), is_deleted: false }).first()
    }

    if (!targetStudent) throw new BadRequest('Estudiante no especificado')

    const existing = await db('school.assignment_receipts')
      .where({ assignment_id: assignmentId, student_id: targetStudent.id })
      .first()

    const now = new Date()
    let nextStatus = existing?.status || 'sent'
    let viewedAt = existing?.viewed_at || null
    let acceptedAt = existing?.accepted_at || null
    let viewedBy = existing?.viewed_by_user_id || null
    let acceptedBy = existing?.accepted_by_user_id || null
    let justAccepted = false

    if (action === 'viewed') {
      if (nextStatus === 'sent') nextStatus = 'viewed'
      if (!viewedAt) {
        viewedAt = now
        viewedBy = user?.id || null
      }
    } else if (action === 'accepted') {
      if (nextStatus !== 'accepted') justAccepted = true
      nextStatus = 'accepted'
      if (!viewedAt) {
        viewedAt = now
        viewedBy = user?.id || null
      }
      if (!acceptedAt) {
        acceptedAt = now
        acceptedBy = user?.id || null
      }
    }

    const [saved] = await db('school.assignment_receipts')
      .insert({
        assignment_id: assignmentId,
        student_id: targetStudent.id,
        status: nextStatus,
        viewed_at: viewedAt,
        accepted_at: acceptedAt,
        viewed_by_user_id: viewedBy,
        accepted_by_user_id: acceptedBy,
        updated_at: now
      })
      .onConflict(['assignment_id', 'student_id'])
      .merge({
        status: nextStatus,
        viewed_at: viewedAt,
        accepted_at: acceptedAt,
        viewed_by_user_id: viewedBy,
        accepted_by_user_id: acceptedBy,
        updated_at: now
      })
      .returning('*')

    if (justAccepted) {
      await notifyStaffOnAssignmentAccepted(db, assignmentId, targetStudent)
    }

    return saved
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
      patch: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher'), validateZod(approveAssignmentSchema), capturePreviousState('assignments')],
      remove: [restrictToRoles('admin', 'coordinator', 'teacher'), capturePreviousState('assignments')]
    },
    after: {
      create: [recordAuditLog('assignments')],
      patch: [recordAuditLog('assignments')],
      remove: [recordAuditLog('assignments')]
    }
  })

  app.use('assignment-receipts', new AssignmentReceiptsService({
    Model: knex,
    name: 'school.assignment_receipts',
    paginate: { default: 100, max: 200 }
  }))

  app.service('assignment-receipts').hooks({
    before: {
      all: [authenticateHook],
      create: [validateZod(receiptSchema)]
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
