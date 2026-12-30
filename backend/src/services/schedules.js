const { KnexService } = require('@feathersjs/knex')
const { BadRequest, Conflict, Forbidden } = require('@feathersjs/errors')
const crypto = require('crypto')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { resolveTeacherId } = require('../lib/teacher-scope')

function toMinutes(timeStr) {
  const clean = String(timeStr || '').trim()
  const m = clean.match(/^(\d{1,2}):(\d{2})/)
  if (!m) return null
  return Number(m[1]) * 60 + Number(m[2])
}

function intervalsOverlap(s1, e1, s2, e2) {
  if (s1 === null || e1 === null || s2 === null || e2 === null) return false
  return s1 < e2 && s2 < e1
}

function normalizeDay(d) {
  const raw = String(d || '').trim().toLowerCase()
  if (raw === '1' || raw.startsWith('lun') || raw.startsWith('mon')) return 'Lunes'
  if (raw === '2' || raw.startsWith('mar') || raw.startsWith('tue')) return 'Martes'
  if (raw === '3' || raw.startsWith('mi') || raw.startsWith('mie') || raw.startsWith('wed')) return 'Miércoles'
  if (raw === '4' || raw.startsWith('jue') || raw.startsWith('thu')) return 'Jueves'
  if (raw === '5' || raw.startsWith('vie') || raw.startsWith('fri')) return 'Viernes'
  return String(d || '').trim()
}

const GENERIC_ROOMS = new Set(['', 'AULA', 'PATIO', 'CANCHA', 'VIRTUAL', 'GENERAL'])

async function detectScheduleConflicts(db, candidate, excludeId = null) {
  const day = normalizeDay(candidate.day_of_week)
  const startM = toMinutes(candidate.start_time)
  const endM = toMinutes(candidate.end_time)
  if (startM === null || endM === null || endM <= startM) {
    return [{ type: 'INVALID_TIME', message: 'La hora de fin debe ser mayor a la hora de inicio.' }]
  }

  let q = db('school.schedules as s')
    .leftJoin('school.subjects as sub', 'sub.id', 's.subject_id')
    .leftJoin('school.teachers as t', 't.id', 's.teacher_id')
    .where('s.is_deleted', false)
    .andWhere('s.academic_year', candidate.academic_year || '2026-2027')
    .andWhereRaw('LOWER(s.day_of_week) = ?', [day.toLowerCase()])
    .select('s.*', 'sub.name as subject_name', db.raw("TRIM(CONCAT(t.first_name, ' ', t.last_name)) as teacher_name"))

  if (excludeId) q = q.andWhere('s.id', '!=', Number(excludeId))

  const existing = await q
  const conflicts = []
  const candGroup = String(candidate.group_code || 'ALL').toUpperCase()
  const candRoom = String(candidate.classroom_id || candidate.classroom || '').trim().toUpperCase()

  for (const row of existing) {
    const rStart = toMinutes(row.start_time)
    const rEnd = toMinutes(row.end_time)
    if (!intervalsOverlap(startM, endM, rStart, rEnd)) continue

    const rowGroup = String(row.group_code || 'ALL').toUpperCase()
    const rowRoom = String(row.classroom_id || '').trim().toUpperCase()

    // 1. Exact Duplicate
    if (
      String(row.teacher_id) === String(candidate.teacher_id) &&
      String(row.grade || '').toLowerCase() === String(candidate.grade || '').toLowerCase() &&
      String(row.section || '').toLowerCase() === String(candidate.section || '').toLowerCase() &&
      rowGroup === candGroup &&
      row.start_time === candidate.start_time
    ) {
      conflicts.push({
        type: 'DUPLICATE_BLOCK',
        conflict_id: row.id,
        message: `Bloque duplicado: ya existe ${row.display_label || row.subject_name} el ${day} (${row.start_time}–${row.end_time}).`
      })
      continue
    }

    // 2. Teacher Collision (cross-checks Media General AND Primaria!)
    if (candidate.teacher_id && String(row.teacher_id) === String(candidate.teacher_id)) {
      conflicts.push({
        type: 'TEACHER_COLLISION',
        conflict_id: row.id,
        message: `Colisión de docente: ${row.teacher_name || 'el docente'} ya tiene asignado "${row.display_label || row.subject_name}" (${row.grade}) el ${day} de ${row.start_time} a ${row.end_time}.`
      })
    }

    // 3. Section Collision (allows legal parallel G1 + G2 rotation!)
    const sameSection =
      (candidate.class_id && row.class_id && String(row.class_id) === String(candidate.class_id)) ||
      (candidate.grade && row.grade &&
        String(row.grade).toLowerCase() === String(candidate.grade).toLowerCase() &&
        String(row.section || '').toLowerCase() === String(candidate.section || '').toLowerCase() &&
        String(candidate.block_type || 'class') !== 'administrative')

    if (sameSection) {
      const legalParallelRotation =
        (candGroup === 'G1' && rowGroup === 'G2') ||
        (candGroup === 'G2' && rowGroup === 'G1')
      if (!legalParallelRotation) {
        conflicts.push({
          type: 'SECTION_COLLISION',
          conflict_id: row.id,
          message: `Colisión de sección (${row.grade} ${row.section || ''}): ya tiene "${row.display_label || row.subject_name}" (${rowGroup}) el ${day} de ${row.start_time} a ${row.end_time}.`
        })
      }
    }

    // 4. Physical Classroom / Lab Collision
    if (candRoom && !GENERIC_ROOMS.has(candRoom) && candRoom === rowRoom && String(row.teacher_id) !== String(candidate.teacher_id)) {
      conflicts.push({
        type: 'CLASSROOM_COLLISION',
        conflict_id: row.id,
        message: `Colisión de aula/laboratorio (${candRoom}): ocupado por ${row.grade} (${row.display_label || row.subject_name}) el ${day} de ${row.start_time} a ${row.end_time}.`
      })
    }
  }

  return conflicts
}

