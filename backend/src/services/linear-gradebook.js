const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const XLSX = require('xlsx')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { getTeacherClassSubjects, computeQuantitativeMppeLetter } = require('../lib/teacher-scope')
const { evaluateStudentsSolvencyMap, resolveOwnedStudentsWithMeta } = require('../lib/solvency')

const SPANISH_LOWER_PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'da', 'do', 'dos', 'das'])
function toSpanishTitleCase(raw = '') {
  const words = String(raw || '').trim().replace(/\s+/g, ' ').split(' ').filter(Boolean)
  return words.map((w, idx) => {
    const low = w.toLowerCase()
    if (idx > 0 && SPANISH_LOWER_PARTICLES.has(low)) return low
    return low.charAt(0).toUpperCase() + low.slice(1)
  }).join(' ')
}

function normalizeDniKey(raw = '') {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
}

const QUALITATIVE_ACRONYMS = [
  { code: 'C', label: 'Consolidado', description: 'Alcanzó plenamente la competencia o indicador evaluado.', points_weight: 20 },
  { code: 'P', label: 'En Proceso', description: 'Avanza satisfactoriamente hacia el logro de la competencia.', points_weight: 14 },
  { code: 'I', label: 'Iniciado', description: 'Requiere acompañamiento y refuerzo pedagógico.', points_weight: 9 },
  { code: 'NE', label: 'No Evaluado', description: 'Indicador aún no evaluado en la fecha de corte.', points_weight: null },
  { code: 'NA', label: 'No Asistió', description: 'Estudiante ausente durante la evaluación.', points_weight: null }
]

const QUANTITATIVE_ACRONYMS = [
  { code: '0–20', label: 'Escala Vigesimal Única MPPE', description: 'Califique siempre del 0 al 20 en cada evaluación. El sistema aplica automáticamente el porcentaje planificado (ej. 16/20 en 30% = 4,80 pts).' },
  { code: 'NP', label: 'No Presentó / No Entregó', description: 'Asigna automáticamente 0,00 pts y registra constancia en Observaciones de Evaluación.' },
  { code: 'NA', label: 'No Asistió (Pend. 6696)', description: 'Inasistencia justificada o pendiente de reprogramación / Circular 006696 (no cierra en 0 todavía).' }
]

const MPPE_LITERALS = [
  { literal: 'A', range: '19–20 / ≥90% C', description: 'Superó las expectativas previstas para el grado.' },
  { literal: 'B', range: '16–18 / 75–89%', description: 'Alcanzó todas las competencias previstas para el grado.' },
  { literal: 'C', range: '13–15 / 60–74%', description: 'Alcanzó la mayoría de las competencias del grado.' },
  { literal: 'D', range: '10–12 / 45–59%', description: 'Alcanzó algunas competencias; requiere nivelación.' },
  { literal: 'E', range: '01–09 / <45%', description: 'No logró las competencias mínimas previstas.' }
]

function getTeacherInitials(name = '') {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return 'DOC'
  return parts.slice(0, 3).map(p => p[0].toUpperCase()).join('')
}

function formatCleanDni(raw = '') {
  const s = String(raw || '').trim()
  if (!s) return ''
  // Clean concatenated IDs like "V-11213078801V-34399936" -> "V-11213078801 / V-34399936"
  return s
    .replace(/(\d)(?=[VEP]-)/gi, '$1 / ')
    .replace(/([VEP])(\d{6,})/gi, '$1-$2')
    .replace(/\s*\/\s*/g, ' / ')
}

function computeQualitativeSummary(cellsMap, activeSlots) {
  const scored = []
  for (const slot of activeSlots) {
    const val = String(cellsMap[slot] || '').trim().toUpperCase()
    if (val === 'C') scored.push(20)
    else if (val === 'P') scored.push(14)
    else if (val === 'I') scored.push(9)
  }
  if (scored.length === 0) {
    return { accumulated_score: null, mppe_literal: '', final_cohort_value: '' }
  }
  const avg = scored.reduce((a, b) => a + b, 0) / scored.length
  let literal = 'E'
  if (avg >= 18.5) literal = 'A'
  else if (avg >= 15.5) literal = 'B'
  else if (avg >= 12.5) literal = 'C'
  else if (avg >= 10) literal = 'D'

  return {
    accumulated_score: Number(avg.toFixed(2)),
    mppe_literal: literal,
    final_cohort_value: literal
  }
}

function computeQuantitativeSummary(cellsMap, planItems, bonusPoints = 0, adjustmentPoints = 0) {
  const activeItems = planItems.filter(it => it.is_active_in_calc !== false && it.eval_status !== 'no_aplicada')
  const hasWeights = activeItems.some(it => Number(it.weight_percent || 0) > 0 || Number(it.max_points || 0) > 0)

  let accum = 0
  let countEvaluated = 0

  for (const item of activeItems) {
    const raw = String(cellsMap[item.slot_index] || '').trim().toUpperCase()
    if (!raw || raw === 'NA') continue
    if (raw === 'NP') {
      // No Presentó / No Entregó -> 0.00 pts
      countEvaluated++
      continue
    }
    const num = Number(raw.replace(',', '.'))
    if (Number.isNaN(num)) continue
    const clamped20 = Math.min(20, Math.max(0, num))
    countEvaluated++

    // Pure deterministic 0-20 weighted calculation (ZERO ambiguity!)
    const weightPct = Number(item.weight_percent || 0)
    const maxPts = Number(item.max_points || 0)
    if (weightPct > 0) {
      accum += clamped20 * (weightPct / 100)
    } else if (maxPts > 0) {
      accum += (clamped20 / 20) * maxPts
    } else {
      accum += clamped20
    }
  }

  if (countEvaluated === 0) {
    return { accumulated_score: null, mppe_literal: '', final_cohort_value: '' }
  }

  if (!hasWeights) {
    accum = accum / countEvaluated
  }

  const cleanAccum = Number(Math.min(20, Math.max(0, accum)).toFixed(2))
  const safeBonus = Math.min(5, Math.max(-5, Number(bonusPoints || 0)))
  const safeAdj = Math.min(5, Math.max(-5, Number(adjustmentPoints || 0)))
  const finalNum = Number(Math.min(20, Math.max(0, cleanAccum + safeBonus + safeAdj)).toFixed(2))
  const roundedFinal = Math.round(finalNum)
  const literal = computeQuantitativeMppeLetter(roundedFinal)

  return {
    accumulated_score: cleanAccum,
    mppe_literal: literal,
    final_cohort_value: String(roundedFinal)
  }
}

