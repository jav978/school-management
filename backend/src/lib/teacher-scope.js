const defaultDb = require('../database')

async function resolveTeacherId(dbInstance, user) {
  const db = dbInstance || defaultDb
  if (!user || !db) return null
  if (user.profile_id && user.role === 'teacher') return Number(user.profile_id)

  const row = await db('school.teachers')
    .where('is_deleted', false)
    .andWhere(function () {
      this.where({ user_id: user.id })
      if (user.email) {
        this.orWhereRaw('LOWER(email_personal) = ?', [String(user.email).trim().toLowerCase()])
      }
    })
    .select('id')
    .first()

  return row ? Number(row.id) : null
}

async function getTeacherClassSubjects(dbInstance, teacherIdOrUser) {
  const db = dbInstance || defaultDb
  if (!teacherIdOrUser) return []
  const teacherId = typeof teacherIdOrUser === 'object'
    ? await resolveTeacherId(db, teacherIdOrUser)
    : Number(teacherIdOrUser)
  if (!teacherId) return []
  return db('school.class_subjects as cs')
    .join('school.classes as cl', 'cl.id', 'cs.class_id')
    .join('school.grades as g', 'g.id', 'cl.grade_id')
    .join('school.subjects as sub', 'sub.id', 'cs.subject_id')
    .leftJoin('school.terms as term', 'term.id', 'cs.term_id')
    .leftJoin('school.teachers as t', 't.id', 'cs.teacher_id')
    .where('cs.is_deleted', false)
    .andWhere('cs.is_active', true)
    .andWhere('cs.teacher_id', teacherId)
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
    .orderBy('g.education_level', 'asc')
    .orderBy('cl.name', 'asc')
}

function computeQuantitativeMppeLetter(marks, total = 20) {
  const m = Number(marks || 0)
  const t = Math.max(1, Number(total || 20))
  const scale20 = (m / t) * 20
  if (scale20 >= 18.5) return 'A'
  if (scale20 >= 14.5) return 'B'
  if (scale20 >= 11.5) return 'C'
  if (scale20 >= 9.5) return 'D'
  return 'E'
}

function normalizeQualitativeCode(code) {
  const c = String(code || '').trim().toUpperCase()
  if (c === 'C' || c === 'P' || c === 'I') return c
  return null
}

function qualitativeCodeToPoints(code) {
  if (code === 'C') return 20
  if (code === 'P') return 14
  if (code === 'I') return 8
  return 0
}

function suggestMppeLiteralFromQualitative(code) {
  if (code === 'C') return 'A'
  if (code === 'P') return 'C'
  if (code === 'I') return 'D'
  return 'C'
}

module.exports = {
  resolveTeacherId,
  getTeacherClassSubjects,
  computeQuantitativeMppeLetter,
  normalizeQualitativeCode,
  qualitativeCodeToPoints,
  suggestMppeLiteralFromQualitative
}
