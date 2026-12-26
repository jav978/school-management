const fs = require('fs')
const path = require('path')
const os = require('os')
const crypto = require('crypto')
const PDFDocument = require('pdfkit')
const QRCode = require('qrcode')

const DOCUMENTS_DIR = (process.env.VERCEL || process.env.AMPLIFY_APP_NAME)
  ? path.join(os.tmpdir(), 'uploads/documents')
  : path.join(__dirname, '../../public/uploads/documents')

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
  doc.rect(x, y, width, 18).fill('#0F172A')
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5)
    .text(title.toUpperCase(), x + 8, y + 5, { width: width - 160, lineBreak: false })
  if (rightNote) {
    doc.fillColor('#CBD5E1').font('Helvetica').fontSize(7.5)
      .text(rightNote, x + width - 155, y + 5.5, { width: 147, align: 'right', lineBreak: false })
  }
  doc.restore()
  return y + 22
}

function drawFieldGrid(doc, x, y, width, rows, isBlank = false) {
  let cursorY = y
  const rowH = 26

  for (const row of rows) {
    const totalSpan = row.reduce((acc, cell) => acc + (cell.span || 1), 0)
    let cursorX = x
    for (const cell of row) {
      const cellW = (width * (cell.span || 1)) / totalSpan
      doc.save()
      doc.rect(cursorX, cursorY, cellW, rowH).strokeColor('#CBD5E1').lineWidth(0.6).stroke()
      doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(6.8)
        .text(cell.label.toUpperCase(), cursorX + 5, cursorY + 3.5, { width: cellW - 10, lineBreak: false })
      const valText = isBlank ? '' : v(cell.value, '—')
      doc.fillColor(valText === '—' ? '#94A3B8' : '#0F172A').font('Helvetica').fontSize(8.5)
        .text(valText, cursorX + 5, cursorY + 13, { width: cellW - 10, ellipsis: true, lineBreak: false })
      doc.restore()
      cursorX += cellW
    }
    cursorY += rowH
  }
  return cursorY + 8
}

function drawInstitutionalBanner(doc, inst, pageNum, totalPages, code) {
  const margin = 36
  const pageW = doc.page.width - margin * 2
  const startY = 28

  const logoPath = findExistingPath(LOGO_COLEGIO_PATHS)
  if (logoPath) {
    try { doc.image(logoPath, margin, startY, { fit: [46, 46] }) } catch (_) {}
  }
  if (fs.existsSync(LOGO_MPPE_PATH)) {
    try { doc.image(LOGO_MPPE_PATH, margin + pageW - 46, startY, { fit: [46, 46] }) } catch (_) {}
  }

  doc.fillColor('#334155').font('Helvetica-Bold').fontSize(7.5)
    .text('REPÚBLICA BOLIVARIANA DE VENEZUELA', margin + 54, startY + 2, { width: pageW - 108, align: 'center' })
    .text('MINISTERIO DEL PODER POPULAR PARA LA EDUCACIÓN', margin + 54, startY + 11, { width: pageW - 108, align: 'center' })

  doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(12)
    .text(String(inst.legal_name || inst.name || 'U.E. COLEGIO "SANTA LUISA"').toUpperCase(), margin + 54, startY + 21, { width: pageW - 108, align: 'center' })

  const metaLine = [
    inst.rif ? `R.I.F. ${inst.rif}` : null,
    inst.dea_code ? `Código DEA: ${inst.dea_code}` : null,
    `Año Escolar ${inst.academic_year_label || '2026-2027'}`
  ].filter(Boolean).join('  •  ')

  doc.fillColor('#475569').font('Helvetica').fontSize(7.5)
    .text(metaLine, margin + 54, startY + 36, { width: pageW - 108, align: 'center' })

  const barY = startY + 52
  doc.rect(margin, barY, pageW, 18).fill('#F1F5F9').strokeColor('#CBD5E1').lineWidth(0.75).stroke()
  doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(8.5)
    .text(`PLANILLA OFICIAL DE INSCRIPCIÓN Y REGISTRO ESCOLAR  —  PÁGINA ${pageNum} DE ${totalPages}`, margin + 8, barY + 5, { width: pageW - 150 })
  doc.fillColor('#475569').font('Helvetica-Bold').fontSize(7.5)
    .text(`REF: ${code}`, margin + pageW - 142, barY + 5.5, { width: 134, align: 'right' })

  return barY + 24
}