class LinearGradebookService {
  constructor(db) {
    this.db = db
  }

  async _resolveClassSubject(user, classSubjectId) {
    if (!classSubjectId) throw new BadRequest('Debe seleccionar class_subject_id')
    if (user?.role === 'teacher') {
      const assigned = await getTeacherClassSubjects(this.db, user)
      const ok = assigned.some(cs => String(cs.id) === String(classSubjectId))
      if (!ok) throw new Forbidden('No tienes asignada esta cátedra/sección.')
    }

    const cs = await this.db('school.class_subjects as cs')
      .leftJoin('school.classes as c', 'c.id', 'cs.class_id')
      .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
      .leftJoin('school.subjects as s', 's.id', 'cs.subject_id')
      .leftJoin('school.teachers as t', 't.id', 'cs.teacher_id')
      .where('cs.id', Number(classSubjectId))
      .select(
        'cs.id',
        'cs.class_id',
        'cs.subject_id',
        'cs.teacher_id',
        'c.name as class_name',
        'c.section',
        'g.name as grade_name',
        'g.education_level',
        'g.grading_mode',
        's.name as subject_name',
        's.code as subject_code',
        't.first_name as teacher_first_name',
        't.last_name as teacher_last_name'
      )
      .first()

    if (!cs) throw new NotFound('Cátedra/sección no encontrada')
    return cs
  }

  async _findFamilyPortalGrades(user, query = {}) {
    const moment = [1, 2, 3].includes(Number(query.moment)) ? Number(query.moment) : 1
    const owned = await resolveOwnedStudentsWithMeta(this.db, user)
    if (owned.length === 0) {
      return {
        portal_mode: true,
        moment,
        students: [],
        active_student: null,
        solvency: null,
        solvency_blocked: false,
        subjects: []
      }
    }

    const solvMap = await evaluateStudentsSolvencyMap(this.db, owned.map(s => s.id))
    const studentsWithSolv = owned.map(s => ({
      ...s,
      full_name: `${s.last_name || ''} ${s.first_name || ''}`.trim(),
      solvency: solvMap.get(Number(s.id))
    }))

    const requestedStudentId = query.student_id ? Number(query.student_id) : null
    const activeStudent = studentsWithSolv.find(s => Number(s.id) === requestedStudentId) || studentsWithSolv[0]
    const solvency = activeStudent.solvency
    const blocked = !solvency?.is_solvent

    // STRICT SERVER-SIDE SOLVENCY LOCK: NEVER return grade scores when insolvent!
    if (blocked) {
      return {
        portal_mode: true,
        moment,
        students: studentsWithSolv,
        active_student: activeStudent,
        solvency,
        solvency_blocked: true,
        solvency_message: solvency.lock_message,
        subjects: []
      }
    }

    // Fetch real grades from linear_gradebook for every class_subject of this student's class
    const classSubjects = activeStudent.current_class_id
      ? await this.db('school.class_subjects as cs')
          .join('school.subjects as s', 's.id', 'cs.subject_id')
          .leftJoin('school.teachers as t', 't.id', 'cs.teacher_id')
          .where('cs.class_id', activeStudent.current_class_id)
          .andWhere('cs.is_deleted', false)
          .orderBy('s.name', 'asc')
          .select(
            'cs.id as class_subject_id',
            's.name as subject_name',
            's.code as subject_code',
            this.db.raw("TRIM(CONCAT(t.first_name, ' ', t.last_name)) as teacher_name")
          )
      : []

    const csIds = classSubjects.map(c => c.class_subject_id)
    const [planItems, entries, summaries] = csIds.length > 0
      ? await Promise.all([
          this.db('school.evaluation_plan_items')
            .whereIn('class_subject_id', csIds)
            .andWhere({ moment, is_deleted: false })
            .orderBy('slot_index', 'asc'),
          this.db('school.linear_gradebook_entries')
            .whereIn('class_subject_id', csIds)
            .andWhere({ student_id: activeStudent.id, moment }),
          this.db('school.linear_gradebook_summaries')
            .whereIn('class_subject_id', csIds)
            .andWhere({ student_id: activeStudent.id, moment })
        ])
      : [[], [], []]

    const subjects = classSubjects.map(cs => {
      const items = planItems.filter(p => Number(p.class_subject_id) === Number(cs.class_subject_id))
      const stEntries = entries.filter(e => Number(e.class_subject_id) === Number(cs.class_subject_id))
      const entryBySlot = new Map(stEntries.map(e => [Number(e.slot_index), e]))
      const sum = summaries.find(s => Number(s.class_subject_id) === Number(cs.class_subject_id)) || null

      const evaluations = items.map((it, idx) => {
        const ent = entryBySlot.get(Number(it.slot_index))
        return {
          eval_number: idx + 1,
          slot_index: Number(it.slot_index),
          topic: it.topic_competency || it.short_label || `Evaluación ${idx + 1}`,
          activity: it.activity_name || '',
          weight_percent: Number(it.weight_percent || 0),
          max_points: Number(it.max_points || 0),
          evaluation_date: it.evaluation_date || null,
          raw_value: ent?.raw_value || ''
        }
      })

      return {
        class_subject_id: cs.class_subject_id,
        subject_name: cs.subject_name,
        subject_code: cs.subject_code,
        teacher_name: cs.teacher_name || 'Docente Titular',
        grading_mode: activeStudent.grading_mode || 'quantitative',
        evaluations,
        accumulated_score: sum?.accumulated_score ?? null,
        bonus_points: Number(sum?.bonus_points || 0),
        adjustment_points: Number(sum?.adjustment_points || 0),
        final_cohort_value: sum?.final_cohort_value || '',
        mppe_literal: sum?.mppe_literal || '',
        pedagogical_observation: sum?.pedagogical_observation || ''
      }
    })

    return {
      portal_mode: true,
      moment,
      students: studentsWithSolv,
      active_student: activeStudent,
      solvency,
      solvency_blocked: false,
      solvency_message: '',
      subjects
    }
  }

