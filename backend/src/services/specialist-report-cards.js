const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { resolveTeacherId, getTeacherClassSubjects, getTeacherCapabilities } = require('../lib/teacher-scope')
const { evaluateStudentsSolvencyMap } = require('../lib/solvency')

function normalizeQualitativeStatus(raw) {
  const s = String(raw || '').trim().toLowerCase()
  if (s === 'c' || s.startsWith('consolid')) return 'Consolidado'
  if (s === 'i' || s.startsWith('inic')) return 'Iniciado'
  return 'Proceso'
}

function statusToMetrics(qualStatus) {
  if (qualStatus === 'Consolidado') return { cpi: 'C', literal: 'A', numeric: 20 }
  if (qualStatus === 'Iniciado') return { cpi: 'I', literal: 'D', numeric: 9 }
  return { cpi: 'P', literal: 'C', numeric: 14 }
}

function parseJsonArray(val) {
  if (Array.isArray(val)) return val
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val)
      return Array.isArray(parsed) ? parsed : []
    } catch (_) {
      return []
    }
  }
  return []
}

function buildSnapshotFromBank(bankCompetencies, qualStatus) {
  return (bankCompetencies || []).map((item, idx) => {
    let val = 'P'
    if (qualStatus === 'Consolidado') val = 'C'
    else if (qualStatus === 'Iniciado') val = 'I'
    else val = item.achieved_in_process ? 'C' : 'P'
    return {
      code: item.code || `C${idx + 1}`,
      competency: item.label || item.competency || '',
      value: val
    }
  })
}

function buildDescriptiveNarrative({ gender, qualitativeStatus, competenciesSnapshot, bank }) {
  const isFemale = String(gender || '').trim().toLowerCase().startsWith('f')
  const subj = isFemale ? 'La estudiante' : 'El estudiante'
  const pron = isFemale ? 'ella' : 'él'
  const pronCap = isFemale ? 'Ella' : 'Él'
  const orient = isFemale ? 'orientada' : 'orientado'
  const entusiasmo = isFemale ? 'interés' : 'entusiasmo'

  const snap = parseJsonArray(competenciesSnapshot)
  const bankItems = parseJsonArray(bank?.competencies_json)

  // If teacher customized per-competency C/P/I values, craft a dynamic narrative from exact items
  if (snap.length > 0) {
    const achieved = snap.filter(i => String(i.value || '').toUpperCase() === 'C').map(i => i.competency || i.label).filter(Boolean)
    const inProcess = snap.filter(i => String(i.value || '').toUpperCase() === 'P').map(i => i.competency || i.label).filter(Boolean)
    const initiated = snap.filter(i => String(i.value || '').toUpperCase() === 'I').map(i => i.competency || i.label).filter(Boolean)
    const total = achieved.length + inProcess.length + initiated.length

    if (total > 0) {
      if (achieved.length === total) {
        return `${subj} ha consolidado la totalidad de las competencias del período: ${achieved.join('; ')}. Demuestra dominio autónomo de cada una de ellas; ${pron} aplica los recursos y herramientas con seguridad y responsabilidad.`
      }
      if (initiated.length === total) {
        return `${subj} se encuentra en etapa inicial del aprendizaje y aún no ha alcanzado las competencias del período. Requiere desarrollar: ${initiated.join('; ')}. ${pronCap} será ${orient} paso a paso en cada una de ellas.`
      }
      const parts = []
      if (achieved.length > 0) {
        parts.push(`${subj} participa con ${entusiasmo} en las actividades de clase y ya ha logrado: ${achieved.join('; ')}.`)
      } else {
        parts.push(`${subj} participa con ${entusiasmo} en las actividades del período.`)
      }
      if (inProcess.length > 0) {
        parts.push(`Requiere reforzar: ${inProcess.join('; ')}.`)
      }
      if (initiated.length > 0) {
        parts.push(`Requiere desarrollar con acompañamiento guiado: ${initiated.join('; ')}.`)
      }
      parts.push(`${pronCap} continúa en proceso de consolidación de las competencias del grado.`)
      return parts.join(' ')
    }
  }

  // Fallback to grade bank templates or bank indicators
  const status = normalizeQualitativeStatus(qualitativeStatus)
  if (bank) {
    if (status === 'Consolidado' && (isFemale ? bank.consolidado_template_f : bank.consolidado_template_m)) {
      return isFemale ? bank.consolidado_template_f : bank.consolidado_template_m
    }
    if (status === 'Proceso' && (isFemale ? bank.proceso_template_f : bank.proceso_template_m)) {
      return isFemale ? bank.proceso_template_f : bank.proceso_template_m
    }
    if (status === 'Iniciado' && (isFemale ? bank.iniciado_template_f : bank.iniciado_template_m)) {
      return isFemale ? bank.iniciado_template_f : bank.iniciado_template_m
    }
  }

  const fallbackSnap = buildSnapshotFromBank(bankItems, status)
  if (fallbackSnap.length > 0) {
    return buildDescriptiveNarrative({ gender, qualitativeStatus: status, competenciesSnapshot: fallbackSnap, bank: null })
  }

  if (status === 'Consolidado') {
    return `${subj} ha consolidado la totalidad de las competencias previstas para el período, demostrando dominio autónomo y responsabilidad.`
  }
  if (status === 'Iniciado') {
    return `${subj} se encuentra en etapa inicial del aprendizaje y será ${orient} paso a paso para desarrollar las competencias del período.`
  }
  return `${subj} participa con ${entusiasmo} en las actividades de clase y continúa en proceso de consolidación de las competencias del grado.`
}

