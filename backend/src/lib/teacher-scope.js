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

async function getTeacherCapabilities(dbInstance, user) {
  const db = dbInstance || defaultDb
  const empty = {
    teacher_id: null,
    teacher_type: 'specialist',
    is_homeroom_teacher: false,
    homeroom_class: null,
    is_classroom_teacher: false,
    teaches_basic_or_inicial: false,
    teaches_media: false,
    can_access_supplies: false,
    can_access_behavior: false,
    can_access_specialist_boletas: false,
    assigned_class_ids: [],
    assigned_grade_levels: []
  }

  if (!user || user.role !== 'teacher' || !db) return empty

  const teacherId = await resolveTeacherId(db, user)
  if (!teacherId) return empty

  const [teacherRow, homeroomClass, assignedCs, scheduleRows] = await Promise.all([
    db('school.teachers').where({ id: teacherId, is_deleted: false }).first(),
    db('school.classes as c')
      .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
      .where({ 'c.homeroom_teacher_id': teacherId, 'c.is_deleted': false })
      .select('c.id', 'c.name', 'c.section', 'c.grade_id', 'g.name as grade_name', 'g.education_level')
      .first(),
    getTeacherClassSubjects(db, teacherId),
    db('school.schedules as s')
      .leftJoin('school.classes as c', 'c.id', 's.class_id')
      .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
      .where({ 's.teacher_id': teacherId, 's.is_deleted': false })
      .select('s.class_id', 's.education_level', 'g.education_level as grade_education_level')
  ])

  const teacherType = String(teacherRow?.teacher_type || 'specialist').toLowerCase()
  const isHomeroomTeacher = Boolean(homeroomClass)
  const isHomeroomBasic = Boolean(homeroomClass && ['inicial', 'primaria'].includes(homeroomClass.education_level))
  const isClassroomTeacher = teacherType === 'classroom' || isHomeroomBasic

  const classIdSet = new Set()
  const levelSet = new Set()

  if (homeroomClass?.id) classIdSet.add(Number(homeroomClass.id))
  if (homeroomClass?.education_level) levelSet.add(homeroomClass.education_level)

  for (const cs of assignedCs) {
    if (cs.class_id) classIdSet.add(Number(cs.class_id))
    if (cs.education_level) levelSet.add(cs.education_level)
  }

  for (const sr of scheduleRows) {
    if (sr.class_id) classIdSet.add(Number(sr.class_id))
    const lvl = sr.grade_education_level || sr.education_level
    if (lvl) levelSet.add(lvl)
  }

  const assignedGradeLevels = Array.from(levelSet)
  const teachesBasicOrInicial = assignedGradeLevels.includes('inicial') || assignedGradeLevels.includes('primaria')
  const teachesMedia = assignedGradeLevels.includes('media_general')

  // Granular institutional rules:
  // 1) Útiles Escolares -> ONLY Profesor Guía (homeroom) & Profesor de Aula/Planta (classroom), NEVER pure specialists
  // 2) Convivencia Escolar -> Profesor Guía & Profesor de Aula/Planta (scoped to their students)
  // 3) Boletas de Especialistas -> ONLY teachers who impart classes in Inicial/Primaria (Preescolar–6to Grado)
  const canAccessSupplies = isHomeroomTeacher || isClassroomTeacher
  const canAccessBehavior = isHomeroomTeacher || isClassroomTeacher
  const canAccessSpecialistBoletas = teachesBasicOrInicial

  return {
    teacher_id: teacherId,
    teacher_type: teacherType,
    is_homeroom_teacher: isHomeroomTeacher,
    homeroom_class: homeroomClass || null,
    is_classroom_teacher: isClassroomTeacher,
    teaches_basic_or_inicial: teachesBasicOrInicial,
    teaches_media: teachesMedia,
    can_access_supplies: canAccessSupplies,
    can_access_behavior: canAccessBehavior,
    can_access_specialist_boletas: canAccessSpecialistBoletas,
    assigned_class_ids: Array.from(classIdSet),
    assigned_grade_levels: assignedGradeLevels
  }
}

module.exports = {
  resolveTeacherId,
  getTeacherClassSubjects,
  getTeacherCapabilities,
  computeQuantitativeMppeLetter,
  normalizeQualitativeCode,
  qualitativeCodeToPoints,
  suggestMppeLiteralFromQualitative
}