  async find(params) {
    const query = params?.query || {}
    const user = params?.user
    if (user && ['parent', 'student'].includes(user.role)) {
      return this._findFamilyPortalGrades(user, query)
    }
    const classSubjectId = Number(query.class_subject_id)
    const moment = [1, 2, 3].includes(Number(query.moment)) ? Number(query.moment) : 1

    const cs = await this._resolveClassSubject(user, classSubjectId)
    const gradingMode = cs.grading_mode === 'qualitative' ? 'qualitative' : 'quantitative'

    const [inst, year, planItems, students, entries, summaries, observationsRaw] = await Promise.all([
      this.db('school.institutions').where({ id: 1 }).first(),
      this.db('school.academic_years').orderBy('is_current', 'desc').orderBy('id', 'asc').first(),
      this.db('school.evaluation_plan_items')
        .where({ class_subject_id: classSubjectId, moment, is_deleted: false })
        .orderBy('slot_index', 'asc'),
      this.db('school.students')
        .where({ current_class_id: cs.class_id, is_deleted: false })
        .orderBy('last_name', 'asc')
        .orderBy('first_name', 'asc')
        .select('id', 'student_id', 'national_id', 'first_name', 'last_name', 'status'),
      this.db('school.linear_gradebook_entries')
        .where({ class_subject_id: classSubjectId, moment }),
      this.db('school.linear_gradebook_summaries')
        .where({ class_subject_id: classSubjectId, moment }),
      this.db('school.gradebook_observations as obs')
        .leftJoin('school.users as u', 'u.id', 'obs.created_by')
        .leftJoin('school.teachers as t', 't.user_id', 'obs.created_by')
        .leftJoin('school.evaluation_plan_items as epi', 'epi.id', 'obs.plan_item_id')
        .where({ 'obs.class_subject_id': classSubjectId, 'obs.moment': moment, 'obs.is_deleted': false })
        .select(
          'obs.*',
          'epi.topic_competency as plan_item_title',
          'epi.slot_index as plan_item_slot',
          't.first_name as author_first_name',
          't.last_name as author_last_name',
          'u.username as author_username'
        )
        .orderBy('obs.created_at', 'desc')
        .catch(() => [])
    ])

    // Build 10 underlying slot descriptors, assigning sequential "Evaluación 1..N" labels ONLY to planned items
    const itemBySlot = {}
    const evalNumberBySlot = {}
    planItems.forEach((item, idx) => {
      itemBySlot[Number(item.slot_index)] = item
      evalNumberBySlot[Number(item.slot_index)] = idx + 1
    })

    const columns = []
    for (let slot = 1; slot <= 10; slot++) {
      const it = itemBySlot[slot] || null
      const evalNum = evalNumberBySlot[slot] || null
      const maxPts = it ? Number(it.max_points || 0) : 0
      const weightPct = it ? Number(it.weight_percent || (maxPts > 0 ? Number((maxPts * 5).toFixed(2)) : 0)) : 0
      columns.push({
        slot_index: slot,
        eval_number: evalNum,
        code: evalNum ? `Eval ${evalNum}` : `Slot ${slot}`,
        display_label: evalNum ? `Evaluación ${evalNum}` : '',
        plan_item_id: it ? it.id : null,
        parent_item_id: it ? it.parent_item_id || null : null,
        topic_competency: it ? it.topic_competency : '',
        short_label: it ? (it.short_label || it.topic_competency.slice(0, 22)) : '',
        activity_name: it ? it.activity_name : '',
        max_points: maxPts,
        weight_percent: weightPct,
        evaluation_date: it ? it.evaluation_date : null,
        eval_status: it ? (it.eval_status || 'programada') : null,
        observation_note: it ? (it.observation_note || '') : '',
        is_active_in_calc: it ? Boolean(it.is_active_in_calc) : false
      })
    }

    const plannedColumns = columns.filter(c => Boolean(c.plan_item_id))
    const activePlanned = plannedColumns.filter(c => c.is_active_in_calc !== false && c.eval_status !== 'no_aplicada')
    const plannedPoints = Number(activePlanned.reduce((s, c) => s + Number(c.max_points || 0), 0).toFixed(2))
    const plannedPercent = Number(activePlanned.reduce((s, c) => s + Number(c.weight_percent || 0), 0).toFixed(2))

    const observations = observationsRaw.map(r => ({
      ...r,
      eval_label: r.plan_item_slot && evalNumberBySlot[Number(r.plan_item_slot)]
        ? `Evaluación ${evalNumberBySlot[Number(r.plan_item_slot)]}`
        : null,
      author_name: `${r.author_first_name || ''} ${r.author_last_name || ''}`.trim() || r.author_username || 'Docente'
    }))

    const entriesByStudent = {}
    for (const e of entries) {
      if (!entriesByStudent[e.student_id]) entriesByStudent[e.student_id] = {}
      entriesByStudent[e.student_id][Number(e.slot_index)] = e.raw_value || ''
    }

    const summaryByStudent = {}
    for (const s of summaries) {
      summaryByStudent[s.student_id] = s
    }

    const rows = students.map((st, idx) => {
      const cells = {}
      for (let slot = 1; slot <= 10; slot++) {
        cells[slot] = entriesByStudent[st.id]?.[slot] || ''
      }
      const sum = summaryByStudent[st.id] || {}
      return {
        row_num: idx + 1,
        student_id: st.id,
        dni: formatCleanDni(st.national_id || st.student_id || ''),
        full_name: `${st.last_name || ''} ${st.first_name || ''}`.trim(),
        first_name: st.first_name || '',
        last_name: st.last_name || '',
        cells,
        accumulated_score: sum.accumulated_score !== undefined && sum.accumulated_score !== null ? Number(sum.accumulated_score) : null,
        bonus_points: Number(sum.bonus_points || 0),
        adjustment_points: Number(sum.adjustment_points || 0),
        final_cohort_value: sum.final_cohort_value || '',
        mppe_literal: sum.mppe_literal || '',
        is_manual_override: Boolean(sum.is_manual_override),
        pedagogical_observation: sum.pedagogical_observation || ''
      }
    })

    const teacherFullName = `${cs.teacher_last_name || ''} ${cs.teacher_first_name || ''}`.trim() ||
      `${user?.last_name || ''} ${user?.first_name || ''}`.trim() || 'Docente Titular'

    return {
      meta: {
        class_subject_id: cs.id,
        class_id: cs.class_id,
        subject_id: cs.subject_id,
        subject_name: cs.subject_name,
        subject_code: cs.subject_code,
        class_name: cs.class_name || `${cs.grade_name || ''} ${cs.section || ''}`.trim(),
        grade_name: cs.grade_name,
        section: cs.section,
        education_level: cs.education_level || (gradingMode === 'qualitative' ? 'primaria' : 'media_general'),
        grading_mode: gradingMode,
        moment,
        academic_year: year?.name || '2026-2027',
        teacher_name: teacherFullName,
        teacher_initials: getTeacherInitials(teacherFullName),
        institution: {
          name: inst?.name || 'Unidad Educativa Santa Luisa',
          dea_code: inst?.accreditation_no || 'S0098D0101',
          rif: inst?.tax_id || 'J-31562801-5',
          location: 'Caracas - Distrito Capital'
        }
      },
      columns,
      planned_columns: plannedColumns,
      plan_summary: {
        planned_count: plannedColumns.length,
        planned_points: plannedPoints,
        planned_percent: plannedPercent,
        remaining_points: Number(Math.max(0, 20 - plannedPoints).toFixed(2)),
        remaining_percent: Number(Math.max(0, 100 - plannedPercent).toFixed(2))
      },
      observations,
      rows,
      acronyms: {
        allowed: gradingMode === 'qualitative' ? QUALITATIVE_ACRONYMS : QUANTITATIVE_ACRONYMS,
        literals: MPPE_LITERALS
      }
    }
  }

