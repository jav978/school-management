const { authenticateHook } = require('../hooks/auth')
const { getTeacherCapabilities } = require('../lib/teacher-scope')

function getCaracasDateParts(referenceDate = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Caracas',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short'
  })
  const parts = {}
  for (const p of fmt.formatToParts(referenceDate)) {
    parts[p.type] = p.value
  }
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    weekday: parts.weekday, // Mon, Tue, Wed, Thu, Fri, Sat, Sun
    iso: `${parts.year}-${parts.month}-${parts.day}`
  }
}

function isLeapYear(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
}

function extractDobParts(dob) {
  if (!dob) return null
  if (dob instanceof Date && !isNaN(dob.getTime())) {
    return { year: dob.getUTCFullYear(), month: dob.getUTCMonth() + 1, day: dob.getUTCDate() }
  }
  const str = String(dob).trim()
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return null
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }
}

function getEffectiveMonthDay(dobParts, targetYear) {
  if (!dobParts) return null
  if (dobParts.month === 2 && dobParts.day === 29 && !isLeapYear(targetYear)) {
    return { month: 2, day: 28 }
  }
  return { month: dobParts.month, day: dobParts.day }
}

function shiftDateParts(baseYear, baseMonth, baseDay, deltaDays) {
  const d = new Date(Date.UTC(baseYear, baseMonth - 1, baseDay + deltaDays))
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    dow: d.getUTCDay() // 0 Sun, 1 Mon, ... 6 Sat
  }
}

const MONTHS_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

function makeInitials(firstName, lastName) {
  const full = `${firstName || ''} ${lastName || ''}`.trim()
  return full.split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'US'
}

