const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const cache = require('../cache')

const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-helium'

async function collectSchoolTelemetry(db) {
  const [
    studentsCountRow,
    genderRows,
    teachersCountRow,
    staffCountRow,
    parentsCountRow,
    subjectsCountRow,
    roomsCountRow,
    classesCountRow,
    attendanceRows,
    examResultsRows,
    paymentsRows,
    studentFeesRows,
    incidentsRows,
    currentYear,
    currentTerm,
    latestRate
  ] = await Promise.all([
    db('school.students').where({ is_deleted: false }).count('id as total').first(),
    db('school.students').where({ is_deleted: false }).groupBy('gender').select('gender').count('id as total'),
    db('school.teachers').where({ is_deleted: false }).count('id as total').first(),
    db('school.staff').where({ is_deleted: false }).count('id as total').first(),
    db('school.parents').where({ is_deleted: false }).count('id as total').first(),
    db('school.subjects').where({ is_deleted: false }).count('id as total').first(),
    db('school.rooms').where({ is_deleted: false }).count('id as total').first(),
    db('school.classes').where({ is_deleted: false }).count('id as total').first(),
    db('school.attendance').where({ is_deleted: false }).select('status', 'attendance_date'),
    db('school.exam_results')
      .where({ is_deleted: false })
      .select('marks_obtained', 'total_marks', 'percentage', 'is_passed', 'is_absent')
      .catch(() => []),
    db('school.payments')
      .where(function () { this.where('is_deleted', false).orWhereNull('is_deleted') })
      .select('amount', 'status', 'payment_type', 'payment_date', 'created_at')
      .catch(() => []),
    db('school.student_fees')
      .where({ is_deleted: false })
      .select('amount_due', 'amount_paid', 'status', 'due_date')
      .catch(() => []),
    db('school.disciplinary_incidents')
      .where({ is_deleted: false })
      .select('status', 'severity')
      .catch(() => []),
    db('school.academic_years').where({ is_deleted: false, is_current: true }).first().catch(() => null),
    db('school.terms').where({ is_deleted: false, is_current: true }).first().catch(() => null),
    db('school.exchange_rates').where({ is_active: true }).orderBy('effective_date', 'desc').first().catch(() => null)
  ])

  const studentsTotal = parseInt(studentsCountRow?.total || '0', 10)
  const teachersTotal = parseInt(teachersCountRow?.total || '0', 10)
  const staffTotal = parseInt(staffCountRow?.total || '0', 10)
  const parentsTotal = parseInt(parentsCountRow?.total || '0', 10)

  const gender = { male: 0, female: 0, other: 0 }
  for (const row of genderRows) {
    const count = parseInt(row.total || '0', 10)
    const g = String(row.gender || '').toLowerCase()
    if (g === 'male' || g === 'm' || g === 'masculino') gender.male += count
    else if (g === 'female' || g === 'f' || g === 'femenino') gender.female += count
    else gender.other += count
  }

  const attendance = { present: 0, absent: 0, late: 0, excused: 0, total: attendanceRows.length }
  for (const a of attendanceRows) {
    if (attendance[a.status] !== undefined) attendance[a.status]++
  }
  const attendanceRate = attendance.total > 0
    ? Number((((attendance.present + attendance.excused) / attendance.total) * 100).toFixed(1))
    : 100

  let gradesSum = 0
  let gradesCount = 0
  let failedGrades = 0
  let absentExams = 0
  for (const g of examResultsRows) {
    if (g.is_absent) absentExams++
    if (g.marks_obtained !== null && g.marks_obtained !== undefined) {
      gradesSum += Number(g.marks_obtained)
      gradesCount++
    }
    if (g.is_passed === false) failedGrades++
  }
  const avgGrade = gradesCount > 0 ? Number((gradesSum / gradesCount).toFixed(2)) : 0
  const passRate = gradesCount > 0 ? Number((((gradesCount - failedGrades) / gradesCount) * 100).toFixed(1)) : 100

  let verifiedUsd = 0
  let pendingUsd = 0
  let verifiedPayments = 0
  let pendingPayments = 0
  for (const p of paymentsRows) {
    const amt = Number(p.amount || 0)
    const st = String(p.status || '').toLowerCase()
    if (['verificado', 'aprobado', 'pagado', 'paid'].includes(st)) {
      verifiedUsd += amt
      verifiedPayments++
    } else if (['pendiente', 'pending'].includes(st)) {
      pendingUsd += amt
      pendingPayments++
    }
  }

  let overdueFees = 0
  let pendingFeesBalance = 0
  const now = new Date()
  for (const fee of studentFeesRows) {
    const rem = Math.max(0, Number(fee.amount_due || 0) - Number(fee.amount_paid || 0))
    if (rem > 0.01) {
      pendingFeesBalance += rem
      if (fee.status === 'overdue' || (fee.due_date && new Date(fee.due_date) < now)) {
        overdueFees++
      }
    }
  }

  const openIncidents = incidentsRows.filter(i => String(i.status || '').toLowerCase() === 'abierta').length
  const severeIncidents = incidentsRows.filter(i => ['grave', 'alta', 'critical', 'high'].includes(String(i.severity || '').toLowerCase())).length

  return {
    academic_year: currentYear?.name || '2026-2027',
    term: currentTerm?.name || 'Lapso activo',
    exchange_rate_bcv: latestRate ? Number(latestRate.rate) : null,
    population: {
      students: studentsTotal,
      teachers: teachersTotal,
      staff: staffTotal,
      parents: parentsTotal,
      subjects: parseInt(subjectsCountRow?.total || '0', 10),
      rooms: parseInt(roomsCountRow?.total || '0', 10),
      classes: parseInt(classesCountRow?.total || '0', 10),
      student_teacher_ratio: teachersTotal > 0 ? Number((studentsTotal / teachersTotal).toFixed(1)) : 0,
      gender
    },
    academic: {
      evaluated_records: gradesCount,
      average_grade: avgGrade,
      pass_rate_pct: passRate,
      failed_records: failedGrades,
      absent_exams: absentExams
    },
    attendance: {
      ...attendance,
      rate_pct: attendanceRate
    },
    finance: {
      verified_usd: Number(verifiedUsd.toFixed(2)),
      pending_usd: Number(pendingUsd.toFixed(2)),
      verified_payments: verifiedPayments,
      pending_payments: pendingPayments,
      overdue_fees_count: overdueFees,
      pending_fees_balance_usd: Number(pendingFeesBalance.toFixed(2))
    },
    convivencia: {
      total_incidents: incidentsRows.length,
      open_incidents: openIncidents,
      severe_incidents: severeIncidents
    }
  }
}