  async create(data, params) {
    const user = params?.user
    const classSubjectId = Number(data.class_subject_id)
    const moment = [1, 2, 3].includes(Number(data.moment)) ? Number(data.moment) : 1
    const cs = await this._resolveClassSubject(user, classSubjectId)
    const gradingMode = cs.grading_mode === 'qualitative' ? 'qualitative' : 'quantitative'

    const currentYear = await this.db('school.academic_years')
      .orderBy('is_current', 'desc')
      .orderBy('id', 'asc')
      .first()
    const yearId = currentYear?.id || null

    // 1. Optional column active toggles (checkboxes C1..C10)
    if (Array.isArray(data.column_toggles)) {
      for (const tog of data.column_toggles) {
        const slot = Number(tog.slot_index)
        if (slot >= 1 && slot <= 10) {
          await this.db('school.evaluation_plan_items')
            .where({ class_subject_id: classSubjectId, moment, slot_index: slot, is_deleted: false })
            .update({ is_active_in_calc: Boolean(tog.is_active_in_calc), updated_at: this.db.fn.now() })
        }
      }
    }

    const planItems = await this.db('school.evaluation_plan_items')
      .where({ class_subject_id: classSubjectId, moment, is_deleted: false })
      .orderBy('slot_index', 'asc')
    const itemBySlot = {}
    for (const it of planItems) itemBySlot[Number(it.slot_index)] = it

    // 2. Upsert cell entries (+ auto-log NP non-delivery observations cleanly without duplicates)
    const touchedStudentIds = new Set()
    const npRecordsToLog = []
    const allowedQual = new Set(['C', 'P', 'I', 'NE', 'NA', ''])
    if (Array.isArray(data.entries)) {
      for (const entry of data.entries) {
        const studentId = Number(entry.student_id)
        const slot = Number(entry.slot_index)
        if (!studentId || slot < 1 || slot > 10) continue
        touchedStudentIds.add(studentId)

        const rawClean = String(entry.raw_value ?? '').trim().toUpperCase()
        let numericVal = null

        if (gradingMode === 'qualitative') {
          if (!allowedQual.has(rawClean)) {
            throw new BadRequest(`Acrónimo no permitido "${rawClean}" en Evaluación ${slot}. Use C, P, I, NE o NA.`)
          }
          if (rawClean === 'C') numericVal = 20
          else if (rawClean === 'P') numericVal = 14
          else if (rawClean === 'I') numericVal = 9
        } else {
          if (rawClean && rawClean !== 'NP' && rawClean !== 'NA') {
            const parsed = Number(rawClean.replace(',', '.'))
            if (Number.isNaN(parsed) || parsed < 0 || parsed > 20) {
              throw new BadRequest(`Calificación inválida "${rawClean}" en Evaluación ${slot}. Use valores del 0 al 20, NP (No Presentó) o NA (No Asistió).`)
            }
            numericVal = parsed
          } else if (rawClean === 'NP') {
            numericVal = 0
            npRecordsToLog.push({ studentId, slot, planItem: itemBySlot[slot] || null })
          }
        }

        await this.db('school.linear_gradebook_entries')
          .insert({
            class_subject_id: classSubjectId,
            student_id: studentId,
            academic_year_id: yearId,
            moment,
            plan_item_id: itemBySlot[slot]?.id || null,
            slot_index: slot,
            raw_value: rawClean || null,
            numeric_value: numericVal,
            updated_by: user?.id || null,
            updated_at: this.db.fn.now()
          })
          .onConflict(['class_subject_id', 'student_id', 'moment', 'slot_index'])
          .merge({
            plan_item_id: itemBySlot[slot]?.id || null,
            raw_value: rawClean || null,
            numeric_value: numericVal,
            updated_by: user?.id || null,
            updated_at: this.db.fn.now()
          })
      }
    }

    // Auto-record auditable observation for every NP (No Presentó / No Entregó -> 0.00 pts)
    if (npRecordsToLog.length > 0) {
      try {
        const studentIds = [...new Set(npRecordsToLog.map(r => r.studentId))]
        const studentRows = await this.db('school.students')
          .whereIn('id', studentIds)
          .select('id', 'first_name', 'last_name', 'national_id')
        const stMap = new Map(studentRows.map(s => [Number(s.id), s]))
        const existingObs = await this.db('school.gradebook_observations')
          .where({ class_subject_id: classSubjectId, moment, is_deleted: false })
          .select('observation_text')
        const existingTexts = new Set(existingObs.map(o => String(o.observation_text || '').trim()))

        for (const rec of npRecordsToLog) {
          const st = stMap.get(rec.studentId)
          const stName = st ? `${st.last_name || ''} ${st.first_name || ''}`.trim() : `Estudiante #${rec.studentId}`
          const evalOrder = planItems.findIndex(p => Number(p.slot_index) === rec.slot) + 1 || rec.slot
          const evalTopic = rec.planItem?.topic_competency ? ` (${rec.planItem.topic_competency})` : ''
          const obsText = `${stName} — No entregó / No presentó Evaluación ${evalOrder}${evalTopic}. Asignado automáticamente 0,00 pts (NP).`
          if (!existingTexts.has(obsText)) {
            await this.db('school.gradebook_observations').insert({
              class_subject_id: classSubjectId,
              moment,
              plan_item_id: rec.planItem?.id || null,
              category: 'no_presento',
              observation_text: obsText,
              created_by: user?.id || null
            })
            existingTexts.add(obsText)
          }
        }
      } catch (obsErr) {
        console.warn('[linear-gradebook] Could not auto-log NP observation:', obsErr.message)
      }
    }

    // 3. Upsert summaries (bonus_points, adjustment_points, optional manual final override)
    const summaryOverrides = {}
    if (Array.isArray(data.summaries)) {
      for (const s of data.summaries) {
        const sid = Number(s.student_id)
        if (!sid) continue
        touchedStudentIds.add(sid)
        summaryOverrides[sid] = s
      }
    }

    // If column toggles changed, recalculate for all students in this class
    if (Array.isArray(data.column_toggles) && data.column_toggles.length > 0) {
      const classStudents = await this.db('school.students')
        .where({ current_class_id: cs.class_id, is_deleted: false })
        .select('id')
      for (const st of classStudents) touchedStudentIds.add(st.id)
    }

    const activeSlots = planItems.length > 0
      ? planItems.filter(it => it.is_active_in_calc !== false).map(it => Number(it.slot_index))
      : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

    for (const studentId of touchedStudentIds) {
      const studentEntries = await this.db('school.linear_gradebook_entries')
        .where({ class_subject_id: classSubjectId, student_id: studentId, moment })
      const cellsMap = {}
      for (const e of studentEntries) cellsMap[Number(e.slot_index)] = e.raw_value || ''

      const existingSum = await this.db('school.linear_gradebook_summaries')
        .where({ class_subject_id: classSubjectId, student_id: studentId, moment })
        .first()

      const ov = summaryOverrides[studentId] || {}
      const bonusPoints = ov.bonus_points !== undefined ? Number(ov.bonus_points || 0) : Number(existingSum?.bonus_points || 0)
      const adjPoints = ov.adjustment_points !== undefined ? Number(ov.adjustment_points || 0) : Number(existingSum?.adjustment_points || 0)
      const isManual = ov.is_manual_override !== undefined ? Boolean(ov.is_manual_override) : Boolean(existingSum?.is_manual_override)
      const obs = ov.pedagogical_observation !== undefined ? (ov.pedagogical_observation || null) : (existingSum?.pedagogical_observation || null)

      const calc = gradingMode === 'qualitative'
        ? computeQualitativeSummary(cellsMap, activeSlots)
        : computeQuantitativeSummary(cellsMap, planItems, bonusPoints, adjPoints)

      let finalValue = calc.final_cohort_value
      let mppeLiteral = calc.mppe_literal

      if (isManual && ov.final_cohort_value !== undefined && String(ov.final_cohort_value).trim() !== '') {
        finalValue = String(ov.final_cohort_value).trim().toUpperCase()
        if (gradingMode === 'qualitative' && ['A', 'B', 'C', 'D', 'E'].includes(finalValue)) {
          mppeLiteral = finalValue
        } else if (gradingMode === 'quantitative' && !Number.isNaN(Number(finalValue))) {
          mppeLiteral = computeQuantitativeMppeLetter(Number(finalValue))
        }
      } else if (isManual && existingSum?.final_cohort_value) {
        finalValue = existingSum.final_cohort_value
        mppeLiteral = existingSum.mppe_literal || mppeLiteral
      }

      await this.db('school.linear_gradebook_summaries')
        .insert({
          class_subject_id: classSubjectId,
          student_id: studentId,
          academic_year_id: yearId,
          moment,
          accumulated_score: calc.accumulated_score,
          bonus_points: bonusPoints,
          adjustment_points: adjPoints,
          final_cohort_value: finalValue || null,
          mppe_literal: mppeLiteral || null,
          is_manual_override: isManual,
          pedagogical_observation: obs,
          updated_by: user?.id || null,
          updated_at: this.db.fn.now()
        })
        .onConflict(['class_subject_id', 'student_id', 'moment'])
        .merge({
          accumulated_score: calc.accumulated_score,
          bonus_points: bonusPoints,
          adjustment_points: adjPoints,
          final_cohort_value: finalValue || null,
          mppe_literal: mppeLiteral || null,
          is_manual_override: isManual,
          pedagogical_observation: obs,
          updated_by: user?.id || null,
          updated_at: this.db.fn.now()
        })
    }

    return this.find({ user, query: { class_subject_id: classSubjectId, moment } })
  }
}