module.exports = function (app) {
  const db = app.get('knexClient')

  app.get('/birthdays', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || ''
      if (!authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Autenticación requerida.' })
      }
      const token = authHeader.slice(7)
      let payload
      try {
        payload = await app.service('authentication').verifyAccessToken(token)
      } catch (_) {
        return res.status(401).json({ error: 'Token inválido o expirado.' })
      }

      const user = await db('school.users').where({ id: payload.sub, is_deleted: false }).first()
      if (!user) return res.status(401).json({ error: 'Usuario no encontrado.' })

      const todayVE = getCaracasDateParts(new Date())
      const isMonday = todayVE.weekday === 'Mon'

      // Dates considered "celebrated today":
      // On Monday, include Saturday (-2) and Sunday (-1) so weekend birthdays are celebrated on Monday!
      const celebrationDates = [
        { ...shiftDateParts(todayVE.year, todayVE.month, todayVE.day, 0), note: 'Hoy', offset: 0 }
      ]
      if (isMonday) {
        celebrationDates.push({ ...shiftDateParts(todayVE.year, todayVE.month, todayVE.day, -1), note: 'Cumplió el domingo', offset: -1 })
        celebrationDates.push({ ...shiftDateParts(todayVE.year, todayVE.month, todayVE.day, -2), note: 'Cumplió el sábado', offset: -2 })
      }

      // Upcoming next 7 days (+1..+7)
      const upcomingDates = []
      for (let d = 1; d <= 7; d++) {
        upcomingDates.push({ ...shiftDateParts(todayVE.year, todayVE.month, todayVE.day, d), offset: d })
      }

      // Role-scoped Students query
      let studentQuery = db('school.students as s')
        .leftJoin('school.classes as cl', 'cl.id', 's.current_class_id')
        .leftJoin('school.grades as g', 'g.id', 's.current_grade_id')
        .where({ 's.is_deleted': false, 's.status': 'active' })
        .whereNotNull('s.date_of_birth')
        .select(
          's.id',
          's.first_name',
          's.last_name',
          's.date_of_birth',
          's.photo_url',
          's.notes',
          'cl.name as class_name',
          'cl.section as class_section',
          'g.name as grade_name'
        )

      if (user.role === 'teacher') {
        const caps = await getTeacherCapabilities(db, user)
        const allowedClasses = (caps.assigned_class_ids || []).map(Number).filter(n => !isNaN(n))
        if (allowedClasses.length === 0) {
          studentQuery = studentQuery.whereRaw('1 = 0')
        } else {
          studentQuery = studentQuery.whereIn('s.current_class_id', allowedClasses)
        }
      } else if (user.role === 'student') {
        const selfStu = await db('school.students').where({ user_id: user.id, is_deleted: false }).first()
        if (selfStu?.current_class_id) {
          studentQuery = studentQuery.where('s.current_class_id', selfStu.current_class_id)
        } else {
          studentQuery = studentQuery.where('s.user_id', user.id)
        }
      } else if (user.role === 'parent') {
        const parentRow = await db('school.parents').where({ user_id: user.id, is_deleted: false }).first()
        if (parentRow) {
          const childRows = await db('school.student_parents as sp')
            .join('school.students as st', 'st.id', 'sp.student_id')
            .where('sp.parent_id', parentRow.id)
            .andWhere('sp.is_deleted', false)
            .andWhere('st.is_deleted', false)
            .select('st.id', 'st.current_class_id')
          const allowedClassIds = [...new Set(childRows.map(r => Number(r.current_class_id)).filter(Boolean))]
          const requestedClassId = req.query.class_id ? Number(req.query.class_id) : null
          const targetClassIds = (requestedClassId && allowedClassIds.includes(requestedClassId))
            ? [requestedClassId]
            : allowedClassIds
          if (targetClassIds.length > 0) {
            studentQuery = studentQuery.whereIn('s.current_class_id', targetClassIds)
          } else {
            studentQuery = studentQuery.whereRaw('1 = 0')
          }
          req._parentTargetClassIds = targetClassIds
        } else {
          studentQuery = studentQuery.whereRaw('1 = 0')
          req._parentTargetClassIds = []
        }
      }

      // Teachers query:
      // - admin/control_estudio/coordinator/teacher: all active teachers
      // - parent/student: ONLY the homeroom teacher (Profesor Guía) of the active child's class
      const canSeeAllTeachers = ['admin', 'control_estudio', 'coordinator', 'teacher'].includes(user.role)
      let teacherQuery = null
      if (canSeeAllTeachers) {
        teacherQuery = db('school.teachers')
          .where({ is_deleted: false })
          .whereNotNull('date_of_birth')
          .select('id', 'first_name', 'last_name', 'date_of_birth', 'photo_url', 'specialization', 'department')
      } else if (user.role === 'parent' || user.role === 'student') {
        let targetIds = req._parentTargetClassIds || []
        if (user.role === 'student') {
          const selfStu = await db('school.students').where({ user_id: user.id, is_deleted: false }).first()
          targetIds = selfStu?.current_class_id ? [Number(selfStu.current_class_id)] : []
        }
        if (targetIds.length > 0) {
          teacherQuery = db('school.classes as cl')
            .join('school.teachers as t', 't.id', 'cl.homeroom_teacher_id')
            .whereIn('cl.id', targetIds)
            .andWhere('t.is_deleted', false)
            .whereNotNull('t.date_of_birth')
            .distinct('t.id', 't.first_name', 't.last_name', 't.date_of_birth', 't.photo_url', 't.specialization', 't.department')
        }
      }

      const [studentRows, teacherRows] = await Promise.all([
        studentQuery,
        teacherQuery ? teacherQuery : Promise.resolve([])
      ])

      const todayStudents = []
      const upcomingStudents = []
      const todayTeachers = []
      const upcomingTeachers = []

      const classifyPerson = (row, roleType) => {
        const dob = extractDobParts(row.date_of_birth)
        if (!dob) return
        const eff = getEffectiveMonthDay(dob, todayVE.year)
        if (!eff) return

        const turningAge = Math.max(0, todayVE.year - dob.year)
        let gradeLabel = row.grade_name || row.class_name || ''
        if (!gradeLabel && row.notes) {
          const m = String(row.notes).match(/([^|]+(?:grado|año|inicial|preescolar))/i)
          if (m) gradeLabel = m[1].trim()
        }

        const baseObj = {
          id: row.id,
          role: roleType,
          full_name: `${row.first_name || ''} ${row.last_name || ''}`.trim(),
          initials: makeInitials(row.first_name, row.last_name),
          photo_url: row.photo_url || null,
          grade: roleType === 'student' ? (gradeLabel || 'Estudiante') : (row.specialization || row.department || 'Docente'),
          section: row.class_section || 'U',
          turning_age: turningAge,
          birthday_label: `${dob.day} ${MONTHS_ES[dob.month - 1]}`
        }

        const celMatch = celebrationDates.find(cd => cd.month === eff.month && cd.day === eff.day)
        if (celMatch) {
          const item = { ...baseObj, celebration_note: celMatch.note, offset: celMatch.offset }
          if (roleType === 'student') todayStudents.push(item)
          else todayTeachers.push(item)
          return
        }

        const upMatch = upcomingDates.find(ud => ud.month === eff.month && ud.day === eff.day)
        if (upMatch) {
          const item = {
            ...baseObj,
            celebration_note: upMatch.offset === 1 ? 'Mañana' : `En ${upMatch.offset} días`,
            offset: upMatch.offset
          }
          if (roleType === 'student') upcomingStudents.push(item)
          else upcomingTeachers.push(item)
        }
      }

      for (const s of studentRows) classifyPerson(s, 'student')
      for (const t of teacherRows) classifyPerson(t, 'teacher')

      todayStudents.sort((a, b) => b.offset - a.offset || a.grade.localeCompare(b.grade) || a.full_name.localeCompare(b.full_name))
      todayTeachers.sort((a, b) => b.offset - a.offset || a.full_name.localeCompare(b.full_name))
      upcomingStudents.sort((a, b) => a.offset - b.offset || a.full_name.localeCompare(b.full_name))
      upcomingTeachers.sort((a, b) => a.offset - b.offset || a.full_name.localeCompare(b.full_name))

      return res.json({
        server_date: todayVE.iso,
        weekday: todayVE.weekday,
        includes_weekend_carryover: isMonday,
        today: {
          students: todayStudents,
          teachers: todayTeachers,
          total: todayStudents.length + todayTeachers.length
        },
        upcoming: {
          students: upcomingStudents,
          teachers: upcomingTeachers,
          total: upcomingStudents.length + upcomingTeachers.length
        }
      })
    } catch (err) {
      console.error('Error fetching birthdays:', err)
      return res.status(500).json({ error: 'No se pudo consultar el calendario de cumpleaños.' })
    }
  })
}