class SchedulesService extends KnexService {
  async find(params) {
    const db = this.getModel(params)
    const query = { ...params?.query }
    const user = params?.user
    const role = user?.role || 'student'
    const view = String(query.view || '').trim() // teacher_media | teacher_primaria | homeroom | all
    const academicYear = query.academic_year || '2026-2027'

    let homeroomClass = null
    let teacherProfile = null
    let scopedTeacherId = null

    if (role === 'teacher') {
      scopedTeacherId = await resolveTeacherId(db, user)
      if (scopedTeacherId) {
        teacherProfile = await db('school.teachers').where({ id: scopedTeacherId }).first()
        homeroomClass = await db('school.classes as c')
          .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
          .where({ 'c.homeroom_teacher_id': scopedTeacherId, 'c.is_deleted': false })
          .select('c.id', 'c.name', 'c.section', 'g.name as grade_name', 'g.education_level')
          .first()
      }
    }

    let knexQuery = db('school.schedules as s')
      .leftJoin('school.subjects as sub', 's.subject_id', 'sub.id')
      .leftJoin('school.teachers as t', 's.teacher_id', 't.id')
      .leftJoin('school.classrooms as c', db.raw('CAST(s.classroom_id AS TEXT) = CAST(c.id AS TEXT) OR s.classroom_id = c.room_number'))
      .where('s.is_deleted', false)
      .andWhere('s.academic_year', academicYear)
      .select(
        's.*',
        'sub.name as subject_name',
        'sub.code as subject_code',
        't.first_name as teacher_first_name',
        't.last_name as teacher_last_name',
        db.raw("TRIM(CONCAT(t.first_name, ' ', t.last_name)) as teacher_name"),
        'c.name as classroom_name',
        'c.room_number as classroom_number'
      )

    // Strict RBAC Scoping
    if (role === 'teacher') {
      if (view === 'homeroom') {
        if (!homeroomClass) {
          return {
            total: 0,
            data: [],
            meta: {
              view: 'homeroom',
              academic_year: academicYear,
              teacher_id: scopedTeacherId,
              teacher_name: teacherProfile ? `${teacherProfile.first_name} ${teacherProfile.last_name}` : '',
              homeroom_class: null,
              summary: { media_hours: 0, primaria_hours: 0, homeroom_hours: 0, ed_fe_hours: 0, academic_hours: 0 }
            }
          }
        }
        knexQuery = knexQuery.andWhere('s.class_id', homeroomClass.id)
      } else {
        knexQuery = knexQuery.andWhere('s.teacher_id', scopedTeacherId || -1)
        if (view === 'teacher_media') {
          knexQuery = knexQuery.andWhere('s.education_level', 'media_general')
        } else if (view === 'teacher_primaria') {
          knexQuery = knexQuery.whereIn('s.education_level', ['primaria', 'inicial'])
        }
      }
    } else if (role === 'student' || role === 'parent') {
      let classIds = []
      if (role === 'student') {
        const st = await db('school.students').where({ user_id: user.id }).first()
        if (st?.current_class_id) classIds = [st.current_class_id]
      } else {
        const par = await db('school.parents').where({ user_id: user.id }).first()
        if (par) {
          const rows = await db('school.student_parents as sp')
            .join('school.students as st', 'st.id', 'sp.student_id')
            .where('sp.parent_id', par.id)
            .select('st.current_class_id')
          classIds = [...new Set(rows.map(r => r.current_class_id).filter(Boolean))]
        }
      }
      const requestedClassId = query.class_id ? Number(query.class_id) : null
      if (requestedClassId && classIds.includes(requestedClassId)) {
        knexQuery = knexQuery.where('s.class_id', requestedClassId)
      } else {
        knexQuery = knexQuery.whereIn('s.class_id', classIds.length ? classIds : [-1])
      }
    } else {
      // Admin / Control de Estudios / Coordinator filters
      if (query.teacher_id) knexQuery = knexQuery.andWhere('s.teacher_id', Number(query.teacher_id))
      if (query.class_id) knexQuery = knexQuery.andWhere('s.class_id', Number(query.class_id))
      if (query.grade) knexQuery = knexQuery.andWhere('s.grade', query.grade)
      if (query.section) knexQuery = knexQuery.andWhere('s.section', query.section)
      if (query.education_level) knexQuery = knexQuery.andWhere('s.education_level', query.education_level)
      if (view === 'teacher_media') knexQuery = knexQuery.andWhere('s.education_level', 'media_general')
      if (view === 'teacher_primaria') knexQuery = knexQuery.whereIn('s.education_level', ['primaria', 'inicial'])
    }

    if (query.day_of_week) knexQuery = knexQuery.andWhere('s.day_of_week', query.day_of_week)

    const data = await knexQuery.orderBy([
      { column: 's.day_of_week', order: 'asc' },
      { column: 's.start_time', order: 'asc' }
    ])

    // Compute workload summary for teacher or filtered set
    let mediaHours = 0
    let primariaHours = 0
    let edFeHours = 0
    let academicHours = 0

    if (role === 'teacher' && scopedTeacherId) {
      const ownRows = await db('school.schedules')
        .where({ teacher_id: scopedTeacherId, academic_year: academicYear, is_deleted: false })
        .select('education_level', 'academic_hours')
      for (const r of ownRows) {
        if (r.education_level === 'media_general') mediaHours += Number(r.academic_hours || 1)
        else primariaHours += Number(r.academic_hours || 1)
      }
    } else {
      for (const r of data) {
        if (r.education_level === 'media_general') mediaHours += Number(r.academic_hours || 1)
        else primariaHours += Number(r.academic_hours || 1)
      }
    }

    for (const r of data) {
      if (r.block_type === 'ed_fe') edFeHours += Number(r.academic_hours || 1)
      else academicHours += Number(r.academic_hours || 1)
    }

    return {
      total: data.length,
      limit: 500,
      skip: 0,
      data,
      meta: {
        view: view || 'all',
        academic_year: academicYear,
        teacher_id: scopedTeacherId || (query.teacher_id ? Number(query.teacher_id) : null),
        teacher_name: teacherProfile ? `${teacherProfile.first_name} ${teacherProfile.last_name}` : '',
        homeroom_class: homeroomClass,
        summary: {
          media_hours: mediaHours,
          primaria_hours: primariaHours,
          total_teacher_hours: mediaHours + primariaHours,
          academic_hours: academicHours,
          ed_fe_hours: edFeHours,
          view_total_hours: academicHours + edFeHours
        }
      }
    }
  }

