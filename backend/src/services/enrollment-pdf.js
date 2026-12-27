const fs = require('fs')
const path = require('path')
const os = require('os')
const crypto = require('crypto')
const PDFDocument = require('pdfkit')
const QRCode = require('qrcode')

const DOCUMENTS_DIR = (process.env.VERCEL || process.env.AMPLIFY_APP_NAME)
  ? path.join(os.tmpdir(), 'uploads/documents')
  : path.join(__dirname, '../../public/uploads/documents')

const AVATARS_DIRS = [
  (process.env.VERCEL || process.env.AMPLIFY_APP_NAME)
    ? path.join(os.tmpdir(), 'uploads/avatars')
    : path.join(__dirname, '../../public/uploads/avatars'),
  path.join(__dirname, '../../public/uploads/avatars'),
  path.join(os.tmpdir(), 'uploads/avatars')
]

const LOGO_COLEGIO_PATHS = [
  path.resolve(__dirname, '../../assets/logocolegio.png'),
  path.resolve(__dirname, '../../../frontend/public/logocolegio.png')
]
const LOGO_MPPE_PATH = path.resolve(__dirname, '../../assets/logomppe.png')
const DEFAULT_VERIFY_ORIGIN = process.env.FRONTEND_URL || 'https://preview-aiq6--school-management.amplify.app'

try {
  if (!fs.existsSync(DOCUMENTS_DIR)) {
    fs.mkdirSync(DOCUMENTS_DIR, { recursive: true })
  }
} catch (_) {}

function findExistingPath(paths) {
  for (const p of paths) {
    if (p && fs.existsSync(p)) return p
  }
  return null
}

function resolvePhotoBuffer(photoUrl) {
  if (!photoUrl || typeof photoUrl !== 'string') return null
  const trimmed = photoUrl.trim()
  if (!trimmed) return null
  try {
    // Support base64 Data URI (PNG / JPEG) directly from browser uploads
    const dataUriMatch = trimmed.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/i)
    if (dataUriMatch) {
      return Buffer.from(dataUriMatch[2], 'base64')
    }
    // Support local uploaded avatar files
    if (trimmed.startsWith('/uploads/avatars/') || trimmed.startsWith('uploads/avatars/')) {
      const base = path.basename(trimmed)
      for (const dir of AVATARS_DIRS) {
        const candidate = path.join(dir, base)
        if (fs.existsSync(candidate)) {
          return fs.readFileSync(candidate)
        }
      }
    }
  } catch (err) {
    console.warn('[Enrollment PDF Photo] Skip invalid photo:', err.message)
  }
  return null
}

function v(val, fallback = '') {
  if (val === undefined || val === null) return fallback
  const s = String(val).trim()
  return s.length > 0 ? s : fallback
}

function fmtDate(val) {
  if (!val) return ''
  const str = String(val).trim()
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (match) return `${match[3]}/${match[2]}/${match[1]}`
  const d = new Date(str)
  if (isNaN(d.getTime())) return str
  const pad = n => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

function computeAgeLabel(dob) {
  if (!dob) return ''
  const str = String(dob).trim()
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/)
  const d = match
    ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
    : new Date(str)
  if (isNaN(d.getTime())) return ''
  const now = new Date()
  let age = now.getUTCFullYear() - d.getUTCFullYear()
  const mDiff = now.getUTCMonth() - d.getUTCMonth()
  if (mDiff < 0 || (mDiff === 0 && now.getUTCDate() < d.getUTCDate())) age--
  return age >= 0 && age <= 120 ? `${age} años` : ''
}

function drawSectionHeader(doc, x, y, width, title, rightNote = '') {
  doc.save()
  doc.rect(x, y, width, 16).fill('#0F172A')
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8)
    .text(title.toUpperCase(), x + 7, y + 4.5, { width: width - 170, lineBreak: false })
  if (rightNote) {
    doc.fillColor('#CBD5E1').font('Helvetica').fontSize(7)
      .text(rightNote, x + width - 165, y + 5, { width: 158, align: 'right', lineBreak: false })
  }
  doc.restore()
  return y + 19
}

function drawPhotoBox(doc, x, y, w, h, label, photoBuffer, isBlank) {
  doc.save()
  if (!isBlank && photoBuffer) {
    doc.rect(x, y, w, h).strokeColor('#475569').lineWidth(0.8).stroke()
    try {
      doc.image(photoBuffer, x + 1.5, y + 1.5, { fit: [w - 3, h - 3], align: 'center', valign: 'center' })
    } catch (_) {
      doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(6.5)
        .text(label, x + 2, y + h / 2 - 8, { width: w - 4, align: 'center' })
    }
  } else {
    doc.rect(x, y, w, h).dash(2.5, { space: 2 }).strokeColor('#64748B').lineWidth(0.75).stroke()
    doc.undash()
    doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(6.2)
      .text(label, x + 3, y + h / 2 - 12, { width: w - 6, align: 'center' })
    doc.fillColor('#94A3B8').font('Helvetica').fontSize(5.5)
      .text('(3 × 4 cm)', x + 3, y + h / 2 + 8, { width: w - 6, align: 'center' })
  }
  doc.restore()
}

function drawFieldGrid(doc, x, y, width, rows, isBlank = false, rowH = 23) {
  let cursorY = y
  for (const row of rows) {
    const totalSpan = row.reduce((acc, cell) => acc + (cell.span || 1), 0)
    let cursorX = x
    for (const cell of row) {
      const cellW = (width * (cell.span || 1)) / totalSpan
      doc.save()
      doc.rect(cursorX, cursorY, cellW, rowH).strokeColor('#CBD5E1').lineWidth(0.55).stroke()
      doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(6.2)
        .text(cell.label.toUpperCase(), cursorX + 4, cursorY + 3, { width: cellW - 8, lineBreak: false })
      const valText = isBlank ? '' : v(cell.value, '—')
      doc.fillColor(valText === '—' ? '#94A3B8' : '#0F172A').font('Helvetica').fontSize(8)
        .text(valText, cursorX + 4, cursorY + 11.5, { width: cellW - 8, ellipsis: true, lineBreak: false })
      doc.restore()
      cursorX += cellW
    }
    cursorY += rowH
  }
  return cursorY + 6
}

