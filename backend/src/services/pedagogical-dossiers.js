const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const PDFDocument = require('pdfkit')
const QRCode = require('qrcode')
const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { getTeacherClassSubjects } = require('../lib/teacher-scope')

const LOGO_COLEGIO_PATHS = [
  path.resolve(__dirname, '../../assets/logocolegio.png'),
  path.resolve(__dirname, '../../../frontend/public/logocolegio.png')
]
const LOGO_MPPE_PATH = path.resolve(__dirname, '../../assets/logomppe.png')
const DEFAULT_VERIFY_ORIGIN = process.env.FRONTEND_URL || 'https://preview-aiq6--school-management.amplify.app'

const DAY_NAMES_ES = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado'
}

const WEEK_TYPE_LABELS = {
  diagnostico: 'Diagnóstico',
  formativa: 'Formativa',
  sumativa: 'Evaluación Sumativa',
  superacion_6696: 'Superación Pedagógica (Circular 006696)',
  cierre: 'Entrega de Notas / Cierre',
  consejo: 'Consejo Docente'
}

const INSTRUMENT_TYPE_LABELS = {
  lista_cotejo: 'Lista de Cotejo',
  escala_estimacion: 'Escala de Estimación',
  rubrica_analitica: 'Rúbrica Analítica',
  rubrica_holistica: 'Rúbrica Holística',
  guia_observacion: 'Registro Descriptivo / Guía de Observación',
  registro_descriptivo: 'Registro Descriptivo',
  registro_anecdotico: 'Registro Anecdótico',
  prueba_escrita: 'Prueba Escrita',
  ninguno: 'No aplica (Formativa)'
}

const DEFAULT_GENERAL_SCALE_COMPUTING = [
  {
    criterion: '1. Dominio Conceptual y Contenido',
    indicator: 'Precisión de los datos, conceptos explicados y claridad técnica según el tema.',
    level_desc: 'Identifica, aplica y explica con rigor los conceptos técnicos correspondientes al año.',
    percent: 41.67,
    points: 2.5
  },
  {
    criterion: '2. Aplicación Práctica y Formato',
    indicator: 'Uso correcto de herramientas digitales (procesador de texto, presentaciones, diseño, archivos).',
    level_desc: 'Maqueta y ejecuta producciones digitales con jerarquía visual, orden y formato limpio.',
    percent: 25.00,
    points: 1.5
  },
  {
    criterion: '3. Seguimiento de Instrucciones',
    indicator: 'Cumplimiento de la estructura solicitada, nomenclatura de guardado y extensión pautada.',
    level_desc: 'Cumple íntegramente las pautas metodológicas e instrucciones del docente.',
    percent: 16.67,
    points: 1.0
  },
  {
    criterion: '4. Puntualidad y Uso del Laboratorio',
    indicator: 'Entrega dentro de la sesión de clase y uso responsable de la estación de trabajo.',
    level_desc: 'Concluye su práctica en el tiempo pautado y deja su equipo y puesto en orden.',
    percent: 16.66,
    points: 1.0
  }
]

const DEFAULT_GENERAL_SCALE_ORIENTATION = [
  {
    criterion: '1. Dominio Conceptual y Reflexión Crítica',
    indicator: 'Comprensión de valores ciudadanos, identidad, convivencia escolar y marco normativo (LOPNNA / CRBV).',
    level_desc: 'Argumenta con claridad y sentido crítico sobre identidad, empatía y resolución pacífica.',
    percent: 41.67,
    points: 2.5
  },
  {
    criterion: '2. Producción Colaborativa y Expresión',
    indicator: 'Calidad del producto grupal (decálogo, análisis de casos, campaña, exposición oral).',
    level_desc: 'Presenta propuestas creativas, organizadas y con excelente expresión oral y escrita.',
    percent: 25.00,
    points: 1.5
  },
  {
    criterion: '3. Seguimiento de Pautas y Trabajo en Equipo',
    indicator: 'Cumplimiento de roles asignados, escucha activa y organización de recursos de apoyo.',
    level_desc: 'Coopera activamente con sus compañeros y sigue todas las pautas metodológicas.',
    percent: 16.67,
    points: 1.0
  },
  {
    criterion: '4. Puntualidad, Respeto y Participación',
    indicator: 'Entrega oportuna y trato respetuoso durante debates, mesas redondas y exposiciones.',
    level_desc: 'Participa de forma asertiva, respetando opiniones diversas y tiempos de cierre.',
    percent: 16.66,
    points: 1.0
  }
]

const DEFAULT_TRAITS_4_COMPUTING = [
  { label: 'Responsabilidad y Puntualidad', description: 'Asiste puntualmente a las sesiones de laboratorio, entrega en los lapsos establecidos y porta adecuadamente el uniforme escolar.', points: 0.5 },
  { label: 'Hábitos de Trabajo y Seguridad', description: 'Sigue las normas de convivencia digital, mantiene el orden, la pulcritud y cuida los equipos y mobiliario del laboratorio.', points: 0.5 },
  { label: 'Convivencia, Cortesía y Respeto', description: 'Muestra trato respetuoso hacia el docente y sus compañeros, emplea vocabulario adecuado y trabaja cooperativamente.', points: 0.5 },
  { label: 'Participación e Iniciativa', description: 'Manifiesta interés activo en las actividades prácticas, formula preguntas pertinentes y demuestra autonomía en las herramientas.', points: 0.5 }
]

const DEFAULT_TRAITS_4_ORIENTATION = [
  { label: 'Responsabilidad y Puntualidad', description: 'Asiste puntualmente a las sesiones de Orientación, cumple con los acuerdos y porta adecuadamente el uniforme escolar.', points: 0.5 },
  { label: 'Escucha Activa y Empatía', description: 'Escucha con atención a sus compañeros, respeta turnos de palabra y muestra empatía ante diversas realidades.', points: 0.5 },
  { label: 'Convivencia, Cortesía y Respeto', description: 'Promueve el buen trato, evita conductas de acoso o exclusión y contribuye a un clima armónico en el aula.', points: 0.5 },
  { label: 'Participación e Iniciativa Ciudadana', description: 'Aporta ideas constructivas en los debates y demuestra liderazgo positivo y sentido de pertenencia escolar.', points: 0.5 }
]

const DEFAULT_TRAITS_8 = [
  { label: 'Responsabilidad en entregas', description: 'Cumple oportunamente con actividades y asignaciones.', points: 0.25 },
  { label: 'Puntualidad y asistencia', description: 'Asiste con regularidad y puntualidad a clases.', points: 0.25 },
  { label: 'Uso correcto del uniforme', description: 'Porta el uniforme reglamentario con pulcritud.', points: 0.25 },
  { label: 'Participación activa', description: 'Interviene con pertinencia y disposición en clase.', points: 0.25 },
  { label: 'Comportamiento y disciplina', description: 'Respeta las normas de convivencia escolar.', points: 0.25 },
  { label: 'Respeto y cortesía', description: 'Trata con respeto al docente y a sus compañeros.', points: 0.25 },
  { label: 'Orden y cuidado de recursos', description: 'Cuida el aula, equipos y materiales escolares.', points: 0.25 },
  { label: 'Trabajo colaborativo', description: 'Coopera de forma solidaria y constructiva.', points: 0.25 }
]

const PALETTE = {
  ink: '#0F172A',
  headerBg: '#1E293B',
  subHeaderBg: '#F1F5F9',
  zebraBg: '#F8FAFC',
  evalTint: '#E2E8F0',
  evalCellBg: '#F1F5F9',
  border: '#CBD5E1',
  borderDark: '#64748B',
  muted: '#475569',
  subtle: '#64748B'
}

function parseJson(val, fallback) {
  if (Array.isArray(val) || (val && typeof val === 'object')) return val
  if (typeof val === 'string') {
    try { return JSON.parse(val) } catch (_) { return fallback }
  }
  return fallback
}

function findFirstPath(paths) {
  for (const p of paths) {
    if (p && fs.existsSync(p)) return p
  }
  return null
}

function resolveImageInput(urlOrPath) {
  if (!urlOrPath) return null
  const s = String(urlOrPath).trim()
  if (!s) return null
  if (s.startsWith('data:image/')) {
    const idx = s.indexOf('base64,')
    if (idx !== -1) {
      try { return Buffer.from(s.slice(idx + 7), 'base64') } catch (_) { return null }
    }
    return null
  }
  if (s.startsWith('/uploads/')) {
    const p1 = path.resolve(__dirname, '../../public', s.slice(1))
    if (fs.existsSync(p1)) return p1
    const p2 = path.resolve(__dirname, '../../uploads', s.replace(/^\/uploads\//, ''))
    if (fs.existsSync(p2)) return p2
  }
  if (s.startsWith('/') && fs.existsSync(s)) return s
  return null
}

function fmtDateVE(val) {
  if (!val) return ''
  if (val instanceof Date && !isNaN(val.getTime())) {
    const pad = n => String(n).padStart(2, '0')
    return `${pad(val.getUTCDate())}/${pad(val.getUTCMonth() + 1)}/${val.getUTCFullYear()}`
  }
  const s = String(val).trim()
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) return `${m[3]}/${m[2]}/${m[1]}`
  return s
}

function fmtShortDate(val) {
  const full = fmtDateVE(val)
  return full ? full.slice(0, 10) : ''
}

function addDaysISO(isoDate, deltaDays) {
  const m = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return null
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + deltaDays))
  const pad = n => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

function normalizeGender(raw) {
  const g = String(raw || '').trim().toUpperCase()
  if (['M', 'MASCULINO', 'V', 'VARON', 'VARÓN', 'H', 'HOMBRE', 'MALE'].includes(g)) return 'M'
  if (['F', 'FEMENINO', 'HEMBRA', 'MUJER', 'FEMALE'].includes(g)) return 'F'
  return ''
}

function formatTime12(timeStr) {
  if (!timeStr) return ''
  const [hh, mm] = String(timeStr).split(':').map(Number)
  if (isNaN(hh)) return String(timeStr)
  const suffix = hh >= 12 ? 'PM' : 'AM'
  const h12 = hh % 12 === 0 ? 12 : hh % 12
  return `${h12}:${String(mm || 0).padStart(2, '0')} ${suffix}`
}

