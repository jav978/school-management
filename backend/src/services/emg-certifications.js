const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const PDFDocument = require('pdfkit')
const QRCode = require('qrcode')
const XLSX = require('xlsx')
const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')

const LOGO_MPPE_PATH = path.resolve(__dirname, '../../assets/logomppe.png')
const LOGO_COLEGIO_PATHS = [
  path.resolve(__dirname, '../../assets/logocolegio.png'),
  path.resolve(__dirname, '../../../frontend/public/logocolegio.png')
]
const DEFAULT_VERIFY_ORIGIN = process.env.FRONTEND_URL || 'https://preview-aiq6--school-management.amplify.app'

const MPPE_31059_CURRICULUM = {
  1: [
    'Castellano',
    'Inglés y otras Lenguas Extranjeras',
    'Matemáticas',
    'Educación Física',
    'Arte y Patrimonio',
    'Ciencias Naturales',
    'Geografía, Historia y Ciudadanía'
  ],
  2: [
    'Castellano',
    'Inglés y otras Lenguas Extranjeras',
    'Matemáticas',
    'Educación Física',
    'Arte y Patrimonio',
    'Ciencias Naturales',
    'Geografía, Historia y Ciudadanía'
  ],
  3: [
    'Castellano',
    'Inglés y otras Lenguas Extranjeras',
    'Matemáticas',
    'Educación Física',
    'Física',
    'Química',
    'Biología',
    'Geografía, Historia y Ciudadanía'
  ],
  4: [
    'Castellano',
    'Inglés y otras Lenguas Extranjeras',
    'Matemáticas',
    'Educación Física',
    'Física',
    'Química',
    'Biología',
    'Geografía, Historia y Ciudadanía',
    'Formación para la Soberanía Nacional'
  ],
  5: [
    'Castellano',
    'Inglés y otras Lenguas Extranjeras',
    'Matemáticas',
    'Educación Física',
    'Física',
    'Química',
    'Biología',
    'Ciencias de la Tierra',
    'Geografía, Historia y Ciudadanía',
    'Formación para la Soberanía Nacional'
  ]
}

const NUMBER_WORDS_ES = {
  1: 'UNO', 2: 'DOS', 3: 'TRES', 4: 'CUATRO', 5: 'CINCO',
  6: 'SEIS', 7: 'SIETE', 8: 'OCHO', 9: 'NUEVE', 10: 'DIEZ',
  11: 'ONCE', 12: 'DOCE', 13: 'TRECE', 14: 'CATORCE', 15: 'QUINCE',
  16: 'DIECISEIS', 17: 'DIECISIETE', 18: 'DIECIOCHO', 19: 'DIECINUEVE', 20: 'VEINTE'
}

const MONTHS_ES_UPPER = [
  'ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO',
  'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'
]

function gradeToWords(val) {
  const s = String(val ?? '').trim().toUpperCase()
  if (!s || s === '**' || s === '--') return '**'
  if (['A', 'B', 'C', 'D', 'E', 'EX', 'P', 'C'].includes(s)) return s
  const n = Math.round(Number(s))
  if (!Number.isNaN(n) && NUMBER_WORDS_ES[n]) return NUMBER_WORDS_ES[n]
  return s
}

function formatBirthDateFormal(isoOrText) {
  if (!isoOrText) return ''
  const s = String(isoOrText).trim()
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) {
    const day = Number(m[3])
    const monthName = MONTHS_ES_UPPER[Number(m[2]) - 1] || ''
    return `${String(day).padStart(2, '0')} DE ${monthName} DE ${m[1]}`
  }
  return s.toUpperCase()
}

function fmtDateShort(iso) {
  if (!iso) return ''
  if (iso instanceof Date && !isNaN(iso.getTime())) {
    const pad = n => String(n).padStart(2, '0')
    return `${pad(iso.getUTCDate())}/${pad(iso.getUTCMonth() + 1)}/${iso.getUTCFullYear()}`
  }
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso)
}

function parseJson(val, fallback) {
  if (Array.isArray(val) || (val && typeof val === 'object')) return val
  if (typeof val === 'string') {
    try { return JSON.parse(val) } catch (_) { return fallback }
  }
  return fallback
}

function buildEmptyYearsJson() {
  const out = {}
  for (const yr of [1, 2, 3, 4, 5]) {
    out[String(yr)] = MPPE_31059_CURRICULUM[yr].map(area => ({
      area,
      grade: '',
      words: '',
      te: '',
      month: '',
      year: '',
      school_num: ''
    }))
  }
  return out
}

function normalizeYearsJson(input) {
  const base = buildEmptyYearsJson()
  const src = parseJson(input, {})
  for (const yr of ['1', '2', '3', '4', '5']) {
    const arr = Array.isArray(src[yr]) ? src[yr] : []
    base[yr] = base[yr].map((row, idx) => {
      const found = arr[idx] || arr.find(a => String(a?.area || '').toLowerCase() === row.area.toLowerCase()) || {}
      const rawGrade = String(found.grade ?? '').trim().toUpperCase()
      const cleanGrade = rawGrade === '**' || rawGrade === '--' ? '' : rawGrade
      return {
        area: found.area ? String(found.area).trim() : row.area,
        grade: cleanGrade,
        words: cleanGrade ? (found.words && found.words !== '**' ? String(found.words).toUpperCase() : gradeToWords(cleanGrade)) : '',
        te: cleanGrade ? String(found.te || 'F').trim().toUpperCase().slice(0, 3) : '',
        month: cleanGrade ? String(found.month || '').trim().padStart(2, '0').slice(-2) : '',
        year: cleanGrade ? String(found.year || '').trim().slice(0, 4) : '',
        school_num: cleanGrade ? String(found.school_num || '1').trim().slice(0, 2) : ''
      }
    })
  }
  return base
}

function computeAcademicAverage(yearsJson) {
  const nums = []
  for (const yr of ['1', '2', '3', '4', '5']) {
    const rows = Array.isArray(yearsJson?.[yr]) ? yearsJson[yr] : []
    for (const r of rows) {
      const n = Number(String(r.grade || '').replace(',', '.'))
      if (!Number.isNaN(n) && n >= 1 && n <= 20) nums.push(n)
    }
  }
  if (!nums.length) return null
  return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2))
}

function normalizeSchoolsJson(input, defaultInst) {
  const arr = parseJson(input, [])
  const out = []
  for (let i = 1; i <= 5; i++) {
    const found = arr.find(s => Number(s?.num) === i) || arr[i - 1] || {}
    const name = String(found.name || '').trim()
    const cleanName = name === '**' ? '' : name
    if (i === 1 && !cleanName && defaultInst) {
      out.push({
        num: 1,
        name: String(defaultInst.legal_name || defaultInst.name || 'U.E. COLEGIO SANTA LUISA').toUpperCase(),
        locality: String(defaultInst.municipality || 'LIBERTADOR').toUpperCase(),
        ef: String(defaultInst.ef_code || 'DC').toUpperCase()
      })
    } else {
      out.push({
        num: i,
        name: cleanName,
        locality: String(found.locality || '').replace(/\*\*/g, '').trim().toUpperCase(),
        ef: String(found.ef || '').replace(/\*\*/g, '').trim().toUpperCase()
      })
    }
  }
  return out
}

function normalizeOrientacion(input) {
  const src = parseJson(input, {})
  const out = {}
  for (const yr of ['1', '2', '3', '4', '5']) {
    const v = String(src[yr] ?? '').replace(/\*\*/g, '').trim().toUpperCase()
    out[yr] = v
  }
  return out
}