function buildDeterministicBrief(telemetry, scope = 'executive') {
  const alerts = []

  if (telemetry.finance.pending_payments > 0) {
    alerts.push({
      severity: 'warning',
      area: 'Finanzas',
      title: `${telemetry.finance.pending_payments} pago(s) pendiente(s) por verificar`,
      detail: `Hay $${telemetry.finance.pending_usd.toFixed(2)} USD en comprobantes reportados sin conciliación. Verificarlos desbloquea solvencias de representantes.`,
      action_path: '/finance'
    })
  }

  if (telemetry.finance.overdue_fees_count > 0) {
    alerts.push({
      severity: 'high',
      area: 'Solvencia',
      title: `${telemetry.finance.overdue_fees_count} cuota(s) vencida(s)`,
      detail: `Saldo acumulado pendiente por cobrar: $${telemetry.finance.pending_fees_balance_usd.toFixed(2)} USD.`,
      action_path: '/finance'
    })
  }

  if (telemetry.attendance.total > 0 && telemetry.attendance.rate_pct < 85) {
    alerts.push({
      severity: 'high',
      area: 'Asistencia',
      title: `Asistencia general por debajo de la meta (${telemetry.attendance.rate_pct}%)`,
      detail: `Se contabilizan ${telemetry.attendance.absent} inasistencias y ${telemetry.attendance.late} retrasos sobre ${telemetry.attendance.total} registros.`,
      action_path: '/attendance'
    })
  } else if (telemetry.attendance.total === 0) {
    alerts.push({
      severity: 'info',
      area: 'Asistencia',
      title: 'Sin registros diarios de asistencia en el período',
      detail: 'Conviene iniciar el pase de lista diario para habilitar indicadores de deserción temprana.',
      action_path: '/attendance'
    })
  }

  if (telemetry.academic.evaluated_records > 0 && telemetry.academic.pass_rate_pct < 80) {
    alerts.push({
      severity: 'high',
      area: 'Rendimiento',
      title: `Tasa de aprobación en atención (${telemetry.academic.pass_rate_pct}%)`,
      detail: `Promedio general ${telemetry.academic.average_grade} pts con ${telemetry.academic.failed_records} evaluaciones reprobadas.`,
      action_path: '/grades'
    })
  }

  if (telemetry.convivencia.open_incidents > 0) {
    alerts.push({
      severity: telemetry.convivencia.severe_incidents > 0 ? 'high' : 'warning',
      area: 'Convivencia',
      title: `${telemetry.convivencia.open_incidents} incidencia(s) disciplinaria(s) abierta(s)`,
      detail: 'Requieren seguimiento de coordinación y cierre en el registro de convivencia escolar.',
      action_path: '/behavior'
    })
  }

  if (alerts.length === 0) {
    alerts.push({
      severity: 'ok',
      area: 'Operación General',
      title: 'Indicadores dentro de rangos esperados',
      detail: `Matrícula activa de ${telemetry.population.students} estudiantes, asistencia ${telemetry.attendance.rate_pct}% y $${telemetry.finance.verified_usd.toFixed(2)} USD verificados.`,
      action_path: '/reports'
    })
  }

  const recommendations = []
  if (telemetry.finance.pending_payments > 0) {
    recommendations.push('Priorizar la verificación diaria de pagos pendientes en Finanzas para mantener al día la solvencia de boletas.')
  }
  if (telemetry.academic.evaluated_records === 0) {
    recommendations.push('Cargar evaluaciones del lapso actual en Calificaciones para calcular promedios MPPE por sección.')
  } else {
    recommendations.push(`Monitorear el rendimiento académico (promedio actual ${telemetry.academic.average_grade} pts, aprobación ${telemetry.academic.pass_rate_pct}%) y reforzar áreas con mayor reprobación.`)
  }
  if (telemetry.population.students > 0 && telemetry.population.parents < telemetry.population.students) {
    recommendations.push('Completar la vinculación de representantes faltantes para garantizar la entrega digital de boletas y avisos.')
  } else {
    recommendations.push('Exportar semanalmente el consolidado ejecutivo desde Reportes para el consejo directivo.')
  }

  const scopeLabels = {
    executive: 'Resumen Ejecutivo Institucional',
    academic: 'Análisis de Rendimiento Académico',
    finance: 'Diagnóstico Financiero y Solvencia',
    alerts: 'Alertas Tempranas del Plantel',
    report_summary: 'Síntesis para Reporte Oficial'
  }

  const headline = `${scopeLabels[scope] || scopeLabels.executive} — Año Escolar ${telemetry.academic_year}`
  const summary = `El plantel registra ${telemetry.population.students} estudiantes activos, ${telemetry.population.teachers} docentes y ${telemetry.population.staff} trabajadores administrativos/obreros en ${telemetry.population.classes} secciones. La asistencia acumulada se ubica en ${telemetry.attendance.rate_pct}%, el promedio de evaluaciones registradas es ${telemetry.academic.average_grade} pts (${telemetry.academic.pass_rate_pct}% de aprobación) y la recaudación verificada suma $${telemetry.finance.verified_usd.toFixed(2)} USD con $${telemetry.finance.pending_usd.toFixed(2)} USD pendientes por verificar.`

  return {
    headline,
    summary,
    alerts,
    recommendations
  }
}