function drawTriStateTable(doc, x, y, width, items, isBlank = false, showObs = false) {
  const rowH = 14
  if (!showObs) {
    // Two side-by-side columns of [Indicator | SI | NO | AV]
    const halfW = width / 2
    const labelW = halfW - 60
    const optW = 20
    const mid = Math.ceil(items.length / 2)

    // Header
    for (let side = 0; side < 2; side++) {
      const sx = x + side * halfW
      doc.rect(sx, y, halfW, rowH).fill('#F1F5F9').strokeColor('#CBD5E1').lineWidth(0.5).stroke()
      doc.fillColor('#334155').font('Helvetica-Bold').fontSize(6.8)
        .text('INDICADOR', sx + 4, y + 4, { width: labelW - 6 })
        .text('SÍ', sx + labelW, y + 4, { width: optW, align: 'center' })
        .text('NO', sx + labelW + optW, y + 4, { width: optW, align: 'center' })
        .text('AV', sx + labelW + optW * 2, y + 4, { width: optW, align: 'center' })
    }
    let cy = y + rowH

    for (let i = 0; i < mid; i++) {
      for (let side = 0; side < 2; side++) {
        const item = items[side === 0 ? i : i + mid]
        const sx = x + side * halfW
        doc.rect(sx, cy, labelW, rowH).strokeColor('#CBD5E1').lineWidth(0.45).stroke()
        for (let k = 0; k < 3; k++) {
          doc.rect(sx + labelW + k * optW, cy, optW, rowH).strokeColor('#CBD5E1').lineWidth(0.45).stroke()
        }
        if (item) {
          doc.fillColor('#1E293B').font('Helvetica').fontSize(7.2)
            .text(item.label, sx + 4, cy + 3.8, { width: labelW - 6, ellipsis: true, lineBreak: false })
          const val = isBlank ? '' : String(item.value || '').toUpperCase()
          const cols = ['SI', 'NO', 'AV']
          cols.forEach((code, k) => {
            if (val === code) {
              doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(7.5)
                .text('X', sx + labelW + k * optW, cy + 3.5, { width: optW, align: 'center' })
            }
          })
        }
      }
      cy += rowH
    }
    return cy + 6
  } else {
    // Full-width table: [Indicator | SI | NO | AV | Observaciones]
    const labelW = 195
    const optW = 22
    const obsW = width - labelW - optW * 3
    doc.rect(x, y, width, rowH).fill('#F1F5F9').strokeColor('#CBD5E1').lineWidth(0.5).stroke()
    doc.fillColor('#334155').font('Helvetica-Bold').fontSize(6.8)
      .text('INDICADOR EMOCIONAL / SOCIAL', x + 4, y + 4, { width: labelW - 6 })
      .text('SÍ', x + labelW, y + 4, { width: optW, align: 'center' })
      .text('NO', x + labelW + optW, y + 4, { width: optW, align: 'center' })
      .text('AV', x + labelW + optW * 2, y + 4, { width: optW, align: 'center' })
      .text('OBSERVACIONES', x + labelW + optW * 3 + 4, y + 4, { width: obsW - 8 })
    let cy = y + rowH
    for (const item of items) {
      doc.rect(x, cy, labelW, rowH).strokeColor('#CBD5E1').lineWidth(0.45).stroke()
      for (let k = 0; k < 3; k++) {
        doc.rect(x + labelW + k * optW, cy, optW, rowH).strokeColor('#CBD5E1').lineWidth(0.45).stroke()
      }
      doc.rect(x + labelW + optW * 3, cy, obsW, rowH).strokeColor('#CBD5E1').lineWidth(0.45).stroke()
      doc.fillColor('#1E293B').font('Helvetica').fontSize(7.2)
        .text(item.label, x + 4, cy + 3.8, { width: labelW - 6, ellipsis: true, lineBreak: false })
      const val = isBlank ? '' : String(item.value || '').toUpperCase()
      ;['SI', 'NO', 'AV'].forEach((code, k) => {
        if (val === code) {
          doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(7.5)
            .text('X', x + labelW + k * optW, cy + 3.5, { width: optW, align: 'center' })
        }
      })
      if (!isBlank && item.obs) {
        doc.fillColor('#334155').font('Helvetica').fontSize(7)
          .text(String(item.obs), x + labelW + optW * 3 + 4, cy + 3.8, { width: obsW - 8, ellipsis: true, lineBreak: false })
      }
      cy += rowH
    }
    return cy + 6
  }
}

function drawInstitutionalBanner(doc, inst, pageNum, totalPages, code, subtitle, enrollmentTypeLabel) {
  const margin = 32
  const pageW = doc.page.width - margin * 2
  const startY = 24

  const logoPath = findExistingPath(LOGO_COLEGIO_PATHS)
  if (logoPath) {
    try { doc.image(logoPath, margin, startY, { fit: [42, 42] }) } catch (_) {}
  }
  if (fs.existsSync(LOGO_MPPE_PATH)) {
    try { doc.image(LOGO_MPPE_PATH, margin + pageW - 42, startY, { fit: [42, 42] }) } catch (_) {}
  }

  doc.fillColor('#334155').font('Helvetica-Bold').fontSize(7)
    .text('REPÚBLICA BOLIVARIANA DE VENEZUELA · MINISTERIO DEL PODER POPULAR PARA LA EDUCACIÓN', margin + 48, startY + 1, { width: pageW - 96, align: 'center' })

  doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(11.5)
    .text(String(inst.legal_name || inst.name || 'U.E. COLEGIO "SANTA LUISA"').toUpperCase(), margin + 48, startY + 11, { width: pageW - 96, align: 'center' })

  const metaLine = [
    inst.rif ? `R.I.F. ${inst.rif}` : null,
    inst.dea_code ? `DEA: ${inst.dea_code}` : null,
    `Año Escolar ${inst.academic_year_label || '2026-2027'}`,
    enrollmentTypeLabel
  ].filter(Boolean).join('  •  ')

  doc.fillColor('#475569').font('Helvetica').fontSize(7.2)
    .text(metaLine, margin + 48, startY + 26, { width: pageW - 96, align: 'center' })

  const barY = startY + 42
  doc.rect(margin, barY, pageW, 17).fill('#F1F5F9').strokeColor('#CBD5E1').lineWidth(0.7).stroke()
  doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(8)
    .text(`${subtitle}  —  PÁGINA ${pageNum} DE ${totalPages}`, margin + 7, barY + 4.5, { width: pageW - 145 })
  doc.fillColor('#475569').font('Helvetica-Bold').fontSize(7.2)
    .text(`REF: ${code}`, margin + pageW - 138, barY + 5, { width: 131, align: 'right' })

  return barY + 22
}