function makeVerificationCode(prefix) {
  return `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
}

async function authenticateExpressRequest(app, req) {
  const header = req.headers.authorization || ''
  let token = header.startsWith('Bearer ') ? header.slice(7).trim() : null
  if (!token && req.query?.token) token = String(req.query.token).trim()
  if (!token) return null
  try {
    const payload = await app.service('authentication').verifyAccessToken(token)
    const db = app.get('knexClient')
    const user = await db('school.users').where({ id: payload.sub, is_deleted: false }).first()
    return user || null
  } catch (_) {
    return null
  }
}

async function resolveClassSubjectScheduleLabel(db, cs) {
  const scheds = await db('school.schedules')
    .where({ class_id: cs.class_id, subject_id: cs.subject_id, is_deleted: false })
    .orderBy('day_of_week', 'asc')
    .orderBy('start_time', 'asc')
    .catch(() => [])
  if (!scheds.length) return { label: '', weekdays: [] }
  const byDay = {}
  for (const s of scheds) {
    const dow = Number(s.day_of_week)
    if (!byDay[dow]) byDay[dow] = { minStart: s.start_time, maxEnd: s.end_time }
    else {
      if (s.start_time < byDay[dow].minStart) byDay[dow].minStart = s.start_time
      if (s.end_time > byDay[dow].maxEnd) byDay[dow].maxEnd = s.end_time
    }
  }
  const dows = Object.keys(byDay).map(Number).sort((a, b) => a - b)
  const parts = dows.map(d => `${DAY_NAMES_ES[d] || `Día ${d}`} ${formatTime12(byDay[d].minStart)} a ${formatTime12(byDay[d].maxEnd)}`)
  return { label: parts.join(' / '), weekdays: dows }
}

class PedagogicalPlansService {
  constructor(db) {
    this.db = db
  }

  async _assertAccess(user, classSubjectId) {
    if (!classSubjectId) throw new BadRequest('Debe especificar class_subject_id')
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
        'cs.id', 'cs.class_id', 'cs.subject_id', 'cs.teacher_id',
        'c.name as class_name', 'c.section',
        'g.name as grade_name', 'g.education_level', 'g.grading_mode',
        's.name as subject_name', 's.code as subject_code',
        't.first_name as teacher_first_name', 't.last_name as teacher_last_name'
      )
      .first()
    if (!cs) throw new NotFound('Cátedra/sección no encontrada')
    return cs
  }

  async find(params) {
    const query = params?.query || {}
    const user = params?.user
    const classSubjectId = Number(query.class_subject_id)
    const moment = [1, 2, 3].includes(Number(query.moment)) ? Number(query.moment) : 1

    const cs = await this._assertAccess(user, classSubjectId)
    const isOrientation = /orientaci[oó]n/i.test(cs.subject_name || '')
    const isComputing = /computaci[oó]n|inform[aá]tica/i.test(cs.subject_name || '')

    const [planRow, schedInfo, evalItems, instruments, students] = await Promise.all([
      this.db('school.pedagogical_plans')
        .where({ class_subject_id: classSubjectId, moment, is_deleted: false })
        .first(),
      resolveClassSubjectScheduleLabel(this.db, cs),
      this.db('school.evaluation_plan_items')
        .where({ class_subject_id: classSubjectId, moment, is_deleted: false })
        .orderBy('slot_index', 'asc'),
      this.db('school.evaluation_instruments')
        .where({ class_subject_id: classSubjectId, is_deleted: false })
        .orderBy('evaluation_date', 'asc')
        .orderBy('id', 'asc'),
      this.db('school.students')
        .where({ current_class_id: cs.class_id, is_deleted: false, status: 'active' })
        .orderBy('last_name', 'asc')
        .orderBy('first_name', 'asc')
        .select('id', 'first_name', 'last_name', 'gender', 'national_id', 'student_id')
    ])

    let weeks = []
    if (planRow) {
      weeks = await this.db('school.pedagogical_plan_weeks')
        .where({ pedagogical_plan_id: planRow.id, is_deleted: false })
        .orderBy('week_number', 'asc')
        .orderBy('sort_order', 'asc')
    }

    const maleCount = students.filter(s => normalizeGender(s.gender) === 'M').length
    const femaleCount = students.filter(s => normalizeGender(s.gender) === 'F').length

    const isPrimaryOrInitial = cs.grading_mode === 'qualitative' || ['inicial', 'primaria'].includes(String(cs.education_level || '').toLowerCase())
    const defaultPlan = {
      id: null,
      class_subject_id: classSubjectId,
      moment,
      plan_mode: isPrimaryOrInitial ? 'proyecto_aprendizaje' : 'media_general',
      proyecto_numero: '1',
      lema_institucional: 'La escuela que queremos comienza contigo: cada gesto, cada idea, cada paso cuenta',
      area_formacion: isOrientation ? 'ORIENTACIÓN Y CONVIVENCIA' : isComputing ? 'COMPUTACIÓN' : String(cs.subject_name || '').toUpperCase(),
      tema_indispensable: isOrientation
        ? 'CIUDADANÍA, PAZ, IDENTIDAD Y DERECHOS HUMANOS EN LA SOCIEDAD CONTEMPORÁNEA'
        : 'CIENCIA, TECNOLOGÍA E INNOVACIÓN PARA EL DESARROLLO PRODUCTIVO',
      tema_generador: isOrientation
        ? 'IDENTIDAD INDIVIDUAL Y GRUPAL / CONVIVENCIA, NORMAS Y RESPONSABILIDAD COLECTIVA'
        : 'LOS SISTEMAS INFORMÁTICOS Y LA EVOLUCIÓN TECNOLÓGICA EN LA SOCIEDAD CONTEMPORÁNEA',
      tema_proyecto: isOrientation
        ? 'SOMOS DEFENSORES DE VIDA: CONSTRUYENDO ESPACIOS DE PAZ Y CONVIVENCIA ESCOLAR'
        : 'SOMOS DEFENSORES DE VIDA',
      proposito: '',
      metas_json: [],
      objetivo_peic: '',
      recursos_json: [],
      ejes_json: [],
      competencias_json: [],
      indicadores_json: [],
      tecnicas_json: [],
      instrumentos_list_json: [],
      schedule_label: schedInfo.label || '',
      use_subgroups: isComputing,
      subgroup_split_index: isComputing && students.length > 0 ? Math.ceil(students.length / 2) : null,
      general_scale_json: isOrientation ? DEFAULT_GENERAL_SCALE_ORIENTATION : DEFAULT_GENERAL_SCALE_COMPUTING,
      traits_scheme: '4x0.5',
      traits_json: isOrientation ? DEFAULT_TRAITS_4_ORIENTATION : DEFAULT_TRAITS_4_COMPUTING
    }

    const plan = planRow
      ? {
          ...planRow,
          plan_mode: planRow.plan_mode || (isPrimaryOrInitial ? 'proyecto_aprendizaje' : 'media_general'),
          schedule_label: planRow.schedule_label || schedInfo.label || '',
          general_scale_json: parseJson(planRow.general_scale_json, defaultPlan.general_scale_json),
          traits_json: parseJson(planRow.traits_json, defaultPlan.traits_json),
          metas_json: parseJson(planRow.metas_json, []),
          recursos_json: parseJson(planRow.recursos_json, []),
          ejes_json: parseJson(planRow.ejes_json, []),
          competencias_json: parseJson(planRow.competencias_json, []),
          indicadores_json: parseJson(planRow.indicadores_json, []),
          tecnicas_json: parseJson(planRow.tecnicas_json, []),
          instrumentos_list_json: parseJson(planRow.instrumentos_list_json, [])
        }
      : defaultPlan

    return {
      meta: {
        ...cs,
        teacher_name: `${cs.teacher_first_name || ''} ${cs.teacher_last_name || ''}`.trim() || 'Docente Titular',
        moment,
        detected_schedule: schedInfo.label,
        detected_weekdays: schedInfo.weekdays
      },
      plan,
      weeks,
      evaluation_items: evalItems,
      instruments,
      student_stats: {
        total: students.length,
        male: maleCount,
        female: femaleCount
      }
    }
  }

  async create(data, params) {
    const user = params?.user
    const classSubjectId = Number(data.class_subject_id)
    const moment = [1, 2, 3].includes(Number(data.moment)) ? Number(data.moment) : 1
    const cs = await this._assertAccess(user, classSubjectId)

    // Action: auto-generate 14 weekly rows aligned to the class's real weekday
    if (data?.action === 'auto_generate_weeks') {
      const startMonday = String(data.start_date || '2026-09-14').slice(0, 10)
      const totalWeeks = Math.min(16, Math.max(8, Number(data.total_weeks || 14)))
      const schedInfo = await resolveClassSubjectScheduleLabel(this.db, cs)
      const classDow = Number(data.weekday || schedInfo.weekdays[0] || 1) // 1=Mon..5=Fri
      const offsetFromMonday = Math.max(0, Math.min(4, classDow - 1))

      const generated = []
      for (let w = 1; w <= totalWeeks; w++) {
        const weekMon = addDaysISO(startMonday, (w - 1) * 7)
        const weekFri = addDaysISO(weekMon, 4)
        const sessionDate = addDaysISO(weekMon, offsetFromMonday)
        let weekType = 'formativa'
        let ref = ''
        let act = ''
        if (w === 1) { weekType = 'diagnostico'; ref = 'Diagnóstico e inducción inicial'; act = 'Diagnóstico inicial / Registro descriptivo' }
        else if (w === totalWeeks - 3) { weekType = 'superacion_6696'; ref = 'Superación Pedagógica (Circular 006696)'; act = 'Nivelación y actividades de superación' }
        else if (w === totalWeeks - 2) { weekType = 'cierre'; ref = 'Entrega de Notas y Consejo Pedagógico'; act = 'Consolidación de notas finales' }
        else if (w === totalWeeks - 1) { weekType = 'cierre'; ref = 'Cierre pedagógico y socialización de logros'; act = 'Entrevista pedagógica de cierre' }
        else if (w === totalWeeks) { weekType = 'consejo'; ref = 'Entrega de informes / Fin del Momento Pedagógico'; act = 'Consejo Docente' }

        generated.push({
          week_number: w,
          date_start: weekMon,
          date_end: weekFri,
          session_date: sessionDate,
          week_type: weekType,
          referente_teorico: ref,
          contenido_detallado: '',
          actividad_aprendizaje: '',
          actividad_evaluativa: act,
          instrument_type: w === 1 ? 'registro_descriptivo' : 'ninguno',
          weight_percent: 0,
          max_points: 0,
          sort_order: w
        })
      }
      return { generated_weeks: generated }
    }

    const currentYear = await this.db('school.academic_years')
      .orderBy('is_current', 'desc')
      .orderBy('id', 'asc')
      .first()

    // Validate general scale sums cleanly if provided
    let generalScale = Array.isArray(data.general_scale_json) ? data.general_scale_json : null
    if (generalScale && generalScale.length > 0) {
      const totalPts = generalScale.reduce((s, r) => s + Number(r.points || 0), 0)
      if (totalPts > 0) {
        // Recalculate exact percentages so they ALWAYS sum to 100.00% (fixes the 100.67% Word bug!)
        let running = 0
        generalScale = generalScale.map((row, idx) => {
          const pts = Number(Number(row.points || 0).toFixed(2))
          const pct = idx === generalScale.length - 1
            ? Number((100 - running).toFixed(2))
            : Number(((pts / totalPts) * 100).toFixed(2))
          running = Number((running + pct).toFixed(2))
          return { ...row, points: pts, percent: pct }
        })
      }
    }

    const traitsScheme = ['4x0.5', '8x0.25'].includes(data.traits_scheme) ? data.traits_scheme : '4x0.5'
    let traitsJson = Array.isArray(data.traits_json) ? data.traits_json : null
    if (!traitsJson) {
      traitsJson = traitsScheme === '8x0.25'
        ? DEFAULT_TRAITS_8
        : (/orientaci[oó]n/i.test(cs.subject_name || '') ? DEFAULT_TRAITS_4_ORIENTATION : DEFAULT_TRAITS_4_COMPUTING)
    }

    const existingPlan = await this.db('school.pedagogical_plans')
      .where({ class_subject_id: classSubjectId, moment, is_deleted: false })
      .first()

    const planPayload = {
      class_subject_id: classSubjectId,
      academic_year_id: currentYear?.id || null,
      moment,
      plan_mode: ['proyecto_aprendizaje', 'media_general'].includes(data.plan_mode) ? data.plan_mode : (cs.grading_mode === 'qualitative' ? 'proyecto_aprendizaje' : 'media_general'),
      proyecto_numero: String(data.proyecto_numero || '1').trim().slice(0, 20),
      lema_institucional: String(data.lema_institucional || '').trim() || null,
      area_formacion: String(data.area_formacion || cs.subject_name || '').trim().slice(0, 160),
      tema_indispensable: String(data.tema_indispensable || '').trim() || null,
      tema_generador: String(data.tema_generador || '').trim() || null,
      tema_proyecto: String(data.tema_proyecto || '').trim() || null,
      proposito: String(data.proposito || '').trim() || null,
      objetivo_peic: String(data.objetivo_peic || '').trim() || null,
      schedule_label: String(data.schedule_label || '').trim().slice(0, 160) || null,
      use_subgroups: Boolean(data.use_subgroups),
      subgroup_split_index: data.subgroup_split_index ? Number(data.subgroup_split_index) : null,
      traits_scheme: traitsScheme,
      traits_json: JSON.stringify(traitsJson),
      updated_at: this.db.fn.now()
    }
    if (Array.isArray(data.metas_json)) planPayload.metas_json = JSON.stringify(data.metas_json)
    if (Array.isArray(data.recursos_json)) planPayload.recursos_json = JSON.stringify(data.recursos_json)
    if (Array.isArray(data.ejes_json)) planPayload.ejes_json = JSON.stringify(data.ejes_json)
    if (Array.isArray(data.competencias_json)) planPayload.competencias_json = JSON.stringify(data.competencias_json)
    if (Array.isArray(data.indicadores_json)) planPayload.indicadores_json = JSON.stringify(data.indicadores_json)
    if (Array.isArray(data.tecnicas_json)) planPayload.tecnicas_json = JSON.stringify(data.tecnicas_json)
    if (Array.isArray(data.instrumentos_list_json)) planPayload.instrumentos_list_json = JSON.stringify(data.instrumentos_list_json)
    if (generalScale) planPayload.general_scale_json = JSON.stringify(generalScale)

    let planRow
    if (existingPlan) {
      ;[planRow] = await this.db('school.pedagogical_plans')
        .where({ id: existingPlan.id })
        .update(planPayload)
        .returning('*')
    } else {
      if (!planPayload.general_scale_json) {
        planPayload.general_scale_json = JSON.stringify(
          /orientaci[oó]n/i.test(cs.subject_name || '') ? DEFAULT_GENERAL_SCALE_ORIENTATION : DEFAULT_GENERAL_SCALE_COMPUTING
        )
      }
      ;[planRow] = await this.db('school.pedagogical_plans')
        .insert({ ...planPayload, created_by: user?.id || null })
        .returning('*')
    }

    // Save Weeks + optional auto-sync of summative weeks with evaluation_plan_items (Single Source of Truth!)
    if (Array.isArray(data.weeks)) {
      await this.db('school.pedagogical_plan_weeks')
        .where({ pedagogical_plan_id: planRow.id, is_deleted: false })
        .update({ is_deleted: true, updated_at: this.db.fn.now() })

      const syncToGradebook = data.sync_to_gradebook !== false
      const existingEvalItems = syncToGradebook
        ? await this.db('school.evaluation_plan_items')
            .where({ class_subject_id: classSubjectId, moment, is_deleted: false })
            .orderBy('slot_index', 'asc')
        : []
      const usedSlots = new Set(existingEvalItems.map(i => Number(i.slot_index)))
      const evalById = new Map(existingEvalItems.map(i => [Number(i.id), i]))

      let order = 1
      for (const w of data.weeks) {
        const wType = String(w.week_type || 'formativa')
        let maxPts = Number(w.max_points || 0)
        let weightPct = Number(w.weight_percent || (maxPts > 0 ? Number((maxPts * 5).toFixed(2)) : 0))
        if (weightPct > 0 && maxPts === 0) maxPts = Number((weightPct / 5).toFixed(2))

        let linkedPlanItemId = w.plan_item_id ? Number(w.plan_item_id) : null

        if (syncToGradebook && wType === 'sumativa' && (maxPts > 0 || weightPct > 0)) {
          const title = String(w.referente_teorico || w.actividad_evaluativa || `Evaluación Semana ${w.week_number}`).trim()
          const activity = String(w.actividad_evaluativa || w.actividad_aprendizaje || '').trim() || null
          const evalDate = w.session_date || w.date_end || w.date_start || null

          if (linkedPlanItemId && evalById.has(linkedPlanItemId)) {
            await this.db('school.evaluation_plan_items')
              .where({ id: linkedPlanItemId })
              .update({
                topic_competency: title,
                short_label: title.slice(0, 22),
                activity_name: activity,
                max_points: maxPts,
                weight_percent: weightPct,
                evaluation_date: evalDate,
                updated_at: this.db.fn.now()
              })
          } else {
            let nextSlot = 1
            while (usedSlots.has(nextSlot) && nextSlot <= 10) nextSlot++
            if (nextSlot <= 10) {
              usedSlots.add(nextSlot)
              const [createdItem] = await this.db('school.evaluation_plan_items')
                .insert({
                  class_subject_id: classSubjectId,
                  academic_year_id: currentYear?.id || null,
                  moment,
                  slot_index: nextSlot,
                  item_code: String(Math.floor(100000 + Math.random() * 900000)),
                  topic_competency: title,
                  short_label: title.slice(0, 22),
                  activity_name: activity,
                  max_points: maxPts,
                  weight_percent: weightPct,
                  evaluation_date: evalDate,
                  is_active_in_calc: true,
                  created_by: user?.id || null
                })
                .returning('*')
              linkedPlanItemId = createdItem.id
            }
          }
        }

        await this.db('school.pedagogical_plan_weeks').insert({
          pedagogical_plan_id: planRow.id,
          week_number: Number(w.week_number || order),
          date_start: w.date_start || null,
          date_end: w.date_end || null,
          session_date: w.session_date || null,
          week_type: wType,
          referente_teorico: String(w.referente_teorico || '').trim() || null,
          contenido_detallado: String(w.contenido_detallado || '').trim() || null,
          actividad_aprendizaje: String(w.actividad_aprendizaje || '').trim() || null,
          actividad_evaluativa: String(w.actividad_evaluativa || '').trim() || null,
          instrument_type: String(w.instrument_type || 'ninguno').trim(),
          plan_item_id: linkedPlanItemId,
          instrument_id: w.instrument_id ? Number(w.instrument_id) : null,
          weight_percent: weightPct,
          max_points: maxPts,
          sort_order: order++
        })
      }
    }

    return this.find({ user, query: { class_subject_id: classSubjectId, moment } })
  }
}

// ============================================================================
// NATIVE VECTOR PDF GENERATOR: CARPETA PEDAGÓGICA COMPLETA DEL LAPSO (6 BLOQUES)
// ============================================================================
async function buildPedagogicalDossierPdf({
  inst,
  meta,
  plan,
  weeks,
  instruments,
  students,
  options,
  verificationCode,
  verifyUrl
}) {
  const includeCurricular = options.include_curricular !== false
  const includeGeneralScale = options.include_general_scale !== false
  const includeInstruments = options.include_instruments !== false
  const includeChronogram = options.include_chronogram !== false
  const includeEvalRoster = options.include_eval_roster !== false
  const includeAttendanceRoster = options.include_attendance_roster !== false
  const rosterLandscape = options.roster_orientation === 'landscape'
  const includeQr = options.include_qr !== false
  const includeMppe = options.include_mppe !== false
  const includeFederation = options.include_federation !== false

  const qrBuffer = includeQr
    ? await QRCode.toBuffer(verifyUrl || DEFAULT_VERIFY_ORIGIN, {
        type: 'png',
        width: 110,
        margin: 1,
        color: { dark: '#0F172A', light: '#FFFFFF' }
      }).catch(() => null)
    : null

  const schoolLogo = resolveImageInput(inst.logo_url) || findFirstPath(LOGO_COLEGIO_PATHS)
  const mppeLogo = includeMppe && fs.existsSync(LOGO_MPPE_PATH) ? LOGO_MPPE_PATH : null
  const fedLogo = includeFederation ? resolveImageInput(inst.federation_logo_url) : null

  const momentNum = Number(meta.moment || 1)
  const momentLabel = momentNum === 1 ? '1er Lapso / Momento' : momentNum === 2 ? '2do Lapso / Momento' : '3er Lapso / Momento'
  const momentUpper = momentNum === 1 ? '1ER LAPSO' : momentNum === 2 ? '2DO LAPSO' : '3ER LAPSO'
  const yearLabel = inst.academic_year_label || '2026-2027'
  const instName = inst.legal_name || inst.name || 'U.E. Colegio "Santa Luisa"'
  const instCity = inst.city_label || 'Prado de María – Caracas'
  const areaTitle = plan.area_formacion || String(meta.subject_name || '').toUpperCase()
  const gradeTitle = `${meta.grade_name || meta.class_name || ''} Sección "${meta.section || 'U'}"`.trim()

  const maleCount = students.filter(s => normalizeGender(s.gender) === 'M').length
  const femaleCount = students.filter(s => normalizeGender(s.gender) === 'F').length
  const splitIdx = plan.use_subgroups
    ? (plan.subgroup_split_index && plan.subgroup_split_index > 0 && plan.subgroup_split_index < students.length
        ? Number(plan.subgroup_split_index)
        : Math.ceil(students.length / 2))
    : null

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      autoFirstPage: false,
      bufferPages: true,
      info: {
        Title: `Carpeta Pedagógica — ${areaTitle} · ${gradeTitle} (${momentUpper} ${yearLabel})`,
        Author: meta.teacher_name || instName,
        Subject: `Planificación Curricular, Instrumentos, Cronograma y Listados (${yearLabel})`
      }
    })

    const chunks = []
    doc.on('data', c => chunks.push(c))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)

    let pageCount = 0

    const addFormattedPage = (layout = 'portrait', margins = { top: 26, bottom: 28, left: 26, right: 26 }) => {
      doc.addPage({ size: 'A4', layout, margins })
      pageCount++
    }

    const drawTripleHeader = ({ compact = false, sectionTitle = '', subtitle = '' }) => {
      const m = doc.page.margins.left
      const usableW = doc.page.width - m * 2
      const y0 = doc.page.margins.top - 4

      if (!compact) {
        if (mppeLogo) {
          try { doc.image(mppeLogo, m, y0, { fit: [44, 38] }) } catch (_) {}
        }
        if (schoolLogo) {
          try { doc.image(schoolLogo, mppeLogo ? m + 50 : m, y0, { fit: [38, 38] }) } catch (_) {}
        }
        if (fedLogo) {
          try { doc.image(fedLogo, m + usableW - 56, y0, { fit: [56, 38] }) } catch (_) {}
        } else if (qrBuffer) {
          try { doc.image(qrBuffer, m + usableW - 38, y0, { fit: [38, 38] }) } catch (_) {}
        }

        const centerX = m + 96
        const centerW = usableW - 192
        doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(7)
          .text('República Bolivariana de Venezuela · Ministerio del Poder Popular para la Educación', centerX, y0 + 1, { width: centerW, align: 'center' })
        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(12)
          .text(instName, centerX, y0 + 10, { width: centerW, align: 'center' })
        doc.fillColor(PALETTE.subtle).font('Helvetica').fontSize(7.2)
          .text(`${instCity}${inst.dea_code ? ` · DEA: ${inst.dea_code}` : ''}${inst.rif ? ` · RIF: ${inst.rif}` : ''}`, centerX, y0 + 25, { width: centerW, align: 'center' })

        const lineY = y0 + 40
        doc.moveTo(m, lineY).lineTo(m + usableW, lineY).lineWidth(0.8).strokeColor(PALETTE.ink).stroke()
        if (sectionTitle) {
          doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(9.5)
            .text(sectionTitle, m, lineY + 5, { width: usableW, align: 'center' })
          if (subtitle) {
            doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(7.5)
              .text(subtitle, m, lineY + 17, { width: usableW, align: 'center' })
            return lineY + 28
          }
          return lineY + 18
        }
        return lineY + 6
      } else {
        if (schoolLogo) {
          try { doc.image(schoolLogo, m, y0, { fit: [30, 30] }) } catch (_) {}
        }
        if (qrBuffer) {
          try { doc.image(qrBuffer, m + usableW - 30, y0, { fit: [30, 30] }) } catch (_) {}
        }
        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(9)
          .text(`${areaTitle} — ${gradeTitle} · ${momentUpper} (${yearLabel})`, m + 36, y0 + 2, { width: usableW - 72, align: 'center' })
        if (plan.schedule_label) {
          doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(7.5)
            .text(`Horario: ${plan.schedule_label}  ·  Docente: ${meta.teacher_name}`, m + 36, y0 + 13, { width: usableW - 72, align: 'center' })
        }
        if (sectionTitle) {
          doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(8.5)
            .text(sectionTitle, m + 36, y0 + 23, { width: usableW - 72, align: 'center' })
        }
        const ly = y0 + 35
        doc.moveTo(m, ly).lineTo(m + usableW, ly).lineWidth(0.6).strokeColor(PALETTE.borderDark).stroke()
        return ly + 6
      }
    }

    // Page footers are stamped cleanly at the end via bufferPages (ZERO ghost blank pages!)
    const drawPageFooter = () => {}

    const stampAllFooters = () => {
      const range = doc.bufferedPageRange()
      const total = range.count
      for (let i = range.start; i < range.start + total; i++) {
        doc.switchToPage(i)
        const prevB = doc.page.margins.bottom
        doc.page.margins.bottom = 0
        try {
          const m = doc.page.margins.left
          const usableW = doc.page.width - m * 2
          const fy = doc.page.height - 17
          doc.moveTo(m, fy - 4).lineTo(m + usableW, fy - 4).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
          doc.fillColor(PALETTE.subtle).font('Helvetica').fontSize(6.5)
            .text(
              `${instName} · ${areaTitle} (${gradeTitle}) · ${momentLabel} ${yearLabel}`,
              m, fy, { width: usableW - 155, ellipsis: true, lineBreak: false }
            )
          doc.fillColor(PALETTE.subtle).font('Helvetica-Bold').fontSize(6.5)
            .text(`Verif. ${verificationCode} · Pág. ${i + 1} de ${total}`, m + usableW - 155, fy, { width: 155, align: 'right', lineBreak: false })
        } finally {
          doc.page.margins.bottom = prevB
        }
      }
    }

    const isPrimaryPA = plan.plan_mode === 'proyecto_aprendizaje' || meta.grading_mode === 'qualitative'

    // ========================================================================
    // BLOQUE 1A (INICIAL / PRIMARIA): PORTADA PROYECTO DE APRENDIZAJE (PA) + COMPETENCIAS
    // ========================================================================
    if (includeCurricular && isPrimaryPA) {
      addFormattedPage('landscape', { top: 22, bottom: 26, left: 28, right: 28 })
      const m = doc.page.margins.left
      const usableW = doc.page.width - m * 2
      let y = drawTripleHeader({
        compact: false,
        sectionTitle: `PROYECTO DE APRENDIZAJE (PA) — NRO. ${plan.proyecto_numero || '1'}`,
        subtitle: plan.lema_institucional ? `"${plan.lema_institucional}"` : ''
      })

      const drawPaRow = (label, value, minH = 22) => {
        const textVal = String(value || '—')
        const neededH = Math.max(minH, doc.font('Helvetica').fontSize(7.5).heightOfString(textVal, { width: usableW - 182, lineGap: 1.4 }) + 11)
        const rowH = Math.min(72, neededH)
        doc.rect(m, y, 168, rowH).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
        doc.rect(m + 168, y, usableW - 168, rowH).strokeColor(PALETTE.border).lineWidth(0.55).stroke()
        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.5).text(label, m + 7, y + 6, { width: 154 })
        doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(7.5).text(textVal, m + 175, y + 6, { width: usableW - 182, lineGap: 1.4 })
        y += rowH
      }

      drawPaRow('Docente / Área:', `${meta.teacher_name || 'Docente'}   |   Área: ${areaTitle}   |   Horario: ${plan.schedule_label || '—'}`, 20)
      drawPaRow('Grado / Sección / Lapso:', `${gradeTitle}   |   Duración: ${weeks.length || 13} Semanas   |   ${momentLabel} (${yearLabel})`, 20)
      drawPaRow('Título del Proyecto:', plan.tema_proyecto || '—', 22)
      drawPaRow('Propósito:', plan.proposito || '—', 24)

      const metas = Array.isArray(plan.metas_json) ? plan.metas_json : []
      const metasTxt = metas.length ? metas.map(mt => `• ${mt}`).join('\n') : '—'
      const metasH = Math.min(185, Math.max(48, doc.font('Helvetica').fontSize(7.3).heightOfString(metasTxt, { width: usableW - 182, lineGap: 1.5 }) + 12))
      doc.rect(m, y, 168, metasH).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
      doc.rect(m + 168, y, usableW - 168, metasH).strokeColor(PALETTE.border).lineWidth(0.55).stroke()
      doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.5).text('Metas de Aprendizaje:\n(El estudiante será capaz de)', m + 7, y + 7, { width: 154 })
      doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(7.2).text(metasTxt, m + 175, y + 6, { width: usableW - 182, lineGap: 1.5 })
      y += metasH

      drawPaRow('Objetivo del PEIC:', plan.objetivo_peic || '—', 26)
      const ejesStr = (Array.isArray(plan.ejes_json) ? plan.ejes_json : []).join(' · ')
      const recStr = (Array.isArray(plan.recursos_json) ? plan.recursos_json : []).join(', ')
      if (ejesStr || recStr) {
        drawPaRow('Ejes y Recursos:', `Ejes: ${ejesStr || '—'}   |   Recursos: ${recStr || '—'}`, 26)
      }
      drawPageFooter()

      // Page 2 of PA: Matriz Competencias, Indicadores, Técnicas e Instrumentos (C / P / I)
      const comps = Array.isArray(plan.competencias_json) ? plan.competencias_json : []
      const inds = Array.isArray(plan.indicadores_json) ? plan.indicadores_json : []
      const tecs = Array.isArray(plan.tecnicas_json) ? plan.tecnicas_json : []
      const instrs = Array.isArray(plan.instrumentos_list_json) ? plan.instrumentos_list_json : []
      if (comps.length || inds.length) {
        addFormattedPage('landscape', { top: 22, bottom: 26, left: 28, right: 28 })
        let y2 = drawTripleHeader({
          compact: true,
          sectionTitle: 'MATRIZ DE COMPETENCIAS, INDICADORES, TÉCNICAS E INSTRUMENTOS (ESCALA CUALITATIVA C / P / I)'
        })
        const mCols = [
          { label: 'COMPETENCIAS', w: 220, items: comps },
          { label: 'INDICADORES DE LOGRO', w: 246, items: inds },
          { label: 'TÉCNICAS', w: 135, items: tecs },
          { label: 'INSTRUMENTOS', w: usableW - (220 + 246 + 135), items: instrs }
        ]
        doc.rect(m, y2, usableW, 20).fill(PALETTE.headerBg)
        let mx = m
        for (const mc of mCols) {
          doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.2).text(mc.label, mx + 5, y2 + 6, { width: mc.w - 10, align: 'center' })
          mx += mc.w
        }
        y2 += 20
        const bodyH = Math.min(360, doc.page.height - y2 - 50)
        mx = m
        for (const mc of mCols) {
          doc.rect(mx, y2, mc.w, bodyH).strokeColor(PALETTE.border).lineWidth(0.55).stroke()
          const txt = mc.items.length ? mc.items.map(it => `• ${it}`).join('\n\n') : '—'
          doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(7.4).text(txt, mx + 7, y2 + 8, { width: mc.w - 14, lineGap: 1.5 })
          mx += mc.w
        }
        doc.fillColor(PALETTE.muted).font('Helvetica-Bold').fontSize(7.2)
          .text('ESCALA CUALITATIVA OFICIAL MPPE (INICIAL Y PRIMARIA):   C = CONSOLIDADO   ·   P = EN PROCESO   ·   I = INICIADO', m, y2 + bodyH + 10, { width: usableW, align: 'center' })
        drawPageFooter()
      }
    }

    // ========================================================================
    // BLOQUE 1: CUADRO DE PLANIFICACIÓN CURRICULAR Y CRONOGRAMA (HORIZONTAL)
    // ========================================================================
    if (includeCurricular) {
      addFormattedPage('landscape', { top: 24, bottom: 26, left: 26, right: 26 })
      const m = doc.page.margins.left
      const usableW = doc.page.width - m * 2
      let y = drawTripleHeader({ compact: false, sectionTitle: 'CUADRO DE PLANIFICACIÓN CURRICULAR Y CRONOGRAMA' })

      // Curricular Metadata Structured Grid (A4 Landscape — clean aligned cells, zero overlap!)
      const topRowH = 22
      const c1W = Math.floor(usableW * 0.34)
      const c2W = Math.floor(usableW * 0.33)
      const c3W = usableW - c1W - c2W
      doc.rect(m, y, usableW, topRowH).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
      doc.moveTo(m + c1W, y).lineTo(m + c1W, y + topRowH).lineWidth(0.45).strokeColor(PALETTE.border).stroke()
      doc.moveTo(m + c1W + c2W, y).lineTo(m + c1W + c2W, y + topRowH).lineWidth(0.45).strokeColor(PALETTE.border).stroke()

      doc.fillColor(PALETTE.subtle).font('Helvetica-Bold').fontSize(5.8).text('DOCENTE TITULAR', m + 6, y + 3, { width: c1W - 12, lineBreak: false })
      doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.5).text(meta.teacher_name || 'Docente Titular', m + 6, y + 11, { width: c1W - 12, ellipsis: true, lineBreak: false })

      doc.fillColor(PALETTE.subtle).font('Helvetica-Bold').fontSize(5.8).text('ÁREA DE FORMACIÓN', m + c1W + 6, y + 3, { width: c2W - 12, lineBreak: false })
      doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.5).text(areaTitle, m + c1W + 6, y + 11, { width: c2W - 12, ellipsis: true, lineBreak: false })

      doc.fillColor(PALETTE.subtle).font('Helvetica-Bold').fontSize(5.8).text('AÑO / SECCIÓN Y MOMENTO', m + c1W + c2W + 6, y + 3, { width: c3W - 12, lineBreak: false })
      doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.5).text(`${gradeTitle} · ${momentUpper} (${yearLabel})`, m + c1W + c2W + 6, y + 11, { width: c3W - 12, ellipsis: true, lineBreak: false })
      y += topRowH

      const themesH = 38
      doc.rect(m, y, usableW, themesH).fillAndStroke('#FFFFFF', PALETTE.border)
      doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(6.9)
        .text(`Tema Indispensable: `, m + 7, y + 4, { continued: true }).font('Helvetica').text(plan.tema_indispensable || '—', { width: usableW - 14, ellipsis: true, lineBreak: false })
      doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(6.9)
        .text(`Tema Generador: `, m + 7, y + 15.5, { continued: true }).font('Helvetica').text(plan.tema_generador || '—', { width: usableW - 14, ellipsis: true, lineBreak: false })
      doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(6.9)
        .text(`Proyecto (PEIC/PA): `, m + 7, y + 27, { continued: true }).font('Helvetica').text(
          `${plan.tema_proyecto || '—'}${plan.schedule_label ? `   |   Horario: ${plan.schedule_label}` : ''}`,
          { width: usableW - 14, ellipsis: true, lineBreak: false }
        )
      y += themesH + 6

      const cols = [
        { label: 'SEMANA', w: 76, align: 'center' },
        { label: 'REFERENTE TEÓRICO / PRÁCTICO', w: 148, align: 'left' },
        { label: 'CONTENIDO DETALLADO', w: 192, align: 'left' },
        { label: 'ACTIVIDAD DE APRENDIZAJE / RECURSOS', w: 164, align: 'left' },
        { label: 'ACTIVIDAD EVALUATIVA E INSTRUMENTO', w: 126, align: 'left' },
        { label: 'FECHA / PONDERACIÓN', w: usableW - (76 + 148 + 192 + 164 + 126), align: 'center' }
      ]

      const drawCurrTableHeader = (hy) => {
        doc.rect(m, hy, usableW, 20).fill(PALETTE.headerBg)
        let cx = m
        for (const c of cols) {
          doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(6.6)
            .text(c.label, cx + 3, hy + 5, { width: c.w - 6, align: c.align })
          cx += c.w
        }
        return hy + 20
      }

      y = drawCurrTableHeader(y)

      const rowsToRender = weeks.length > 0 ? weeks : []
      for (let i = 0; i < rowsToRender.length; i++) {
        const w = rowsToRender[i]
        const isSum = w.week_type === 'sumativa'
        const rangeStr = w.date_start && w.date_end
          ? `${fmtShortDate(w.date_start)}\nal\n${fmtShortDate(w.date_end)}`
          : (w.session_date ? fmtShortDate(w.session_date) : '')
        const colTexts = [
          `Semana ${w.week_number}\n${rangeStr}`.trim(),
          w.referente_teorico || '—',
          w.contenido_detallado || '—',
          w.actividad_aprendizaje || '—',
          [w.actividad_evaluativa, w.instrument_type && w.instrument_type !== 'ninguno' ? `Instrumento: ${INSTRUMENT_TYPE_LABELS[w.instrument_type] || w.instrument_type}` : ''].filter(Boolean).join('\n') || 'Formativa',
          [
            w.session_date ? fmtShortDate(w.session_date) : '',
            isSum && Number(w.max_points) > 0
              ? `${Number(w.weight_percent)}% (${Number(w.max_points)} pts)`
              : (WEEK_TYPE_LABELS[w.week_type] || 'Formativa')
          ].filter(Boolean).join('\n')
        ]

        // Measure dynamic row height so rows NEVER break awkwardly mid-cell!
        let maxH = 26
        doc.font('Helvetica').fontSize(6.7)
        colTexts.forEach((txt, idx) => {
          const h = doc.heightOfString(txt, { width: cols[idx].w - 8, lineGap: 1.2 }) + 8
          if (h > maxH) maxH = h
        })
        maxH = Math.min(maxH, 110)

        if (y + maxH > doc.page.height - 30) {
          drawPageFooter()
          addFormattedPage('landscape', { top: 24, bottom: 26, left: 26, right: 26 })
          y = drawTripleHeader({ compact: true, sectionTitle: 'CUADRO DE PLANIFICACIÓN CURRICULAR Y CRONOGRAMA (CONT.)' })
          y = drawCurrTableHeader(y)
        }

        const bg = isSum ? PALETTE.evalCellBg : (i % 2 === 1 ? PALETTE.zebraBg : '#FFFFFF')
        doc.rect(m, y, usableW, maxH).fillAndStroke(bg, PALETTE.border)
        let cx = m
        colTexts.forEach((txt, idx) => {
          if (cx > m) {
            doc.moveTo(cx, y).lineTo(cx, y + maxH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
          }
          const bold = idx === 0 || (isSum && (idx === 1 || idx === 5))
          doc.fillColor(PALETTE.ink).font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(6.7)
            .text(txt, cx + 4, y + 4, { width: cols[idx].w - 8, align: cols[idx].align, lineGap: 1.2 })
          cx += cols[idx].w
        })
        y += maxH
      }

      if (rowsToRender.length === 0) {
        doc.rect(m, y, usableW, 34).strokeColor(PALETTE.border).stroke()
        doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(8)
          .text('Sin semanas curriculares cargadas todavía para este lapso.', m + 10, y + 12)
      }
      drawPageFooter()
    }

    // ========================================================================
    // BLOQUE 2: ESCALA DE ESTIMACIÓN GENERAL + RASGOS PERSONALES (SOLO MEDIA GENERAL)
    // ========================================================================
    if (includeGeneralScale && !isPrimaryPA) {
      addFormattedPage('portrait', { top: 26, bottom: 28, left: 32, right: 32 })
      const m = doc.page.margins.left
      const usableW = doc.page.width - m * 2
      let y = drawTripleHeader({
        compact: true,
        sectionTitle: 'INSTRUMENTO GENERAL: ESCALA DE ESTIMACIÓN Y RASGOS PERSONALES (MPPE)'
      })

      doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(7.8)
        .text(`Aplica como marco de referencia para las evaluaciones sumativas de ${areaTitle} (${gradeTitle}), adecuando el nivel de exigencia al grado.`, m, y, { width: usableW })
      y = doc.y + 8

      const scaleRows = Array.isArray(plan.general_scale_json) && plan.general_scale_json.length > 0
        ? plan.general_scale_json
        : DEFAULT_GENERAL_SCALE_COMPUTING
      const totalScalePts = Number(scaleRows.reduce((s, r) => s + Number(r.points || 0), 0).toFixed(2))
      const totalScalePct = Number(scaleRows.reduce((s, r) => s + Number(r.percent || 0), 0).toFixed(2))

      const sCols = [
        { label: 'Criterio', w: 96, align: 'left' },
        { label: 'Indicador Específico', w: 158, align: 'left' },
        { label: `Nivel Esperado (${meta.grade_name || 'Curso'})`, w: 148, align: 'left' },
        { label: 'Ponderación\n(100%)', w: 54, align: 'center' },
        { label: `Puntos\n(${totalScalePts} pts)`, w: 46, align: 'center' },
        { label: 'Calif.', w: usableW - (96 + 158 + 148 + 54 + 46), align: 'center' }
      ]

      doc.rect(m, y, usableW, 24).fill(PALETTE.headerBg)
      let sx = m
      for (const c of sCols) {
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7)
          .text(c.label, sx + 3, y + 4, { width: c.w - 6, align: c.align })
        sx += c.w
      }
      y += 24

      scaleRows.forEach((row, idx) => {
        const vals = [
          row.criterion || '',
          row.indicator || '',
          row.level_desc || '',
          `${Number(row.percent || 0).toFixed(2)}%`,
          `${Number(row.points || 0).toFixed(1)} pts`,
          ''
        ]
        doc.font('Helvetica').fontSize(7.2)
        let rowH = 34
        vals.forEach((t, i) => {
          const h = doc.heightOfString(t, { width: sCols[i].w - 8, lineGap: 1.5 }) + 12
          if (h > rowH) rowH = h
        })
        const bg = idx % 2 === 1 ? PALETTE.zebraBg : '#FFFFFF'
        doc.rect(m, y, usableW, rowH).fillAndStroke(bg, PALETTE.border)
        let cx = m
        vals.forEach((t, i) => {
          if (cx > m) doc.moveTo(cx, y).lineTo(cx, y + rowH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
          doc.fillColor(PALETTE.ink).font(i === 0 || i === 4 ? 'Helvetica-Bold' : 'Helvetica').fontSize(7.2)
            .text(t, cx + 4, y + 6, { width: sCols[i].w - 8, align: sCols[i].align, lineGap: 1.5 })
          cx += sCols[i].w
        })
        y += rowH
      })

      // Total row (EXACT 100.00%!)
      doc.rect(m, y, usableW, 22).fillAndStroke(PALETTE.subHeaderBg, PALETTE.borderDark)
      doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.5)
        .text('TOTAL POR EVALUACIÓN SUMATIVA', m + 6, y + 7, { width: 390 })
      doc.text(`${totalScalePct.toFixed(2)}%`, m + 96 + 158 + 148 + 3, y + 7, { width: 48, align: 'center' })
      doc.text(`${totalScalePts.toFixed(1)} pts`, m + 96 + 158 + 148 + 54 + 2, y + 7, { width: 42, align: 'center' })
      y += 34

      // Rasgos Personales y Formativos (10% = 2.0 pts) — kept together on the SAME page!
      const traits = Array.isArray(plan.traits_json) && plan.traits_json.length > 0
        ? plan.traits_json
        : DEFAULT_TRAITS_4_COMPUTING
      const totalTraitsPts = Number(traits.reduce((s, t) => s + Number(t.points || 0), 0).toFixed(2))

      doc.rect(m, y, usableW, 20).fill(PALETTE.headerBg)
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.8)
        .text(`RASGOS PERSONALES Y FORMATIVOS — SER Y CONVIVIR (10% = ${totalTraitsPts.toFixed(1)} PTS)`, m + 8, y + 6)
      y += 20

      traits.forEach((tr, idx) => {
        const desc = tr.description || ''
        const textH = doc.font('Helvetica').fontSize(7.4).heightOfString(`${idx + 1}. ${tr.label}: ${desc}`, { width: usableW - 76, lineGap: 1.5 })
        const rowH = Math.max(24, textH + 10)
        const bg = idx % 2 === 1 ? PALETTE.zebraBg : '#FFFFFF'
        doc.rect(m, y, usableW, rowH).fillAndStroke(bg, PALETTE.border)
        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.4)
          .text(`${idx + 1}. ${tr.label}: `, m + 8, y + 5, { width: usableW - 76, continued: true })
          .font('Helvetica').fillColor(PALETTE.muted).text(desc, { lineGap: 1.5 })
        doc.moveTo(m + usableW - 60, y).lineTo(m + usableW - 60, y + rowH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.4)
          .text(`${Number(tr.points || 0).toFixed(2)} pts`, m + usableW - 58, y + (rowH - 8) / 2, { width: 54, align: 'center' })
        y += rowH
      })

      drawPageFooter()
    }

    // ========================================================================
    // BLOQUE 3: INSTRUMENTOS ESPECÍFICOS POR EVALUACIÓN (1 PÁGINA EXACTA C/U)
    // ========================================================================
    if (includeInstruments && instruments.length > 0) {
      for (let iIdx = 0; iIdx < instruments.length; iIdx++) {
        const instItem = instruments[iIdx]
        addFormattedPage('portrait', { top: 24, bottom: 26, left: 32, right: 32 })
        const m = doc.page.margins.left
        const usableW = doc.page.width - m * 2
        const iTypeLabel = INSTRUMENT_TYPE_LABELS[instItem.instrument_type] || 'Instrumento de Evaluación'
        const isChecklist = instItem.instrument_type === 'lista_cotejo'
        const weightPct = Number(instItem.weight_percent || 30)
        const maxPts = Number(instItem.max_points || Number(((weightPct * 20) / 100).toFixed(2)))
        const criteria = parseJson(instItem.criteria_json, []).filter(c => c && c.selected !== false && String(c.label || '').trim())

        let y = drawTripleHeader({
          compact: true,
          sectionTitle: `INSTRUMENTO DE EVALUACIÓN — ${iTypeLabel.toUpperCase()} (${weightPct}% · ${maxPts} PTS)`
        })

        // Objective & Activity Box
        const infoLines = [
          ['OBJETIVO:', instItem.objective || `Evaluar el logro de las competencias planificadas en ${instItem.title || 'la actividad'}.`],
          ['ACTIVIDAD DE EVALUACIÓN:', instItem.title || '—'],
          ['TEMA / CONTENIDO:', instItem.topic || '—']
        ]
        let boxH = 10
        infoLines.forEach(([lbl, val]) => {
          const h = doc.font('Helvetica').fontSize(7.4).heightOfString(`${lbl} ${val}`, { width: usableW - 14 }) + 4
          boxH += h
        })
        doc.rect(m, y, usableW, boxH).fill(PALETTE.zebraBg).strokeColor(PALETTE.border).lineWidth(0.55).stroke()
        let iy = y + 5
        infoLines.forEach(([lbl, val]) => {
          doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.3)
            .text(`${lbl} `, m + 7, iy, { width: usableW - 14, continued: true })
            .font('Helvetica').fillColor(PALETTE.muted).text(val)
          iy = doc.y + 3
        })
        y += boxH + 7

        // Student Fill-in Strip
        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.5)
        doc.text(`ESTUDIANTE: _____________________________________________`, m, y, { width: 320 })
        doc.text(`NRO. LISTA: _______`, m + 330, y, { width: 100 })
        doc.text(`FECHA: ${fmtDateVE(instItem.evaluation_date) || '____/____/____'}`, m + 432, y, { width: usableW - 432, align: 'right' })
        y += 16

        // Table Header — strict separation: Lista de Cotejo (SÍ | NO) vs Escala de Estimación (E | MB | B | R | Pts)
        const numW = 24
        const scale20W = 54
        const weightColW = 66
        const rightZoneW = isChecklist ? 68 : 112
        const indW = usableW - numW - scale20W - weightColW - rightZoneW

        doc.rect(m, y, usableW, 22).fill(PALETTE.headerBg)
        let tx = m
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(6.9)
        doc.text('N°', tx + 2, y + 7, { width: numW - 4, align: 'center' }); tx += numW
        doc.text('INDICADORES DE LOGRO', tx + 5, y + 7, { width: indW - 10 }); tx += indW
        doc.text('Escala\n(1–20)', tx + 2, y + 3, { width: scale20W - 4, align: 'center' }); tx += scale20W
        doc.text(`Ponderación\n(${weightPct}%)`, tx + 2, y + 3, { width: weightColW - 4, align: 'center' }); tx += weightColW
        if (isChecklist) {
          doc.text('SÍ', tx + 2, y + 7, { width: 30, align: 'center' })
          doc.text('NO', tx + 36, y + 7, { width: 30, align: 'center' })
        } else {
          const subCols = ['E', 'MB', 'B', 'R', 'Pts']
          const sw = rightZoneW / subCols.length
          subCols.forEach((sc, si) => {
            doc.text(sc, tx + si * sw + 1, y + 7, { width: sw - 2, align: 'center' })
          })
        }
        y += 22

        // Calculate proportional base-20 & weighted points accurately
        const rawSum = criteria.reduce((s, c) => s + Number(c.points || 0), 0) || 1
        let sumBase20 = 0
        let sumWeighted = 0

        criteria.forEach((c, idx) => {
          const ptsRaw = Number(c.points || 0)
          // If criteria points sum to ~20, use directly as base20; else derive base20 proportionally
          const base20 = Math.abs(rawSum - 20) < 0.25
            ? ptsRaw
            : Number(((ptsRaw / rawSum) * 20).toFixed(2))
          const weighted = Number(((base20 / 20) * maxPts).toFixed(2))
          sumBase20 = Number((sumBase20 + base20).toFixed(2))
          sumWeighted = Number((sumWeighted + weighted).toFixed(2))

          const labelTxt = c.description ? `${c.label}: ${c.description}` : c.label
          const textH = doc.font('Helvetica').fontSize(7.2).heightOfString(labelTxt, { width: indW - 10, lineGap: 1.4 })
          const rowH = Math.max(24, Math.min(44, textH + 10))
          const bg = idx % 2 === 1 ? PALETTE.zebraBg : '#FFFFFF'
          doc.rect(m, y, usableW, rowH).fillAndStroke(bg, PALETTE.border)

          let cx = m
          doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.2)
            .text(String(idx + 1), cx + 2, y + (rowH - 8) / 2, { width: numW - 4, align: 'center' })
          cx += numW
          doc.moveTo(cx, y).lineTo(cx, y + rowH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
          doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(7.1)
            .text(labelTxt, cx + 5, y + 5, { width: indW - 10, lineGap: 1.4 })
          cx += indW
          doc.moveTo(cx, y).lineTo(cx, y + rowH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
          doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.2)
            .text(`${base20 % 1 === 0 ? base20.toFixed(0) : base20.toFixed(1)} pts`, cx + 2, y + (rowH - 8) / 2, { width: scale20W - 4, align: 'center' })
          cx += scale20W
          doc.moveTo(cx, y).lineTo(cx, y + rowH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
          doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.2)
            .text(`${weighted.toFixed(2).replace(/\.00$/, '.0')} pts`, cx + 2, y + (rowH - 8) / 2, { width: weightColW - 4, align: 'center' })
          cx += weightColW

          if (isChecklist) {
            doc.moveTo(cx, y).lineTo(cx, y + rowH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
            doc.moveTo(cx + 34, y).lineTo(cx + 34, y + rowH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
          } else {
            const sw = rightZoneW / 5
            for (let si = 0; si < 5; si++) {
              doc.moveTo(cx + si * sw, y).lineTo(cx + si * sw, y + rowH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
            }
          }
          y += rowH
        })

        // Total Row
        doc.rect(m, y, usableW, 20).fillAndStroke(PALETTE.subHeaderBg, PALETTE.borderDark)
        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.4)
          .text('TOTAL EVALUACIÓN', m + numW + 5, y + 6, { width: indW - 10 })
        doc.text(`${Math.round(sumBase20)} pts`, m + numW + indW + 2, y + 6, { width: scale20W - 4, align: 'center' })
        doc.text(`${maxPts.toFixed(1)} pts`, m + numW + indW + scale20W + 2, y + 6, { width: weightColW - 4, align: 'center' })
        y += 28

        // Clean Observation Box (dynamically sized to remaining page space — NEVER overflows to an orphan blank page!)
        const availObs = Math.min(92, Math.max(44, doc.page.height - y - 58))
        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.2).text('OBSERVACIONES PEDAGÓGICAS:', m, y)
        y += 11
        doc.rect(m, y, usableW, availObs).strokeColor(PALETTE.border).lineWidth(0.55).stroke()
        const linesCount = Math.floor(availObs / 18)
        for (let l = 1; l < linesCount; l++) {
          doc.moveTo(m + 8, y + l * 18).lineTo(m + usableW - 8, y + l * 18).lineWidth(0.35).strokeColor('#CBD5E1').stroke()
        }

        // Signatures (protected from triggering ghost page)
        const prevB = doc.page.margins.bottom
        doc.page.margins.bottom = 0
        const sigY = doc.page.height - 46
        doc.moveTo(m + 30, sigY).lineTo(m + 210, sigY).lineWidth(0.6).strokeColor(PALETTE.borderDark).stroke()
        doc.fillColor(PALETTE.muted).font('Helvetica-Bold').fontSize(6.6)
          .text('FIRMA DEL DOCENTE', m + 30, sigY + 4, { width: 180, align: 'center', lineBreak: false })
        doc.moveTo(m + usableW - 210, sigY).lineTo(m + usableW - 30, sigY).lineWidth(0.6).strokeColor(PALETTE.borderDark).stroke()
        doc.text('FIRMA DEL ESTUDIANTE / REPRESENTANTE', m + usableW - 210, sigY + 4, { width: 180, align: 'center', lineBreak: false })
        doc.page.margins.bottom = prevB

        drawPageFooter()
      }
    }

    // ========================================================================
    // BLOQUE 4: CRONOGRAMA EJECUTIVO DE ACTIVIDADES (1 HOJA LIMPIA)
    // ========================================================================
    if (includeChronogram) {
      addFormattedPage('portrait', { top: 24, bottom: 26, left: 30, right: 30 })
      const m = doc.page.margins.left
      const usableW = doc.page.width - m * 2
      let y = drawTripleHeader({
        compact: true,
        sectionTitle: `CRONOGRAMA DE ACTIVIDADES — PLAN DE EVALUACIÓN ${momentUpper} (${yearLabel})`
      })

      const cCols = [
        { label: 'SEM.', w: 32, align: 'center' },
        { label: 'FECHA', w: 72, align: 'center' },
        { label: `${areaTitle} — ${gradeTitle}${plan.schedule_label ? ` (${plan.schedule_label})` : ''}`, w: usableW - 32 - 72 - 96, align: 'left' },
        { label: 'PONDERACIÓN', w: 96, align: 'center' }
      ]

      doc.rect(m, y, usableW, 22).fill(PALETTE.headerBg)
      let cx = m
      for (const c of cCols) {
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7)
          .text(c.label, cx + 3, y + 7, { width: c.w - 6, align: c.align, ellipsis: true, lineBreak: false })
        cx += c.w
      }
      y += 22

      const availH = doc.page.height - y - 48
      const totalRows = Math.max(1, weeks.length + 1) // +1 for Rasgos summary row
      const targetRowH = Math.min(36, Math.max(20, Math.floor(availH / totalRows)))

      const chronoRows = weeks.map(w => {
        const isSum = w.week_type === 'sumativa'
        const desc = [
          w.referente_teorico,
          w.actividad_evaluativa && w.actividad_evaluativa !== w.referente_teorico ? w.actividad_evaluativa : ''
        ].filter(Boolean).join('. ')
        const pond = isSum
          ? (isPrimaryPA
              ? 'Eval. Cualitativa (C/P/I)'
              : (Number(w.max_points) > 0 ? `${Number(w.weight_percent)}% (${Number(w.max_points)} pts)` : 'Sumativa'))
          : w.week_type === 'superacion_6696'
            ? 'Circular 006696'
            : w.week_type === 'cierre'
              ? 'Cierre de Lapso'
              : w.week_type === 'consejo'
                ? 'Consejo Docente'
                : w.week_type === 'diagnostico'
                  ? 'Diagnóstica'
                  : 'Formativa'
        return {
          num: String(w.week_number),
          date: fmtShortDate(w.session_date || w.date_start) || '—',
          desc: desc || 'Sesión académica',
          pond,
          highlight: isSum
        }
      })

      // Add explicit Rasgos Personales (Media General: 10% · 2 pts | Inicial/Primaria: Cualitativa C/P/I)
      const traitsRow = isPrimaryPA
        ? {
            num: 'R',
            date: 'Continuo',
            desc: 'Valoración Actitudinal (Ser y Convivir): responsabilidad, hábitos de trabajo, convivencia escolar y participación activa.',
            pond: 'Cualitativa (C/P/I)',
            highlight: true
          }
        : {
            num: 'R',
            date: 'Continuo',
            desc: 'Rasgos Personales y Formativos (Ser y Convivir): responsabilidad, puntualidad, hábitos de trabajo, convivencia escolar y participación activa.',
            pond: '10% (2 pts)',
            highlight: true
          }
      const insertAt = chronoRows.findIndex(r => r.pond === 'Circular 006696' || r.pond === 'Cierre de Lapso')
      if (insertAt >= 0) chronoRows.splice(insertAt, 0, traitsRow)
      else chronoRows.push(traitsRow)

      chronoRows.forEach((r, idx) => {
        const textH = doc.font(r.highlight ? 'Helvetica-Bold' : 'Helvetica').fontSize(7).heightOfString(r.desc, { width: cCols[2].w - 10, lineGap: 1.2 })
        const rowH = Math.min(44, Math.max(targetRowH, textH + 8))
        if (y + rowH > doc.page.height - 28) {
          drawPageFooter()
          addFormattedPage('portrait', { top: 24, bottom: 26, left: 30, right: 30 })
          y = drawTripleHeader({ compact: true, sectionTitle: `CRONOGRAMA DE ACTIVIDADES (CONT.)` })
        }
        const bg = r.highlight ? PALETTE.evalCellBg : (idx % 2 === 1 ? PALETTE.zebraBg : '#FFFFFF')
        doc.rect(m, y, usableW, rowH).fillAndStroke(bg, PALETTE.border)
        const vals = [r.num, r.date, r.desc, r.pond]
        let x = m
        vals.forEach((v, i) => {
          if (x > m) doc.moveTo(x, y).lineTo(x, y + rowH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
          const bold = i === 0 || (r.highlight && (i === 2 || i === 3))
          doc.fillColor(PALETTE.ink).font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(7)
            .text(v, x + 4, y + (i === 2 ? 4 : (rowH - 8) / 2), { width: cCols[i].w - 8, align: cCols[i].align, lineGap: 1.2 })
          x += cCols[i].w
        })
        y += rowH
      })

      drawPageFooter()
    }

    // Helper for crisp rotated vertical column headers (NEVER clips!)
    const drawRotatedHeaderText = (text, cellX, cellY, cellW, cellH, color = '#FFFFFF', fontSize = 6.2) => {
      doc.save()
      doc.translate(cellX + cellW / 2 - fontSize * 0.45, cellY + cellH - 4)
      doc.rotate(-90)
      doc.fillColor(color).font('Helvetica-Bold').fontSize(fontSize)
        .text(String(text || ''), 0, 0, { width: cellH - 8, ellipsis: true, lineBreak: false })
      doc.restore()
    }

    // Shared helper for Sober Gender Totals Strip (single-line crisp legend, ZERO wrap!)
    const drawSoberTotalsBar = (yPos, m, usableW, legendRight = '') => {
      doc.rect(m, yPos, usableW, 20).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
      doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.2)
        .text(`TOTAL ESTUDIANTES: ${students.length}  |  MASCULINO: ${maleCount}  |  FEMENINO: ${femaleCount}`, m + 8, yPos + 6.5, { width: usableW - 270, lineBreak: false })
      if (legendRight) {
        doc.fillColor(PALETTE.muted).font('Helvetica-Bold').fontSize(6.3)
          .text(legendRight, m + usableW - 266, yPos + 6.8, { width: 258, align: 'right', ellipsis: true, lineBreak: false })
      }
    }

    // ========================================================================
    // BLOQUE 5: LISTADO DE ESTUDIANTES — EVALUACIÓN MANUAL (CON G1/G2 OPCIONAL)
    // ========================================================================
    if (includeEvalRoster) {
      const layout = rosterLandscape ? 'landscape' : 'portrait'
      addFormattedPage(layout, { top: 22, bottom: 26, left: 22, right: 22 })
      const m = doc.page.margins.left
      const usableW = doc.page.width - m * 2

      // Build dated columns from real weeks (up to 13 sessions) + Rasgos + Nota Final
      const evalCols = []
      let evalSeq = 1
      for (const w of weeks.slice(0, 12)) {
        const dt = fmtShortDate(w.session_date || w.date_start)
        const isSum = w.week_type === 'sumativa'
        const lbl = isSum
          ? (isPrimaryPA
              ? `Eval ${evalSeq++} (C/P/I) ${dt}`
              : `Eval ${evalSeq++} (${Number(w.max_points || 0)}p) ${dt}`)
          : w.week_type === 'diagnostico'
            ? `Diagnóst. ${dt}`
            : w.week_type === 'superacion_6696'
              ? `Circ.6696 ${dt}`
              : w.week_type === 'cierre'
                ? `Cierre ${dt}`
                : `Sem.${w.week_number} ${dt}`
        evalCols.push({ label: lbl, isSum })
      }
      evalCols.push({ label: isPrimaryPA ? 'Actitudinal (C/P/I)' : 'Rasgos (2p)', isSum: true })
      evalCols.push({ label: isPrimaryPA ? 'LITERAL (A–E)' : 'NOTA FINAL', isSum: false, isFinal: true })

      const numW = 22
      const groupBandW = plan.use_subgroups ? 18 : 0
      const nameW = rosterLandscape ? 210 : 158
      const gridTotalW = usableW - numW - nameW - groupBandW
      const colW = Math.floor(gridTotalW / Math.max(1, evalCols.length))
      const actualNameW = usableW - numW - groupBandW - colW * evalCols.length
      const headerH = 74

      const drawEvalRosterHeader = (hy) => {
        doc.rect(m, hy, usableW, headerH).fill(PALETTE.headerBg)
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.2)
        doc.text('N°', m + 2, hy + headerH / 2 - 4, { width: numW - 4, align: 'center' })
        doc.moveTo(m + numW, hy).lineTo(m + numW, hy + headerH).lineWidth(0.4).strokeColor('#475569').stroke()
        doc.text('APELLIDOS Y NOMBRES', m + numW + 6, hy + headerH / 2 - 4, { width: actualNameW - 12 })

        let cx = m + numW + actualNameW
        evalCols.forEach(ec => {
          if (ec.isSum) {
            doc.rect(cx, hy, colW, headerH).fill('#334155')
          } else if (ec.isFinal) {
            doc.rect(cx, hy, colW, headerH).fill('#0F172A')
          }
          doc.moveTo(cx, hy).lineTo(cx, hy + headerH).lineWidth(0.4).strokeColor('#475569').stroke()
          drawRotatedHeaderText(ec.label, cx, hy, colW, headerH, '#FFFFFF', colW < 22 ? 5.8 : 6.4)
          cx += colW
        })
        if (groupBandW > 0) {
          doc.moveTo(cx, hy).lineTo(cx, hy + headerH).lineWidth(0.4).strokeColor('#475569').stroke()
          drawRotatedHeaderText('GRUPO', cx, hy, groupBandW, headerH, '#CBD5E1', 6.2)
        }
        return hy + headerH
      }

      let y = drawTripleHeader({ compact: true, sectionTitle: 'LISTADO DE ESTUDIANTES — CONTROL DE EVALUACIÓN' })
      y = drawEvalRosterHeader(y)

      // Fit cleanly on 1 page if <= 28 rows (or split cleanly with repeated headers if > 28)
      const maxRowsPage1 = Math.floor((doc.page.height - y - 54) / 16.5)
      const rowH = students.length <= maxRowsPage1
        ? Math.min(20, Math.max(15, Math.floor((doc.page.height - y - 54) / Math.max(1, students.length))))
        : 17

      for (let i = 0; i < students.length; i++) {
        if (y + rowH > doc.page.height - 50) {
          drawPageFooter()
          addFormattedPage(layout, { top: 22, bottom: 26, left: 22, right: 22 })
          y = drawTripleHeader({ compact: true, sectionTitle: 'LISTADO DE ESTUDIANTES — CONTROL DE EVALUACIÓN (CONT.)' })
          y = drawEvalRosterHeader(y)
        }
        const st = students[i]
        const fullName = `${st.last_name || ''}, ${st.first_name || ''}`.trim()
        const bg = i % 2 === 1 ? PALETTE.zebraBg : '#FFFFFF'
        doc.rect(m, y, usableW, rowH).fillAndStroke(bg, PALETTE.border)

        // Row number (never wraps across 2 lines!)
        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(6.8)
          .text(String(i + 1), m + 1, y + (rowH - 7) / 2, { width: numW - 2, align: 'center', lineBreak: false })
        doc.moveTo(m + numW, y).lineTo(m + numW, y + rowH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()

        // Full Name (strict single-line ellipsis so long names NEVER wrap/clip)
        doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(6.8)
          .text(fullName, m + numW + 5, y + (rowH - 7.5) / 2, { width: actualNameW - 10, height: 9, ellipsis: true, lineBreak: false })

        let cx = m + numW + actualNameW
        evalCols.forEach(ec => {
          if (ec.isSum) {
            doc.rect(cx + 0.3, y + 0.3, colW - 0.6, rowH - 0.6).fill(PALETTE.evalCellBg)
          } else if (ec.isFinal) {
            doc.rect(cx + 0.3, y + 0.3, colW - 0.6, rowH - 0.6).fill('#E2E8F0')
          }
          doc.moveTo(cx, y).lineTo(cx, y + rowH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
          cx += colW
        })

        if (groupBandW > 0) {
          const grpLabel = (i + 1) <= splitIdx ? 'G1' : 'G2'
          doc.rect(cx + 0.3, y + 0.3, groupBandW - 0.6, rowH - 0.6).fill((i + 1) <= splitIdx ? '#F1F5F9' : '#E2E8F0')
          doc.moveTo(cx, y).lineTo(cx, y + rowH).lineWidth(0.5).strokeColor(PALETTE.borderDark).stroke()
          doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(6.4)
            .text(grpLabel, cx + 1, y + (rowH - 6.5) / 2, { width: groupBandW - 2, height: 8, align: 'center', lineBreak: false })
        }
        // Horizontal row bottom border
        doc.moveTo(m, y + rowH).lineTo(m + usableW, y + rowH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
        y += rowH
      }

      drawSoberTotalsBar(
        y + 6,
        m,
        usableW,
        isPrimaryPA
          ? `ESCALA: I=Iniciado · P=En Proceso · C=Consolidado${plan.use_subgroups ? ` · G1:#1-#${splitIdx}` : ''}`
          : (plan.use_subgroups ? `G1: #1–#${splitIdx} · G2: #${splitIdx + 1}–#${students.length}` : '')
      )
      drawPageFooter()
    }

    // ========================================================================
    // BLOQUE 6: LISTADO DE ESTUDIANTES — ASISTENCIA SEMANAL (SEMANAS 1–13)
    // ========================================================================
    if (includeAttendanceRoster) {
      const layout = rosterLandscape ? 'landscape' : 'portrait'
      addFormattedPage(layout, { top: 22, bottom: 26, left: 22, right: 22 })
      const m = doc.page.margins.left
      const usableW = doc.page.width - m * 2

      const attWeeks = weeks.length > 0
        ? weeks.slice(0, 14)
        : Array.from({ length: 13 }, (_, idx) => ({ week_number: idx + 1, session_date: null }))

      const numW = 22
      const sexW = 22
      const nameW = rosterLandscape ? 215 : 162
      const gridTotalW = usableW - numW - nameW - sexW
      const colW = Math.floor(gridTotalW / Math.max(1, attWeeks.length))
      const actualNameW = usableW - numW - sexW - colW * attWeeks.length
      const topBarH = 16
      const dateHeaderH = 56
      const totalHeaderH = topBarH + dateHeaderH

      const drawAttendanceHeader = (hy) => {
        doc.rect(m, hy, usableW, totalHeaderH).fill(PALETTE.headerBg)
        // Left fixed headers
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.2)
        doc.text('N°', m + 2, hy + totalHeaderH / 2 - 4, { width: numW - 4, align: 'center' })
        doc.moveTo(m + numW, hy).lineTo(m + numW, hy + totalHeaderH).lineWidth(0.4).strokeColor('#475569').stroke()
        doc.text('APELLIDOS Y NOMBRES', m + numW + 6, hy + totalHeaderH / 2 - 4, { width: actualNameW - 12 })
        doc.moveTo(m + numW + actualNameW, hy).lineTo(m + numW + actualNameW, hy + totalHeaderH).lineWidth(0.4).strokeColor('#475569').stroke()
        drawRotatedHeaderText('SEXO', m + numW + actualNameW, hy, sexW, totalHeaderH, '#FFFFFF', 6.5)

        // SEMANAS top bar + numbered week cells + rotated exact dates
        const weeksStartX = m + numW + actualNameW + sexW
        doc.moveTo(weeksStartX, hy).lineTo(weeksStartX, hy + totalHeaderH).lineWidth(0.4).strokeColor('#475569').stroke()
        doc.moveTo(weeksStartX, hy + topBarH).lineTo(m + usableW, hy + topBarH).lineWidth(0.4).strokeColor('#475569').stroke()

        let cx = weeksStartX
        attWeeks.forEach(w => {
          doc.moveTo(cx, hy).lineTo(cx, hy + totalHeaderH).lineWidth(0.4).strokeColor('#475569').stroke()
          doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(6.6)
            .text(`S${w.week_number}`, cx + 1, hy + 4.5, { width: colW - 2, align: 'center', lineBreak: false })
          const dt = fmtShortDate(w.session_date || w.date_start) || `Sem. ${w.week_number}`
          drawRotatedHeaderText(dt, cx, hy + topBarH, colW, dateHeaderH, '#E2E8F0', colW < 22 ? 5.8 : 6.4)
          cx += colW
        })
        return hy + totalHeaderH
      }

      let y = drawTripleHeader({ compact: true, sectionTitle: 'LISTADO DE ESTUDIANTES — CONTROL DE ASISTENCIA SEMANAL' })
      y = drawAttendanceHeader(y)

      const maxRowsPage1 = Math.floor((doc.page.height - y - 54) / 16.5)
      const rowH = students.length <= maxRowsPage1
        ? Math.min(20, Math.max(15, Math.floor((doc.page.height - y - 54) / Math.max(1, students.length))))
        : 17

      for (let i = 0; i < students.length; i++) {
        if (y + rowH > doc.page.height - 50) {
          drawPageFooter()
          addFormattedPage(layout, { top: 22, bottom: 26, left: 22, right: 22 })
          y = drawTripleHeader({ compact: true, sectionTitle: 'LISTADO DE ESTUDIANTES — CONTROL DE ASISTENCIA (CONT.)' })
          y = drawAttendanceHeader(y)
        }
        const st = students[i]
        const fullName = `${st.last_name || ''}, ${st.first_name || ''}`.trim()
        const gCode = normalizeGender(st.gender) || '—'
        const bg = i % 2 === 1 ? PALETTE.zebraBg : '#FFFFFF'
        doc.rect(m, y, usableW, rowH).fillAndStroke(bg, PALETTE.border)

        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(6.8)
          .text(String(i + 1), m + 1, y + (rowH - 7) / 2, { width: numW - 2, align: 'center', lineBreak: false })
        doc.moveTo(m + numW, y).lineTo(m + numW, y + rowH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()

        doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(6.8)
          .text(fullName, m + numW + 5, y + (rowH - 7.5) / 2, { width: actualNameW - 10, height: 9, ellipsis: true, lineBreak: false })
        doc.moveTo(m + numW + actualNameW, y).lineTo(m + numW + actualNameW, y + rowH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()

        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(6.8)
          .text(gCode, m + numW + actualNameW + 1, y + (rowH - 7) / 2, { width: sexW - 2, align: 'center', lineBreak: false })

        let cx = m + numW + actualNameW + sexW
        for (let wIdx = 0; wIdx < attWeeks.length; wIdx++) {
          doc.moveTo(cx, y).lineTo(cx, y + rowH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
          cx += colW
        }
        doc.moveTo(m, y + rowH).lineTo(m + usableW, y + rowH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
        y += rowH
      }

      drawSoberTotalsBar(y + 6, m, usableW, 'LEYENDA: P=Presente · I=Inasistente · J=Justificado')
      drawPageFooter()
    }

    if (pageCount === 0) {
      addFormattedPage('portrait')
      doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(11).text('Seleccione al menos una sección para generar la Carpeta Pedagógica PDF.', 40, 80)
    }

    stampAllFooters()
    doc.end()
  })
}