async function assertTeacherSpecialistBoletaAccess(context) {
  if (!context.params?.provider) return context
  const user = context.params?.user
  if (user?.role === 'teacher') {
    const db = context.app.get('knexClient')
    const caps = await getTeacherCapabilities(db, user)
    if (!caps.can_access_specialist_boletas) {
      throw new Forbidden('Boletas de Especialistas solo está habilitado para docentes que imparten Educación Inicial o Primaria (Preescolar a 6to Grado).')
    }
    context.params._teacherCapabilities = caps
  }
  return context
}

class SpecialistCompetencyBanksService {
  constructor(db) {
    this.db = db
  }

  async find(params) {
    const query = params?.query || {}
    let q = this.db('school.specialist_competency_banks as scb')
      .leftJoin('school.classes as c', 'c.id', 'scb.class_id')
      .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
      .where('scb.is_deleted', false)
      .select('scb.*', 'c.name as class_name', 'g.name as grade_name', 'g.order_num')

    if (query.class_subject_id) q = q.where('scb.class_subject_id', Number(query.class_subject_id))
    if (query.class_id) q = q.where('scb.class_id', Number(query.class_id))
    if (query.moment) q = q.where('scb.moment', Number(query.moment))
    if (query.specialist_area) q = q.whereILike('scb.specialist_area', `%${query.specialist_area}%`)

    const data = await q.orderBy('g.order_num', 'asc').orderBy('scb.moment', 'asc')
    return { total: data.length, data }
  }