async function generateNativeEnrollmentPdf({ data = {}, isBlank = false, includeFirstTimeAnnex = false, inst = {}, verificationCode = '', verifyUrl = '' }) {
  const qrBuffer = await QRCode.toBuffer(verifyUrl || DEFAULT_VERIFY_ORIGIN, {
    type: 'png',
    width: 140,
    margin: 1,
    color: { dark: '#0F172A', light: '#FFFFFF' }
  }).catch(() => null)

  const enrollmentType = data?.enrollment_type === 'nuevo_ingreso' || includeFirstTimeAnnex ? 'nuevo_ingreso' : 'regular'
  const showAnnex = enrollmentType === 'nuevo_ingreso'
  const totalPages = showAnnex ? 4 : 2
  const typeLabel = showAnnex ? 'NUEVO INGRESO (1RA VEZ)' : 'ALUMNO REGULAR / PROSECUCIÓN'

  const studentPhoto = isBlank ? null : resolvePhotoBuffer(data?.student?.photo_url)
  const fatherPhoto = isBlank ? null : resolvePhotoBuffer(data?.father?.photo_url)
  const motherPhoto = isBlank ? null : resolvePhotoBuffer(data?.mother?.photo_url)
  const authPhoto = isBlank ? null : resolvePhotoBuffer(data?.authorized_pickup?.photo_url)

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 24, bottom: 24, left: 32, right: 32 },
      info: {
        Title: `Planilla Oficial de Inscripción (${typeLabel}) - ${inst.name || 'Institución Educativa'}`,
        Author: inst.name || 'Control de Estudios',
        Subject: 'Ficha Oficial de Inscripción y Matrícula Escolar'
      }
    })

    const chunks = []
    doc.on('data', chunk => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)

    const margin = 32
    const pageW = doc.page.width - margin * 2

    const s = isBlank ? {} : (data.student || {})
    const f = isBlank ? {} : (data.father || {})
    const m = isBlank ? {} : (data.mother || {})
    const a = isBlank ? {} : (data.authorized_pickup || {})
    const sc = isBlank ? {} : (data.socioeconomic || {})
    const reqs = isBlank ? {} : (data.requirements || {})
    const schools = isBlank ? [] : (Array.isArray(data.previous_schools) ? data.previous_schools : [])
    const med = isBlank ? {} : (data.first_time_medical || {})
    const hab = isBlank ? {} : (data.first_time_habits || {})
    const fam = isBlank ? {} : (data.first_time_family || {})

    // ==================== PAGE 1: ANVERSO (ALUMNO, PADRES, AUTORIZADO Y DOMICILIO) ====================
    let y = drawInstitutionalBanner(doc, inst, 1, totalPages, verificationCode, 'PLANILLA OFICIAL DE INSCRIPCIÓN — ANVERSO', typeLabel)

    // Section A: Student + Photo 3x4
    y = drawSectionHeader(doc, margin, y, pageW, 'A. Datos del Estudiante', `Matrícula: ${isBlank ? '________________' : v(s.student_id, 'Por asignar')}`)
    const photoW = 68
    const photoH = 88
    const studentFieldsW = pageW - photoW - 8
    drawPhotoBox(doc, margin + studentFieldsW + 8, y, photoW, photoH, 'FOTO CARNET\nESTUDIANTE', studentPhoto, isBlank)

    const genderLabel = s.gender === 'female' ? 'Femenino' : s.gender === 'male' ? 'Masculino' : v(s.gender, '')
    const studentEndY = drawFieldGrid(doc, margin, y, studentFieldsW, [
      [
        { label: 'Apellidos (Según C.I. / Partida)', value: v(s.last_name).toUpperCase(), span: 2 },
        { label: 'Nombres (Según C.I. / Partida)', value: v(s.first_name).toUpperCase(), span: 2 }
      ],
      [
        { label: 'C.I. / Cédula Escolar', value: s.national_id ? `${s.doc_type ? `${s.doc_type}-` : ''}${String(s.national_id).replace(/^[VEP]-?/i, '')}` : '' },
        { label: 'Pasaporte Nº', value: v(s.passport_number) },
        { label: 'Fecha Nacimiento', value: fmtDate(s.date_of_birth) },
        { label: 'Edad / Sexo', value: [computeAgeLabel(s.date_of_birth), genderLabel].filter(Boolean).join(' · ') }
      ],
      [
        { label: 'Lugar de Nacimiento', value: v(s.birth_place) },
        { label: 'Parroquia / Municipio', value: [v(s.birth_parish), v(s.birth_municipality)].filter(Boolean).join(' / ') },
        { label: 'Estado', value: v(s.birth_state) },
        { label: 'País', value: v(s.birth_country, isBlank ? '' : 'VENEZUELA') }
      ],
      [
        { label: 'Grado / Año a Inscribir', value: v(s.grade), span: 2 },
        { label: 'Responsable Económico', value: v(s.economic_responsible_name), span: 2 }
      ]
    ], isBlank, 22)

    y = Math.max(studentEndY, y + photoH + 5)
    y = drawFieldGrid(doc, margin, y, pageW, [
      [
        { label: 'Ocupación Resp. Económico', value: v(s.economic_responsible_occupation) },
        { label: 'Nivel de Estudio Resp.', value: v(s.economic_responsible_education) },
        { label: 'Hermanos en el Plantel y Grados', value: v(s.siblings_in_school), span: 2 }
      ]
    ], isBlank, 22)

    // Section B: Father + Photo 3x4
    y = drawSectionHeader(doc, margin, y, pageW, 'B. Datos del Padre', 'Representante / Control de Retiro')
    const parentPhotoW = 54
    const parentPhotoH = 66
    const parentFieldsW = pageW - parentPhotoW - 8
    drawPhotoBox(doc, margin + parentFieldsW + 8, y, parentPhotoW, parentPhotoH, 'FOTO\nPADRE', fatherPhoto, isBlank)
    const fatherEndY = drawFieldGrid(doc, margin, y, parentFieldsW, [
      [
        { label: 'Apellidos y Nombres del Padre', value: v(f.full_name).toUpperCase(), span: 2 },
        { label: 'Cédula / Pasaporte', value: f.national_id ? `${f.doc_type ? `${f.doc_type}-` : ''}${String(f.national_id).replace(/^[VEP]-?/i, '')}` : '' },
        { label: 'F. Nac. / Edad', value: [fmtDate(f.date_of_birth), computeAgeLabel(f.date_of_birth) || v(f.age)].filter(Boolean).join(' · ') }
      ],
      [
        { label: 'Nacionalidad / Ocupación', value: [v(f.nationality), v(f.occupation)].filter(Boolean).join(' · '), span: 2 },
        { label: 'Nivel Estudio', value: v(f.education_level) },
        { label: 'Teléfono Celular', value: v(f.phone_mobile) }
      ],
      [
        { label: 'E-mail del Padre', value: v(f.email), span: 2 },
        { label: 'Empresa / Dirección Laboral', value: v(f.employer), span: 2 }
      ]
    ], isBlank, 22)
    y = Math.max(fatherEndY, y + parentPhotoH + 5)

    // Section C: Mother + Photo 3x4
    y = drawSectionHeader(doc, margin, y, pageW, 'C. Datos de la Madre', 'Representante / Control de Retiro')
    drawPhotoBox(doc, margin + parentFieldsW + 8, y, parentPhotoW, parentPhotoH, 'FOTO\nMADRE', motherPhoto, isBlank)
    const motherEndY = drawFieldGrid(doc, margin, y, parentFieldsW, [
      [
        { label: 'Apellidos y Nombres de la Madre', value: v(m.full_name).toUpperCase(), span: 2 },
        { label: 'Cédula / Pasaporte', value: m.national_id ? `${m.doc_type ? `${m.doc_type}-` : ''}${String(m.national_id).replace(/^[VEP]-?/i, '')}` : '' },
        { label: 'F. Nac. / Edad', value: [fmtDate(m.date_of_birth), computeAgeLabel(m.date_of_birth) || v(m.age)].filter(Boolean).join(' · ') }
      ],
      [
        { label: 'Nacionalidad / Ocupación', value: [v(m.nationality), v(m.occupation)].filter(Boolean).join(' · '), span: 2 },
        { label: 'Nivel Estudio', value: v(m.education_level) },
        { label: 'Teléfono Celular', value: v(m.phone_mobile) }
      ],
      [
        { label: 'E-mail de la Madre', value: v(m.email), span: 2 },
        { label: 'Empresa / Dirección Laboral', value: v(m.employer), span: 2 }
      ]
    ], isBlank, 22)
    y = Math.max(motherEndY, y + parentPhotoH + 5)

    // Section D: Authorized Pickup + Photo 3x4
    y = drawSectionHeader(doc, margin, y, pageW, 'D. Tercero Autorizado para Retiro Escolar', 'Seguridad de Portería')
    const authPhotoH = 44
    drawPhotoBox(doc, margin + parentFieldsW + 8, y, parentPhotoW, authPhotoH, 'FOTO\nAUTORIZ.', authPhoto, isBlank)
    const authEndY = drawFieldGrid(doc, margin, y, parentFieldsW, [
      [
        { label: 'Apellidos y Nombres del Autorizado', value: v(a.full_name).toUpperCase(), span: 2 },
        { label: 'Cédula / Doc.', value: v(a.national_id) },
        { label: 'Parentesco', value: v(a.relationship) }
      ],
      [
        { label: 'Teléfono Celular', value: v(a.phone_mobile), span: 2 },
        { label: 'Ocupación / Autorización Formal', value: [v(a.occupation), a.authorized ? 'Autorizado' : ''].filter(Boolean).join(' · '), span: 2 }
      ]
    ], isBlank, 22)
    y = Math.max(authEndY, y + authPhotoH + 5)

    // Section E: Complete Address & Emergency Phones
    y = drawSectionHeader(doc, margin, y, pageW, 'E. Dirección Completa del Domicilio y Teléfonos de Emergencia / Cuadro Viral')
    y = drawFieldGrid(doc, margin, y, pageW, [
      [
        { label: 'Dirección Exacta de Habitación (Calle, Av., Edif., Urb., Parroquia)', value: v(s.address), span: 4 }
      ],
      [
        { label: 'Teléfono Habitación', value: v(s.phone_home) },
        { label: 'Familiar o Vecino', value: v(s.phone_relative_neighbor) },
        { label: 'Trabajo Papá (Tel / Ext / Dpto)', value: [v(s.work_phone_father), v(s.work_phone_father_ext), v(s.work_dept_father)].filter(Boolean).join(' · ') },
        { label: 'Trabajo Mamá (Tel / Ext / Dpto)', value: [v(s.work_phone_mother), v(s.work_phone_mother_ext), v(s.work_dept_mother)].filter(Boolean).join(' · ') }
      ],
      [
        { label: 'Emergencia / Cuadro Viral 1', value: v(s.emergency_viral_phone1) },
        { label: 'Emergencia / Cuadro Viral 2', value: v(s.emergency_viral_phone2) },
        { label: 'Preguntar por (Contacto Inmediato)', value: v(s.emergency_contact_ask_for).toUpperCase(), span: 2 }
      ]
    ], isBlank, 22)

    // ==================== PAGE 2: REVERSO (SOCIOECONÓMICO, PLANTELES, COMPROMISO, RECAUDOS, FIRMAS) ====================
    doc.addPage()
    y = drawInstitutionalBanner(doc, inst, 2, totalPages, verificationCode, 'DATOS FAMILIARES, VIVIENDA, RECAUDOS Y COMPROMISO — REVERSO', typeLabel)

    // Socioeconomic + Housing + Anthropometry
    y = drawSectionHeader(doc, margin, y, pageW, 'F. Datos Familiares, Socioeconómicos, Antropometría y Vivienda')
    y = drawFieldGrid(doc, margin, y, pageW, [
      [
        { label: 'Total Mensual Ingresos Familiares', value: v(sc.monthly_income) },
        { label: 'Nº Personas Dependientes', value: v(sc.dependents_count) },
        { label: 'El Ingreso lo Aporta(n)', value: v(sc.income_providers), span: 2 }
      ],
      [
        { label: 'Talla / Peso', value: [v(sc.height), v(sc.weight)].filter(Boolean).join(' / ') },
        { label: 'Grupo Sanguíneo', value: v(s.blood_type === 'unknown' ? 'Por evaluar' : s.blood_type) },
        { label: 'Seguro HCM / Escolar / Beca', value: isBlank ? '' : [v(sc.hcm_insurance_name, 'Sin HCM'), sc.has_school_insurance ? 'Seg. Escolar: Sí' : 'Seg. Escolar: No', sc.has_scholarship ? 'Beca: Sí' : 'Beca: No'].join(' · '), span: 2 }
      ],
      [
        { label: 'Tenencia de Vivienda', value: v(sc.housing_tenure).toUpperCase() },
        { label: 'Tipo de Vivienda', value: v(sc.housing_type).replace(/_/g, ' ').toUpperCase() },
        { label: 'Habitaciones / Pago Mensual', value: [v(sc.rooms_count), v(sc.housing_monthly_payment)].filter(Boolean).join(' · ') },
        { label: 'Con el Alumno Viven', value: isBlank ? '' : [sc.lives_with_mother ? 'Mamá' : null, sc.lives_with_father ? 'Papá' : null, sc.lives_with_siblings_count ? `${sc.lives_with_siblings_count} Herm.` : null, v(sc.lives_with_others) || null].filter(Boolean).join(', ') }
      ],
      [
        { label: 'Equipo Canaima (Sí/No)', value: isBlank ? '' : String(sc.has_canaima || 'no').toUpperCase() },
        { label: 'Serial Equipo', value: v(sc.canaima_serial) },
        { label: 'Estado del Equipo', value: v(sc.canaima_condition), span: 2 }
      ]
    ], isBlank, 21)

    // Previous Schools (compact)
    y = drawSectionHeader(doc, margin, y, pageW, 'G. Planteles donde Estudió el Alumno (Historial Escolar)')
    const schoolRows = (schools.length > 0 ? schools : [
      { grade: 'Educ. Inicial', school_year: '', school_name: '', city: '' },
      { grade: '1º Grado', school_year: '', school_name: '', city: '' },
      { grade: '2º Grado', school_year: '', school_name: '', city: '' },
      { grade: '3º Grado', school_year: '', school_name: '', city: '' },
      { grade: '4º Grado', school_year: '', school_name: '', city: '' },
      { grade: '5º Grado', school_year: '', school_name: '', city: '' },
      { grade: '6º Grado', school_year: '', school_name: '', city: '' },
      { grade: 'Media (1º-5º Año)', school_year: '', school_name: '', city: '' }
    ]).slice(0, 8)
    const tCols = [95, 80, pageW - 270, 95]
    let tx = margin
    doc.rect(margin, y, pageW, 14).fill('#F1F5F9').strokeColor('#CBD5E1').lineWidth(0.5).stroke()
    ;['GRADO / AÑO', 'AÑO ESCOLAR', 'NOMBRE DEL PLANTEL', 'CIUDAD'].forEach((h, i) => {
      doc.fillColor('#334155').font('Helvetica-Bold').fontSize(6.8).text(h, tx + 4, y + 4, { width: tCols[i] - 6 })
      tx += tCols[i]
    })
    y += 14
    for (const row of schoolRows) {
      tx = margin
      const vals = [v(row.grade), isBlank ? '' : v(row.school_year), isBlank ? '' : v(row.school_name), isBlank ? '' : v(row.city)]
      vals.forEach((val, i) => {
        doc.rect(tx, y, tCols[i], 14).strokeColor('#CBD5E1').lineWidth(0.45).stroke()
        doc.fillColor('#0F172A').font('Helvetica').fontSize(7.2).text(val, tx + 4, y + 3.8, { width: tCols[i] - 6, ellipsis: true, lineBreak: false })
        tx += tCols[i]
      })
      y += 14
    }
    y += 7

    // Consigned Requirements (2-column checklist)
    y = drawSectionHeader(doc, margin, y, pageW, 'H. Recaudos Consignados en Control de Estudios')
    const reqItems = [
      ['Carpeta Manila Oficio', reqs.carpeta_manila],
      ['Partida de Nacimiento', reqs.partida_nacimiento],
      ['Cédula del Alumno / C.E.', reqs.ci_alumno],
      ['Boleta Original Anterior', reqs.boleta_original],
      ['Boleta de Promoción', reqs.boleta_promocion],
      ['Notas Certificadas', reqs.notas_certificadas],
      ['Constancia Cédula Escolar', reqs.constancia_cedula_escolar],
      ['Copia C.I. Madre y Padre', reqs.ci_madre || reqs.ci_padre],
      ['Fotos Carnet (Alumno y Reps.)', reqs.fotos_carnet],
      [`Otros: ${isBlank ? '________________' : v(reqs.otros, 'Ninguno')}`, Boolean(reqs.otros)]
    ]
    const colW = pageW / 2
    const boxTop = y
    const rowsCount = Math.ceil(reqItems.length / 2)
    const boxH = rowsCount * 14 + 8
    doc.rect(margin, boxTop, pageW, boxH).strokeColor('#CBD5E1').lineWidth(0.55).stroke()
    reqItems.forEach(([label, checked], idx) => {
      const col = idx % 2
      const r = Math.floor(idx / 2)
      const cx = margin + col * colW + 8
      const cy = boxTop + 5 + r * 14
      doc.rect(cx, cy + 1, 8.5, 8.5).strokeColor('#334155').lineWidth(0.7).stroke()
      if (!isBlank && checked) {
        doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(7.5).text('X', cx + 1.6, cy + 1.6)
      }
      doc.fillColor('#1E293B').font('Helvetica').fontSize(7.4).text(label, cx + 13, cy + 1.8, { width: colW - 26, ellipsis: true, lineBreak: false })
    })
    y = boxTop + boxH + 7

    // Official Legal Commitment Clauses (from legacy Reverso 2 + institutional rules)
    y = drawSectionHeader(doc, margin, y, pageW, 'I. Compromiso de Convivencia y Corresponsabilidad Familiar')
    const studentFullName = isBlank
      ? '________________________________________'
      : `${v(s.first_name)} ${v(s.last_name)}`.trim().toUpperCase() || '________________________________________'
    const clausesText = [
      `Al formalizar la inscripción de mi representado(a) ${studentFullName} en ${inst.name || 'la Institución Educativa'} para el Año Escolar ${inst.academic_year_label || '2026-2027'}, manifiesto expresamente que:`,
      '1. Acato todas las disposiciones de las Normas de Convivencia del Plantel y las directrices impartidas por sus autoridades conforme a sus competencias.',
      '2. Asumo las líneas del Ideario Educativo del Plantel y la participación de mi representado(a) en las actividades programadas para su formación integral.',
      '3. Me comprometo a participar en las reuniones de Padres y Representantes, acudir puntualmente a las citaciones y cumplir con el calendario administrativo y uniforme reglamentario.',
      '4. Reconozco que la responsabilidad del Plantel con respecto a mi representado(a) se circunscribe al ámbito y horario escolar, no así fuera de las instalaciones o en ausencias sin debida autorización.'
    ].join('\n')
    const clauseBoxH = 88
    doc.rect(margin, y, pageW, clauseBoxH).strokeColor('#CBD5E1').lineWidth(0.55).stroke()
    doc.fillColor('#1E293B').font('Helvetica').fontSize(6.9)
      .text(clausesText, margin + 7, y + 5, { width: pageW - 14, lineGap: 1.6, align: 'justify' })
    y += clauseBoxH + 10

    // Official Signatures + Fingerprint + QR
    const sigY = Math.min(y + 4, doc.page.height - 118)
    const repName = isBlank ? '__________________________' : v(f.full_name || m.full_name, '__________________________').toUpperCase()
    const repId = isBlank ? '__________________' : v(f.national_id || m.national_id, '__________________')
    const principalName = v(inst.principal_name, 'Dirección / Control de Estudios')

    // Left: Representative Signature
    doc.moveTo(margin + 6, sigY + 34).lineTo(margin + 175, sigY + 34).strokeColor('#334155').lineWidth(0.8).stroke()
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(7.2).text('FIRMA DEL REPRESENTANTE', margin + 6, sigY + 38, { width: 169, align: 'center' })
    doc.fillColor('#475569').font('Helvetica').fontSize(6.5).text(`Nombre: ${repName}`, margin + 6, sigY + 48, { width: 169, align: 'center', ellipsis: true })
    doc.text(`C.I.: ${repId} · Fecha: ${isBlank ? '___/___/_____' : fmtDate(new Date().toISOString())}`, margin + 6, sigY + 57, { width: 169, align: 'center' })

    // Center-Left: Fingerprint Box
    const fpX = margin + 190
    doc.rect(fpX, sigY + 2, 46, 52).dash(2, { space: 2 }).strokeColor('#64748B').lineWidth(0.7).stroke()
    doc.undash()
    doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(5.8).text('HUELLA\nPULGAR\nDERECHO', fpX + 2, sigY + 18, { width: 42, align: 'center' })

    // Center-Right: Director / Control de Estudios
    const dirX = margin + 252
    doc.moveTo(dirX, sigY + 34).lineTo(dirX + 195, sigY + 34).strokeColor('#334155').lineWidth(0.8).stroke()
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(7.2).text('DIRECCIÓN / CONTROL DE ESTUDIOS', dirX, sigY + 38, { width: 195, align: 'center' })
    doc.fillColor('#475569').font('Helvetica').fontSize(6.5).text(principalName, dirX, sigY + 48, { width: 195, align: 'center', ellipsis: true })
    doc.text('Sello Húmedo del Plantel', dirX, sigY + 57, { width: 195, align: 'center' })

    // Far Right: QR Verification (protected from triggering ghost page)
    if (qrBuffer) {
      const prevB = doc.page.margins.bottom
      doc.page.margins.bottom = 0
      const qrX = margin + pageW - 68
      doc.image(qrBuffer, qrX, sigY - 2, { width: 64, height: 64 })
      doc.fillColor('#475569').font('Helvetica-Bold').fontSize(6)
        .text(verificationCode, qrX - 8, sigY + 63, { width: 80, align: 'center', lineBreak: false })
      doc.page.margins.bottom = prevB
    }

    // ==================== PAGES 3 & 4: FIRST-TIME STUDENT ANNEX (NUEVO INGRESO 1RA VEZ) ====================
    if (showAnnex) {
      // ==================== PAGE 3: ANTECEDENTES POSTNATALES Y SALUD DETALLADA ====================
      doc.addPage()
      y = drawInstitutionalBanner(doc, inst, 3, totalPages, verificationCode, 'ANEXO NUEVO INGRESO — ANTECEDENTES Y FICHA CLÍNICA', typeLabel)

      y = drawSectionHeader(doc, margin, y, pageW, 'J. Antecedentes Postnatales y Conducta Temprana', 'Exclusivo Nuevo Ingreso (1ra Vez)')
      y = drawFieldGrid(doc, margin, y, pageW, [
        [
          { label: '¿Lloró al nacer? (SÍ / NO)', value: v(med.cried_at_birth) },
          { label: '¿Cianótico / Morado? (SÍ / NO)', value: v(med.cyanotic_at_birth) },
          { label: '¿Se enfermaba con regularidad? Explique', value: v(med.frequent_illness_details), span: 2 }
        ]
      ], isBlank, 25)

      const earlyBehaviorItems = [
        { label: '¿Tranquilo(a)?', value: med.behavior_calm },
        { label: '¿Comía bien?', value: med.behavior_ate_well },
        { label: '¿Dormía mucho?', value: med.behavior_slept_well },
        { label: '¿Nervioso(a)?', value: med.behavior_nervous },
        { label: '¿Alegre?', value: med.behavior_happy },
        { label: '¿Lloraba con frecuencia?', value: med.behavior_cried_often }
      ]
      y = drawTriStateTable(doc, margin, y, pageW, earlyBehaviorItems, isBlank, false)

      y = drawFieldGrid(doc, margin, y, pageW, [
        [
          { label: '¿Presentó el niño(a) algún evento particular que llamara la atención en su desarrollo?', value: v(med.notable_event), span: 4 }
        ]
      ], isBlank, 38)

      y = drawSectionHeader(doc, margin, y, pageW, 'K. Ficha de Salud Detallada, Diversidad Funcional y Protocolo de Fiebre')
      y = drawFieldGrid(doc, margin, y, pageW, [
        [
          { label: 'Enfermedades padecidas / diagnósticos', value: v(med.diseases), span: 4 }
        ],
        [
          { label: 'Tipo de Sangre', value: v(s.blood_type === 'unknown' ? 'Por evaluar' : s.blood_type) },
          { label: '¿Es Alérgico? Indique a qué', value: v(med.allergies), span: 3 }
        ],
        [
          { label: '¿Ha estado hospitalizado? (SÍ / NO)', value: v(med.hospitalized) },
          { label: '¿Por qué motivo?', value: v(med.hospitalization_reason), span: 3 }
        ],
        [
          { label: '¿Qué medicamento toma regularmente?', value: v(med.medications), span: 2 },
          { label: '¿Para qué condición?', value: v(med.medication_purpose), span: 2 }
        ],
        [
          { label: 'Diversidad Funcional — Motora', value: v(med.diversity_motor) },
          { label: 'Cognitiva', value: v(med.diversity_cognitive) },
          { label: 'Visual', value: v(med.diversity_visual) },
          { label: 'Auditiva', value: v(med.diversity_auditory) }
        ],
        [
          { label: 'Observaciones Médicas / Pediátricas Adicionales', value: v(med.health_observations), span: 4 }
        ]
      ], isBlank, 28)

      // Highlighted Fever Protocol Box
      const feverH = 44
      doc.rect(margin, y, pageW, feverH).fill('#FFF7ED').strokeColor('#F59E0B').lineWidth(0.9).stroke()
      doc.fillColor('#9A3412').font('Helvetica-Bold').fontSize(7.5)
        .text('PROTOCOLO AUTORIZADO EN CASO DE FIEBRE — ¿QUÉ MEDICAMENTO SE LE PUEDE SUMINISTRAR?', margin + 8, y + 6, { width: pageW - 16 })
      doc.fillColor('#0F172A').font('Helvetica').fontSize(8.5)
        .text(isBlank ? '___________________________________________________________________________________________' : v(med.fever_medication, 'No especificado (comunicar de inmediato al representante)'), margin + 8, y + 20, { width: pageW - 16 })
      y += feverH + 10

      // ==================== PAGE 4: HÁBITOS, DESARROLLO EMOCIONAL Y ASPECTOS FAMILIARES ====================
      doc.addPage()
      y = drawInstitutionalBanner(doc, inst, 4, totalPages, verificationCode, 'ANEXO NUEVO INGRESO — HÁBITOS, DESARROLLO Y ASPECTOS FAMILIARES', typeLabel)

      y = drawSectionHeader(doc, margin, y, pageW, 'L. Hábitos de Autonomía y Juegos')
      const habitItems = [
        { label: 'Duerme solo(a)', value: hab.sleeps_alone },
        { label: 'Hace siesta', value: hab.takes_nap },
        { label: 'Sueño agitado', value: hab.restless_sleep },
        { label: 'Insomnio', value: hab.insomnia },
        { label: 'Sonámbulo(a)', value: hab.sleepwalks },
        { label: 'Come solo(a)', value: hab.eats_alone },
        { label: 'Tiene pesadillas', value: hab.nightmares },
        { label: 'Usa cubiertos', value: hab.uses_utensils },
        { label: 'Usa chupón', value: hab.uses_pacifier },
        { label: 'Toma tetero', value: hab.uses_bottle },
        { label: 'Va al baño solo(a)', value: hab.uses_toilet_alone },
        { label: 'Se orina la ropa', value: hab.wets_clothes },
        { label: 'Se hace pupú en la ropa', value: hab.soils_clothes },
        { label: 'Se limpia solo(a)', value: hab.cleans_self },
        { label: 'Se viste solo(a)', value: hab.dresses_self },
        { label: 'Chupa dedo', value: hab.thumb_sucking }
      ]
      y = drawTriStateTable(doc, margin, y, pageW, habitItems, isBlank, false)

      y = drawFieldGrid(doc, margin, y, pageW, [
        [
          { label: '¿Con qué juega?', value: v(hab.plays_with), span: 2 },
          { label: '¿Qué juego prefiere?', value: v(hab.favorite_game), span: 2 }
        ],
        [
          { label: '¿Con quién juega en el hogar?', value: v(hab.plays_with_whom), span: 2 },
          { label: '¿Posee espacio para jugar?', value: v(hab.has_play_space) },
          { label: '¿Cuida los juguetes?', value: v(hab.cares_for_toys) }
        ]
      ], isBlank, 22)

      y = drawSectionHeader(doc, margin, y, pageW, 'M. Desarrollo Emocional y Social')
      const emoItems = [
        { label: 'Expresa afecto', value: hab.emo_affection, obs: hab.emo_affection_obs },
        { label: 'Se comunica con adultos', value: hab.emo_adults, obs: hab.emo_adults_obs },
        { label: 'Hace pataletas', value: hab.emo_tantrums, obs: hab.emo_tantrums_obs },
        { label: 'Mantiene atención por largo tiempo', value: hab.emo_attention, obs: hab.emo_attention_obs },
        { label: 'Se hace daño', value: hab.emo_self_harm, obs: hab.emo_self_harm_obs },
        { label: 'Llora con frecuencia', value: hab.emo_cries, obs: hab.emo_cries_obs },
        { label: 'Se niega a hacer las cosas', value: hab.emo_refuses, obs: hab.emo_refuses_obs },
        { label: 'Ve mucha televisión / pantallas', value: hab.emo_screens, obs: hab.emo_screens_obs },
        { label: 'Colabora en el hogar', value: hab.emo_helps, obs: hab.emo_helps_obs },
        { label: 'Le permiten hacer actividades solo(a)', value: hab.emo_autonomy, obs: hab.emo_autonomy_obs },
        { label: 'Desarrollo motor acorde a la edad', value: hab.emo_motor, obs: hab.emo_motor_obs }
      ]
      y = drawTriStateTable(doc, margin, y, pageW, emoItems, isBlank, true)

      y = drawSectionHeader(doc, margin, y, pageW, 'N. Aspectos Familiares y Entrevista de Ingreso')
      y = drawFieldGrid(doc, margin, y, pageW, [
        [
          { label: '¿Vive con Madre / Padre / Ambos?', value: v(fam.lives_with_summary), span: 2 },
          { label: '¿Quién ejerce mayor influencia sobre el niño(a)?', value: v(fam.main_influence), span: 2 }
        ],
        [
          { label: '¿Qué comportamiento se le hace difícil manejar del niño(a)?', value: v(fam.difficult_behavior), span: 4 }
        ],
        [
          { label: 'Observaciones de la Madre / Representante', value: v(fam.mother_observations), span: 4 }
        ]
      ], isBlank, 25)

      // 4 Interview Signatures (Madre, Padre, Entrevistador, Docente)
      const prevB2 = doc.page.margins.bottom
      doc.page.margins.bottom = 0
      const intSigY = Math.min(y + 12, doc.page.height - 62)
      const colSigW = pageW / 4
      ;['FIRMA DE LA MADRE', 'FIRMA DEL PADRE', 'ENTREVISTA / ORIENTACIÓN', 'DOCENTE DE AULA'].forEach((lbl, idx) => {
        const sx = margin + idx * colSigW
        doc.moveTo(sx + 8, intSigY + 22).lineTo(sx + colSigW - 8, intSigY + 22).strokeColor('#334155').lineWidth(0.75).stroke()
        doc.fillColor('#334155').font('Helvetica-Bold').fontSize(6.5)
          .text(lbl, sx + 4, intSigY + 26, { width: colSigW - 8, align: 'center', lineBreak: false })
      })
      doc.page.margins.bottom = prevB2
    }

    doc.end()
  })
}