async function generateNativeEnrollmentPdf({ data = {}, isBlank = false, inst = {}, verificationCode = '', verifyUrl = '' }) {
  const qrBuffer = await QRCode.toBuffer(verifyUrl || DEFAULT_VERIFY_ORIGIN, {
    type: 'png',
    width: 140,
    margin: 1,
    color: { dark: '#0F172A', light: '#FFFFFF' }
  }).catch(() => null)

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'LETTER',
      margins: { top: 28, bottom: 28, left: 36, right: 36 },
      info: {
        Title: `Planilla Oficial de Inscripción - ${inst.name || 'Institución Educativa'}`,
        Author: inst.name || 'Control de Estudios',
        Subject: 'Ficha Oficial de Inscripción y Matrícula Escolar'
      }
    })

    const chunks = []
    doc.on('data', chunk => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)

    const margin = 36
    const pageW = doc.page.width - margin * 2

    const s = isBlank ? {} : (data.student || {})
    const f = isBlank ? {} : (data.father || {})
    const m = isBlank ? {} : (data.mother || {})
    const a = isBlank ? {} : (data.authorized_pickup || {})
    const sc = isBlank ? {} : (data.socioeconomic || {})
    const reqs = isBlank ? {} : (data.requirements || {})
    const schools = isBlank ? [] : (Array.isArray(data.previous_schools) ? data.previous_schools : [])

    // ==================== PAGE 1 ====================
    let y = drawInstitutionalBanner(doc, inst, 1, 2, verificationCode)

    // Section A: Student
    y = drawSectionHeader(doc, margin, y, pageW, 'A. Datos del Estudiante', `Matrícula: ${isBlank ? '________________' : v(s.student_id, 'Por asignar')}`)
    const genderLabel = s.gender === 'female' ? 'Femenino' : s.gender === 'male' ? 'Masculino' : v(s.gender, '')
    y = drawFieldGrid(doc, margin, y, pageW, [
      [
        { label: 'Apellidos (Según C.I. / Partida)', value: v(s.last_name).toUpperCase(), span: 2 },
        { label: 'Nombres (Según C.I. / Partida)', value: v(s.first_name).toUpperCase(), span: 2 }
      ],
      [
        { label: 'Cédula / Cédula Escolar', value: s.national_id ? `${s.doc_type ? `${s.doc_type}-` : ''}${String(s.national_id).replace(/^[VEP]-?/i, '')}` : '' },
        { label: 'Fecha de Nacimiento', value: fmtDate(s.date_of_birth) },
        { label: 'Edad Calculada', value: computeAgeLabel(s.date_of_birth) },
        { label: 'Sexo', value: genderLabel }
      ],
      [
        { label: 'Grado / Año a Inscribir', value: v(s.grade), span: 2 },
        { label: 'Lugar de Nacimiento', value: [v(s.birth_place), v(s.birth_state)].filter(Boolean).join(', ') },
        { label: 'País', value: v(s.birth_country, isBlank ? '' : 'VENEZUELA') }
      ],
      [
        { label: 'Responsable Económico', value: v(s.economic_responsible_name), span: 2 },
        { label: 'Ocupación', value: v(s.economic_responsible_occupation) },
        { label: 'Nivel de Estudio', value: v(s.economic_responsible_education) }
      ],
      [
        { label: 'Hermanos en el Plantel y Grados que Cursan', value: v(s.siblings_in_school), span: 4 }
      ]
    ], isBlank)

    // Section B: Father
    y = drawSectionHeader(doc, margin, y, pageW, 'B. Datos del Padre', 'Representante / Control de Retiro')
    y = drawFieldGrid(doc, margin, y, pageW, [
      [
        { label: 'Apellidos y Nombres del Padre', value: v(f.full_name).toUpperCase(), span: 2 },
        { label: 'Cédula / Pasaporte', value: f.national_id ? `${f.doc_type ? `${f.doc_type}-` : ''}${String(f.national_id).replace(/^[VEP]-?/i, '')}` : '' },
        { label: 'Edad / Nac.', value: [v(f.age), v(f.nationality)].filter(Boolean).join(' / ') }
      ],
      [
        { label: 'Ocupación / Profesión', value: v(f.occupation) },
        { label: 'Nivel de Estudio', value: v(f.education_level) },
        { label: 'Teléfono Celular', value: v(f.phone_mobile) },
        { label: 'Correo Electrónico', value: v(f.email) }
      ],
      [
        { label: 'Empresa / Dirección Laboral del Padre', value: v(f.employer), span: 4 }
      ]
    ], isBlank)

    // Section C: Mother
    y = drawSectionHeader(doc, margin, y, pageW, 'C. Datos de la Madre', 'Representante / Control de Retiro')
    y = drawFieldGrid(doc, margin, y, pageW, [
      [
        { label: 'Apellidos y Nombres de la Madre', value: v(m.full_name).toUpperCase(), span: 2 },
        { label: 'Cédula / Pasaporte', value: m.national_id ? `${m.doc_type ? `${m.doc_type}-` : ''}${String(m.national_id).replace(/^[VEP]-?/i, '')}` : '' },
        { label: 'Edad / Nac.', value: [v(m.age), v(m.nationality)].filter(Boolean).join(' / ') }
      ],
      [
        { label: 'Ocupación / Profesión', value: v(m.occupation) },
        { label: 'Nivel de Estudio', value: v(m.education_level) },
        { label: 'Teléfono Celular', value: v(m.phone_mobile) },
        { label: 'Correo Electrónico', value: v(m.email) }
      ],
      [
        { label: 'Empresa / Dirección Laboral de la Madre', value: v(m.employer), span: 4 }
      ]
    ], isBlank)

    // Section D: Authorized Pickup
    y = drawSectionHeader(doc, margin, y, pageW, 'D. Persona Autorizada para Retiro Escolar', 'Seguridad de Portería')
    y = drawFieldGrid(doc, margin, y, pageW, [
      [
        { label: 'Apellidos y Nombres', value: v(a.full_name).toUpperCase(), span: 2 },
        { label: 'Cédula de Identidad', value: v(a.national_id) },
        { label: 'Parentesco', value: v(a.relationship) }
      ],
      [
        { label: 'Teléfono de Contacto', value: v(a.phone_mobile), span: 2 },
        { label: 'Ocupación', value: v(a.occupation), span: 2 }
      ]
    ], isBlank)

    // ==================== PAGE 2 ====================
    doc.addPage()
    y = drawInstitutionalBanner(doc, inst, 2, 2, verificationCode)

    // Section E: Address & Emergency
    y = drawSectionHeader(doc, margin, y, pageW, 'E. Domicilio, Salud y Contactos de Emergencia')
    y = drawFieldGrid(doc, margin, y, pageW, [
      [
        { label: 'Dirección Exacta de Habitación', value: v(s.address), span: 4 }
      ],
      [
        { label: 'Teléfono Habitación', value: v(s.phone_home) },
        { label: 'Teléfono Familiar / Vecino', value: v(s.phone_relative_neighbor) },
        { label: 'Contacto de Emergencia', value: v(s.emergency_contact_ask_for) },
        { label: 'Teléfono Emergencia', value: v(s.emergency_viral_phone1) }
      ],
      [
        { label: 'Grupo Sanguíneo / Rh', value: v(s.blood_type === 'unknown' ? 'Por evaluar' : s.blood_type) },
        { label: 'Teléfono Médico Tratante', value: v(s.emergency_viral_phone2) },
        { label: 'Seguro Escolar / HCM', value: v(sc.hcm_insurance_name || (sc.has_school_insurance ? 'Activo' : '')), span: 2 }
      ]
    ], isBlank)

    // Section F: Socioeconomic
    y = drawSectionHeader(doc, margin, y, pageW, 'F. Información Socioeconómica y Antropometría')
    y = drawFieldGrid(doc, margin, y, pageW, [
      [
        { label: 'Tenencia de Vivienda', value: v(sc.housing_tenure).toUpperCase() },
        { label: 'Tipo de Vivienda', value: v(sc.housing_type).replace(/_/g, ' ').toUpperCase() },
        { label: 'Personas en el Hogar', value: v(sc.dependents_count) },
        { label: 'Habitaciones', value: v(sc.rooms_count) }
      ],
      [
        { label: 'Vive con Madre / Padre', value: isBlank ? '' : `${sc.lives_with_mother ? 'Madre: Sí' : 'Madre: No'} · ${sc.lives_with_father ? 'Padre: Sí' : 'Padre: No'}`, span: 2 },
        { label: 'Estatura / Peso', value: [v(sc.height), v(sc.weight)].filter(Boolean).join(' / ') },
        { label: 'Beca / Exoneración', value: isBlank ? '' : (sc.has_scholarship ? 'Sí' : 'No') }
      ]
    ], isBlank)

    // Section G: Consigned Requirements
    y = drawSectionHeader(doc, margin, y, pageW, 'G. Recaudos Consignados en Control de Estudios')
    const reqItems = [
      ['Carpeta Manila Oficio', reqs.carpeta_manila],
      ['Partida de Nacimiento', reqs.partida_nacimiento],
      ['Cédula del Alumno / C.E.', reqs.ci_alumno],
      ['Boleta Original Anterior', reqs.boleta_original],
      ['Boleta de Promoción', reqs.boleta_promocion],
      ['Notas Certificadas', reqs.notas_certificadas],
      ['Constancia Cédula Escolar', reqs.constancia_cedula_escolar],
      ['Copia C.I. de la Madre', reqs.ci_madre],
      ['Copia C.I. del Padre', reqs.ci_padre],
      ['Fotos Tipo Carnet (3x4)', reqs.fotos_carnet]
    ]
    const colW = pageW / 2
    const boxTop = y
    const rowsCount = Math.ceil(reqItems.length / 2)
    const boxH = rowsCount * 16 + 12
    doc.rect(margin, boxTop, pageW, boxH).strokeColor('#CBD5E1').lineWidth(0.6).stroke()
    reqItems.forEach(([label, checked], idx) => {
      const col = idx % 2
      const r = Math.floor(idx / 2)
      const cx = margin + col * colW + 10
      const cy = boxTop + 7 + r * 16
      doc.rect(cx, cy + 1, 9, 9).strokeColor('#334155').lineWidth(0.8).stroke()
      if (!isBlank && checked) {
        doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(8).text('X', cx + 1.8, cy + 2)
      }
      doc.fillColor('#1E293B').font('Helvetica').fontSize(8).text(label, cx + 14, cy + 2)
    })
    y = boxTop + boxH + 10

    // Section H: Previous Schools
    y = drawSectionHeader(doc, margin, y, pageW, 'H. Historial de Planteles de Procedencia')
    const schoolRows = (schools.length > 0 ? schools : [
      { grade: 'Educ. Inicial', school_year: '', school_name: '', city: '' },
      { grade: '1er Grado', school_year: '', school_name: '', city: '' },
      { grade: '2do Grado', school_year: '', school_name: '', city: '' },
      { grade: '3er Grado', school_year: '', school_name: '', city: '' },
      { grade: '4to Grado', school_year: '', school_name: '', city: '' },
      { grade: '5to Grado', school_year: '', school_name: '', city: '' },
      { grade: '6to Grado', school_year: '', school_name: '', city: '' }
    ]).slice(0, 7)

    const tCols = [90, 85, pageW - 275, 100]
    const headers = ['Grado', 'Año Escolar', 'Nombre del Plantel', 'Ciudad / Estado']
    let tx = margin
    doc.rect(margin, y, pageW, 16).fill('#F1F5F9').strokeColor('#CBD5E1').lineWidth(0.6).stroke()
    headers.forEach((h, i) => {
      doc.fillColor('#334155').font('Helvetica-Bold').fontSize(7.5).text(h, tx + 5, y + 4.5, { width: tCols[i] - 8 })
      tx += tCols[i]
    })
    y += 16
    for (const row of schoolRows) {
      tx = margin
      const vals = [v(row.grade), isBlank ? '' : v(row.school_year), isBlank ? '' : v(row.school_name), isBlank ? '' : v(row.city)]
      vals.forEach((val, i) => {
        doc.rect(tx, y, tCols[i], 16).strokeColor('#CBD5E1').lineWidth(0.5).stroke()
        doc.fillColor('#0F172A').font('Helvetica').fontSize(7.8).text(val, tx + 5, y + 4.5, { width: tCols[i] - 8, ellipsis: true, lineBreak: false })
        tx += tCols[i]
      })
      y += 16
    }

    // Signatures & QR Verification Footer
    const footerY = Math.max(y + 24, doc.page.height - 148)
    const sigW = (pageW - 96) / 3
    const sigLabels = ['Firma del Representante', 'Control de Estudios', 'Dirección / Sello del Plantel']
    sigLabels.forEach((lbl, idx) => {
      const sx = margin + idx * sigW
      doc.moveTo(sx + 8, footerY + 34).lineTo(sx + sigW - 12, footerY + 34).strokeColor('#475569').lineWidth(0.8).stroke()
      doc.fillColor('#334155').font('Helvetica-Bold').fontSize(7.5)
        .text(lbl, sx + 8, footerY + 38, { width: sigW - 20, align: 'center' })
    })

    if (qrBuffer) {
      const qrX = margin + pageW - 76
      doc.image(qrBuffer, qrX, footerY - 6, { width: 68, height: 68 })
      doc.fillColor('#475569').font('Helvetica-Bold').fontSize(6.5)
        .text(verificationCode, qrX - 8, footerY + 64, { width: 84, align: 'center' })
    }

    doc.fillColor('#64748B').font('Helvetica').fontSize(6.8)
      .text(
        `Documento generado por ${inst.name || 'Plataforma Escolar'} • Verificable en ${verifyUrl || DEFAULT_VERIFY_ORIGIN} • Emisión: ${fmtDate(new Date().toISOString())}`,
        margin,
        doc.page.height - 36,
        { width: pageW, align: 'center' }
      )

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

      const { data = {}, isBlank = false, student_id } = req.body || {}
      const inst = db
        ? (await db('school.institutions').where({ id: 1 }).first().catch(() => null)) || {}
        : {}

      const verificationCode = `SL-INS-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
      const verifyUrl = `${DEFAULT_VERIFY_ORIGIN}/verificar-boleta?code=${encodeURIComponent(verificationCode)}`

      // Record in document_verifications for QR validation
      if (db && !isBlank) {
        try {
          const recipientName = `${data?.student?.first_name || ''} ${data?.student?.last_name || ''}`.trim() || 'Estudiante'
          const sha256 = crypto
            .createHash('sha256')
            .update(`${verificationCode}|Planilla de Inscripción|${recipientName}|${inst.academic_year_label || '2026-2027'}`)
            .digest('hex')
          await db('school.document_verifications')
            .insert({
              verification_code: verificationCode,
              doc_type: 'Ficha Oficial de Inscripción',
              title: 'Planilla Oficial de Inscripción y Matrícula',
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
      const downloadFilename = isBlank
        ? `Ficha_Inscripcion_${schoolSlug}_Blanco_2026_2027.pdf`
        : `Ficha_Inscripcion_${lastName}_${firstName}_2026_2027.pdf`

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