  async create(data, params) {
    const user = params?.user
    const csId = Number(data.class_subject_id)
    if (!csId) throw new BadRequest('class_subject_id es obligatorio para guardar el banco de competencias.')

    const moment = [1, 2, 3].includes(Number(data.moment)) ? Number(data.moment) : 1
    const area = String(data.specialist_area || 'Computación').trim()
    const cs = await this.db('school.class_subjects').where({ id: csId }).first()
    if (!cs) throw new NotFound('Cátedra/sección no encontrada')

    const currentYear = await this.db('school.academic_years').orderBy('is_current', 'desc').orderBy('id', 'asc').first()
    const competencies = parseJsonArray(data.competencies_json || data.competencies)
      .map((item, idx) => ({
        code: String(item.code || `C${idx + 1}`).trim(),
        label: String(item.label || item.competency || '').trim(),
        achieved_in_process: Boolean(item.achieved_in_process)
      }))
      .filter(i => i.label.length > 0)

    if (competencies.length === 0) {
      throw new BadRequest('Debe incluir al menos una competencia en el banco del grado.')
    }

    const fakeBank = { competencies_json: competencies }
    const tplCM = String(data.consolidado_template_m || '').trim() || buildDescriptiveNarrative({ gender: 'male', qualitativeStatus: 'Consolidado', competenciesSnapshot: buildSnapshotFromBank(competencies, 'Consolidado'), bank: fakeBank })
    const tplCF = String(data.consolidado_template_f || '').trim() || buildDescriptiveNarrative({ gender: 'female', qualitativeStatus: 'Consolidado', competenciesSnapshot: buildSnapshotFromBank(competencies, 'Consolidado'), bank: fakeBank })
    const tplPM = String(data.proceso_template_m || '').trim() || buildDescriptiveNarrative({ gender: 'male', qualitativeStatus: 'Proceso', competenciesSnapshot: buildSnapshotFromBank(competencies, 'Proceso'), bank: fakeBank })
    const tplPF = String(data.proceso_template_f || '').trim() || buildDescriptiveNarrative({ gender: 'female', qualitativeStatus: 'Proceso', competenciesSnapshot: buildSnapshotFromBank(competencies, 'Proceso'), bank: fakeBank })
    const tplIM = String(data.iniciado_template_m || '').trim() || buildDescriptiveNarrative({ gender: 'male', qualitativeStatus: 'Iniciado', competenciesSnapshot: buildSnapshotFromBank(competencies, 'Iniciado'), bank: fakeBank })
    const tplIF = String(data.iniciado_template_f || '').trim() || buildDescriptiveNarrative({ gender: 'female', qualitativeStatus: 'Iniciado', competenciesSnapshot: buildSnapshotFromBank(competencies, 'Iniciado'), bank: fakeBank })

    const existing = await this.db('school.specialist_competency_banks')
      .where({ class_subject_id: csId, moment, specialist_area: area, is_deleted: false })
      .first()

    let saved
    if (existing) {
      ;[saved] = await this.db('school.specialist_competency_banks')
        .where({ id: existing.id })
        .update({
          competencies_json: JSON.stringify(competencies),
          consolidado_template_m: tplCM,
          consolidado_template_f: tplCF,
          proceso_template_m: tplPM,
          proceso_template_f: tplPF,
          iniciado_template_m: tplIM,
          iniciado_template_f: tplIF,
          updated_by: user?.id || null,
          updated_at: this.db.fn.now()
        })
        .returning('*')
    } else {
      ;[saved] = await this.db('school.specialist_competency_banks')
        .insert({
          class_subject_id: csId,
          class_id: cs.class_id,
          academic_year_id: currentYear?.id || null,
          moment,
          specialist_area: area,
          competencies_json: JSON.stringify(competencies),
          consolidado_template_m: tplCM,
          consolidado_template_f: tplCF,
          proceso_template_m: tplPM,
          proceso_template_f: tplPF,
          iniciado_template_m: tplIM,
          iniciado_template_f: tplIF,
          updated_by: user?.id || null
        })
        .returning('*')
    }

    // Optionally regenerate all existing student reports in this grade/moment using the updated bank
    if (data.regenerate_reports === true) {
      const existingReports = await this.db('school.specialist_report_cards as src')
        .leftJoin('school.students as st', 'st.id', 'src.student_id')
        .where({ 'src.class_subject_id': csId, 'src.moment': moment, 'src.specialist_area': area, 'src.is_deleted': false })
        .whereNotNull('src.student_id')
        .select('src.id', 'src.qualitative_status', 'st.gender')

      for (const rep of existingReports) {
        const qStatus = normalizeQualitativeStatus(rep.qualitative_status || 'Proceso')
        const snap = buildSnapshotFromBank(competencies, qStatus)
        const narrative = buildDescriptiveNarrative({ gender: rep.gender, qualitativeStatus: qStatus, competenciesSnapshot: snap, bank: saved })
        await this.db('school.specialist_report_cards')
          .where({ id: rep.id })
          .update({
            competencies_snapshot: JSON.stringify(snap),
            qualitative_summary: narrative,
            updated_at: this.db.fn.now()
          })
      }
    }

    return saved
  }
}

class SpecialistReportCardsService {
  constructor(db) {
    this.db = db
  }