module.exports = function (app) {
  const db = app.get('knexClient')
  const service = new LinearGradebookService(db)
  app.use('linear-gradebook', service)

  app.service('linear-gradebook').hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher', 'parent', 'student')],
      create: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')]
    }
  })

  const resolveAuthorizedUser = async (req, res) => {
    const authHeader = req.headers.authorization || ''
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Autenticación requerida.' })
      return null
    }
    try {
      const payload = await app.service('authentication').verifyAccessToken(authHeader.slice(7))
      const user = await db('school.users').where({ id: payload.sub, is_deleted: false }).first()
      if (!user || !['admin', 'coordinator', 'control_estudio', 'teacher'].includes(user.role)) {
        res.status(403).json({ error: 'No autorizado para gestionar plantillas de calificaciones.' })
        return null
      }
      return user
    } catch (_) {
      res.status(401).json({ error: 'Token inválido o expirado.' })
      return null
    }
  }

  // Standardized Excel (.xlsx) Template Download pre-filled with enrolled students & planned columns
  app.get('/linear-gradebook/template', async (req, res) => {
    try {
      const user = await resolveAuthorizedUser(req, res)
      if (!user) return

      const classSubjectId = Number(req.query.class_subject_id)
      const moment = Math.min(3, Math.max(1, Number(req.query.moment || 1)))
      if (!classSubjectId) {
        return res.status(400).json({ error: 'Se requiere class_subject_id.' })
      }

      const data = await service.find({ user, query: { class_subject_id: classSubjectId, moment } })
      const meta = data.meta || {}
      const cols = data.columns || []
      const rows = data.rows || []
      const isQual = meta.grading_mode === 'qualitative'

      const headerRow = [
        'N°',
        'ID_SISTEMA',
        'DNI / C.I.',
        'Apellidos y Nombres',
        ...cols.map(c => {
          const weightTag = !isQual && Number(c.max_points || 0) > 0 ? ` (${c.weight_percent}% · ${c.max_points}p)` : ''
          return `${c.display_label}${weightTag}`
        }),
        'Aprec. (+)',
        'Ajuste 6696',
        'Definitiva'
      ]

      const sheetData = [
        ['NEXUS ACADEMIX · PLANTILLA OFICIAL DE CALIFICACIONES'],
        [
          `Materia: ${meta.subject_name || ''}`,
          `Sección: ${meta.class_name || ''}`,
          `Momento: ${moment}°`,
          `Escala: ${isQual ? 'Cualitativa (C/P/I/NE/NA)' : 'Cuantitativa (0–20 / NP / NA)'}`,
          `Año: ${meta.academic_year || '2026-2027'}`
        ],
        [],
        headerRow,
        ...rows.map(r => [
          r.row_num,
          r.student_id,
          r.dni || '',
          toSpanishTitleCase(r.full_name || ''),
          ...cols.map(c => r.cells?.[c.slot_index] ?? ''),
          !isQual && r.bonus_points ? Number(r.bonus_points) : '',
          !isQual && r.adjustment_points ? Number(r.adjustment_points) : '',
          r.final_cohort_value || ''
        ])
      ]

      const ws = XLSX.utils.aoa_to_sheet(sheetData)
      ws['!cols'] = [
        { wch: 5 },
        { wch: 11 },
        { wch: 18 },
        { wch: 36 },
        ...cols.map(() => ({ wch: 20 })),
        { wch: 12 },
        { wch: 13 },
        { wch: 12 }
      ]

      const instructions = [
        ['INSTRUCCIONES DE LLENADO — NEXUS ACADEMIX'],
        ['1. No modifique la columna ID_SISTEMA ni elimine la fila de encabezados (Fila 4).'],
        ['2. No duplique estudiantes: el importador bloqueará automáticamente cualquier fila duplicada por ID o Cédula/DNI.'],
        [isQual
          ? '3. Valores válidos por evaluación: C (Consolidado), P (En Proceso), I (Iniciado), NE (No Evaluado), NA (No Asistió).'
          : '3. Valores válidos por evaluación: números del 0 al 20 (decimales con punto o coma), NP (No Presentó = 0 pts), o NA (Pendiente 6696).'],
        ['4. Los campos Aprec. (+) y Ajuste 6696 aceptan valores numéricos entre -5 y +5.'],
        ['5. La columna Definitiva se recalcula automáticamente al importar según la ponderación del Plan de Evaluación.'],
        ['6. Guarde el archivo como .xlsx o .csv y súbalo desde el botón "Importar Excel" en /grades.']
      ]
      const wsInfo = XLSX.utils.aoa_to_sheet(instructions)
      wsInfo['!cols'] = [{ wch: 95 }]

      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Calificaciones')
      XLSX.utils.book_append_sheet(wb, wsInfo, 'Instrucciones')

      const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })
      const safeName = String(`${meta.subject_name || 'materia'}_${meta.class_name || 'seccion'}_M${moment}`)
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .slice(0, 80)

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      res.setHeader('Content-Disposition', `attachment; filename="Plantilla_Notas_${safeName}.xlsx"`)
      return res.send(buf)
    } catch (err) {
      const code = err?.code && Number(err.code) >= 400 && Number(err.code) < 600 ? Number(err.code) : 500
      return res.status(code).json({ error: err?.message || 'Error al generar la plantilla Excel.' })
    }
  })

  // Bulk Excel / CSV Import with Strict Validation & Anti-Duplication Check
  app.post('/linear-gradebook/import', async (req, res) => {
    try {
      const user = await resolveAuthorizedUser(req, res)
      if (!user) return

      const classSubjectId = Number(req.body?.class_subject_id)
      const moment = Math.min(3, Math.max(1, Number(req.body?.moment || 1)))
      const dryRun = req.body?.dry_run !== false
      const contentBase64 = String(req.body?.content_base64 || '')

      if (!classSubjectId || !contentBase64) {
        return res.status(400).json({ error: 'Se requiere class_subject_id y el archivo codificado en base64.' })
      }

      const rawBase64 = contentBase64.includes(',') ? contentBase64.split(',').pop() : contentBase64
      const buf = Buffer.from(rawBase64, 'base64')
      if (!buf.length) {
        return res.status(400).json({ error: 'El archivo recibido está vacío.' })
      }

      const current = await service.find({ user, query: { class_subject_id: classSubjectId, moment } })
      const meta = current.meta || {}
      const cols = current.columns || []
      const roster = current.rows || []
      const isQual = meta.grading_mode === 'qualitative'

      const wb = XLSX.read(buf, { type: 'buffer' })
      const targetSheet = wb.SheetNames.includes('Calificaciones') ? 'Calificaciones' : wb.SheetNames[0]
      if (!targetSheet) {
        return res.status(400).json({ error: 'El archivo no contiene hojas válidas.' })
      }

      const matrix = XLSX.utils.sheet_to_json(wb.Sheets[targetSheet], { header: 1, defval: '' })
      if (!matrix.length) {
        return res.status(400).json({ error: 'La hoja de cálculo está vacía.' })
      }

      // Locate header row dynamically (looks for ID_SISTEMA or DNI / C.I. or Apellidos)
      let headerIdx = -1
      for (let i = 0; i < Math.min(10, matrix.length); i++) {
        const line = (matrix[i] || []).map(v => String(v || '').trim().toUpperCase())
        if (line.some(c => c === 'ID_SISTEMA' || c.includes('DNI') || c.includes('C.I') || c.includes('APELLIDOS'))) {
          headerIdx = i
          break
        }
      }
      if (headerIdx < 0) {
        return res.status(400).json({
          error: 'Formato no reconocido. Descargue primero la Plantilla Excel oficial desde este módulo y no elimine la fila de encabezados.'
        })
      }

      const headers = (matrix[headerIdx] || []).map(v => String(v || '').trim())
      const idColIdx = headers.findIndex(h => h.toUpperCase() === 'ID_SISTEMA')
      const dniColIdx = headers.findIndex(h => h.toUpperCase().includes('DNI') || h.toUpperCase().includes('C.I'))
      const nameColIdx = headers.findIndex(h => h.toUpperCase().includes('APELLIDOS') || h.toUpperCase().includes('NOMBRE'))
      const bonusColIdx = headers.findIndex(h => h.toUpperCase().includes('APREC'))
      const adjColIdx = headers.findIndex(h => h.toUpperCase().includes('AJUSTE'))

      // Map planned columns by display_label prefix (e.g. "Evaluación 1" / "Ev. 1")
      const evalColMappings = cols.map(col => {
        const labelLow = String(col.display_label || '').toLowerCase()
        const idx = headers.findIndex(h => {
          const hl = h.toLowerCase()
          return hl.startsWith(labelLow) || hl.startsWith(`ev. ${col.eval_number}`) || hl.startsWith(`ev ${col.eval_number}`)
        })
        return { col, colIdx: idx }
      }).filter(m => m.colIdx >= 0)

      if (!evalColMappings.length) {
        return res.status(400).json({
          error: 'No se encontraron columnas de evaluación coincidentes con el Plan de Evaluación actual de este momento.'
        })
      }

      const byId = new Map()
      const byDni = new Map()
      for (const s of roster) {
        byId.set(Number(s.student_id), s)
        const dniKey = normalizeDniKey(s.dni)
        if (dniKey) byDni.set(dniKey, s)
      }

      const seenStudentRows = new Map()
      const errors = []
      const warnings = []
      const changesToSave = []
      const summariesToSave = []
      const previewRows = []
      let matchedStudents = 0
      let changedCells = 0
      let duplicatesCount = 0

      for (let r = headerIdx + 1; r < matrix.length; r++) {
        const rowArr = matrix[r] || []
        const excelRowNum = r + 1
        const hasAnyContent = rowArr.some(cell => String(cell ?? '').trim() !== '')
        if (!hasAnyContent) continue

        const rawId = idColIdx >= 0 ? String(rowArr[idColIdx] ?? '').trim() : ''
        const rawDni = dniColIdx >= 0 ? String(rowArr[dniColIdx] ?? '').trim() : ''
        const rawName = nameColIdx >= 0 ? String(rowArr[nameColIdx] ?? '').trim() : ''

        let student = null
        if (rawId && !Number.isNaN(Number(rawId))) {
          student = byId.get(Number(rawId)) || null
        }
        if (!student && rawDni) {
          student = byDni.get(normalizeDniKey(rawDni)) || null
        }

        if (!student) {
          errors.push({
            row: excelRowNum,
            column: 'ID_SISTEMA / DNI',
            value: rawId || rawDni || rawName || '(vacío)',
            reason: 'Estudiante no encontrado en la nómina activa de esta sección.'
          })
          continue
        }

        // Anti-duplication check inside the uploaded file
        if (seenStudentRows.has(student.student_id)) {
          duplicatesCount++
          errors.push({
            row: excelRowNum,
            column: 'Duplicado',
            value: `${toSpanishTitleCase(student.full_name)} (${student.dni || student.student_id})`,
            reason: `Estudiante duplicado: ya aparece en la fila ${seenStudentRows.get(student.student_id)}.`
          })
          continue
        }
        seenStudentRows.set(student.student_id, excelRowNum)
        matchedStudents++

        let rowChangedCount = 0
        for (const { col, colIdx } of evalColMappings) {
          const rawVal = String(rowArr[colIdx] ?? '').trim()
          const upper = rawVal.toUpperCase()
          const existingVal = String(student.cells?.[col.slot_index] ?? '').trim().toUpperCase()

          if (upper !== '') {
            if (isQual) {
              if (!['C', 'P', 'I', 'NE', 'NA'].includes(upper)) {
                errors.push({
                  row: excelRowNum,
                  column: col.display_label,
                  value: rawVal,
                  reason: 'Valor inválido para escala cualitativa. Use C, P, I, NE o NA.'
                })
                continue
              }
            } else if (upper !== 'NP' && upper !== 'NA') {
              const num = Number(upper.replace(',', '.'))
              if (Number.isNaN(num) || num < 0 || num > 20) {
                errors.push({
                  row: excelRowNum,
                  column: col.display_label,
                  value: rawVal,
                  reason: 'Valor inválido para escala 0–20. Use número entre 0 y 20, NP o NA.'
                })
                continue
              }
            }
          }

          if (upper !== existingVal) {
            rowChangedCount++
            changedCells++
            changesToSave.push({
              student_id: student.student_id,
              slot_index: col.slot_index,
              raw_value: upper
            })
          }
        }

        // Validate optional special bonus / adjustment columns (quantitative only)
        if (!isQual && (bonusColIdx >= 0 || adjColIdx >= 0)) {
          const rawBonus = bonusColIdx >= 0 ? String(rowArr[bonusColIdx] ?? '').trim() : ''
          const rawAdj = adjColIdx >= 0 ? String(rowArr[adjColIdx] ?? '').trim() : ''
          let bonusNum = Number(student.bonus_points || 0)
          let adjNum = Number(student.adjustment_points || 0)
          let specialChanged = false

          if (rawBonus !== '') {
            const parsed = Number(rawBonus.replace(',', '.'))
            if (Number.isNaN(parsed) || parsed < -5 || parsed > 5) {
              errors.push({
                row: excelRowNum,
                column: 'Aprec. (+)',
                value: rawBonus,
                reason: 'Apreciación debe estar entre -5 y +5.'
              })
            } else if (parsed !== bonusNum) {
              bonusNum = parsed
              specialChanged = true
            }
          }

          if (rawAdj !== '') {
            const parsed = Number(rawAdj.replace(',', '.'))
            if (Number.isNaN(parsed) || parsed < -5 || parsed > 5) {
              errors.push({
                row: excelRowNum,
                column: 'Ajuste 6696',
                value: rawAdj,
                reason: 'Ajuste debe estar entre -5 y +5.'
              })
            } else if (parsed !== adjNum) {
              adjNum = parsed
              specialChanged = true
            }
          }

          if (specialChanged) {
            summariesToSave.push({
              student_id: student.student_id,
              bonus_points: bonusNum,
              adjustment_points: adjNum
            })
          }
        }

        if (rowChangedCount > 0) {
          previewRows.push({
            student_id: student.student_id,
            full_name: toSpanishTitleCase(student.full_name),
            dni: student.dni || '—',
            changed_cells: rowChangedCount
          })
        }
      }

      if (dryRun) {
        return res.json({
          dry_run: true,
          ok: errors.length === 0,
          matched_students: matchedStudents,
          changed_cells: changedCells,
          duplicates_count: duplicatesCount,
          errors,
          warnings,
          preview_rows: previewRows.slice(0, 20),
          mapped_columns: evalColMappings.map(m => m.col.display_label)
        })
      }

      if (errors.length > 0) {
        return res.status(400).json({
          dry_run: false,
          ok: false,
          error: `Se detectaron ${errors.length} error(es) de validación. Corrija el archivo antes de importar.`,
          errors,
          duplicates_count: duplicatesCount
        })
      }

      const updated = await service.create(
        {
          class_subject_id: classSubjectId,
          moment,
          entries: changesToSave,
          summaries: summariesToSave
        },
        { user }
      )

      return res.json({
        dry_run: false,
        ok: true,
        matched_students: matchedStudents,
        saved_cells: changesToSave.length,
        saved_summaries: summariesToSave.length,
        duplicates_count: 0,
        errors: [],
        gradebook: updated
      })
    } catch (err) {
      const code = err?.code && Number(err.code) >= 400 && Number(err.code) < 600 ? Number(err.code) : 500
      return res.status(code).json({ error: err?.message || 'Error al procesar el archivo Excel/CSV.' })
    }
  })
}