module.exports = function (app) {
  const db = app.get('knexClient')
  const planService = new PedagogicalPlansService(db)
  app.use('pedagogical-plans', planService)

  app.service('pedagogical-plans').hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')],
      create: [restrictToRoles('admin', 'coordinator', 'control_estudio', 'teacher')]
    }
  })

  // Express endpoint for Modular Native Vector PDF Pedagogical Dossier
  app.get('/reports-pdf/pedagogical-dossier', async (req, res) => {
    try {
      const user = await authenticateExpressRequest(app, req)
      if (!user) return res.status(401).json({ error: 'Sesión requerida para generar la Carpeta Pedagógica PDF.' })
      if (!['admin', 'control_estudio', 'coordinator', 'teacher'].includes(user.role)) {
        return res.status(403).json({ error: 'No autorizado para descargar la Carpeta Pedagógica.' })
      }

      const classSubjectId = Number(req.query.class_subject_id)
      const moment = [1, 2, 3].includes(Number(req.query.moment)) ? Number(req.query.moment) : 1
      if (!classSubjectId) return res.status(400).json({ error: 'class_subject_id es requerido.' })

      const dossier = await planService.find({ user, query: { class_subject_id: classSubjectId, moment } })

      // Institution metadata including optional federation_logo_url
      const instRaw = await db('school.institutions').where({ id: 1 }).first()
      const instSettings = parseJson(instRaw?.settings, {})
      const inst = {
        name: instRaw?.name || 'U.E. Colegio "Santa Luisa"',
        legal_name: instRaw?.legal_name || instRaw?.name || 'U.E. Colegio "Santa Luisa"',
        rif: instRaw?.tax_id || 'J-31562801-5',
        dea_code: instRaw?.accreditation_no || instSettings.dea_code || 'S0098D0101',
        city_label: instSettings.city_label || 'Prado de María – Caracas',
        academic_year_label: instSettings.academic_year_label || '2026-2027',
        logo_url: instRaw?.logo_url || null,
        federation_logo_url: instSettings.federation_logo_url || null,
        federation_name: instSettings.federation_name || ''
      }

      const students = await db('school.students')
        .where({ current_class_id: dossier.meta.class_id, is_deleted: false, status: 'active' })
        .orderBy('last_name', 'asc')
        .orderBy('first_name', 'asc')
        .select('id', 'first_name', 'last_name', 'gender', 'national_id', 'student_id')

      const vCode = makeVerificationCode(`SL-CP-M${moment}`)
      const verifyUrl = `${DEFAULT_VERIFY_ORIGIN}/verificar-boleta/${vCode}`

      // Record QR verification receipt
      await db('school.document_verifications')
        .insert({
          verification_code: vCode,
          document_type: `Carpeta Pedagógica (${moment === 1 ? '1er' : moment === 2 ? '2do' : '3er'} Lapso)`,
          title: `CARPETA PEDAGÓGICA — ${dossier.plan.area_formacion || dossier.meta.subject_name}`,
          recipient_name: `${dossier.meta.grade_name || dossier.meta.class_name} · ${dossier.meta.teacher_name}`,
          details: `${dossier.weeks.length} semanas planificadas · ${dossier.instruments.length} instrumentos · ${students.length} estudiantes`,
          academic_year: inst.academic_year_label,
          issued_by: user.id
        })
        .catch(() => {})

      const pdfBuffer = await buildPedagogicalDossierPdf({
        inst,
        meta: dossier.meta,
        plan: dossier.plan,
        weeks: dossier.weeks,
        instruments: dossier.instruments,
        students,
        options: {
          include_curricular: req.query.include_curricular !== 'false',
          include_general_scale: req.query.include_general_scale !== 'false',
          include_instruments: req.query.include_instruments !== 'false',
          include_chronogram: req.query.include_chronogram !== 'false',
          include_eval_roster: req.query.include_eval_roster !== 'false',
          include_attendance_roster: req.query.include_attendance_roster !== 'false',
          roster_orientation: req.query.roster_orientation === 'landscape' ? 'landscape' : 'portrait',
          include_qr: req.query.include_qr !== 'false',
          include_mppe: req.query.include_mppe !== 'false',
          include_federation: req.query.include_federation !== 'false'
        },
        verificationCode: vCode,
        verifyUrl
      })

      const safeSubject = String(dossier.plan.area_formacion || dossier.meta.subject_name || 'Catedra').replace(/[^a-zA-Z0-9_-]+/g, '_')
      const safeGrade = String(dossier.meta.grade_name || 'Curso').replace(/[^a-zA-Z0-9_-]+/g, '_')
      const filename = `Carpeta_Pedagogica_${safeSubject}_${safeGrade}_M${moment}.pdf`

      res.setHeader('Content-Type', 'application/pdf')
      res.setHeader('Content-Disposition', `${req.query.preview === '1' ? 'inline' : 'attachment'}; filename="${filename}"`)
      res.setHeader('X-Verification-Code', vCode)
      return res.send(pdfBuffer)
    } catch (err) {
      console.error('[PDF /pedagogical-dossier] Error:', err)
      return res.status(err.code || 500).json({ error: err.message || 'Error generando la Carpeta Pedagógica PDF.' })
    }
  })
}