function normalizeGcrp(input) {
  const src = parseJson(input, {})
  const out = {}
  for (const yr of ['1', '2', '3', '4', '5']) {
    const item = src[yr] || {}
    out[yr] = {
      group_name: String(item.group_name || '').replace(/\*\*/g, '').trim().toUpperCase(),
      value: String(item.value ?? '').replace(/\*\*/g, '').trim().toUpperCase()
    }
  }
  return out
}

function makeVerificationCode() {
  return `SL-EMG-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
}

function normalizeCi(ci) {
  return String(ci || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase()
}

function matchAreaFuzzy(subjectName, yearAreas) {
  const s = String(subjectName || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  if (!s) return null
  for (const area of yearAreas) {
    const a = area.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    if (s === a || s.includes(a) || a.includes(s)) return area
  }
  if (/castell|lengua|literat/.test(s)) return yearAreas.find(a => /Castellano/i.test(a))
  if (/ingl[eé]s|idioma/.test(s)) return yearAreas.find(a => /Ingl[eé]s/i.test(a))
  if (/matem/.test(s)) return yearAreas.find(a => /Matem/i.test(a))
  if (/f[ií]sica/.test(s) && /educ/.test(s)) return yearAreas.find(a => /Educaci[oó]n F/i.test(a))
  if (/arte|patrimonio/.test(s)) return yearAreas.find(a => /Arte/i.test(a))
  if (/ciencias naturales|cs\.? nat/.test(s)) return yearAreas.find(a => /Ciencias Naturales/i.test(a))
  if (/ghc|geograf|historia|ciudadan/.test(s)) return yearAreas.find(a => /Geograf/i.test(a))
  if (/soberan|pre.?militar/.test(s)) return yearAreas.find(a => /Soberan/i.test(a))
  if (/tierra/.test(s)) return yearAreas.find(a => /Tierra/i.test(a))
  if (/biolog/.test(s)) return yearAreas.find(a => /Biolog/i.test(a))
  if (/qu[ií]mica/.test(s)) return yearAreas.find(a => /Qu[ií]mica/i.test(a))
  if (/^f[ií]sica/.test(s)) return yearAreas.find(a => a === 'Física')
  return null
}

function parseEmgSpreadsheetBuffer(buffer, filename = '') {
  const wb = XLSX.read(buffer, { type: 'buffer', cellDates: false })
  const sheetName = wb.SheetNames[0]
  const ws = wb.Sheets[sheetName]
  const cellVal = (ref) => {
    const c = ws[ref]
    return c && c.v !== undefined && c.v !== null ? String(c.v).trim() : ''
  }

  // Detect Format A: Official MPPE 31059 Excel layout (like SOARES PEREIRA)
  const k1 = cellVal('K1').toUpperCase()
  const a18 = cellVal('A18').toUpperCase()
  if (k1.includes('CERTIFICACI') || a18.includes('PRIMER AÑO')) {
    const years = buildEmptyYearsJson()
    const readBlock = (yrKey, startRow, count, colGrade, colWords, colTe, colMonth, colYear, colInst) => {
      for (let i = 0; i < count; i++) {
        const r = startRow + i
        const gRaw = cellVal(`${colGrade}${r}`)
        if (!gRaw || gRaw.includes('*') || gRaw === '--') continue
        const nVal = String(gRaw).trim().toUpperCase()
        years[yrKey][i] = {
          area: years[yrKey][i].area,
          grade: nVal,
          words: cellVal(`${colWords}${r}`).toUpperCase() || gradeToWords(nVal),
          te: cellVal(`${colTe}${r}`).toUpperCase() || 'F',
          month: cellVal(`${colMonth}${r}`).padStart(2, '0').slice(-2),
          year: cellVal(`${colYear}${r}`).slice(0, 4),
          school_num: cellVal(`${colInst}${r}`).replace(/[^0-9]/g, '') || '1'
        }
      }
    }

    readBlock('1', 21, 7, 'D', 'E', 'G', 'H', 'I', 'J')
    readBlock('2', 21, 7, 'O', 'P', 'R', 'S', 'T', 'U')
    readBlock('3', 31, 8, 'D', 'E', 'G', 'H', 'I', 'J')
    readBlock('4', 31, 9, 'O', 'P', 'R', 'S', 'T', 'U')
    readBlock('5', 43, 10, 'D', 'E', 'G', 'H', 'I', 'J')

    const orientacion = {}
    for (let i = 0; i < 5; i++) {
      const v = cellVal(`P${42 + i}`)
      orientacion[String(i + 1)] = v && !v.includes('*') ? v.toUpperCase() : ''
    }
    const gcrp = {}
    for (let i = 0; i < 5; i++) {
      const grp = cellVal(`P${48 + i}`)
      const val = cellVal(`T${48 + i}`)
      gcrp[String(i + 1)] = {
        group_name: grp && !grp.includes('*') ? grp.toUpperCase() : '',
        value: val && !val.includes('*') ? val.toUpperCase() : ''
      }
    }

    const schools = [
      { num: 1, name: cellVal('B15'), locality: cellVal('F15'), ef: cellVal('J15') },
      { num: 2, name: cellVal('B16'), locality: cellVal('F16'), ef: cellVal('J16') },
      { num: 3, name: cellVal('N14'), locality: cellVal('Q14'), ef: cellVal('U14') },
      { num: 4, name: cellVal('N15'), locality: cellVal('Q15'), ef: cellVal('U15') },
      { num: 5, name: cellVal('N16'), locality: cellVal('Q16'), ef: cellVal('U16') }
    ].map(s => ({
      num: s.num,
      name: s.name.includes('*') ? '' : s.name.toUpperCase(),
      locality: s.locality.includes('*') ? '' : s.locality.toUpperCase(),
      ef: s.ef.includes('*') ? '' : s.ef.toUpperCase()
    }))

    return {
      detected_format: 'mppe_31059_excel',
      draft: {
        plan_name: cellVal('K2').replace(/^I\.\s*Plan de Estudio:\s*/i, '').trim() || 'EDUCACIÓN MEDIA GENERAL',
        plan_code: cellVal('R2').replace(/[^0-9A-Za-z]/g, '') || '31059',
        institution_code: cellVal('C6'),
        institution_name: cellVal('J6'),
        institution_address: cellVal('C7'),
        institution_phone: cellVal('Q7'),
        institution_municipality: cellVal('C8'),
        institution_state: cellVal('I8'),
        cdcee_name: cellVal('Q8'),
        director_name: cellVal('A60'),
        director_id_card: cellVal('A62'),
        national_id: cellVal('D10'),
        birth_date_text: cellVal('N10'),
        last_name: cellVal('C11'),
        first_name: cellVal('N11'),
        birth_country: cellVal('E12') || 'VENEZUELA',
        birth_state: cellVal('N12'),
        birth_municipality: cellVal('Q12'),
        schools_json: schools,
        years_json: years,
        orientacion_json: orientacion,
        gcrp_json: gcrp,
        observations: [cellVal('A54'), cellVal('A55')].filter(Boolean).join('\n'),
        source_system: `excel_mppe (${filename || 'archivo.xlsx'})`
      }
    }
  }

  // Format B: Generic Tabular Excel / CSV from another school software
  const rows = XLSX.utils.sheet_to_json(ws, { defval: '' })
  if (!rows.length) {
    throw new BadRequest('El archivo no contiene filas de datos reconocibles.')
  }

  const pick = (obj, patterns) => {
    for (const [k, v] of Object.entries(obj)) {
      const cleanK = k.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      if (patterns.some(p => p.test(cleanK)) && String(v).trim() !== '') return String(v).trim()
    }
    return ''
  }

  const first = rows[0]
  const years = buildEmptyYearsJson()
  const orientacion = { '1': '', '2': '', '3': '', '4': '', '5': '' }
  const gcrp = {
    '1': { group_name: '', value: '' },
    '2': { group_name: '', value: '' },
    '3': { group_name: '', value: '' },
    '4': { group_name: '', value: '' },
    '5': { group_name: '', value: '' }
  }

  let mappedGradesCount = 0
  for (const r of rows) {
    const yrRaw = pick(r, [/ano|anio|grado|year|nivel/])
    const yrMatch = String(yrRaw).match(/[1-5]/)
    if (!yrMatch) continue
    const yrKey = yrMatch[0]
    const subj = pick(r, [/materia|asignatura|area|subject/])
    const grade = pick(r, [/nota|calificacion|definitiva|grade|puntaje/])
    if (!subj || !grade) continue

    if (/orientaci/i.test(subj)) {
      orientacion[yrKey] = grade.toUpperCase()
      mappedGradesCount++
      continue
    }
    if (/gcrp|grupo.*creaci|computaci/i.test(subj)) {
      gcrp[yrKey] = { group_name: subj.toUpperCase().slice(0, 28), value: grade.toUpperCase() }
      mappedGradesCount++
      continue
    }

    const matchedArea = matchAreaFuzzy(subj, MPPE_31059_CURRICULUM[Number(yrKey)])
    if (matchedArea) {
      const idx = years[yrKey].findIndex(item => item.area === matchedArea)
      if (idx !== -1) {
        years[yrKey][idx] = {
          area: matchedArea,
          grade: grade.toUpperCase(),
          words: gradeToWords(grade),
          te: (pick(r, [/t.?e|tipo/]) || 'F').toUpperCase().slice(0, 2),
          month: (pick(r, [/mes|month/]) || '07').padStart(2, '0').slice(-2),
          year: (pick(r, [/ano_eval|periodo|anio_eval|fecha/]).match(/\d{4}/)?.[0] || ''),
          school_num: (pick(r, [/plantel|inst/]).replace(/[^0-9]/g, '') || '1')
        }
        mappedGradesCount++
      }
    }
  }

  return {
    detected_format: 'tabular_external_import',
    mapped_grades_count: mappedGradesCount,
    draft: {
      plan_name: 'EDUCACIÓN MEDIA GENERAL',
      plan_code: '31059',
      national_id: pick(first, [/cedula|ci|dni|documento/]),
      last_name: pick(first, [/apellido/]),
      first_name: pick(first, [/nombre/]),
      birth_date_text: formatBirthDateFormal(pick(first, [/nacimiento|birth/])),
      birth_country: pick(first, [/pais|country/]) || 'VENEZUELA',
      birth_state: pick(first, [/estado|entidad|state/]),
      birth_municipality: pick(first, [/municipio/]),
      years_json: years,
      orientacion_json: orientacion,
      gcrp_json: gcrp,
      source_system: `externo_tabular (${filename || 'importacion'})`
    }
  }
}

async function authenticateExpressRequest(app, req) {
  const header = req.headers.authorization || ''
  let token = header.startsWith('Bearer ') ? header.slice(7).trim() : null
  if (!token && req.query?.token) token = String(req.query.token).trim()
  if (!token) return null
  try {
    const payload = await app.service('authentication').verifyAccessToken(token)
    const db = app.get('knexClient')
    return await db('school.users').where({ id: payload.sub, is_deleted: false }).first()
  } catch (_) {
    return null
  }
}

class EmgCertificationsService {
  constructor(db) {
    this.db = db
  }

  async _getInstDefaults() {
    const raw = await this.db('school.institutions').where({ id: 1 }).first()
    const st = parseJson(raw?.settings, {})
    return {
      code: raw?.accreditation_no || st.dea_code || 'S0098D0101',
      name: String(raw?.legal_name || raw?.name || 'U.E. COLEGIO SANTA LUISA').toUpperCase(),
      address: String(raw?.address_line1 || 'CALLE REAL PRADO DE MARÍA N° 76').toUpperCase(),
      phone: raw?.phone_primary || '04129329401',
      municipality: String(st.municipality || 'LIBERTADOR').toUpperCase(),
      state: String(st.educational_zone || 'CARACAS').toUpperCase(),
      cdcee: String(st.cdcee_name || 'LOS CARMENES').toUpperCase(),
      director_name: String(raw?.principal_name || 'ZAMBRANO, YOLANDA').toUpperCase(),
      director_id_card: String(st.director_id_card || '7008993'),
      ef_code: 'DC'
    }
  }

  async _buildStudentAutocomplete(studentId) {
    const stu = await this.db('school.students').where({ id: Number(studentId), is_deleted: false }).first()
    if (!stu) throw new NotFound('Estudiante no encontrado')
    const inst = await this._getInstDefaults()
    const years = buildEmptyYearsJson()
    const orientacion = { '1': '', '2': '', '3': '', '4': '', '5': '' }
    const gcrp = {
      '1': { group_name: '', value: '' },
      '2': { group_name: '', value: '' },
      '3': { group_name: '', value: '' },
      '4': { group_name: '', value: '' },
      '5': { group_name: '', value: '' }
    }

    // Pull any existing linear_gradebook_summaries for this student across subjects
    const summaries = await this.db('school.linear_gradebook_summaries as lgs')
      .join('school.class_subjects as cs', 'cs.id', 'lgs.class_subject_id')
      .join('school.classes as c', 'c.id', 'cs.class_id')
      .join('school.grades as g', 'g.id', 'c.grade_id')
      .join('school.subjects as s', 's.id', 'cs.subject_id')
      .where('lgs.student_id', stu.id)
      .select('g.name as grade_name', 's.name as subject_name', 'lgs.final_cohort_value', 'lgs.accumulated_score')
      .catch(() => [])

    const bucket = {}
    for (const row of summaries) {
      const yrMatch = String(row.grade_name || '').match(/([1-5])(?:er|do|to)?\s*A[ñn]o/i)
      if (!yrMatch) continue
      const yrKey = yrMatch[1]
      const val = Number(row.final_cohort_value || row.accumulated_score)
      if (Number.isNaN(val) || val <= 0) continue
      const key = `${yrKey}::${row.subject_name}`
      if (!bucket[key]) bucket[key] = { yrKey, subject_name: row.subject_name, vals: [] }
      bucket[key].vals.push(val)
    }

    const currentYear = String(new Date().getFullYear())
    for (const item of Object.values(bucket)) {
      const avg = Math.round(item.vals.reduce((a, b) => a + b, 0) / item.vals.length)
      if (/orientaci/i.test(item.subject_name)) {
        orientacion[item.yrKey] = String(avg)
      } else if (/computaci|gcrp/i.test(item.subject_name)) {
        gcrp[item.yrKey] = { group_name: 'COMPUTACION', value: String(avg) }
      } else {
        const matched = matchAreaFuzzy(item.subject_name, MPPE_31059_CURRICULUM[Number(item.yrKey)])
        if (matched) {
          const idx = years[item.yrKey].findIndex(x => x.area === matched)
          if (idx !== -1) {
            years[item.yrKey][idx] = {
              area: matched,
              grade: String(avg),
              words: gradeToWords(avg),
              te: 'F',
              month: '07',
              year: currentYear,
              school_num: '1'
            }
          }
        }
      }
    }

    const academicAverage = computeAcademicAverage(years)
    return {
      student_id: stu.id,
      is_external_alumni: false,
      plan_name: 'EDUCACIÓN MEDIA GENERAL',
      plan_code: '31059',
      expedition_place: inst.state || 'CARACAS',
      expedition_date: new Date().toISOString().slice(0, 10),
      institution_code: inst.code,
      institution_name: inst.name,
      institution_address: inst.address,
      institution_phone: inst.phone,
      institution_municipality: inst.municipality,
      institution_state: inst.state,
      cdcee_name: inst.cdcee,
      director_name: inst.director_name,
      director_id_card: inst.director_id_card,
      national_id: stu.national_id || stu.student_id || '',
      last_name: String(stu.last_name || '').toUpperCase(),
      first_name: String(stu.first_name || '').toUpperCase(),
      birth_date: stu.date_of_birth ? String(stu.date_of_birth).slice(0, 10) : null,
      birth_date_text: formatBirthDateFormal(stu.date_of_birth),
      birth_country: String(stu.nationality || 'VENEZUELA').toUpperCase(),
      birth_state: String(stu.birth_place || 'DISTRITO CAPITAL').toUpperCase(),
      birth_municipality: inst.municipality,
      schools_json: normalizeSchoolsJson([], inst),
      years_json: years,
      orientacion_json: orientacion,
      gcrp_json: gcrp,
      academic_average: academicAverage,
      observations: '',
      source_system: 'interno'
    }
  }

  async find(params) {
    const q = params?.query || {}
    let qb = this.db('school.emg_grade_certifications').where({ is_deleted: false })
    if (q.search) {
      const s = `%${String(q.search).trim()}%`
      qb = qb.where(function () {
        this.whereILike('national_id', s)
          .orWhereILike('last_name', s)
          .orWhereILike('first_name', s)
          .orWhereILike('verification_code', s)
      })
    }
    const rows = await qb.orderBy('updated_at', 'desc').limit(Number(q.$limit || 100))
    const instDefaults = await this._getInstDefaults()
    return {
      total: rows.length,
      data: rows.map(r => ({
        ...r,
        schools_json: parseJson(r.schools_json, []),
        years_json: parseJson(r.years_json, {}),
        orientacion_json: parseJson(r.orientacion_json, {}),
        gcrp_json: parseJson(r.gcrp_json, {})
      })),
      inst_defaults: instDefaults,
      curriculum: MPPE_31059_CURRICULUM
    }
  }

  async get(id) {
    const r = await this.db('school.emg_grade_certifications').where({ id: Number(id), is_deleted: false }).first()
    if (!r) throw new NotFound('Certificación EMG no encontrada')
    return {
      ...r,
      schools_json: parseJson(r.schools_json, []),
      years_json: parseJson(r.years_json, {}),
      orientacion_json: parseJson(r.orientacion_json, {}),
      gcrp_json: parseJson(r.gcrp_json, {})
    }
  }

  async create(data, params) {
    const user = params?.user
    if (data?.action === 'autocomplete_student') {
      return this._buildStudentAutocomplete(data.student_id)
    }

    if (data?.action === 'parse_external_file') {
      const b64 = String(data.content_base64 || '')
      if (!b64) throw new BadRequest('Debe cargar un archivo Excel (.xlsx) o CSV.')
      const rawB64 = b64.includes('base64,') ? b64.split('base64,')[1] : b64
      const buf = Buffer.from(rawB64, 'base64')
      const parsed = parseEmgSpreadsheetBuffer(buf, data.filename || '')
      const inst = await this._getInstDefaults()
      const draft = parsed.draft

      // Match against internal school.students to complement missing data!
      let matchedStudent = null
      const cleanCi = normalizeCi(draft.national_id)
      if (cleanCi.length >= 6) {
        const candidates = await this.db('school.students').where({ is_deleted: false }).select('id', 'national_id', 'student_id', 'first_name', 'last_name', 'date_of_birth')
        matchedStudent = candidates.find(c => normalizeCi(c.national_id).includes(cleanCi) || cleanCi.includes(normalizeCi(c.national_id)))
      }
      if (!matchedStudent && draft.last_name && draft.first_name) {
        matchedStudent = await this.db('school.students')
          .where({ is_deleted: false })
          .whereILike('last_name', `%${draft.last_name.split(' ')[0]}%`)
          .whereILike('first_name', `%${draft.first_name.split(' ')[0]}%`)
          .first()
      }

      const yearsNorm = normalizeYearsJson(draft.years_json)
      let complementedFromInternal = 0
      if (matchedStudent) {
        const internal = await this._buildStudentAutocomplete(matchedStudent.id)
        if (!draft.birth_date_text && internal.birth_date_text) draft.birth_date_text = internal.birth_date_text
        if (!draft.birth_date && internal.birth_date) draft.birth_date = internal.birth_date
        for (const yr of ['1', '2', '3', '4', '5']) {
          const hasAny = yearsNorm[yr].some(x => x.grade)
          if (!hasAny && internal.years_json[yr].some(x => x.grade)) {
            yearsNorm[yr] = internal.years_json[yr]
            complementedFromInternal++
          }
        }
      }

      const completedYears = ['1', '2', '3', '4', '5'].filter(yr => yearsNorm[yr].some(x => x.grade))
      const missingYears = ['1', '2', '3', '4', '5'].filter(yr => !completedYears.includes(yr))
      const avg = computeAcademicAverage(yearsNorm)

      return {
        detected_format: parsed.detected_format,
        matched_student: matchedStudent ? { id: matchedStudent.id, name: `${matchedStudent.last_name} ${matchedStudent.first_name}`, national_id: matchedStudent.national_id } : null,
        completed_years: completedYears,
        missing_years: missingYears,
        complemented_from_internal: complementedFromInternal,
        calculated_average: avg,
        draft: {
          student_id: matchedStudent?.id || null,
          is_external_alumni: !matchedStudent,
          plan_name: draft.plan_name || 'EDUCACIÓN MEDIA GENERAL',
          plan_code: draft.plan_code || '31059',
          expedition_place: inst.state || 'CARACAS',
          expedition_date: new Date().toISOString().slice(0, 10),
          institution_code: draft.institution_code || inst.code,
          institution_name: draft.institution_name || inst.name,
          institution_address: draft.institution_address || inst.address,
          institution_phone: draft.institution_phone || inst.phone,
          institution_municipality: draft.institution_municipality || inst.municipality,
          institution_state: draft.institution_state || inst.state,
          cdcee_name: draft.cdcee_name || inst.cdcee,
          director_name: draft.director_name || inst.director_name,
          director_id_card: draft.director_id_card || inst.director_id_card,
          national_id: draft.national_id || '',
          last_name: String(draft.last_name || '').toUpperCase(),
          first_name: String(draft.first_name || '').toUpperCase(),
          birth_date: draft.birth_date || null,
          birth_date_text: draft.birth_date_text || '',
          birth_country: String(draft.birth_country || 'VENEZUELA').toUpperCase(),
          birth_state: String(draft.birth_state || '').toUpperCase(),
          birth_municipality: String(draft.birth_municipality || '').toUpperCase(),
          schools_json: normalizeSchoolsJson(draft.schools_json, inst),
          years_json: yearsNorm,
          orientacion_json: normalizeOrientacion(draft.orientacion_json),
          gcrp_json: normalizeGcrp(draft.gcrp_json),
          academic_average: avg,
          observations: draft.observations || '',
          source_system: draft.source_system || 'externo'
        }
      }
    }

    if (!String(data.national_id || '').trim() || !String(data.last_name || '').trim() || !String(data.first_name || '').trim()) {
      throw new BadRequest('Cédula de Identidad, Apellidos y Nombres son obligatorios.')
    }

    const inst = await this._getInstDefaults()
    const yearsNorm = normalizeYearsJson(data.years_json)
    const avg = computeAcademicAverage(yearsNorm)
    const vCode = makeVerificationCode()

    const [created] = await this.db('school.emg_grade_certifications')
      .insert({
        student_id: data.student_id ? Number(data.student_id) : null,
        is_external_alumni: Boolean(data.is_external_alumni || !data.student_id),
        plan_name: String(data.plan_name || 'EDUCACIÓN MEDIA GENERAL').toUpperCase(),
        plan_code: String(data.plan_code || '31059').trim(),
        expedition_place: String(data.expedition_place || inst.state || 'CARACAS').toUpperCase(),
        expedition_date: data.expedition_date || new Date().toISOString().slice(0, 10),
        institution_code: String(data.institution_code || inst.code).toUpperCase(),
        institution_name: String(data.institution_name || inst.name).toUpperCase(),
        institution_address: String(data.institution_address || inst.address).toUpperCase(),
        institution_phone: String(data.institution_phone || inst.phone),
        institution_municipality: String(data.institution_municipality || inst.municipality).toUpperCase(),
        institution_state: String(data.institution_state || inst.state).toUpperCase(),
        cdcee_name: String(data.cdcee_name || inst.cdcee).toUpperCase(),
        director_name: String(data.director_name || inst.director_name).toUpperCase(),
        director_id_card: String(data.director_id_card || inst.director_id_card),
        national_id: String(data.national_id).trim().toUpperCase(),
        last_name: String(data.last_name).trim().toUpperCase(),
        first_name: String(data.first_name).trim().toUpperCase(),
        birth_date: data.birth_date || null,
        birth_date_text: String(data.birth_date_text || formatBirthDateFormal(data.birth_date)).toUpperCase(),
        birth_country: String(data.birth_country || 'VENEZUELA').toUpperCase(),
        birth_state: String(data.birth_state || '').toUpperCase(),
        birth_municipality: String(data.birth_municipality || '').toUpperCase(),
        schools_json: JSON.stringify(normalizeSchoolsJson(data.schools_json, inst)),
        years_json: JSON.stringify(yearsNorm),
        orientacion_json: JSON.stringify(normalizeOrientacion(data.orientacion_json)),
        gcrp_json: JSON.stringify(normalizeGcrp(data.gcrp_json)),
        academic_average: avg,
        observations: String(data.observations || '').trim() || null,
        verification_code: vCode,
        status: data.status || 'emitido',
        source_system: String(data.source_system || 'interno').slice(0, 64),
        created_by: user?.id || null,
        updated_by: user?.id || null
      })
      .returning('*')

    // Register QR verification record for public verification page
    await this.db('school.document_verifications')
      .insert({
        verification_code: vCode,
        document_type: `Certificación de Calificaciones EMG (Cód. ${created.plan_code})`,
        title: `CERTIFICACIÓN DE CALIFICACIONES EMG — ${created.plan_name}`,
        recipient_name: `${created.last_name}, ${created.first_name} (C.I. ${created.national_id})`,
        details: `Promedio Académico: ${avg !== null ? `${String(avg).replace('.', ',')} pts` : 'N/A'} · Plantel ${created.institution_code}`,
        academic_year: String(new Date().getFullYear()),
        issued_by: user?.id || null
      })
      .catch(() => {})

    return this.get(created.id)
  }

  async patch(id, data, params) {
    const existing = await this.get(id)
    const inst = await this._getInstDefaults()
    const yearsNorm = data.years_json !== undefined ? normalizeYearsJson(data.years_json) : normalizeYearsJson(existing.years_json)
    const avg = computeAcademicAverage(yearsNorm)

    const payload = {
      updated_by: params?.user?.id || null,
      updated_at: this.db.fn.now(),
      years_json: JSON.stringify(yearsNorm),
      academic_average: avg
    }
    const copyUpper = [
      'plan_name', 'expedition_place', 'institution_code', 'institution_name', 'institution_address',
      'institution_municipality', 'institution_state', 'cdcee_name', 'director_name',
      'national_id', 'last_name', 'first_name', 'birth_date_text', 'birth_country', 'birth_state', 'birth_municipality'
    ]
    for (const f of copyUpper) {
      if (data[f] !== undefined) payload[f] = String(data[f] || '').trim().toUpperCase()
    }
    for (const f of ['plan_code', 'expedition_date', 'institution_phone', 'director_id_card', 'birth_date', 'observations', 'status']) {
      if (data[f] !== undefined) payload[f] = data[f] || null
    }
    if (data.schools_json !== undefined) payload.schools_json = JSON.stringify(normalizeSchoolsJson(data.schools_json, inst))
    if (data.orientacion_json !== undefined) payload.orientacion_json = JSON.stringify(normalizeOrientacion(data.orientacion_json))
    if (data.gcrp_json !== undefined) payload.gcrp_json = JSON.stringify(normalizeGcrp(data.gcrp_json))

    await this.db('school.emg_grade_certifications').where({ id: Number(id) }).update(payload)
    return this.get(id)
  }

  async remove(id, params) {
    await this.get(id)
    const [removed] = await this.db('school.emg_grade_certifications')
      .where({ id: Number(id) })
      .update({ is_deleted: true, status: 'anulado', updated_by: params?.user?.id || null, updated_at: this.db.fn.now() })
      .returning('*')
    return removed
  }
}

// ============================================================================
// NATIVE PDFKIT FORMATO OFICIO (LEGAL 8.5 x 14" = 612 x 1008 pt) — MPPE 31059
// ============================================================================
async function buildEmgLegalPdf(cert) {
  const verifyUrl = `${DEFAULT_VERIFY_ORIGIN}/verificar-boleta/${cert.verification_code}`
  const qrBuffer = await QRCode.toBuffer(verifyUrl, {
    type: 'png',
    width: 110,
    margin: 1,
    color: { dark: '#0F172A', light: '#FFFFFF' }
  }).catch(() => null)

  const schoolLogo = LOGO_COLEGIO_PATHS.find(p => fs.existsSync(p)) || null
  const mppeLogo = fs.existsSync(LOGO_MPPE_PATH) ? LOGO_MPPE_PATH : null

  return new Promise((resolve, reject) => {
    // EXACT LEGAL / OFICIO SIZE: 8.5" x 14" = 612 x 1008 pt
    const doc = new PDFDocument({
      size: [612, 1008],
      margins: { top: 20, bottom: 18, left: 22, right: 22 },
      info: {
        Title: `Certificación de Calificaciones EMG ${cert.plan_code} — ${cert.last_name}, ${cert.first_name}`,
        Author: cert.institution_name || 'Control de Estudios',
        Subject: `Certificación Oficial MPPE Código ${cert.plan_code} (${cert.verification_code})`
      }
    })

    const chunks = []
    doc.on('data', c => chunks.push(c))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)

    const m = 22
    const W = 612 - m * 2 // 568 pt usable width
    const INK = '#0F172A'
    const MUTED = '#334155'
    const BORDER = '#334155'
    const FILL_SEC = '#E2E8F0'
    const FILL_SUB = '#F1F5F9'

    const drawBox = (x, y, w, h, fill = null) => {
      if (fill) doc.rect(x, y, w, h).fillAndStroke(fill, BORDER)
      else doc.rect(x, y, w, h).lineWidth(0.55).strokeColor(BORDER).stroke()
    }

    let y = 18

    // ==================== HEADER (SECTION I + MPPE + QR) ====================
    if (mppeLogo) {
      try { doc.image(mppeLogo, m, y, { fit: [48, 42] }) } catch (_) {}
    }
    if (schoolLogo) {
      try { doc.image(schoolLogo, m + 54, y + 2, { fit: [38, 38] }) } catch (_) {}
    }
    if (qrBuffer) {
      try { doc.image(qrBuffer, m + W - 46, y - 2, { fit: [46, 46] }) } catch (_) {}
      doc.fillColor(MUTED).font('Helvetica-Bold').fontSize(5.2)
        .text(cert.verification_code || '', m + W - 56, y + 45, { width: 62, align: 'center' })
    }

    const hdrX = m + 98
    const hdrW = W - 154
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(10.5)
      .text('CERTIFICACIÓN DE CALIFICACIONES EMG', hdrX, y + 1, { width: hdrW, align: 'center' })
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(7.4)
      .text(`I. Plan de Estudio: ${cert.plan_name || 'EDUCACIÓN MEDIA GENERAL'}   |   Código: ${cert.plan_code || '31059'}`, hdrX, y + 16, { width: hdrW, align: 'center' })
    doc.fillColor(MUTED).font('Helvetica').fontSize(7)
      .text(`Lugar y Fecha de Expedición: ${cert.expedition_place || 'CARACAS'} ${fmtDateShort(cert.expedition_date)}`, hdrX, y + 28, { width: hdrW, align: 'center' })
    doc.fillColor(MUTED).font('Helvetica').fontSize(6)
      .text('República Bolivariana de Venezuela · Ministerio del Poder Popular para la Educación', hdrX, y + 39, { width: hdrW, align: 'center' })

    y += 54

    // ==================== SECTION II: INSTITUTION / CDCEE ====================
    drawBox(m, y, W, 13, FILL_SEC)
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(6.8)
      .text('II. Datos de la Institución Educativa o Centro de Desarrollo de la Calidad Educativa Estadal (CDCEE) que Emite la Certificación:', m + 4, y + 3)
    y += 13

    const drawLabeledRow = (cells, rowH = 14) => {
      let cx = m
      for (const cell of cells) {
        drawBox(cx, y, cell.w, rowH, cell.fill || null)
        doc.fillColor(INK).font(cell.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(cell.size || 6.6)
          .text(String(cell.text ?? ''), cx + 3, y + 3.5, { width: cell.w - 6, align: cell.align || 'left', ellipsis: true, lineBreak: false })
        cx += cell.w
      }
      y += rowH
    }

    drawLabeledRow([
      { text: 'Código:', w: 46, bold: true, fill: FILL_SUB },
      { text: cert.institution_code || 'S0098D0101', w: 80, bold: true },
      { text: 'Denominación y Epónimo:', w: 102, bold: true, fill: FILL_SUB },
      { text: cert.institution_name || '', w: W - 228, bold: true }
    ])
    drawLabeledRow([
      { text: 'Dirección:', w: 46, bold: true, fill: FILL_SUB },
      { text: cert.institution_address || '', w: 342 },
      { text: 'Teléfono:', w: 48, bold: true, fill: FILL_SUB },
      { text: cert.institution_phone || '', w: W - 436 }
    ])
    drawLabeledRow([
      { text: 'Municipio:', w: 46, bold: true, fill: FILL_SUB },
      { text: cert.institution_municipality || 'LIBERTADOR', w: 112 },
      { text: 'Entidad Federal:', w: 68, bold: true, fill: FILL_SUB },
      { text: cert.institution_state || 'CARACAS', w: 120 },
      { text: 'CDCEE:', w: 42, bold: true, fill: FILL_SUB },
      { text: cert.cdcee_name || 'LOS CARMENES', w: W - 388 }
    ])

    // ==================== SECTION III: STUDENT IDENTITY ====================
    y += 3
    drawBox(m, y, W, 13, FILL_SEC)
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(6.8)
      .text('III. Datos de Identificación del Estudiante:', m + 4, y + 3)
    y += 13

    drawLabeledRow([
      { text: 'Cédula de Identidad:', w: 84, bold: true, fill: FILL_SUB },
      { text: cert.national_id || '', w: 140, bold: true },
      { text: 'Fecha de Nacimiento:', w: 88, bold: true, fill: FILL_SUB },
      { text: cert.birth_date_text || formatBirthDateFormal(cert.birth_date) || '', w: W - 312, bold: true }
    ])
    drawLabeledRow([
      { text: 'Apellidos:', w: 54, bold: true, fill: FILL_SUB },
      { text: cert.last_name || '', w: 230, bold: true },
      { text: 'Nombres:', w: 54, bold: true, fill: FILL_SUB },
      { text: cert.first_name || '', w: W - 338, bold: true }
    ])
    drawLabeledRow([
      { text: 'Lugar Nac. País:', w: 72, bold: true, fill: FILL_SUB },
      { text: cert.birth_country || 'VENEZUELA', w: 112 },
      { text: 'Estado:', w: 42, bold: true, fill: FILL_SUB },
      { text: cert.birth_state || '', w: 132 },
      { text: 'Municipio:', w: 52, bold: true, fill: FILL_SUB },
      { text: cert.birth_municipality || '', w: W - 410 }
    ])

    // ==================== SECTION IV: SCHOOLS 1-5 ====================
    y += 3
    const halfW = (W - 6) / 2 // 281 pt each side
    const leftX = m
    const rightX = m + halfW + 6
    const schools = Array.isArray(cert.schools_json) ? cert.schools_json : []
    const getSch = (num) => schools.find(s => Number(s.num) === num) || { num, name: '', locality: '', ef: '' }

    drawBox(leftX, y, halfW, 13, FILL_SEC)
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(6.6)
      .text('IV. Instituciones Educativas donde Cursó Estudios', leftX + 4, y + 3)

    // Right side row 3 header aligned cleanly
    const drawSchoolHeaderAt = (sx, sy) => {
      const sws = [18, 155, 82, halfW - 255]
      const lbls = ['N°', 'Denominación y Epónimo de la Institución Educativa', 'Localidad', 'E.F.']
      let cx = sx
      lbls.forEach((l, i) => {
        drawBox(cx, sy, sws[i], 13, FILL_SUB)
        doc.fillColor(INK).font('Helvetica-Bold').fontSize(5.8)
          .text(l, cx + 2, sy + 3.5, { width: sws[i] - 4, align: i === 0 || i === 3 ? 'center' : 'left', ellipsis: true, lineBreak: false })
        cx += sws[i]
      })
    }
    drawSchoolHeaderAt(rightX, y)
    y += 13

    const drawSchoolRowAt = (sx, sy, sch) => {
      const sws = [18, 155, 82, halfW - 255]
      const vals = [String(sch.num), sch.name || '**', sch.locality || '**', sch.ef || '**']
      let cx = sx
      vals.forEach((v, i) => {
        drawBox(cx, sy, sws[i], 13)
        doc.fillColor(INK).font(i === 0 ? 'Helvetica-Bold' : 'Helvetica').fontSize(6.1)
          .text(v, cx + 2, sy + 3.5, { width: sws[i] - 4, align: i === 0 || i === 3 ? 'center' : 'left', ellipsis: true, lineBreak: false })
        cx += sws[i]
      })
    }

    drawSchoolHeaderAt(leftX, y)
    drawSchoolRowAt(rightX, y, getSch(3))
    y += 13
    drawSchoolRowAt(leftX, y, getSch(1))
    drawSchoolRowAt(rightX, y, getSch(4))
    y += 13
    drawSchoolRowAt(leftX, y, getSch(2))
    drawSchoolRowAt(rightX, y, getSch(5))
    y += 16

    // ==================== SECTION V: PLAN DE ESTUDIO (1° A 5° AÑO) ====================
    drawBox(m, y, W, 13, FILL_SEC)
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(6.8)
      .text('V. Plan de Estudio:', m + 4, y + 3)
    y += 13

    const yearsData = normalizeYearsJson(cert.years_json)

    const drawYearBlock = (sx, sy, title, rows, extraAsteriskRow = false) => {
      // Title bar
      drawBox(sx, sy, halfW, 13, FILL_SEC)
      doc.fillColor(INK).font('Helvetica-Bold').fontSize(6.8)
        .text(title, sx, sy + 3, { width: halfW, align: 'center' })
      let cy = sy + 13

      // Subheader (2-row merged look: 22pt tall)
      const cW = { area: 120, num: 22, words: 56, te: 20, mes: 20, ano: 23, inst: halfW - 261 } // inst=20
      const hh = 21
      drawBox(sx, cy, cW.area, hh, FILL_SUB)
      doc.fillColor(INK).font('Helvetica-Bold').fontSize(5.7).text('ÁREAS DE FORMACIÓN', sx + 2, cy + 7, { width: cW.area - 4, align: 'center' })

      const calX = sx + cW.area
      drawBox(calX, cy, cW.num + cW.words, 10, FILL_SUB)
      doc.text('CALIFICACIÓN', calX, cy + 2, { width: cW.num + cW.words, align: 'center' })
      drawBox(calX, cy + 10, cW.num, 11, FILL_SUB)
      doc.text('N°', calX, cy + 12.5, { width: cW.num, align: 'center' })
      drawBox(calX + cW.num, cy + 10, cW.words, 11, FILL_SUB)
      doc.text('LETRAS', calX + cW.num, cy + 12.5, { width: cW.words, align: 'center' })

      const teX = calX + cW.num + cW.words
      drawBox(teX, cy, cW.te, hh, FILL_SUB)
      doc.text('T-E', teX, cy + 7, { width: cW.te, align: 'center' })

      const fX = teX + cW.te
      drawBox(fX, cy, cW.mes + cW.ano, 10, FILL_SUB)
      doc.text('FECHA', fX, cy + 2, { width: cW.mes + cW.ano, align: 'center' })
      drawBox(fX, cy + 10, cW.mes, 11, FILL_SUB)
      doc.text('Mes', fX, cy + 12.5, { width: cW.mes, align: 'center' })
      drawBox(fX + cW.mes, cy + 10, cW.ano, 11, FILL_SUB)
      doc.text('Año', fX + cW.mes, cy + 12.5, { width: cW.ano, align: 'center' })

      const instX = fX + cW.mes + cW.ano
      drawBox(instX, cy, cW.inst, hh, FILL_SUB)
      doc.fontSize(5.2).text('Inst.\nEduc.', instX, cy + 4, { width: cW.inst, align: 'center' })
      cy += hh

      const rowH = 13.5
      for (const r of rows) {
        const hasG = Boolean(r.grade)
        const vals = [
          { t: r.area, w: cW.area, align: 'left' },
          { t: hasG ? r.grade : '**', w: cW.num, align: 'center', bold: hasG },
          { t: hasG ? (r.words || gradeToWords(r.grade)) : '**', w: cW.words, align: 'center' },
          { t: hasG ? (r.te || 'F') : '**', w: cW.te, align: 'center' },
          { t: hasG ? (r.month || '07') : '**', w: cW.mes, align: 'center' },
          { t: hasG ? (r.year || '') : '****', w: cW.ano, align: 'center' },
          { t: hasG ? (r.school_num || '1') : '--', w: cW.inst, align: 'center' }
        ]
        let cx = sx
        for (const v of vals) {
          drawBox(cx, cy, v.w, rowH)
          doc.fillColor(INK).font(v.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(5.9)
            .text(v.t, cx + 2, cy + 3.5, { width: v.w - 4, align: v.align, ellipsis: true, lineBreak: false })
          cx += v.w
        }
        cy += rowH
      }

      if (extraAsteriskRow) {
        const ast = [
          { t: '************************', w: cW.area },
          { t: '****', w: cW.num },
          { t: '************', w: cW.words },
          { t: '***', w: cW.te },
          { t: '***', w: cW.mes },
          { t: '****', w: cW.ano },
          { t: '***', w: cW.inst }
        ]
        let cx = sx
        for (const v of ast) {
          drawBox(cx, cy, v.w, rowH)
          doc.fillColor(MUTED).font('Helvetica').fontSize(5.8)
            .text(v.t, cx + 1, cy + 3.5, { width: v.w - 2, align: 'center', lineBreak: false })
          cx += v.w
        }
        cy += rowH
      }
      return cy
    }

    // Row 1: PRIMER AÑO | SEGUNDO AÑO
    const yAfter12L = drawYearBlock(leftX, y, 'PRIMER AÑO', yearsData['1'])
    const yAfter12R = drawYearBlock(rightX, y, 'SEGUNDO AÑO', yearsData['2'])
    y = Math.max(yAfter12L, yAfter12R) + 4

    // Row 2: TERCER AÑO (with filler row to match 9 rows of 4to) | CUARTO AÑO
    const yAfter34L = drawYearBlock(leftX, y, 'TERCER AÑO', yearsData['3'], true)
    const yAfter34R = drawYearBlock(rightX, y, 'CUARTO AÑO', yearsData['4'], false)
    y = Math.max(yAfter34L, yAfter34R) + 4

    // Row 3: QUINTO AÑO (left) | ÁREAS DE FORMACIÓN: ORIENTACIÓN + GCRP (right)
    const yAfter5L = drawYearBlock(leftX, y, 'QUINTO AÑO', yearsData['5'], false)

    // Right side: Orientación y Convivencia + GCRP (matches exact Excel rows 40-52)
    let ry = y
    drawBox(rightX, ry, halfW, 13, FILL_SEC)
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(6.8)
      .text('ÁREAS DE FORMACIÓN', rightX, ry + 3, { width: halfW, align: 'center' })
    ry += 13

    // Orientación Header
    const oAreaW = 128
    const oYrW = 32
    const oValW = halfW - oAreaW - oYrW
    drawBox(rightX, ry, oAreaW, 15, FILL_SUB)
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(5.8).text('ÁREA DE FORMACIÓN', rightX + 2, ry + 4.5, { width: oAreaW - 4, align: 'center' })
    drawBox(rightX + oAreaW, ry, oYrW, 15, FILL_SUB)
    doc.text('AÑO', rightX + oAreaW, ry + 4.5, { width: oYrW, align: 'center' })
    drawBox(rightX + oAreaW + oYrW, ry, oValW, 15, FILL_SUB)
    doc.text('LITERAL / CALIF.', rightX + oAreaW + oYrW, ry + 4.5, { width: oValW, align: 'center' })
    ry += 15

    const orientData = normalizeOrientacion(cert.orientacion_json)
    const oRowH = 14
    drawBox(rightX, ry, oAreaW, oRowH * 5)
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(6.8)
      .text('Orientación y\nConvivencia', rightX + 4, ry + 24, { width: oAreaW - 8, align: 'center' })
    for (let i = 1; i <= 5; i++) {
      const cy = ry + (i - 1) * oRowH
      drawBox(rightX + oAreaW, cy, oYrW, oRowH)
      doc.fillColor(INK).font('Helvetica-Bold').fontSize(6.2).text(`${i}°`, rightX + oAreaW, cy + 4, { width: oYrW, align: 'center' })
      drawBox(rightX + oAreaW + oYrW, cy, oValW, oRowH)
      const ov = orientData[String(i)] || '**'
      doc.fillColor(INK).font(ov !== '**' ? 'Helvetica-Bold' : 'Helvetica').fontSize(6.4)
        .text(ov, rightX + oAreaW + oYrW, cy + 4, { width: oValW, align: 'center' })
    }
    ry += oRowH * 5

    // GCRP Header
    const gGrpW = oValW - 46
    const gLitW = 46
    drawBox(rightX, ry, oAreaW, 15, FILL_SUB)
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(5.8).text('ÁREA DE FORMACIÓN', rightX + 2, ry + 4.5, { width: oAreaW - 4, align: 'center' })
    drawBox(rightX + oAreaW, ry, oYrW, 15, FILL_SUB)
    doc.text('AÑO', rightX + oAreaW, ry + 4.5, { width: oYrW, align: 'center' })
    drawBox(rightX + oAreaW + oYrW, ry, gGrpW, 15, FILL_SUB)
    doc.text('GRUPO', rightX + oAreaW + oYrW, ry + 4.5, { width: gGrpW, align: 'center' })
    drawBox(rightX + oAreaW + oYrW + gGrpW, ry, gLitW, 15, FILL_SUB)
    doc.text('LITERAL', rightX + oAreaW + oYrW + gGrpW, ry + 4.5, { width: gLitW, align: 'center' })
    ry += 15

    const gcrpData = normalizeGcrp(cert.gcrp_json)
    const gRowH = 14
    drawBox(rightX, ry, oAreaW, gRowH * 5)
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(6.3)
      .text('Participación en Grupos\nde Creación, Recreación\ny Producción', rightX + 4, ry + 18, { width: oAreaW - 8, align: 'center' })
    for (let i = 1; i <= 5; i++) {
      const cy = ry + (i - 1) * gRowH
      const item = gcrpData[String(i)] || { group_name: '', value: '' }
      drawBox(rightX + oAreaW, cy, oYrW, gRowH)
      doc.fillColor(INK).font('Helvetica-Bold').fontSize(6.2).text(`${i}°`, rightX + oAreaW, cy + 4, { width: oYrW, align: 'center' })
      drawBox(rightX + oAreaW + oYrW, cy, gGrpW, gRowH)
      doc.fillColor(INK).font('Helvetica').fontSize(5.8).text(item.group_name || '', rightX + oAreaW + oYrW + 2, cy + 4, { width: gGrpW - 4, align: 'center', ellipsis: true, lineBreak: false })
      drawBox(rightX + oAreaW + oYrW + gGrpW, cy, gLitW, gRowH)
      doc.fillColor(INK).font(item.value ? 'Helvetica-Bold' : 'Helvetica').fontSize(6.4)
        .text(item.value || '**', rightX + oAreaW + oYrW + gGrpW, cy + 4, { width: gLitW, align: 'center' })
    }
    ry += gRowH * 5

    y = Math.max(yAfter5L, ry) + 6

    // ==================== SECTION VI: OBSERVACIONES + PROMEDIO ====================
    drawBox(m, y, W, 13, FILL_SEC)
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(6.8).text('VI. Observaciones:', m + 4, y + 3)
    y += 13

    const obsBoxH = 44
    drawBox(m, y, W, obsBoxH)
    const avgVal = cert.academic_average !== null && cert.academic_average !== undefined
      ? String(Number(cert.academic_average).toFixed(2)).replace('.', ',')
      : null
    if (cert.observations) {
      doc.fillColor(INK).font('Helvetica').fontSize(6.8)
        .text(cert.observations, m + 5, y + 4, { width: W - 10, height: 24, ellipsis: true })
    }
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(7.4)
      .text(avgVal ? `--> Promedio Académico = ${avgVal} puntos.` : '--> Promedio Académico = **', m + 5, y + obsBoxH - 13)
    y += obsBoxH + 6

    // ==================== SECTIONS VII & VIII: SIGNATURES & SEALS ====================
    const drawSignBlock = (sx, title, dirName, dirCi, sealTitle, validityText) => {
      let sy = y
      drawBox(sx, sy, halfW, 13, FILL_SEC)
      doc.fillColor(INK).font('Helvetica-Bold').fontSize(6.6)
        .text(title, sx + 4, sy + 3, { width: halfW - 8, ellipsis: true, lineBreak: false })
      sy += 13

      const infoW = 148
      const sealW = halfW - infoW
      const blockH = 92

      // Left info stack
      const rows = [
        { t: 'Director(a)', h: 13, fill: FILL_SUB, bold: true },
        { t: 'Apellidos y Nombres:', h: 12, fill: FILL_SUB, bold: true },
        { t: dirName || '', h: 16, bold: true },
        { t: 'Cédula de Identidad:', h: 12, fill: FILL_SUB, bold: true },
        { t: dirCi || '', h: 14, bold: true },
        { t: 'Firma:', h: 14, bold: true },
        { t: validityText, h: 11, fill: FILL_SUB, bold: true, size: 5.5, align: 'center' }
      ]
      let ry2 = sy
      for (const r of rows) {
        drawBox(sx, ry2, infoW, r.h, r.fill || null)
        doc.fillColor(INK).font(r.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(r.size || 6.1)
          .text(r.t, sx + 3, ry2 + 3, { width: infoW - 6, align: r.align || 'left', ellipsis: true, lineBreak: false })
        ry2 += r.h
      }

      // Right seal box
      drawBox(sx + infoW, sy, sealW, blockH)
      doc.fillColor(MUTED).font('Helvetica-Bold').fontSize(5.8)
        .text(sealTitle, sx + infoW + 6, sy + 6, { width: sealW - 12, align: 'center' })
      return sy + blockH
    }

    const end7 = drawSignBlock(
      leftX,
      'VII. Institución Educativa',
      cert.director_name || '',
      cert.director_id_card || '',
      'SELLO DE LA INSTITUCIÓN EDUCATIVA',
      'Para efectos de su Validez Nacional'
    )
    const end8 = drawSignBlock(
      rightX,
      'VIII. Centro de Desarrollo de la Calidad Educativa Estadal',
      '',
      '',
      'SELLO DEL CENTRO DE DESARROLLO DE LA CALIDAD EDUCATIVA ESTADAL',
      'Para efectos de su Validez Internacional'
    )
    y = Math.max(end7, end8) + 6

    // ==================== VALOR FISCAL FOOTER ====================
    drawBox(m, y, W, 20, FILL_SUB)
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(6.2)
      .text(
        'VALOR FISCAL: Para su validez legal y de acuerdo al Ramo de Estampillas, al dorso de este documento se le debe colocar tres décimas de la Unidad Tributaria (0,3 U.T.)',
        m + 5, y + 3.5, { width: W - 10, align: 'center' }
      )
    doc.fillColor(MUTED).font('Helvetica').fontSize(5.5)
      .text(
        `Verificación Digital QR: ${cert.verification_code}  ·  ${verifyUrl}`,
        m + 5, y + 12.5, { width: W - 10, align: 'center' }
      )

    doc.end()
  })
}

module.exports = function (app) {
  const db = app.get('knexClient')
  const service = new EmgCertificationsService(db)
  app.use('emg-certifications', service)

  // STRICT RBAC: ONLY admin & control_estudio!
  app.service('emg-certifications').hooks({
    before: {
      all: [authenticateHook, restrictToRoles('admin', 'control_estudio')]
    }
  })

  app.get('/reports-pdf/emg-certification/:id', async (req, res) => {
    try {
      const user = await authenticateExpressRequest(app, req)
      if (!user) return res.status(401).json({ error: 'Sesión requerida.' })
      if (!['admin', 'control_estudio'].includes(user.role)) {
        return res.status(403).json({ error: 'Acceso exclusivo para Dirección (Admin) y Control de Estudios.' })
      }
      const cert = await service.get(req.params.id)
      const pdfBuffer = await buildEmgLegalPdf(cert)
      const safeName = `${cert.last_name}_${cert.first_name}`.replace(/[^a-zA-Z0-9_-]+/g, '_')
      const filename = `Certificacion_EMG_31059_${safeName}.pdf`
      res.setHeader('Content-Type', 'application/pdf')
      res.setHeader('Content-Disposition', `${req.query.preview === '1' ? 'inline' : 'attachment'}; filename="${filename}"`)
      res.setHeader('X-Verification-Code', cert.verification_code || '')
      return res.send(pdfBuffer)
    } catch (err) {
      console.error('[PDF /emg-certification] Error:', err)
      return res.status(err.code || 500).json({ error: err.message || 'Error generando Certificación EMG PDF.' })
    }
  })
}