  async find(params) {
    const query = params?.query || {}
    const user = params?.user

    let q = this.db('school.specialist_report_cards as src')
      .leftJoin('school.students as st', 'st.id', 'src.student_id')
      .leftJoin('school.classes as c', 'c.id', 'src.class_id')
      .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
      .leftJoin('school.teachers as t', 't.id', 'src.teacher_id')
      .leftJoin('school.academic_attachments as aa', function () {
        this.on('aa.id', '=', 'src.attachment_id').andOnVal('aa.is_deleted', '=', false)
      })
      .where('src.is_deleted', false)
      .select(
        'src.*',
        'st.first_name as student_first_name',
        'st.last_name as student_last_name',
        'st.national_id as student_dni',
        'st.student_id as student_code',
        this.db.raw('st.gender::text as student_gender'),
        'c.name as class_name',
        'g.name as grade_name',
        'g.order_num as grade_order',
        'g.education_level',
        't.first_name as teacher_first_name',
        't.last_name as teacher_last_name',
        'aa.file_name as attachment_file_name',
        'aa.mime_type as attachment_mime_type',
        'aa.file_size as attachment_file_size',
        'aa.external_url as attachment_external_url'
      )

    if (user?.role === 'teacher') {
      const teacherId = await resolveTeacherId(this.db, user)
      const assigned = await getTeacherClassSubjects(this.db, teacherId)
      const basicClassIds = [...new Set(
        assigned
          .filter(a => ['inicial', 'primaria'].includes(a.education_level))
          .map(a => a.class_id)
          .filter(Boolean)
      )]
      q = q.where(function () {
        this.whereNull('g.education_level').orWhereIn('g.education_level', ['inicial', 'primaria'])
      }).andWhere(function () {
        this.where('src.created_by', user.id)
        if (teacherId) this.orWhere('src.teacher_id', teacherId)
        if (basicClassIds.length) this.orWhereIn('src.class_id', basicClassIds)
      })
    } else if (user?.role === 'student') {
      const st = await this.db('school.students').where({ user_id: user.id }).first()
      q = q.where('src.status', 'publicada').andWhere(function () {
        this.where('src.student_id', st ? st.id : -1)
        if (st?.current_class_id) {
          this.orWhere(function () {
            this.whereNull('src.student_id').andWhere('src.class_id', st.current_class_id)
          })
        }
      })
    } else if (user?.role === 'parent') {
      const parent = await this.db('school.parents').where({ user_id: user.id }).first()
      const links = parent ? await this.db('school.student_parents').where({ parent_id: parent.id }).select('student_id') : []
      const ids = links.map(l => l.student_id)
      q = q.where('src.status', 'publicada').whereIn('src.student_id', ids.length ? ids : [-1])
    }

    if (query.moment) q = q.where('src.moment', Number(query.moment))
    if (query.class_id) q = q.where('src.class_id', Number(query.class_id))
    if (query.class_subject_id) q = q.where('src.class_subject_id', Number(query.class_subject_id))
    if (query.specialist_area) q = q.whereILike('src.specialist_area', `%${query.specialist_area}%`)

    const rawRows = (query.class_id || query.class_subject_id)
      ? await q.orderByRaw('LOWER(COALESCE(st.last_name, \'\')) ASC, LOWER(COALESCE(st.first_name, \'\')) ASC, src.id ASC')
      : await q.orderBy('g.order_num', 'asc').orderByRaw('LOWER(COALESCE(st.last_name, \'\')) ASC, src.id DESC')

    const enforceSolvency = ['parent', 'student'].includes(user?.role)
    if (!enforceSolvency) {
      return { total: rawRows.length, data: rawRows }
    }

    const stIds = rawRows.map(r => r.student_id).filter(Boolean)
    const solvMap = await evaluateStudentsSolvencyMap(this.db, stIds)
    const data = rawRows.map(r => {
      const solv = solvMap.get(Number(r.student_id))
      const blocked = solv ? !solv.is_solvent : false
      return {
        ...r,
        solvency_blocked: blocked,
        solvency: solv || null,
        competencies_snapshot: blocked ? [] : r.competencies_snapshot,
        final_literal: blocked ? null : r.final_literal,
        qualitative_status: blocked ? null : r.qualitative_status,
        qualitative_summary: blocked ? null : r.qualitative_summary,
        observations: blocked ? null : r.observations,
        attachment_id: blocked ? null : r.attachment_id,
        attachment_external_url: blocked ? null : r.attachment_external_url
      }
    })
    return { total: data.length, data }
  }