module.exports = function (app) {
  app.post('/enrollment-pdf', async (req, res) => {
    try {
      const authHeader = req.headers['authorization']
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Autenticación requerida para generar documentos oficiales.' })
      }
      const token = authHeader.split(' ')[1]
      let authPayload
      try {
        authPayload = await app.service('authentication').verifyAccessToken(token)
      } catch (_) {
        return res.status(401).json({ error: 'Token inválido o expirado.' })
      }

      const db = app.get('knexClient')
      if (authPayload.session_id && db) {
        const session = await db('school.user_sessions')
          .where({ token: authPayload.session_id, user_id: authPayload.sub, is_active: true })
          .andWhere('expires_at', '>', db.fn.now())
          .first()
        if (!session) {
          return res.status(401).json({ error: 'Sesión caducada o invalidada.' })
        }
      }

      // Strict RBAC: ONLY admin and control_estudio can download official enrollment forms
      let userRole = authPayload.role
      let userRow = null
      if (db && authPayload.sub) {
        userRow = await db('school.users').where({ id: authPayload.sub, is_deleted: false }).first()
        if (userRow) userRole = userRow.role
      }
      if (!['admin', 'control_estudio'].includes(userRole)) {
        return res.status(403).json({
          error: 'Acceso denegado. Solo Administración y Control de Estudios pueden emitir o descargar la Ficha Oficial de Inscripción.'
        })
      }

      const { data = {}, isBlank = false, includeFirstTimeAnnex = false, student_id } = req.body || {}
      const inst = db
        ? (await db('school.institutions').where({ id: 1 }).first().catch(() => null)) || {}
        : {}

      const verificationCode = `SL-INS-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
      const verifyUrl = `${DEFAULT_VERIFY_ORIGIN}/verificar-boleta?code=${encodeURIComponent(verificationCode)}`

      if (db && !isBlank) {
        try {
          const recipientName = `${data?.student?.first_name || ''} ${data?.student?.last_name || ''}`.trim() || 'Estudiante'
          const isNuevo = data?.enrollment_type === 'nuevo_ingreso' || includeFirstTimeAnnex
          const sha256 = crypto
            .createHash('sha256')
            .update(`${verificationCode}|Planilla de Inscripción|${recipientName}|${inst.academic_year_label || '2026-2027'}`)
            .digest('hex')
          await db('school.document_verifications')
            .insert({
              verification_code: verificationCode,
              doc_type: isNuevo ? 'Ficha Oficial — Nuevo Ingreso' : 'Ficha Oficial de Inscripción',
              title: isNuevo
                ? 'Expediente Completo de Nuevo Ingreso (4 Páginas)'
                : 'Planilla Oficial de Inscripción y Matrícula (2 Páginas)',
              recipient_name: recipientName.slice(0, 200),
              details: `Grado: ${data?.student?.grade || 'Sin asignar'} · ID: ${data?.student?.student_id || 'S/N'}`,
              academic_year: String(inst.academic_year_label || '2026-2027').slice(0, 20),
              issued_by_name: userRow?.username || userRow?.email || 'Control de Estudios',
              issued_by_user_id: userRow?.id || null,
              sha256_hash: sha256,
              status: 'valido',
              issued_at: new Date()
            })
            .onConflict('verification_code')
            .ignore()
        } catch (vErr) {
          console.warn('[Enrollment PDF Verify] Non-fatal skip:', vErr.message)
        }
      }

      const pdfBuffer = await generateNativeEnrollmentPdf({
        data,
        isBlank,
        includeFirstTimeAnnex,
        inst,
        verificationCode,
        verifyUrl
      })

      if (!isBlank && student_id) {
        try {
          const archiveFilename = `ficha_inscripcion_${student_id}_2026_2027.pdf`
          const archivePath = path.join(DOCUMENTS_DIR, archiveFilename)
          await fs.promises.writeFile(archivePath, pdfBuffer)
        } catch (_) {}
      }

      const cleanSlug = (str, fallback) =>
        String(str || fallback)
          .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
          .replace(/[^A-Za-z0-9]+/g, '_')
          .replace(/^_|_$/g, '') || fallback

      const lastName = cleanSlug(data?.student?.last_name, 'Alumno')
      const firstName = cleanSlug(data?.student?.first_name, 'Inscripcion')
      const schoolSlug = cleanSlug(inst.short_name || inst.name, 'Institucion')
      const isNuevo = data?.enrollment_type === 'nuevo_ingreso' || includeFirstTimeAnnex
      const suffix = isNuevo ? 'NuevoIngreso_4Pag' : 'Regular_2Pag'
      const downloadFilename = isBlank
        ? `Ficha_Inscripcion_${schoolSlug}_Blanco_${suffix}_2026_2027.pdf`
        : `Ficha_Inscripcion_${lastName}_${firstName}_${suffix}_2026_2027.pdf`

      res.setHeader('Content-Type', 'application/pdf')
      res.setHeader('Content-Disposition', `attachment; filename="${downloadFilename}"`)
      res.setHeader('Content-Length', pdfBuffer.length)
      return res.send(pdfBuffer)
    } catch (err) {
      console.error('Error generating native enrollment PDF:', err)
      return res.status(500).json({ error: 'Error al generar el documento PDF oficial: ' + err.message })
    }
  })
}