async function generateWithGemini(telemetry, scope, customQuestion, reportContext) {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return null
  }

  const { GoogleGenAI } = await import('@google/genai')
  const client = new GoogleGenAI({ apiKey })

  const safePayload = {
    scope,
    telemetry,
    ...(reportContext ? { report_context: reportContext } : {}),
    ...(customQuestion ? { question: String(customQuestion).slice(0, 400) } : {})
  }

  const systemInstruction = [
    'Eres el Copiloto de Analítica Escolar de la U.E. Colegio "Santa Luisa" (normativa MPPE Venezuela).',
    'Responde SIEMPRE en español claro, institucional, directo y sin relleno.',
    'Usa ÚNICAMENTE los números reales entregados en el JSON de telemetría; nunca inventes cifras, nombres ni porcentajes.',
    'Devuelve exclusivamente un JSON válido con esta forma exacta:',
    '{"headline":"string","summary":"string (máximo 3 frases concretas)","alerts":[{"severity":"high|warning|info|ok","area":"string","title":"string","detail":"string","action_path":"/dashboard|/finance|/attendance|/grades|/behavior|/reports"}],"recommendations":["string"]}'
  ].join(' ')

  const interaction = await client.interactions.create({
    model: DEFAULT_GEMINI_MODEL,
    store: false,
    system_instruction: systemInstruction,
    input: `Analiza esta telemetría institucional agregada (sin datos personales) y genera el informe JSON para el alcance "${scope}":\n${JSON.stringify(safePayload)}`,
    generation_config: {
      temperature: 0.2,
      max_output_tokens: 900
    }
  })

  const rawText = String(interaction?.output_text || '').trim()
  if (!rawText) return null

  const jsonMatch = rawText.match(/\{[\s\S]*\}/)
  if (!jsonMatch) return null

  const parsed = JSON.parse(jsonMatch[0])
  if (!parsed || typeof parsed.summary !== 'string') return null

  return {
    headline: parsed.headline || `Análisis Gemini (${scope})`,
    summary: parsed.summary,
    alerts: Array.isArray(parsed.alerts) ? parsed.alerts.slice(0, 6) : [],
    recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations.slice(0, 5) : []
  }
}

