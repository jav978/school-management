const { authenticateHook } = require('../hooks/auth')
const cache = require('../cache')
const { resolveTeacherId, getTeacherClassSubjects, getTeacherCapabilities } = require('../lib/teacher-scope')
const { evaluateStudentsSolvencyMap, getGraceDays } = require('../lib/solvency')

class DashboardStatsService {
  constructor(app) {
    this.app = app
  }

  async find(params) {
    const db = this.app.get('knexClient')
    const user = params?.user
    const role = user?.role || 'student'
    const year = parseInt(params?.query?.year || String(new Date().getFullYear()), 10)
    const cacheKey = `dashboard:stats:v3:${role}:${user?.id || 0}:${year}`

    const cached = await cache.getJson(cacheKey)
    if (cached) return cached

    const isAdminOrStaff = ['admin', 'coordinator', 'control_estudio', 'staff'].includes(role)
    const isTeacher = role === 'teacher'

    const [currentYear, currentTerm, announcements] = await Promise.all([
      db('school.academic_years').where({ is_deleted: false, is_current: true }).first(),
      db('school.terms').where({ is_deleted: false, is_current: true }).first(),
      db('school.announcements')
        .where({ is_deleted: false, is_published: true })
        .orderBy('created_at', 'desc')
        .limit(6)
        .select('id', 'title', 'body', 'priority', 'published_at', 'created_at', 'tags', 'view_count')
    ])

    // =========================================================================
    // 1. TEACHER-ONLY ACADEMIC DASHBOARD (ZERO finance, ZERO staff/HR data)
    // =========================================================================
    if (isTeacher) {
      const capabilities = await getTeacherCapabilities(db, user)
      const teacherId = capabilities.teacher_id || await resolveTeacherId(db, user)
      const assignedClasses = await getTeacherClassSubjects(db, teacherId)
      const csIds = assignedClasses.map(c => c.id)
      const classIds = capabilities.assigned_class_ids.length > 0
        ? capabilities.assigned_class_ids
        : [...new Set(assignedClasses.map(c => c.class_id))]
      const distinctSubjectNames = [...new Set(
        assignedClasses.map(c => String(c.subject_name || c.subject_id || '').trim().toLowerCase()).filter(Boolean)
      )]
      const subjectIds = distinctSubjectNames

      const [
        myStudentsRows,
        myPlannings,
        myAssignments,
        pendingSubsRows,
        myExams,
        myAttendanceRows,
        myGradeResults
      ] = await Promise.all([
        classIds.length > 0
          ? db('school.students').whereIn('current_class_id', classIds).andWhere('is_deleted', false).select('id', 'current_class_id', 'gender')
          : [],
        csIds.length > 0
          ? db('school.pedagogical_plans as pp')
              .join('school.class_subjects as cs', 'cs.id', 'pp.class_subject_id')
              .leftJoin('school.subjects as sub', 'sub.id', 'cs.subject_id')
              .leftJoin('school.classes as cl', 'cl.id', 'cs.class_id')
              .leftJoin('school.grades as gr', 'gr.id', 'cl.grade_id')
              .whereIn('pp.class_subject_id', csIds)
              .andWhere('pp.is_deleted', false)
              .orderBy('pp.moment', 'desc')
              .orderBy('gr.id', 'asc')
              .select(
                'pp.id',
                'pp.class_subject_id',
                'pp.moment',
                db.raw(`CONCAT('Momento ', pp.moment) as period`),
                'gr.name as grade',
                'cl.section',
                db.raw(`'published' as status`),
                'gr.grading_mode',
                'pp.tema_proyecto as evaluation_plan',
                'sub.name as subject_name',
                'cl.name as class_name'
              )
          : [],
        csIds.length > 0
          ? db('school.assignments')
              .whereIn('class_subject_id', csIds)
              .andWhere('is_deleted', false)
              .select('id', 'class_subject_id', 'title', 'due_date', 'weight_percent', 'total_marks')
          : [],
        csIds.length > 0
          ? db('school.assignment_submissions as sub')
              .join('school.assignments as a', 'a.id', 'sub.assignment_id')
              .join('school.students as st', 'st.id', 'sub.student_id')
              .whereIn('a.class_subject_id', csIds)
              .andWhere('sub.is_deleted', false)
              .whereIn('sub.status', ['submitted', 'late'])
              .orderBy('sub.submitted_at', 'desc')
              .limit(8)
              .select('sub.id', 'sub.assignment_id', 'sub.submitted_at', 'a.title as assignment_title', 'st.first_name', 'st.last_name')
          : [],
        csIds.length > 0
          ? db('school.exams as e')
              .leftJoin('school.class_subjects as cs', 'cs.id', 'e.class_subject_id')
              .leftJoin('school.subjects as sub', 'sub.id', 'cs.subject_id')
              .leftJoin('school.classes as cl', 'cl.id', 'cs.class_id')
              .whereIn('e.class_subject_id', csIds)
              .andWhere('e.is_deleted', false)
              .orderBy('e.exam_date', 'asc')
              .limit(8)
              .select('e.id', 'e.title', 'e.exam_type', 'e.exam_date', 'e.total_marks', 'e.weight_percent', 'e.status', 'sub.name as subject_name', 'cl.name as class_name')
          : [],
        classIds.length > 0
          ? db('school.attendance').whereIn('class_id', classIds).andWhere('is_deleted', false).select('status')
          : [],
        csIds.length > 0
          ? db('school.exam_results as er')
              .join('school.exams as e', 'e.id', 'er.exam_id')
              .whereIn('e.class_subject_id', csIds)
              .andWhere('er.is_deleted', false)
              .select('er.marks_obtained', 'er.total_marks', 'er.grading_mode', 'er.qualitative_code')
          : []
      ])

      const attCounts = { present: 0, absent: 0, late: 0, excused: 0, total: myAttendanceRows.length }
      for (const a of myAttendanceRows) {
        if (attCounts[a.status] !== undefined) attCounts[a.status]++
      }
      const attendanceRate = attCounts.total > 0
        ? Number((((attCounts.present + attCounts.excused) / attCounts.total) * 100).toFixed(1))
        : 100

      // Enrich assigned classes with student counts and planned evaluation weight sums
      const studentCountByClass = {}
      for (const s of myStudentsRows) {
        studentCountByClass[s.current_class_id] = (studentCountByClass[s.current_class_id] || 0) + 1
      }
      const weightByCs = {}
      for (const a of myAssignments) {
        weightByCs[a.class_subject_id] = (weightByCs[a.class_subject_id] || 0) + Number(a.weight_percent || 0)
      }
      for (const ex of myExams) {
        if (ex.class_subject_id) {
          weightByCs[ex.class_subject_id] = (weightByCs[ex.class_subject_id] || 0) + Number(ex.weight_percent || 0)
        }
      }

      const quantMarks = myGradeResults.filter(r => r.grading_mode !== 'qualitative').map(r => Number(r.marks_obtained || 0))
      const avgGrade = quantMarks.length > 0
        ? Number((quantMarks.reduce((a, b) => a + b, 0) / quantMarks.length).toFixed(2))
        : 0

      const currentMomentNum = currentTerm && Number(currentTerm.term_number || 0) >= 1 && Number(currentTerm.term_number || 0) <= 3
        ? Number(currentTerm.term_number)
        : (myPlannings.some(p => Number(p.moment) === 2) ? 2 : 1)
      const activeMomentPlannings = myPlannings.filter(p => Number(p.moment) === currentMomentNum)
      const effectivePlannings = activeMomentPlannings.length > 0 ? activeMomentPlannings : myPlannings

      const payload = {
        generated_at: new Date().toISOString(),
        role,
        academic_context: {
          academic_year: currentYear ? { id: currentYear.id, name: currentYear.name, start_date: currentYear.start_date, end_date: currentYear.end_date } : null,
          term: currentTerm ? { id: currentTerm.id, name: currentTerm.name, term_type: currentTerm.term_type, start_date: currentTerm.start_date, end_date: currentTerm.end_date } : null
        },
        kpis: {
          students_total: myStudentsRows.length,
          subjects_total: subjectIds.length,
          classes_total: classIds.length,
          plannings_total: effectivePlannings.length,
          assignments_total: myAssignments.length,
          pending_submissions_total: pendingSubsRows.length,
          exams_total: myExams.length,
          attendance_rate: attendanceRate,
          average_grade: avgGrade
        },
        teacher_summary: {
          teacher_id: teacherId,
          capabilities,
          assigned_classes: assignedClasses.map(c => ({
            ...c,
            students_count: studentCountByClass[c.class_id] || 0,
            assigned_weight_percent: Math.min(100, Number((weightByCs[c.id] || 0).toFixed(1)))
          })),
          recent_plannings: effectivePlannings.slice(0, 14),
          pending_submissions: pendingSubsRows
        },
        attendance: attCounts,
        announcements,
        upcoming_exams: myExams
      }

      await cache.setJson(cacheKey, payload, 30)
      return payload
    }

    // =========================================================================
    // 2. STUDENT / PARENT PERSONAL DASHBOARD (ZERO institutional finance/HR)
    // =========================================================================
    if (!isAdminOrStaff) {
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

      const [myStudents, myGrades, mySchedules, myFees, upcomingExams] = await Promise.all([
        studentIds.length > 0
          ? db('school.students as st')
              .leftJoin('school.grades as g', 'g.id', 'st.current_grade_id')
              .whereIn('st.id', studentIds)
              .select('st.id', 'st.first_name', 'st.last_name', 'st.student_id', 'st.current_grade_id', 'st.current_class_id', 'st.status', 'g.name as grade_name', 'g.education_level', 'g.grading_mode')
          : [],
        studentIds.length > 0
          ? db('school.exam_results as er')
              .leftJoin('school.exams as e', 'e.id', 'er.exam_id')
              .whereIn('er.student_id', studentIds)
              .where('er.is_deleted', false)
              .orderBy('er.created_at', 'desc')
              .limit(10)
              .select('er.id', 'er.marks_obtained', 'er.total_marks', 'er.percentage', 'er.grade_letter', 'er.grading_mode', 'er.qualitative_code', 'er.mppe_literal', 'e.title as exam_title', 'e.exam_date')
          : [],
        db('school.schedules as s')
          .leftJoin('school.subjects as sub', 'sub.id', 's.subject_id')
          .leftJoin('school.teachers as t', 't.id', 's.teacher_id')
          .where('s.is_deleted', false)
          .orderBy('s.start_time', 'asc')
          .limit(8)
          .select('s.id', 's.day_of_week', 's.start_time', 's.end_time', 's.grade', 's.section', 's.classroom_id as room_name', db.raw('COALESCE(sub.name, s.display_label) as subject_name'), 't.first_name as teacher_first_name', 't.last_name as teacher_last_name')
          .catch(() => []),
        role === 'parent' && studentIds.length > 0
          ? db('school.student_fees').whereIn('student_id', studentIds).where({ is_deleted: false }).select('id', 'amount as amount_due', 'paid_amount as amount_paid', 'status', 'due_date').catch(() => [])
          : [],
        db('school.exams')
          .where({ is_deleted: false, is_published: true })
          .orderBy('exam_date', 'asc')
          .limit(6)
          .select('id', 'title', 'exam_type', 'exam_date', 'start_time', 'total_marks', 'status')
      ])

      const solvMap = await evaluateStudentsSolvencyMap(db, studentIds)
      const enrichedStudents = myStudents.map(st => ({
        ...st,
        solvency: solvMap.get(Number(st.id)) || { is_solvent: true, status: 'solvente', pending_balance: 0, overdue_balance: 0 }
      }))
      const solventIds = new Set(enrichedStudents.filter(s => s.solvency?.is_solvent).map(s => Number(s.id)))
      const anyInsolvent = enrichedStudents.some(s => !s.solvency?.is_solvent)
      // Mask recent_grades for any insolvent student!
      const safeRecentGrades = anyInsolvent && solventIds.size === 0 ? [] : myGrades

      const payload = {
        generated_at: new Date().toISOString(),
        role,
        academic_context: {
          academic_year: currentYear ? { id: currentYear.id, name: currentYear.name, start_date: currentYear.start_date, end_date: currentYear.end_date } : null,
          term: currentTerm ? { id: currentTerm.id, name: currentTerm.name, term_type: currentTerm.term_type, start_date: currentTerm.start_date, end_date: currentTerm.end_date } : null
        },
        kpis: {
          students_total: enrichedStudents.length,
          attendance_rate: 100,
          solvency_blocked_any: anyInsolvent
        },
        announcements,
        upcoming_exams: upcomingExams,
        personal: {
          students: enrichedStudents,
          recent_grades: safeRecentGrades,
          today_schedule: mySchedules,
          fees: myFees
        }
      }

      await cache.setJson(cacheKey, payload, 30)
      return payload
    }

    // =========================================================================
    // 3. ADMIN / COORDINATOR / CONTROL DE ESTUDIOS / STAFF FULL DASHBOARD
    // =========================================================================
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
      recentAudit,
      upcomingExams,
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
      db('school.attendance').where({ is_deleted: false }).select('status', 'attendance_date'),
      db('school.exam_results')
        .where({ is_deleted: false })
        .select(db.raw('COUNT(*) as total'), db.raw('AVG(marks_obtained) as avg_marks'), db.raw('AVG(percentage) as avg_pct'))
        .first()
        .catch(() => ({ total: 0, avg_marks: 0, avg_pct: 0 })),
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
      db('school.exchange_rates').where({ is_active: true }).orderBy('effective_date', 'desc').first().catch(() => null),
      db('school.disciplinary_incidents').where({ is_deleted: false, status: 'abierta' }).count('id as total').first().catch(() => ({ total: 0 })),
      db('school.assignments').where({ is_deleted: false }).count('id as total').first().catch(() => ({ total: 0 }))
    ])

    const demographics = { male: 0, female: 0, other: 0 }
    for (const g of genderRows) {
      const cnt = parseInt(g.total || '0', 10)
      if (g.gender === 'male') demographics.male += cnt
      else if (g.gender === 'female') demographics.female += cnt
      else demographics.other += cnt
    }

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

    const attCounts = { present: 0, absent: 0, late: 0, excused: 0, total: attendanceRows.length }
    for (const a of attendanceRows) {
      if (attCounts[a.status] !== undefined) attCounts[a.status]++
    }
    const attendanceRate = attCounts.total > 0
      ? Number((((attCounts.present + attCounts.excused) / attCounts.total) * 100).toFixed(1))
      : 100

    const canSeeFinance = role === 'admin' || role === 'staff'
    const canSeeHr = role === 'admin'
    const canSeeAudit = role === 'admin'

    let solvencySummary = null
    if (canSeeFinance) {
      const activeStudentRows = await db('school.students').where({ is_deleted: false, status: 'active' }).select('id')
      const graceDays = await getGraceDays(db)
      const solvMap = await evaluateStudentsSolvencyMap(db, activeStudentRows.map(s => s.id), graceDays)
      solvencySummary = {
        grace_days: graceDays,
        total: activeStudentRows.length,
        solvent_count: 0,
        moroso_count: 0,
        grace_count: 0,
        override_count: 0,
        solvente: 0,
        en_gracia: 0,
        prorroga: 0,
        exonerado: 0,
        moroso: 0,
        bloqueo_manual: 0,
        overdue_balance_usd: 0
      }
      for (const s of solvMap.values()) {
        if (s.is_solvent) solvencySummary.solvent_count++
        else solvencySummary.moroso_count++
        if (solvencySummary[s.status] !== undefined) solvencySummary[s.status]++
        if (s.status === 'en_gracia') solvencySummary.grace_count++
        if (s.override) solvencySummary.override_count++
        solvencySummary.overdue_balance_usd += Number(s.overdue_balance || 0)
      }
      solvencySummary.overdue_balance_usd = Number(solvencySummary.overdue_balance_usd.toFixed(2))
    }

    const payload = {
      generated_at: new Date().toISOString(),
      role,
      ...(canSeeFinance ? { solvency_summary: solvencySummary } : {}),
      academic_context: {
        academic_year: currentYear ? { id: currentYear.id, name: currentYear.name, start_date: currentYear.start_date, end_date: currentYear.end_date } : null,
        term: currentTerm ? { id: currentTerm.id, name: currentTerm.name, term_type: currentTerm.term_type, start_date: currentTerm.start_date, end_date: currentTerm.end_date } : null,
        exchange_rate: canSeeFinance && latestRate ? { rate: Number(latestRate.rate), effective_date: latestRate.effective_date, source: latestRate.source } : null
      },
      kpis: {
        students_total: parseInt(studentsRow?.total || '0', 10),
        teachers_total: parseInt(teachersRow?.total || '0', 10),
        ...(canSeeHr ? { staff_total: parseInt(staffRow?.total || '0', 10) } : {}),
        parents_total: parseInt(parentsRow?.total || '0', 10),
        subjects_total: parseInt(subjectsRow?.total || '0', 10),
        rooms_total: parseInt(roomsRow?.total || '0', 10),
        classes_total: parseInt(classesRow?.total || '0', 10),
        assignments_total: parseInt(assignmentsRow?.total || '0', 10),
        open_incidents: parseInt(incidentsRow?.total || '0', 10),
        attendance_rate: attendanceRate,
        average_grade: Number(Number(examResultsRow?.avg_marks || 0).toFixed(2)),
        ...(canSeeFinance ? {
          total_revenue_usd: Number(totalRevenueUsd.toFixed(2)),
          pending_revenue_usd: Number(pendingAmountUsd.toFixed(2)),
          verified_payments_count: verifiedCount,
          pending_payments_count: pendingCount,
          solvency_summary: solvencySummary
        } : {})
      },
      demographics,
      attendance: attCounts,
      monthly_finance: canSeeFinance ? monthly : [],
      announcements,
      upcoming_exams: upcomingExams,
      recent_audit: canSeeAudit ? recentAudit : [],
      personal: null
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
