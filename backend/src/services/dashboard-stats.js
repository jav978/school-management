const { authenticateHook } = require('../hooks/auth')
const cache = require('../cache')

class DashboardStatsService {
  constructor(app) {
    this.app = app
  }

  async find(params) {
    const db = this.app.get('knexClient')
    const user = params?.user
    const role = user?.role || 'student'
    const year = parseInt(params?.query?.year || String(new Date().getFullYear()), 10)
    const cacheKey = `dashboard:stats:${role}:${user?.id || 0}:${year}`

    const cached = await cache.getJson(cacheKey)
    if (cached) return cached

    // 1. Core institutional counts (real PostgreSQL queries)
    const [
      studentsRow,
      genderRows,
      teachersRow,
      staffRow,
      parentsRow,
      subjectsRow,
      roomsRow,
      classesRow,
      paymentsRows,
      attendanceRows,
      examResultsRow,
      announcements,
      recentAudit,
      upcomingExams,
      currentYear,
      currentTerm,
      latestRate,
      incidentsRow,
      assignmentsRow
    ] = await Promise.all([
      db('school.students').where({ is_deleted: false }).count('id as total').first(),
      db('school.students').where({ is_deleted: false }).groupBy('gender').select('gender').count('id as total'),
      db('school.teachers').where({ is_deleted: false }).count('id as total').first(),
      db('school.staff').where({ is_deleted: false }).count('id as total').first(),
      db('school.parents').where({ is_deleted: false }).count('id as total').first(),
      db('school.subjects').where({ is_deleted: false }).count('id as total').first(),
      db('school.rooms').where({ is_deleted: false }).count('id as total').first(),
      db('school.classes').where({ is_deleted: false }).count('id as total').first(),
      db('school.payments')
        .where(function () { this.where('is_deleted', false).orWhereNull('is_deleted') })
        .select('amount', 'currency', 'amount_bs', 'status', 'payment_date', 'created_at', 'payment_type'),
      db('school.attendance')
        .where({ is_deleted: false })
        .select('status', 'attendance_date'),
      db('school.exam_results')
        .where({ is_deleted: false })
        .select(db.raw('COUNT(*) as total'), db.raw('AVG(marks_obtained) as avg_marks'), db.raw('AVG(percentage) as avg_pct'))
        .first()
        .catch(() => ({ total: 0, avg_marks: 0, avg_pct: 0 })),
      db('school.announcements')
        .where({ is_deleted: false, is_published: true })
        .orderBy('created_at', 'desc')
        .limit(6)
        .select('id', 'title', 'body', 'priority', 'published_at', 'created_at', 'tags', 'view_count'),
      db('school.audit_logs as al')
        .leftJoin('school.users as u', 'u.id', 'al.user_id')
        .orderBy('al.occurred_at', 'desc')
        .limit(8)
        .select('al.id', 'al.action', 'al.table_name', 'al.notes', 'al.occurred_at', 'u.username', 'u.email'),
      db('school.exams')
        .where({ is_deleted: false })
        .orderBy('exam_date', 'asc')
        .limit(6)
        .select('id', 'title', 'exam_type', 'exam_date', 'start_time', 'total_marks', 'status'),
      db('school.academic_years').where({ is_deleted: false, is_current: true }).first(),
      db('school.terms').where({ is_deleted: false, is_current: true }).first(),
      db('school.exchange_rates').where({ is_active: true }).orderBy('effective_date', 'desc').first().catch(() => null),
      db('school.disciplinary_incidents').where({ is_deleted: false, status: 'abierta' }).count('id as total').first().catch(() => ({ total: 0 })),
      db('school.assignments').where({ is_deleted: false }).count('id as total').first().catch(() => ({ total: 0 }))
    ])

    // Process gender distribution
    const demographics = { male: 0, female: 0, other: 0 }
    for (const g of genderRows) {
      const cnt = parseInt(g.total || '0', 10)
      if (g.gender === 'male') demographics.male += cnt
      else if (g.gender === 'female') demographics.female += cnt
      else demographics.other += cnt
    }

    // Process financial metrics & 12-month series
    const monthly = Array.from({ length: 12 }, (_, idx) => ({
      month_index: idx,
      verified_usd: 0,
      pending_usd: 0,
      payments_count: 0
    }))

    let totalRevenueUsd = 0
    let pendingAmountUsd = 0
    let verifiedCount = 0
    let pendingCount = 0

    for (const p of paymentsRows) {
      const amt = Number(p.amount || 0)
      const isVerified = ['verificado', 'aprobado', 'pagado', 'paid'].includes(String(p.status || '').toLowerCase())
      const isPending = ['pendiente', 'pending'].includes(String(p.status || '').toLowerCase())

      if (isVerified) {
        totalRevenueUsd += amt
        verifiedCount++
      } else if (isPending) {
        pendingAmountUsd += amt
        pendingCount++
      }

      const dStr = p.payment_date || p.created_at
      if (dStr) {
        const d = new Date(dStr)
        if (!isNaN(d.getTime())) {
          const m = d.getMonth()
          monthly[m].payments_count++
          if (isVerified) monthly[m].verified_usd += amt
          else if (isPending) monthly[m].pending_usd += amt
        }
      }
    }

    // Process attendance summary
    const attCounts = { present: 0, absent: 0, late: 0, excused: 0, total: attendanceRows.length }
    for (const a of attendanceRows) {
      if (attCounts[a.status] !== undefined) attCounts[a.status]++
    }
    const attendanceRate = attCounts.total > 0
      ? Number((((attCounts.present + attCounts.excused) / attCounts.total) * 100).toFixed(1))
      : 100

    // Role-specific student/parent data
    let personalData = null
    if (role === 'student' || role === 'parent') {
      let studentIds = []
      if (role === 'student') {
        const st = await db('school.students').where({ user_id: user.id, is_deleted: false }).first()
        if (st) studentIds = [st.id]
      } else if (role === 'parent') {
        const parent = await db('school.parents').where({ user_id: user.id, is_deleted: false }).first()
        if (parent) {
          const links = await db('school.student_parents').where({ parent_id: parent.id }).select('student_id')
          studentIds = links.map(l => l.student_id)
        }
      }

      const [myStudents, myGrades, mySchedules, myFees] = await Promise.all([
        studentIds.length > 0
          ? db('school.students').whereIn('id', studentIds).select('id', 'first_name', 'last_name', 'student_id', 'current_grade_id', 'current_class_id', 'status')
          : [],
        studentIds.length > 0
          ? db('school.exam_results as er')
              .leftJoin('school.exams as e', 'e.id', 'er.exam_id')
              .whereIn('er.student_id', studentIds)
              .where('er.is_deleted', false)
              .orderBy('er.created_at', 'desc')
              .limit(10)
              .select('er.id', 'er.marks_obtained', 'er.total_marks', 'er.percentage', 'er.grade_letter', 'e.title as exam_title', 'e.exam_date')
          : [],
        db('school.schedules as s')
          .leftJoin('school.subjects as sub', 'sub.id', 's.subject_id')
          .leftJoin('school.teachers as t', 't.id', 's.teacher_id')
          .leftJoin('school.rooms as r', 'r.id', 's.classroom_id')
          .where('s.is_deleted', false)
          .orderBy('s.start_time', 'asc')
          .limit(8)
          .select('s.id', 's.day_of_week', 's.start_time', 's.end_time', 's.grade', 's.section', 'sub.name as subject_name', 't.first_name as teacher_first_name', 't.last_name as teacher_last_name', 'r.name as room_name'),
        studentIds.length > 0
          ? db('school.student_fees').whereIn('student_id', studentIds).where({ is_deleted: false }).select('id', 'amount_due', 'amount_paid', 'status', 'due_date').catch(() => [])
          : []
      ])

      personalData = {
        students: myStudents,
        recent_grades: myGrades,
        today_schedule: mySchedules,
        fees: myFees
      }
    }

    const payload = {
      generated_at: new Date().toISOString(),
      role,
      academic_context: {
        academic_year: currentYear ? { id: currentYear.id, name: currentYear.name, start_date: currentYear.start_date, end_date: currentYear.end_date } : null,
        term: currentTerm ? { id: currentTerm.id, name: currentTerm.name, term_type: currentTerm.term_type, start_date: currentTerm.start_date, end_date: currentTerm.end_date } : null,
        exchange_rate: latestRate ? { rate: Number(latestRate.rate), effective_date: latestRate.effective_date, source: latestRate.source } : null
      },
      kpis: {
        students_total: parseInt(studentsRow?.total || '0', 10),
        teachers_total: parseInt(teachersRow?.total || '0', 10),
        staff_total: parseInt(staffRow?.total || '0', 10),
        parents_total: parseInt(parentsRow?.total || '0', 10),
        subjects_total: parseInt(subjectsRow?.total || '0', 10),
        rooms_total: parseInt(roomsRow?.total || '0', 10),
        classes_total: parseInt(classesRow?.total || '0', 10),
        assignments_total: parseInt(assignmentsRow?.total || '0', 10),
        open_incidents: parseInt(incidentsRow?.total || '0', 10),
        attendance_rate: attendanceRate,
        average_grade: Number(Number(examResultsRow?.avg_marks || 0).toFixed(2)),
        total_revenue_usd: Number(totalRevenueUsd.toFixed(2)),
        pending_revenue_usd: Number(pendingAmountUsd.toFixed(2)),
        verified_payments_count: verifiedCount,
        pending_payments_count: pendingCount
      },
      demographics,
      attendance: attCounts,
      monthly_finance: monthly,
      announcements,
      upcoming_exams: upcomingExams,
      recent_audit: ['admin', 'coordinator', 'control_estudio'].includes(role) ? recentAudit : [],
      personal: personalData
    }

    await cache.setJson(cacheKey, payload, 30)
    return payload
  }
}

module.exports = function (app) {
  app.use('dashboard-stats', new DashboardStatsService(app))
  app.service('dashboard-stats').hooks({
    before: {
      all: [authenticateHook]
    }
  })
}