  async get(id, params) {
    const db = this.getModel(params)
    const user = params?.user
    const schedule = await db('school.schedules as s')
      .leftJoin('school.subjects as sub', 's.subject_id', 'sub.id')
      .leftJoin('school.teachers as t', 's.teacher_id', 't.id')
      .where({ 's.id': Number(id), 's.is_deleted': false })
      .select('s.*', 'sub.name as subject_name', db.raw("TRIM(CONCAT(t.first_name, ' ', t.last_name)) as teacher_name"))
      .first()
    if (!schedule) throw new BadRequest(`Horario con id ${id} no encontrado`)

    if (user?.role === 'teacher') {
      const tid = await resolveTeacherId(db, user)
      const homeroom = await db('school.classes').where({ homeroom_teacher_id: tid, is_deleted: false }).first()
      if (Number(schedule.teacher_id) !== Number(tid) && (!homeroom || Number(schedule.class_id) !== Number(homeroom.id))) {
        throw new Forbidden('No tienes permiso para ver este bloque de horario.')
      }
    }
    return schedule
  }

  async create(data, params) {
    const db = this.getModel(params)

    // Dry-run collision validator endpoint (action: 'validate')
    if (data?.action === 'validate') {
      const conflicts = await detectScheduleConflicts(db, data, data.exclude_id || null)
      return { valid: conflicts.length === 0, conflicts }
    }

    if (!data.subject_id) throw new BadRequest('subject_id es requerido')
    if (!data.teacher_id) throw new BadRequest('teacher_id es requerido')
    if (!data.day_of_week) throw new BadRequest('day_of_week es requerido')
    if (!data.start_time || !data.end_time) throw new BadRequest('start_time y end_time son requeridos')

    const day = normalizeDay(data.day_of_week)
    const candidate = {
      ...data,
      day_of_week: day,
      academic_year: data.academic_year || '2026-2027'
    }

    const conflicts = await detectScheduleConflicts(db, candidate)
    if (conflicts.length > 0 && !data.force_override) {
      throw new Conflict(conflicts.map(c => c.message).join(' | '), { conflicts })
    }

    const payload = {
      uuid: crypto.randomUUID(),
      institution_id: params?.user?.institution_id || 1,
      subject_id: Number(data.subject_id),
      teacher_id: Number(data.teacher_id),
      classroom_id: data.classroom_id || 'AULA-101',
      grade: data.grade || '1er Año',
      section: data.section || 'U',
      day_of_week: day,
      start_time: data.start_time,
      end_time: data.end_time,
      semester: data.semester || '1',
      academic_year: candidate.academic_year,
      education_level: data.education_level || (String(data.grade || '').toLowerCase().includes('grado') || String(data.grade || '').toLowerCase().includes('preescolar') ? 'primaria' : 'media_general'),
      group_code: data.group_code || 'ALL',
      block_type: data.block_type || 'class',
      display_label: data.display_label || null,
      class_id: data.class_id ? Number(data.class_id) : null,
      academic_hours: Number(data.academic_hours || 1),
      is_active: true,
      is_deleted: false,
      created_at: new Date()
    }

    const [inserted] = await db('school.schedules').insert(payload).returning('*')
    return inserted
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const existing = await db('school.schedules').where({ id: Number(id), is_deleted: false }).first()
    if (!existing) throw new BadRequest('Bloque de horario no encontrado')

    const merged = { ...existing, ...data, day_of_week: normalizeDay(data.day_of_week || existing.day_of_week) }
    const conflicts = await detectScheduleConflicts(db, merged, id)
    if (conflicts.length > 0 && !data.force_override) {
      throw new Conflict(conflicts.map(c => c.message).join(' | '), { conflicts })
    }

    const patchData = { updated_at: new Date() }
    for (const k of ['subject_id', 'teacher_id', 'classroom_id', 'grade', 'section', 'day_of_week', 'start_time', 'end_time', 'education_level', 'group_code', 'block_type', 'display_label', 'class_id', 'academic_hours']) {
      if (data[k] !== undefined) patchData[k] = k === 'day_of_week' ? normalizeDay(data[k]) : data[k]
    }

    const [updated] = await db('school.schedules').where({ id: Number(id) }).update(patchData).returning('*')
    return updated
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const [removed] = await db('school.schedules')
      .where({ id: Number(id) })
      .update({ is_deleted: true, updated_at: new Date() })
      .returning('*')
    return removed
  }
}

module.exports = function (app) {
  app.use('schedules', new SchedulesService({
    Model: app.get('knexClient'),
    name: 'school.schedules',
    paginate: { default: 500, max: 500 }
  }))

  app.service('schedules').hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent')],
      get: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent')],
      create: [restrictToRoles('admin', 'control_estudio', 'coordinator')],
      update: [restrictToRoles('admin', 'control_estudio', 'coordinator')],
      patch: [restrictToRoles('admin', 'control_estudio', 'coordinator')],
      remove: [restrictToRoles('admin', 'control_estudio', 'coordinator')]
    }
  })
}