  async create(data, params) {
    const user = params?.user
    const teacherId = user?.role === 'teacher' ? await resolveTeacherId(this.db, user) : (data.teacher_id ? Number(data.teacher_id) : null)
    const moment = [1, 2, 3].includes(Number(data.moment)) ? Number(data.moment) : 1
    const currentYear = await this.db('school.academic_years').orderBy('is_current', 'desc').orderBy('id', 'asc').first()

    // =========================================================================
    // ACTION: BULK UPSERT BY GRADE (Carga Masiva Grado por Grado + Banco)
    // =========================================================================
    if (data.action === 'bulk_upsert_grade') {
      const csId = Number(data.class_subject_id)
      if (!csId) throw new BadRequest('Debe seleccionar la cátedra/sección (class_subject_id).')
      const area = String(data.specialist_area || 'Computación').trim()
      const entries = Array.isArray(data.entries) ? data.entries : []
      if (entries.length === 0) throw new BadRequest('No se recibieron registros de estudiantes para guardar.')

      const cs = await this.db('school.class_subjects as cs')
        .leftJoin('school.classes as c', 'c.id', 'cs.class_id')
        .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
        .where('cs.id', csId)
        .select('cs.*', 'g.education_level')
        .first()
      if (!cs) throw new NotFound('Cátedra/sección no encontrada.')
      if (cs.education_level === 'media_general') {
        throw new BadRequest('Las boletas de especialistas aplican exclusivamente desde Educación Inicial hasta 6to Grado de Primaria.')
      }

      const bank = await this.db('school.specialist_competency_banks')
        .where({ class_subject_id: csId, moment, specialist_area: area, is_deleted: false })
        .first()
      const bankCompetencies = parseJsonArray(bank?.competencies_json)
      const studentIds = entries.map(e => Number(e.student_id)).filter(Boolean)
      const studentsRows = await this.db('school.students')
        .whereIn('id', studentIds)
        .select('id', this.db.raw('gender::text as gender'))
      const genderById = new Map(studentsRows.map(s => [Number(s.id), s.gender]))

      const planItems = await this.db('school.evaluation_plan_items')
        .where({ class_subject_id: csId, moment, is_deleted: false })
        .orderBy('slot_index', 'asc')

      const targetStatus = data.status === 'borrador' ? 'borrador' : 'publicada'
      const effectiveTeacherId = teacherId || cs.teacher_id || null

      let savedCount = 0
      await this.db.transaction(async (trx) => {
        for (const item of entries) {
          const stId = Number(item.student_id)
          if (!stId) continue
          const qualStatus = normalizeQualitativeStatus(item.qualitative_status || 'Proceso')
          const metrics = statusToMetrics(qualStatus)
          const stGender = genderById.get(stId) || 'male'

          const providedSnap = parseJsonArray(item.competencies_snapshot)
          const snap = providedSnap.length > 0 ? providedSnap : buildSnapshotFromBank(bankCompetencies, qualStatus)
          const summaryTxt = String(item.qualitative_summary || '').trim() ||
            buildDescriptiveNarrative({ gender: stGender, qualitativeStatus: qualStatus, competenciesSnapshot: snap, bank })
          const finalLit = String(item.final_literal || metrics.literal).trim().toUpperCase()
          const obs = item.observations !== undefined ? (String(item.observations || '').trim() || null) : null

          const existing = await trx('school.specialist_report_cards')
            .where({ class_subject_id: csId, student_id: stId, moment, specialist_area: area, is_deleted: false })
            .first()

          if (existing) {
            await trx('school.specialist_report_cards')
              .where({ id: existing.id })
              .update({
                competencies_snapshot: JSON.stringify(snap),
                final_literal: finalLit,
                qualitative_status: qualStatus,
                qualitative_summary: summaryTxt,
                observations: obs,
                status: item.status === 'borrador' ? 'borrador' : targetStatus,
                updated_at: trx.fn.now()
              })
          } else {
            await trx('school.specialist_report_cards').insert({
              class_subject_id: csId,
              class_id: cs.class_id,
              student_id: stId,
              teacher_id: effectiveTeacherId,
              academic_year_id: currentYear?.id || null,
              moment,
              specialist_area: area,
              mode: 'generated_from_competencies',
              competencies_snapshot: JSON.stringify(snap),
              final_literal: finalLit,
              qualitative_status: qualStatus,
              qualitative_summary: summaryTxt,
              observations: obs,
              status: item.status === 'borrador' ? 'borrador' : targetStatus,
              created_by: user?.id || null
            })
          }

          // Sync C / P / I standing into linear_gradebook
          for (const pi of planItems) {
            await trx('school.linear_gradebook_entries')
              .insert({
                class_subject_id: csId,
                student_id: stId,
                academic_year_id: currentYear?.id || null,
                moment,
                plan_item_id: pi.id,
                slot_index: pi.slot_index,
                raw_value: metrics.cpi,
                numeric_value: metrics.numeric,
                updated_by: user?.id || null,
                updated_at: trx.fn.now()
              })
              .onConflict(['class_subject_id', 'student_id', 'moment', 'slot_index'])
              .merge({
                raw_value: metrics.cpi,
                numeric_value: metrics.numeric,
                updated_by: user?.id || null,
                updated_at: trx.fn.now()
              })
          }

          await trx('school.linear_gradebook_summaries')
            .insert({
              class_subject_id: csId,
              student_id: stId,
              academic_year_id: currentYear?.id || null,
              moment,
              accumulated_score: metrics.numeric,
              bonus_points: 0,
              adjustment_points: 0,
              final_cohort_value: finalLit,
              mppe_literal: finalLit,
              is_manual_override: false,
              pedagogical_observation: summaryTxt,
              updated_by: user?.id || null,
              updated_at: trx.fn.now()
            })
            .onConflict(['class_subject_id', 'student_id', 'moment'])
            .merge({
              accumulated_score: metrics.numeric,
              final_cohort_value: finalLit,
              mppe_literal: finalLit,
              pedagogical_observation: summaryTxt,
              updated_by: user?.id || null,
              updated_at: trx.fn.now()
            })

          savedCount++
        }
      })

      return { saved: savedCount, class_subject_id: csId, moment, specialist_area: area }
    }

    // Action: generate directly from Linear Gradebook C1..C10 competencies
    let competenciesSnapshot = parseJsonArray(data.competencies_snapshot)
    let finalLiteral = data.final_literal || null
    const qualStatus = data.qualitative_status ? normalizeQualitativeStatus(data.qualitative_status) : null
    let qualSummary = data.qualitative_summary ? String(data.qualitative_summary).trim() : null

    if (data.action === 'generate_from_gradebook' && data.class_subject_id && data.student_id) {
      const csId = Number(data.class_subject_id)
      const stId = Number(data.student_id)
      const [planItems, entries, summary, stRow, bank] = await Promise.all([
        this.db('school.evaluation_plan_items')
          .where({ class_subject_id: csId, moment, is_deleted: false })
          .orderBy('slot_index', 'asc'),
        this.db('school.linear_gradebook_entries')
          .where({ class_subject_id: csId, student_id: stId, moment }),
        this.db('school.linear_gradebook_summaries')
          .where({ class_subject_id: csId, student_id: stId, moment })
          .first(),
        this.db('school.students').where({ id: stId }).select(this.db.raw('gender::text as gender')).first(),
        this.db('school.specialist_competency_banks')
          .where({ class_subject_id: csId, moment, is_deleted: false })
          .first()
      ])
      const entryMap = {}
      for (const e of entries) entryMap[Number(e.slot_index)] = e.raw_value || ''
      competenciesSnapshot = planItems.map(it => ({
        code: `C${it.slot_index}`,
        competency: it.topic_competency,
        value: entryMap[Number(it.slot_index)] || 'NE'
      }))
      if (!finalLiteral && summary?.mppe_literal) finalLiteral = summary.mppe_literal
      if (!qualSummary) {
        qualSummary = buildDescriptiveNarrative({
          gender: stRow?.gender || 'male',
          qualitativeStatus: qualStatus || 'Proceso',
          competenciesSnapshot,
          bank
        })
      }
    }

    const area = String(data.specialist_area || '').trim()
    if (!area) throw new BadRequest('El área especialista (ej. Computación, Inglés, Ed. Física) es obligatoria.')

    let classId = data.class_id ? Number(data.class_id) : null
    if (!classId && data.class_subject_id) {
      const cs = await this.db('school.class_subjects').where({ id: Number(data.class_subject_id) }).first()
      if (cs) classId = cs.class_id
    }

    // Validate level is Inicial or Primaria when classId is specified
    if (classId) {
      const cls = await this.db('school.classes as c')
        .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
        .where('c.id', classId)
        .select('g.education_level', 'g.grading_mode')
        .first()
      if (cls && cls.education_level === 'media_general') {
        throw new BadRequest('Las boletas de especialistas aplican exclusivamente desde Educación Inicial hasta 6to Grado de Primaria.')
      }
    }

    const [created] = await this.db('school.specialist_report_cards')
      .insert({
        class_subject_id: data.class_subject_id ? Number(data.class_subject_id) : null,
        class_id: classId,
        student_id: data.student_id ? Number(data.student_id) : null,
        teacher_id: teacherId,
        academic_year_id: currentYear?.id || null,
        moment,
        specialist_area: area,
        mode: data.mode || (data.attachment_id && competenciesSnapshot.length ? 'hybrid' : (data.attachment_id ? 'file_upload' : 'generated_from_competencies')),
        attachment_id: data.attachment_id ? Number(data.attachment_id) : null,
        competencies_snapshot: JSON.stringify(competenciesSnapshot),
        final_literal: finalLiteral,
        qualitative_status: qualStatus,
        qualitative_summary: qualSummary,
        observations: String(data.observations || '').trim() || null,
        status: data.status === 'publicada' ? 'publicada' : 'borrador',
        created_by: user?.id || null
      })
      .returning('*')

    return created
  }

