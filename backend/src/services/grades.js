const { KnexService } = require('@feathersjs/knex')
const { BadRequest } = require('@feathersjs/errors')
const crypto = require('crypto')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { scopeToOwnedStudents, verifyOwnedStudentResult } = require('../hooks/ownership')
const {
  resolveTeacherId,
  computeQuantitativeMppeLetter,
  normalizeQualitativeCode,
  qualitativeCodeToPoints,
  suggestMppeLiteralFromQualitative
} = require('../lib/teacher-scope')
const { evaluateStudentsSolvencyMap } = require('../lib/solvency')

class GradesService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const query = { ...params?.query }

    let knexQuery = db('school.exam_results as er')
      .join('school.exams as e', 'er.exam_id', 'e.id')
      .join('school.students as s', 'er.student_id', 's.id')
      .leftJoin('school.class_subjects as cs', 'e.class_subject_id', 'cs.id')
      .leftJoin('school.classes as cl', 'cs.class_id', 'cl.id')
      .leftJoin('school.grades as g', 'cl.grade_id', 'g.id')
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
        'er.grading_mode',
        'er.qualitative_code',
        'er.mppe_literal',
        'er.pedagogical_observation',
        'er.weight_percent',
        'er.is_passed',
        'er.is_absent',
        'er.remarks',
        'er.graded_at',
        's.student_id as student_code',
        's.first_name as student_first_name',
        's.last_name as student_last_name',
        'cl.id as class_id',
        'cl.name as class_name',
        'cl.section as class_section',
        'g.name as grade_name',
        'g.education_level',
        'g.grading_mode as class_grading_mode',
        'sub.name as subject_name',
        'sub.code as subject_code',
        'e.title as exam_title',
        'e.exam_type',
        'e.exam_date',
        'e.passing_marks',
        'e.weight_percent as exam_weight_percent',
        'term.id as term_id',
        'term.name as term_name',
        't.first_name as teacher_first_name',
        't.last_name as teacher_last_name'
      )

    if (params?.user?.role === 'teacher') {
      const teacherId = await resolveTeacherId(db, params.user)
      knexQuery = knexQuery.where('cs.teacher_id', teacherId || -1)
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
    if (query.student_id !== undefined) {
      if (typeof query.student_id === 'object' && Array.isArray(query.student_id.$in)) {
        knexQuery = knexQuery.whereIn('er.student_id', query.student_id.$in)
      } else {
        knexQuery = knexQuery.where('er.student_id', query.student_id)
      }
    }

    const rawData = await knexQuery.orderBy([
      { column: 'e.exam_date', order: 'desc' },
      { column: 's.last_name', order: 'asc' }
    ])

    // Enforce solvency gate for parent & student roles (ZERO grade leakage in API!)
    if (['parent', 'student'].includes(params?.user?.role)) {
      const stIds = rawData.map(r => r.student_id).filter(Boolean)
      const solvMap = await evaluateStudentsSolvencyMap(db, stIds)
      const blockedAny = [...solvMap.values()].find(s => !s.is_solvent) || null
      const visible = rawData.filter(r => {
        const s = solvMap.get(Number(r.student_id))
        return !s || s.is_solvent
      })
      return {
        total: visible.length,
        limit: 100,
        skip: 0,
        solvency_blocked: Boolean(blockedAny && visible.length === 0),
        solvency: blockedAny,
        data: visible
      }
    }

    return {
      total: rawData.length,
      limit: 100,
      skip: 0,
      data: rawData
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
      .where('er.id', id)
      .select('er.*', 's.first_name as student_first_name', 's.last_name as student_last_name', 'e.title as exam_title')
      .first()

    if (!record) {
      throw new BadRequest(`Calificación no encontrada con id ${id}`)
    }
    return record
  }

  async create(data, params) {
    if (!data.exam_id) throw new BadRequest('exam_id es requerido')
    if (!data.student_id) throw new BadRequest('student_id es requerido')

    const db = this.getModel(params)
    const gradingMode = data.grading_mode === 'qualitative' || data.qualitative_code ? 'qualitative' : 'quantitative'

    let marks = Number(data.marks_obtained ?? 0)
    const total = Number(data.total_marks || 20)
    let qualitativeCode = null
    let mppeLiteral = data.mppe_literal || null
    let gradeLetter = data.grade_letter || null
    let isPassed = true

    if (gradingMode === 'qualitative') {
      qualitativeCode = normalizeQualitativeCode(data.qualitative_code)
      if (!qualitativeCode) {
        throw new BadRequest('Para evaluación cualitativa debe seleccionar C (Consolidado), P (En Proceso) o I (Iniciado).')
      }
      mppeLiteral = data.mppe_literal || suggestMppeLiteralFromQualitative(qualitativeCode)
      gradeLetter = mppeLiteral
      marks = qualitativeCodeToPoints(qualitativeCode)
      isPassed = qualitativeCode !== 'I'
    } else {
      if (data.marks_obtained === undefined || data.marks_obtained === null) {
        throw new BadRequest('marks_obtained es requerido para evaluación cuantitativa (1–20)')
      }
      gradeLetter = gradeLetter || computeQuantitativeMppeLetter(marks, total)
      mppeLiteral = mppeLiteral || gradeLetter
      isPassed = data.is_passed !== undefined ? Boolean(data.is_passed) : (marks >= (total * 0.5))
    }

    let attemptNumber = data.attempt_number
    if (!attemptNumber) {
      const last = await db('school.exam_results')
        .where({ exam_id: data.exam_id, student_id: data.student_id })
        .max('attempt_number as max_attempt')
        .first()
      attemptNumber = (last?.max_attempt ? Number(last.max_attempt) : 0) + 1
    }

    const teacherId = params?.user?.role === 'teacher' ? await resolveTeacherId(db, params.user) : null

    const payload = {
      uuid: crypto.randomUUID(),
      exam_id: data.exam_id,
      student_id: data.student_id,
      marks_obtained: marks,
      total_marks: total,
      grade_letter: gradeLetter,
      grading_mode: gradingMode,
      qualitative_code: qualitativeCode,
      mppe_literal: mppeLiteral,
      pedagogical_observation: data.pedagogical_observation || data.remarks || null,
      weight_percent: Number(data.weight_percent || 0),
      is_passed: isPassed,
      attempt_number: attemptNumber,
      is_absent: Boolean(data.is_absent),
      remarks: data.remarks || data.pedagogical_observation || null,
      graded_by: data.graded_by || teacherId || 1,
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
    const patchData = { ...data, updated_at: new Date() }

    // Never send percentage to Postgres (it's a generated column)
    delete patchData.percentage

    if (patchData.qualitative_code) {
      const qCode = normalizeQualitativeCode(patchData.qualitative_code)
      if (!qCode) throw new BadRequest('Indicador cualitativo inválido (use C, P o I)')
      patchData.grading_mode = 'qualitative'
      patchData.qualitative_code = qCode
      patchData.mppe_literal = patchData.mppe_literal || suggestMppeLiteralFromQualitative(qCode)
      patchData.grade_letter = patchData.mppe_literal
      patchData.marks_obtained = qualitativeCodeToPoints(qCode)
      patchData.is_passed = qCode !== 'I'
    } else if (patchData.marks_obtained !== undefined) {
      const marks = Number(patchData.marks_obtained)
      const total = Number(patchData.total_marks || 20)
      patchData.grading_mode = patchData.grading_mode || 'quantitative'
      if (!patchData.grade_letter) {
        patchData.grade_letter = computeQuantitativeMppeLetter(marks, total)
      }
      if (!patchData.mppe_literal) {
        patchData.mppe_literal = patchData.grade_letter
      }
      if (patchData.is_passed === undefined) {
        patchData.is_passed = marks >= (total * 0.5)
      }
    }

    const [updated] = await db('school.exam_results').where({ id }).update(patchData).returning('*')
    return updated
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const [removed] = await db('school.exam_results').where({ id }).update({ is_deleted: true, deleted_at: new Date() }).returning('*')
    return removed
  }
}

const { validateData } = require('../hooks/validation')
const { capturePreviousState, recordAuditLog } = require('../hooks/audit')

const gradeSchema = {
  exam_id: { required: true, type: 'number' },
  student_id: { required: true, type: 'number' }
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
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'), scopeToOwnedStudents('student_id')],
      get: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'), scopeToOwnedStudents('student_id')],
      create: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher'), validateData(gradeSchema)],
      update: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher'), capturePreviousState('exam_results')],
      patch: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher'), capturePreviousState('exam_results')],
      remove: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher'), capturePreviousState('exam_results')]
    },
    after: {
      get: [verifyOwnedStudentResult('student_id')],
      create: [recordAuditLog('exam_results')],
      update: [recordAuditLog('exam_results')],
      patch: [recordAuditLog('exam_results')],
      remove: [recordAuditLog('exam_results')]
    }
  })
}