class AiInsightsService {
  constructor(app) {
    this.app = app
  }

  async find(params) {
    const db = this.app.get('knexClient')
    const scope = String(params?.query?.scope || 'executive')
    const cacheKey = `ai:insights:summary:${scope}`
    const cached = await cache.getJson(cacheKey)
    if (cached) return cached

    const telemetry = await collectSchoolTelemetry(db)
    const deterministic = buildDeterministicBrief(telemetry, scope)

    const payload = {
      generated_at: new Date().toISOString(),
      scope,
      mode: 'local_analytics',
      model: process.env.GEMINI_API_KEY ? DEFAULT_GEMINI_MODEL : 'deterministic-pg-rules',
      gemini_configured: Boolean(process.env.GEMINI_API_KEY),
      telemetry,
      ...deterministic
    }

    await cache.setJson(cacheKey, payload, 45)
    return payload
  }

  async create(data, params) {
    const db = this.app.get('knexClient')
    const scope = ['executive', 'academic', 'finance', 'alerts', 'report_summary'].includes(data?.scope)
      ? data.scope
      : 'executive'
    const customQuestion = data?.question ? String(data.question).trim() : ''
    const reportContext = data?.report_context && typeof data.report_context === 'object' ? data.report_context : null

    const telemetry = await collectSchoolTelemetry(db)
    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY)

    if (geminiConfigured) {
      try {
        const aiResult = await generateWithGemini(telemetry, scope, customQuestion, reportContext)
        if (aiResult) {
          return {
            generated_at: new Date().toISOString(),
            scope,
            mode: 'gemini_interactions_api',
            model: DEFAULT_GEMINI_MODEL,
            gemini_configured: true,
            telemetry,
            ...aiResult
          }
        }
      } catch (err) {
        console.error('[AI Insights Gemini fallback]:', err?.message || err)
      }
    }

    const fallback = buildDeterministicBrief(telemetry, scope)
    return {
      generated_at: new Date().toISOString(),
      scope,
      mode: 'local_analytics',
      model: 'deterministic-pg-rules',
      gemini_configured: geminiConfigured,
      notice: geminiConfigured
        ? 'Gemini API no respondió a tiempo; se muestran indicadores determinísticos calculados en tiempo real desde PostgreSQL.'
        : 'Agrega GEMINI_API_KEY en backend/.env para activar redacción narrativa con Gemini Helium (Interactions API). Los datos y alertas mostrados son reales desde PostgreSQL.',
      telemetry,
      ...fallback
    }
  }
}

module.exports = function (app) {
  app.use('ai-insights', new AiInsightsService(app))

  app.service('ai-insights').hooks({
    before: {
      all: [
        authenticateHook,
        restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')
      ]
    }
  })
}