  async patch(id, data, params) {
    const existing = await this.db('school.specialist_report_cards').where({ id: Number(id), is_deleted: false }).first()
    if (!existing) throw new NotFound('Boleta de especialista no encontrada')

    const payload = { updated_at: this.db.fn.now() }
    if (data.specialist_area !== undefined) payload.specialist_area = String(data.specialist_area).trim()
    if (data.attachment_id !== undefined) payload.attachment_id = data.attachment_id ? Number(data.attachment_id) : null
    if (data.competencies_snapshot !== undefined) payload.competencies_snapshot = JSON.stringify(parseJsonArray(data.competencies_snapshot))
    if (data.final_literal !== undefined) payload.final_literal = data.final_literal || null
    if (data.qualitative_status !== undefined) payload.qualitative_status = normalizeQualitativeStatus(data.qualitative_status)
    if (data.qualitative_summary !== undefined) payload.qualitative_summary = String(data.qualitative_summary || '').trim() || null
    if (data.observations !== undefined) payload.observations = String(data.observations || '').trim() || null
    if (data.status !== undefined) payload.status = data.status === 'publicada' ? 'publicada' : 'borrador'

    if (data.regenerate_summary === true && existing.student_id) {
      const [stRow, bank] = await Promise.all([
        this.db('school.students').where({ id: existing.student_id }).select(this.db.raw('gender::text as gender')).first(),
        existing.class_subject_id
          ? this.db('school.specialist_competency_banks')
              .where({ class_subject_id: existing.class_subject_id, moment: existing.moment, specialist_area: existing.specialist_area, is_deleted: false })
              .first()
          : null
      ])
      const targetQual = payload.qualitative_status || existing.qualitative_status || 'Proceso'
      const targetSnap = data.competencies_snapshot !== undefined
        ? parseJsonArray(data.competencies_snapshot)
        : buildSnapshotFromBank(parseJsonArray(bank?.competencies_json), targetQual)
      payload.competencies_snapshot = JSON.stringify(targetSnap)
      payload.qualitative_summary = buildDescriptiveNarrative({
        gender: stRow?.gender || 'male',
        qualitativeStatus: targetQual,
        competenciesSnapshot: targetSnap,
        bank
      })
      if (!data.final_literal) {
        payload.final_literal = statusToMetrics(targetQual).literal
      }
    }

    const [updated] = await this.db('school.specialist_report_cards').where({ id: Number(id) }).update(payload).returning('*')
    return updated
  }

  async remove(id) {
    const [removed] = await this.db('school.specialist_report_cards')
      .where({ id: Number(id) })
      .update({ is_deleted: true, updated_at: this.db.fn.now() })
      .returning('*')
    if (!removed) throw new NotFound('Boleta no encontrada')
    return removed
  }
}

module.exports = function (app) {
  const db = app.get('knexClient')
  app.use('specialist-report-cards', new SpecialistReportCardsService(db))
  app.use('specialist-competency-banks', new SpecialistCompetencyBanksService(db))

  app.service('specialist-report-cards').hooks({
    before: {
      all: [authenticateHook, assertTeacherSpecialistBoletaAccess],
      find: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher', 'parent', 'student')],
      create: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')],
      patch: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')],
      remove: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')]
    }
  })

  app.service('specialist-competency-banks').hooks({
    before: {
      all: [authenticateHook, assertTeacherSpecialistBoletaAccess],
      find: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')],
      create: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')]
    }
  })
}

module.exports.buildDescriptiveNarrative = buildDescriptiveNarrative
module.exports.buildSnapshotFromBank = buildSnapshotFromBank
module.exports.normalizeQualitativeStatus = normalizeQualitativeStatus
