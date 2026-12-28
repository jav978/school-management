const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const PDFDocument = require('pdfkit')
const QRCode = require('qrcode')
const { evaluateStudentSolvency } = require('../lib/solvency')

const LOGO_COLEGIO = path.resolve(__dirname, '../../assets/logocolegio.png')
const LOGO_MPPE = path.resolve(__dirname, '../../assets/logomppe.png')

const DEFAULT_VERIFY_ORIGIN = process.env.FRONTEND_URL || 'https://preview-aiq6--school-management.amplify.app'

const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes']

const MEDIA_SLOTS = [
  { num: 1, start: '07:00', end: '07:45', type: 'slot' },
  { num: 2, start: '07:45', end: '08:30', type: 'slot' },
  { start: '08:30', end: '08:45', type: 'break', label: 'D E S A Y U N O  (15 MIN)' },
  { num: 3, start: '08:45', end: '09:30', type: 'slot' },
  { num: 4, start: '09:30', end: '10:15', type: 'slot' },
  { num: 5, start: '10:15', end: '11:00', type: 'slot' },
  { start: '11:00', end: '11:10', type: 'break', label: 'R E C E S O  (10 MIN)' },
  { num: 6, start: '11:10', end: '11:55', type: 'slot' },
  { num: 7, start: '11:55', end: '12:40', type: 'slot' },
  { num: 8, start: '12:40', end: '13:25', type: 'slot' },
  { start: '13:25', end: '13:45', type: 'break', label: 'R E C R E O  /  A L M U E R Z O  ·  H O R A R I O  D E  L A  T A R D E  (20 MIN)' },
  { num: 9, start: '13:45', end: '14:30', type: 'slot' },
  { num: 10, start: '14:30', end: '15:15', type: 'slot' }
]

const HOMEROOM_SLOTS = MEDIA_SLOTS

const PRIMARIA_SLOTS = [
  { start: '07:00', end: '07:10', type: 'break', label: 'ACTO ESPIRITUAL Y CÍVICO' },
  { num: 1, start: '07:10', end: '07:55', type: 'slot' },
  { num: 2, start: '07:55', end: '08:40', type: 'slot' },
  { start: '08:40', end: '08:55', type: 'break', label: 'D E S A Y U N O  (15 MIN)' },
  { num: 3, start: '08:55', end: '09:40', type: 'slot' },
  { num: 4, start: '09:40', end: '10:25', type: 'slot' },
  { start: '10:25', end: '10:40', type: 'break', label: 'R E C E S O  (15 MIN)' },
  { num: 5, start: '10:40', end: '11:25', type: 'slot' },
  { num: 6, start: '11:25', end: '12:10', type: 'slot' }
]

const PALETTE = {
  ink: '#0F172A',
  muted: '#475569',
  subtle: '#64748B',
  border: '#CBD5E1',
  borderStrong: '#64748B',
  headerBg: '#0F172A',
  subHeaderBg: '#F1F5F9',
  breakBg: '#E2E8F0',
  zebraBg: '#F8FAFC',
  accent: '#1E3A8A',
  accentSoft: '#EFF6FF',
  gold: '#B45309',
  goldSoft: '#FEF3C7'
}

function fmtNowVE() {
  const d = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function makeVerificationCode(prefix = 'SL-DOC') {
  const hash = crypto.randomBytes(3).toString('hex').toUpperCase()
  const yr = new Date().getFullYear()
  return `${prefix}-${yr}-${hash}`
}

async function recordDocumentVerification(db, {
  code,
  docType,
  title,
  recipientName,
  details,
  academicYear = '2026-2027',
  user = null
}) {
  if (!db || !code) return
  try {
    const issuedByName = user?.username || user?.email || 'Control de Estudios'
    const sha256 = crypto
      .createHash('sha256')
      .update(`${code}|${docType}|${title}|${recipientName || ''}|${academicYear}`)
      .digest('hex')
    await db('school.document_verifications')
      .insert({
        verification_code: String(code).trim().toUpperCase(),
        doc_type: String(docType || 'Documento Oficial').slice(0, 100),
        title: String(title || 'Documento Oficial').slice(0, 220),
        recipient_name: recipientName ? String(recipientName).slice(0, 200) : null,
        details: details ? String(details).slice(0, 320) : null,
        academic_year: String(academicYear || '2026-2027').slice(0, 20),
        issued_by_name: String(issuedByName).slice(0, 160),
        issued_by_user_id: user?.id || null,
        sha256_hash: sha256,
        status: 'valido',
        issued_at: new Date()
      })
      .onConflict('verification_code')
      .merge({
        title: String(title || 'Documento Oficial').slice(0, 220),
        recipient_name: recipientName ? String(recipientName).slice(0, 200) : null,
        details: details ? String(details).slice(0, 320) : null,
        sha256_hash: sha256,
        issued_at: new Date()
      })
  } catch (err) {
    console.warn('[PDF Verify Registry] Non-fatal skip:', err.message)
  }
}

async function generateQrPng(value) {
  try {
    return await QRCode.toBuffer(String(value || DEFAULT_VERIFY_ORIGIN), {
      type: 'png',
      width: 180,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0F172A', light: '#FFFFFF' }
    })
  } catch (err) {
    console.warn('[PDF QR] Fallback skip:', err.message)
    return null
  }
}

async function getInstitutionMeta(db) {
  try {
    const inst = await db('school.institutions').where({ id: 1 }).first()
    return {
      name: inst?.name || 'U.E. COLEGIO "SANTA LUISA"',
      dea: inst?.accreditation_no || 'S0098D0101',
      rif: inst?.tax_id || 'J-31562801-5',
      address: inst?.address || 'Caracas, Distrito Capital · Venezuela',
      principal: inst?.principal_name || 'Dirección General',
      coordinator: inst?.academic_coordinator || 'Control de Estudios y Evaluación'
    }
  } catch (_) {
    return {
      name: 'U.E. COLEGIO "SANTA LUISA"',
      dea: 'S0098D0101',
      rif: 'J-31562801-5',
      address: 'Caracas, Distrito Capital · Venezuela',
      principal: 'Dirección General',
      coordinator: 'Control de Estudios y Evaluación'
    }
  }
}

async function authenticateExpressRequest(app, req) {
  const authHeader = req.headers.authorization || ''
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null
  const token = bearerToken || (req.query.token ? String(req.query.token).trim() : null)
  if (!token) return null

  try {
    const authService = app.defaultAuthentication ? app.defaultAuthentication() : app.service('authentication')
    const authResult = await authService.authenticate({ strategy: 'jwt', accessToken: token }, {}, 'jwt')
    const payload = authResult?.authentication?.payload
    if (!payload || payload.two_factor_pending || payload.password_change_pending || payload.two_factor_enrollment) {
      return null
    }
    if (payload.session_id) {
      const db = app.get('knexClient')
      const session = await db('school.user_sessions')
        .where({ token: payload.session_id, user_id: payload.sub, is_active: true })
        .andWhere('expires_at', '>', db.fn.now())
        .first()
      if (!session) return null
    }
    return authResult.user
  } catch (_) {
    return null
  }
}

/**
 * Official Institutional Letterhead for EVERY Santa Luisa PDF:
 * - Left: School Crest (logocolegio.png)
 * - Center: República Bolivariana de Venezuela · MPPE · U.E. Colegio "Santa Luisa" · DEA/RIF · Document Title & Subtitle
 * - Right: Optional MPPE Emblem (logomppe.png) + Real Scannable Verification QR Code + Verification Code
 */
function drawInstitutionalHeader(doc, {
  title,
  subtitle,
  rightTop,
  rightBottom,
  qrBuffer = null,
  verificationCode = '',
  includeMppeLogo = true,
  inst = null,
  accentColor = PALETTE.accent
}) {
  const margin = doc.page.margins.left
  const usableW = doc.page.width - margin * 2
  const startY = doc.page.margins.top
  const meta = inst || {
    name: 'U.E. COLEGIO "SANTA LUISA"',
    dea: 'S0098D0101',
    rif: 'J-31562801-5',
    address: 'Caracas, Venezuela'
  }

  // Top subtle accent bar
  doc.rect(margin, startY - 6, usableW, 3).fill(accentColor)

  // Left: School Logo
  const logoSize = 46
  if (fs.existsSync(LOGO_COLEGIO)) {
    try {
      doc.image(LOGO_COLEGIO, margin, startY + 2, { fit: [logoSize, logoSize] })
    } catch (_) {}
  }

  // Right block: QR Code + optional MPPE logo + metadata box
  let rightCursorX = margin + usableW
  const qrSize = qrBuffer ? 46 : 0
  if (qrBuffer) {
    rightCursorX -= qrSize
    doc.roundedRect(rightCursorX - 2, startY + 1, qrSize + 4, qrSize + 12, 3).fillAndStroke('#FFFFFF', PALETTE.border)
    try {
      doc.image(qrBuffer, rightCursorX, startY + 2, { fit: [qrSize, qrSize] })
    } catch (_) {}
    doc.fillColor(PALETTE.muted).font('Helvetica-Bold').fontSize(5.4)
      .text(verificationCode || 'VERIF. QR', rightCursorX - 2, startY + qrSize + 3, { width: qrSize + 4, align: 'center', lineBreak: false })
    rightCursorX -= 6
  }

  // Optional MPPE logo (compact)
  if (includeMppeLogo && fs.existsSync(LOGO_MPPE)) {
    const mppeW = 48
    rightCursorX -= mppeW
    try {
      doc.image(LOGO_MPPE, rightCursorX, startY + 6, { fit: [mppeW, 38] })
    } catch (_) {}
    rightCursorX -= 8
  }

  // Meta pill (Year & timestamp) if room permits (landscape or wide layout)
  const metaBoxW = usableW > 600 ? 128 : 0
  if (metaBoxW > 0) {
    rightCursorX -= metaBoxW
    doc.roundedRect(rightCursorX, startY + 4, metaBoxW, 40, 4).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
    doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(8)
      .text(rightTop || 'Año Escolar 2026-2027', rightCursorX + 6, startY + 10, { width: metaBoxW - 12, align: 'right' })
    doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(6.8)
      .text(rightBottom || `Emitido: ${fmtNowVE()}`, rightCursorX + 6, startY + 24, { width: metaBoxW - 12, align: 'right' })
    rightCursorX -= 8
  }

  // Center institutional letterhead text
  const textX = margin + logoSize + 10
  const textW = Math.max(160, rightCursorX - textX)

  doc.fillColor(PALETTE.muted).font('Helvetica-Bold').fontSize(6.5)
    .text('REPÚBLICA BOLIVARIANA DE VENEZUELA  ·  MINISTERIO DEL PODER POPULAR PARA LA EDUCACIÓN', textX, startY + 1, { width: textW, lineBreak: false, ellipsis: true })
  doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(11.5)
    .text(String(meta.name || 'U.E. COLEGIO "SANTA LUISA"').toUpperCase(), textX, startY + 10, { width: textW })
  doc.fillColor(PALETTE.subtle).font('Helvetica').fontSize(7)
    .text(`CÓDIGO DEA: ${meta.dea}  ·  RIF: ${meta.rif}  ·  ${meta.address}`, textX, startY + 23.5, { width: textW })
  doc.fillColor(accentColor).font('Helvetica-Bold').fontSize(10)
    .text(title || 'DOCUMENTO OFICIAL', textX, startY + 34, { width: textW })

  if (subtitle) {
    doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(7.6)
      .text(subtitle, textX, startY + 46.5, { width: textW })
  } else if (metaBoxW === 0 && (rightTop || rightBottom)) {
    doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(7.2)
      .text(`${rightTop || ''}  ·  ${rightBottom || ''}`.replace(/^\s*·\s*|\s*·\s*$/g, ''), textX, startY + 46.5, { width: textW })
  }

  const lineY = Math.max(startY + 62, doc.y + 4)
  doc.moveTo(margin, lineY).lineTo(margin + usableW, lineY).lineWidth(1).strokeColor(PALETTE.headerBg).stroke()
  return lineY + 8
}

function fmtDateVE(d) {
  if (!d) return 'Por definir'
  if (d instanceof Date && !Number.isNaN(d.getTime())) {
    const dd = String(d.getUTCDate()).padStart(2, '0')
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
    const yy = d.getUTCFullYear()
    return `${dd}/${mm}/${yy}`
  }
  const s = String(d).trim()
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`
  const parsed = new Date(s)
  if (!Number.isNaN(parsed.getTime())) {
    const dd = String(parsed.getUTCDate()).padStart(2, '0')
    const mm = String(parsed.getUTCMonth() + 1).padStart(2, '0')
    const yy = parsed.getUTCFullYear()
    return `${dd}/${mm}/${yy}`
  }
  return s.slice(0, 12)
}

function drawFooterSignatures(doc, {
  leftLabel = 'Control de Estudios y Evaluación',
  leftName = '',
  rightLabel = 'Dirección General',
  rightName = '',
  footerNote = ''
}) {
  const margin = doc.page.margins.left
  const usableW = doc.page.width - margin * 2
  const prevBottom = doc.page.margins.bottom
  doc.page.margins.bottom = 0
  try {
    const sigY = doc.page.height - 46

    doc.moveTo(margin + 24, sigY).lineTo(margin + 210, sigY).lineWidth(0.7).strokeColor(PALETTE.borderStrong).stroke()
    doc.moveTo(margin + usableW - 210, sigY).lineTo(margin + usableW - 24, sigY).lineWidth(0.7).strokeColor(PALETTE.borderStrong).stroke()

    doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.5)
      .text(leftName || leftLabel, margin + 24, sigY + 4, { width: 186, align: 'center', lineBreak: false })
      .text(rightName || rightLabel, margin + usableW - 210, sigY + 4, { width: 186, align: 'center', lineBreak: false })

    if (leftName) {
      doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(6.8)
        .text(leftLabel, margin + 24, sigY + 13, { width: 186, align: 'center', lineBreak: false })
    }
    if (rightName) {
      doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(6.8)
        .text(rightLabel, margin + usableW - 210, sigY + 13, { width: 186, align: 'center', lineBreak: false })
    }

    if (footerNote) {
      doc.fillColor(PALETTE.subtle).font('Helvetica').fontSize(6.5)
        .text(footerNote, margin, doc.page.height - 16, { width: usableW, align: 'center', lineBreak: false })
    }
  } finally {
    doc.page.margins.bottom = prevBottom
  }
}

function sendPdfDocument(res, filename, buildFn) {
  return new Promise((resolve, reject) => {
    const safeName = String(filename || 'documento_santa_luisa.pdf').replace(/[^a-zA-Z0-9._-]+/g, '_')
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `inline; filename="${safeName}"`)
    res.setHeader('Cache-Control', 'no-store')
    const doc = buildFn()
    doc.on('error', reject)
    res.on('finish', resolve)
    doc.pipe(res)
    doc.end()
  })
}

async function renderSchedulePdf({
  res, db, user, filename, title, subtitle, metaRightTop, metaRightBottom, slots, rows, isBlank, footerNotes, totalsLabel, inst, includeQr = true, includeMppeLogo = true
}) {
  const vCode = makeVerificationCode('SL-HOR')
  const qrBuffer = includeQr ? await generateQrPng(`${DEFAULT_VERIFY_ORIGIN}/verificar-boleta/${vCode}`) : null
  if (includeQr) {
    await recordDocumentVerification(db, {
      code: vCode,
      docType: isBlank ? 'Borrador de Disponibilidad Horaria' : 'Horario Escolar Oficial',
      title,
      recipientName: subtitle,
      details: totalsLabel || metaRightTop || 'Año Escolar 2026-2027',
      user
    })
  }

  return sendPdfDocument(res, filename, () => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margins: { top: 24, bottom: 24, left: 26, right: 26 },
      info: {
        Title: title,
        Author: 'U.E. Colegio Santa Luisa — Sistema Escolar',
        Creator: 'EduCore Vector PDF Engine'
      }
    })

    const margin = doc.page.margins.left
    const usableW = doc.page.width - margin * 2
    let y = drawInstitutionalHeader(doc, {
      title,
      subtitle,
      rightTop: metaRightTop,
      rightBottom: metaRightBottom,
      qrBuffer,
      verificationCode: vCode,
      includeMppeLogo,
      inst
    })

    const cellMap = new Map()
    for (const r of (rows || [])) {
      const key = `${r.day_of_week}__${String(r.start_time || '').slice(0, 5)}`
      if (!cellMap.has(key)) cellMap.set(key, [])
      cellMap.get(key).push(r)
    }

    const timeColW = 86
    const dayColW = (usableW - timeColW) / 5
    const headerH = 21

    const availableH = doc.page.height - doc.page.margins.bottom - y - headerH - (isBlank ? 48 : 30)
    const breakCount = slots.filter(s => s.type === 'break').length
    const slotCount = slots.filter(s => s.type === 'slot').length
    const breakH = 15.5
    const slotH = Math.min(42, Math.max(22, Math.floor((availableH - breakCount * breakH) / Math.max(1, slotCount))))

    doc.rect(margin, y, usableW, headerH).fill(PALETTE.headerBg)
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8)
      .text('N° · HORA', margin + 4, y + 6.5, { width: timeColW - 8, align: 'center' })

    DAYS.forEach((day, idx) => {
      const cx = margin + timeColW + idx * dayColW
      doc.moveTo(cx, y).lineTo(cx, y + headerH).lineWidth(0.5).strokeColor('#334155').stroke()
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.2)
        .text(day.toUpperCase(), cx + 4, y + 6.5, { width: dayColW - 8, align: 'center' })
    })
    y += headerH

    for (const s of slots) {
      if (s.type === 'break') {
        const isLunch = String(s.label || '').includes('ALMUERZO')
        const bBg = isLunch ? PALETTE.goldSoft : PALETTE.breakBg
        const bText = isLunch ? '#92400E' : PALETTE.muted
        doc.rect(margin, y, usableW, breakH).fillAndStroke(bBg, PALETTE.border)
        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.2)
          .text(`${s.start} – ${s.end}`, margin + 4, y + 4, { width: timeColW - 8, align: 'center' })
        doc.moveTo(margin + timeColW, y).lineTo(margin + timeColW, y + breakH).lineWidth(0.5).strokeColor(PALETTE.border).stroke()
        doc.fillColor(bText).font('Helvetica-Bold').fontSize(7.2)
          .text(s.label, margin + timeColW, y + 4, { width: usableW - timeColW, align: 'center' })
        y += breakH
        continue
      }

      doc.rect(margin, y, timeColW, slotH).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
      const timeLabel = s.num ? `${s.num} · ${s.start}–${s.end}` : `${s.start} – ${s.end}`
      doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.4)
        .text(timeLabel, margin + 3, y + (slotH - 8) / 2, { width: timeColW - 6, align: 'center' })

      DAYS.forEach((day, idx) => {
        const cx = margin + timeColW + idx * dayColW
        const entries = isBlank ? [] : (cellMap.get(`${day}__${s.start}`) || [])
        const bg = entries.length > 0 ? PALETTE.accentSoft : '#FFFFFF'
        doc.rect(cx, y, dayColW, slotH).fillAndStroke(bg, PALETTE.border)

        if (!isBlank && entries.length > 0) {
          const lines = entries.map(e => {
            const lbl = e.display_label || e.subject_name || 'Clase'
            const grp = e.group_code && e.group_code !== 'ALL' && !lbl.includes(e.group_code) ? ` (${e.group_code})` : ''
            return `${lbl}${grp}`
          })
          const mainText = lines.join(' / ')
          const subParts = []
          const first = entries[0]
          if (first.classroom_id && !['AULA', 'GENERAL'].includes(String(first.classroom_id).toUpperCase())) {
            subParts.push(first.classroom_id)
          }
          if (first.block_type === 'ed_fe') subParts.push('Ed. de la Fe')
          else if (first.block_type === 'administrative') subParts.push('Gestión Adm.')
          else if (first.block_type === 'orientation') subParts.push('Guía / Orientación')

          const fontSize = mainText.length > 26 ? 6.6 : 7.6
          const topPad = subParts.length ? Math.max(2.5, (slotH - 18) / 2) : Math.max(4, (slotH - 9) / 2)
          doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(fontSize)
            .text(mainText, cx + 4, y + topPad, { width: dayColW - 8, align: 'center', lineGap: 1 })
          if (subParts.length && slotH >= 24) {
            doc.fillColor(PALETTE.subtle).font('Helvetica').fontSize(6.2)
              .text(subParts.join(' · '), cx + 4, y + slotH - 10, { width: dayColW - 8, align: 'center' })
          }
        }
      })

      y += slotH
    }

    y += 7
    if (isBlank) {
      doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.8)
        .text('DATOS PARA LLENADO EN LÁPIZ (DISPONIBILIDAD DOCENTE):', margin, y)
      y += 13
      doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(7.8)
        .text('Docente: ________________________________________   C.I.: ___________________   Área / Materia: ___________________________', margin, y, { width: usableW })
      y += 13
      doc.text('Firma del Docente: _______________________________   Recibido por Control de Estudios: _______________________   Fecha: ___/___/2026', margin, y, { width: usableW })
    } else {
      doc.roundedRect(margin, y, usableW, 20, 3).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
      doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.8)
        .text(totalsLabel || '', margin + 8, y + 6, { width: usableW * 0.56 })
      doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(7.2)
        .text(footerNotes || `Verificación QR: ${vCode} · U.E. Colegio "Santa Luisa"`, margin + usableW * 0.56, y + 6, { width: usableW * 0.44 - 8, align: 'right' })
    }

    return doc
  })
}

module.exports = function (app) {
  // 1. NATIVE VECTOR SCHEDULE PDF (Teacher Media, Teacher Primaria, Homeroom Grade, Blank Drafts)
  app.get('/reports-pdf/schedule', async (req, res) => {
    try {
      const user = await authenticateExpressRequest(app, req)
      if (!user) return res.status(401).json({ error: 'Sesión requerida para generar el reporte PDF.' })

      const db = app.get('knexClient')
      const inst = await getInstitutionMeta(db)
      const view = String(req.query.view || 'teacher_media').trim()
      const academicYear = String(req.query.academic_year || '2026-2027').trim()
      const customTitle = req.query.title ? String(req.query.title).trim() : ''
      const customSubtitle = req.query.subtitle ? String(req.query.subtitle).trim() : ''
      const customNotes = req.query.notes ? String(req.query.notes).trim() : ''
      const includeQr = req.query.include_qr !== 'false'
      const includeMppeLogo = req.query.include_mppe !== 'false'

      if (view === 'blank_media' || view === 'blank_primaria') {
        const isPrim = view === 'blank_primaria'
        return await renderSchedulePdf({
          res,
          db,
          user,
          inst,
          includeQr,
          includeMppeLogo,
          filename: isPrim ? 'Borrador_Disponibilidad_Primaria_SantaLuisa.pdf' : 'Borrador_Disponibilidad_Media_SantaLuisa.pdf',
          title: customTitle || (isPrim
            ? 'BORRADOR DE DISPONIBILIDAD HORARIA · INICIAL Y PRIMARIA'
            : 'BORRADOR DE DISPONIBILIDAD HORARIA · EDUCACIÓN MEDIA GENERAL'),
          subtitle: customSubtitle || 'Plantilla oficial en blanco para planificación a lápiz previo a la carga en Control de Estudios (Bloques de 45 min)',
          metaRightTop: `Año Escolar ${academicYear}`,
          metaRightBottom: 'Formato Borrador (En Blanco)',
          slots: isPrim ? PRIMARIA_SLOTS : MEDIA_SLOTS,
          rows: [],
          isBlank: true
        })
      }

      const query = { view, academic_year: academicYear }
      if (req.query.teacher_id) query.teacher_id = req.query.teacher_id
      if (req.query.class_id) query.class_id = req.query.class_id

      const result = await app.service('schedules').find({ query, user })
      const rows = result?.data || []
      const meta = result?.meta || {}
      const summary = meta.summary || {}

      if (view === 'homeroom' && user.role === 'teacher' && !meta.homeroom_class) {
        return res.status(403).json({ error: 'Solo el Profesor Guía asignado puede descargar el horario de su grado.' })
      }

      let title = 'HORARIO DOCENTE · EDUCACIÓN MEDIA GENERAL'
      let subtitle = `Docente: ${meta.teacher_name || user.username || user.email}  ·  Bloques académicos de 45 minutos`
      let slots = MEDIA_SLOTS
      let totalsLabel = `Total Carga Media General: ${summary.view_total_hours || rows.length} horas académicas`
      let filename = `Horario_Docente_Media_${academicYear}.pdf`

      if (view === 'teacher_primaria') {
        title = 'HORARIO DOCENTE · EDUCACIÓN INICIAL Y PRIMARIA'
        subtitle = `Docente: ${meta.teacher_name || user.username || user.email}  ·  Preescolar a 6to Grado (Bloques de 45 min)`
        slots = PRIMARIA_SLOTS
        totalsLabel = `Total Carga Inicial y Primaria: ${summary.view_total_hours || rows.length} horas académicas`
        filename = `Horario_Docente_Primaria_${academicYear}.pdf`
      } else if (view === 'homeroom') {
        const cls = meta.homeroom_class
        const gradeLabel = cls ? `${cls.name}${cls.section ? ` (${cls.section})` : ''}` : (rows[0]?.grade || 'Grado Guía')
        title = `HORARIO DE GRADO · ${gradeLabel.toUpperCase()}`
        subtitle = `Profesor Orientador / Guía: ${meta.teacher_name || user.username || user.email}  ·  Educación Media General`
        slots = HOMEROOM_SLOTS
        totalsLabel = `Horas Académicas: ${summary.academic_hours || 0}  ·  Edc. de la Fe: ${summary.ed_fe_hours || 0}  ·  Total Horas: ${summary.view_total_hours || rows.length}`
        filename = `Horario_Grado_${gradeLabel.replace(/\s+/g, '_')}_${academicYear}.pdf`
      }

      return await renderSchedulePdf({
        res,
        db,
        user,
        inst,
        includeQr,
        includeMppeLogo,
        filename,
        title: customTitle || title,
        subtitle: customSubtitle || subtitle,
        metaRightTop: `Año Escolar ${academicYear}`,
        metaRightBottom: `Emitido: ${fmtNowVE()}`,
        slots,
        rows,
        isBlank: false,
        totalsLabel,
        footerNotes: customNotes || 'Verificado sin colisiones · Control de Estudios U.E. Colegio Santa Luisa'
      })
    } catch (err) {
      console.error('[PDF /schedule] Error:', err)
      if (!res.headersSent) {
        return res.status(err.code || 500).json({ error: err.message || 'Error generando horario PDF' })
      }
    }
  })

  // 2. NATIVE VECTOR SÁBANA DE CALIFICACIONES (1-Page Official MPPE Grid C1–C10 + QR)
  app.get('/reports-pdf/sabana', async (req, res) => {
    try {
      const user = await authenticateExpressRequest(app, req)
      if (!user) return res.status(401).json({ error: 'Sesión requerida para generar la sábana PDF.' })
      if (!['admin', 'control_estudio', 'coordinator', 'teacher'].includes(user.role)) {
        return res.status(403).json({ error: 'No autorizado para descargar la sábana de calificaciones.' })
      }

      const db = app.get('knexClient')
      const inst = await getInstitutionMeta(db)
      const classSubjectId = Number(req.query.class_subject_id)
      const moment = Number(req.query.moment || 1)
      if (!classSubjectId) return res.status(400).json({ error: 'class_subject_id es requerido.' })

      const gb = await app.service('linear-gradebook').find({
        query: { class_subject_id: classSubjectId, moment },
        user
      })

      const meta = gb.meta || {}
      const columns = (gb.planned_columns && gb.planned_columns.length)
        ? gb.planned_columns
        : (gb.columns || []).filter(c => c.plan_item_id || c.topic_competency)
      const gbObservations = gb.observations || []
      const students = gb.rows || []
      const isQual = meta.grading_mode === 'qualitative'
      const momentLabel = moment === 1 ? '1er Momento' : moment === 2 ? '2do Momento' : '3er Momento'
      const customTitle = req.query.title ? String(req.query.title).trim() : ''
      const customSubtitle = req.query.subtitle ? String(req.query.subtitle).trim() : ''
      const customNotes = req.query.notes ? String(req.query.notes).trim() : ''
      const includeQr = req.query.include_qr !== 'false'
      const includeMppeLogo = req.query.include_mppe !== 'false'

      const vCode = makeVerificationCode(`SL-SAB-M${moment}`)
      const qrBuffer = includeQr ? await generateQrPng(`${DEFAULT_VERIFY_ORIGIN}/verificar-boleta/${vCode}`) : null
      if (includeQr) {
        await recordDocumentVerification(db, {
          code: vCode,
          docType: `Sábana de Calificaciones (${momentLabel})`,
          title: customTitle || `SÁBANA DE CALIFICACIONES — ${momentLabel.toUpperCase()}`,
          recipientName: `${meta.subject_name || 'Asignatura'} · ${meta.class_name || ''}`.trim(),
          details: `Docente: ${meta.teacher_name || user.username} · ${students.length} estudiantes`,
          academicYear: meta.academic_year || '2026-2027',
          user
        })
      }

      const safeSubj = String(meta.subject_name || 'Asignatura').replace(/[^a-zA-Z0-9_-]+/g, '_')
      const filename = `Sabana_Calificaciones_${safeSubj}_M${moment}.pdf`

      return await sendPdfDocument(res, filename, () => {
        const doc = new PDFDocument({
          size: 'A4',
          layout: 'portrait',
          margins: { top: 24, bottom: 24, left: 24, right: 24 },
          info: { Title: `Sábana de Calificaciones — ${meta.subject_name || ''}` }
        })

        const margin = doc.page.margins.left
        const usableW = doc.page.width - margin * 2
        let y = drawInstitutionalHeader(doc, {
          title: customTitle || `SÁBANA DE CALIFICACIONES — ${momentLabel.toUpperCase()}`,
          subtitle: customSubtitle || `${meta.subject_name || 'Asignatura'}  ·  ${meta.class_name || meta.grade_name || ''}  ·  Docente: ${meta.teacher_name || user.username}  ·  Escala: ${isQual ? 'Cualitativa (C/P/I -> A–E)' : 'Cuantitativa MPPE (1–20)'}`,
          rightTop: `Año Escolar ${meta.academic_year || '2026-2027'}`,
          rightBottom: `Emitido: ${fmtNowVE()}`,
          qrBuffer,
          verificationCode: vCode,
          includeMppeLogo,
          inst
        })

        const evalColsForGrid = columns.length > 0
          ? columns
          : Array.from({ length: 4 }, (_, i) => ({
            slot_index: i + 1,
            eval_number: i + 1,
            display_label: `Evaluación ${i + 1}`,
            max_points: 5,
            weight_percent: 25
          }))

        const fixedW = 18 + 62 + 150 + 30 + 30 + 30 // num + ci + name + acum + def + lit = 320
        const evalZoneW = Math.max(120, usableW - fixedW)
        const eachEvalW = Math.floor(evalZoneW / evalColsForGrid.length)
        const remainderW = usableW - (fixedW + eachEvalW * evalColsForGrid.length)

        const colDefs = [
          { key: 'num', label: '#', w: 18, align: 'center' },
          { key: 'ci', label: 'CÉDULA / DNI', w: 62, align: 'center' },
          { key: 'name', label: 'APELLIDOS Y NOMBRES', w: 150 + remainderW, align: 'left' },
          ...evalColsForGrid.map((c, idx) => ({
            key: `slot_${c.slot_index}`,
            slot_index: c.slot_index,
            label: !isQual && c.max_points > 0
              ? `Eval ${c.eval_number || idx + 1}\n(${c.weight_percent || Math.round(c.max_points * 5)}%·${c.max_points}p)`
              : `Eval ${c.eval_number || idx + 1}`,
            w: eachEvalW,
            align: 'center'
          })),
          { key: 'acum', label: 'Acum', w: 30, align: 'center' },
          { key: 'def', label: 'Def.', w: 30, align: 'center' },
          { key: 'lit', label: 'Lit.', w: 30, align: 'center' }
        ]

        const headerH = !isQual ? 24 : 20
        const obsLines = gbObservations.slice(0, 3).length
        const legendH = Math.max(62, Math.ceil(Math.max(1, columns.length) / 2) * 12 + 34 + obsLines * 10)
        const availH = doc.page.height - doc.page.margins.bottom - y - headerH - legendH - 40
        const rowH = Math.min(18, Math.max(11.5, Math.floor(availH / Math.max(1, students.length))))

        doc.rect(margin, y, usableW, headerH).fill(PALETTE.headerBg)
        let cx = margin
        for (const c of colDefs) {
          const isTwoLine = String(c.label).includes('\n')
          doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(isTwoLine ? 6.2 : 7)
            .text(c.label, cx + 2, isTwoLine ? y + 4 : y + 6, { width: c.w - 4, align: c.align, lineGap: 1 })
          cx += c.w
        }
        y += headerH

        students.forEach((st, idx) => {
          const bg = idx % 2 === 1 ? PALETTE.zebraBg : '#FFFFFF'
          doc.rect(margin, y, usableW, rowH).fillAndStroke(bg, PALETTE.border)
          const cells = st.cells || {}
          let x = margin
          const fontSize = rowH < 14 ? 6.5 : 7.2
          const textY = y + Math.max(2, (rowH - fontSize - 1) / 2)

          const rawDni = String(st.dni || '—').trim()
          const compactDni = rawDni.includes('/')
            ? rawDni.split('/').map(s => s.trim()).filter(Boolean).pop()
            : rawDni
          const values = {
            num: String(st.row_num || idx + 1),
            ci: compactDni,
            name: st.full_name || `${st.last_name || ''} ${st.first_name || ''}`.trim(),
            acum: st.accumulated_score !== null && st.accumulated_score !== undefined ? String(st.accumulated_score) : '',
            def: st.final_cohort_value || '',
            lit: st.mppe_literal || ''
          }
          for (const ec of evalColsForGrid) {
            const v = cells[ec.slot_index]
            values[`slot_${ec.slot_index}`] = v !== undefined && v !== null ? String(v) : ''
          }

          for (const c of colDefs) {
            if (x > margin) {
              doc.moveTo(x, y).lineTo(x, y + rowH).lineWidth(0.35).strokeColor(PALETTE.border).stroke()
            }
            const bold = c.key === 'def' || c.key === 'lit'
            doc.fillColor(PALETTE.ink).font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(fontSize)
              .text(values[c.key] || '', x + 3, textY, { width: c.w - 6, height: fontSize + 2, align: c.align, ellipsis: true, lineBreak: false })
            x += c.w
          }
          y += rowH
        })

        y += 8
        doc.roundedRect(margin, y, usableW, legendH, 3).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.5)
          .text('PLAN DE EVALUACIONES DEL MOMENTO:', margin + 8, y + 6)
        const legendText = columns.length
          ? columns.map((it, idx) => {
            const stTag = it.eval_status === 'no_aplicada' ? ' [NO APLICADA]' : it.eval_status === 'reprogramada' ? ' [REPROGRAMADA]' : ''
            return `Evaluación ${it.eval_number || idx + 1}: ${it.topic_competency || it.short_label} (${it.weight_percent || 0}% · ${it.max_points || 0} pts)${stTag}`
          }).join('   |   ')
          : 'Sin evaluaciones definidas en el plan de evaluación para este momento.'
        doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(6.6)
          .text(legendText, margin + 8, y + 17, { width: usableW - 16, lineGap: 1.5 })
        const obsSummary = gbObservations.length
          ? 'Observaciones: ' + gbObservations.slice(0, 3).map(o => `${o.eval_label ? `[${o.eval_label}] ` : ''}${o.observation_text}`).join(' · ') + '  |  '
          : ''
        doc.fillColor(PALETTE.subtle).font('Helvetica').fontSize(6.3)
          .text(
            obsSummary +
            (customNotes ? `${customNotes}  |  ` : '') +
            `Acrónimos: ${isQual ? 'C=Consolidado · P=En Proceso · I=Iniciado · NE=No Evaluado · NA=No Asistió' : 'Escala Vigesimal MPPE (20 pts) · NP=No Presentó · NA=No Asistió'}  |  ${meta.teacher_initials || 'DOC'}  |  ${fmtNowVE()}`,
            margin + 8, y + legendH - (obsLines > 0 ? 22 : 12), { width: usableW - 16 }
          )

        drawFooterSignatures(doc, {
          leftName: meta.teacher_name || '',
          leftLabel: 'Docente de la Cátedra',
          rightName: inst.coordinator,
          rightLabel: 'V°B° Control de Estudios / Dirección',
          footerNote: `Código de Verificación QR: ${vCode}  ·  ${inst.name} (DEA ${inst.dea})`
        })

        return doc
      })
    } catch (err) {
      console.error('[PDF /sabana] Error:', err)
      if (!res.headersSent) {
        return res.status(err.code || 500).json({ error: err.message || 'Error generando sábana PDF' })
      }
    }
  })

  // 3. NATIVE VECTOR PLAN DE EVALUACIÓN POR MOMENTO (+ QR)
  app.get('/reports-pdf/evaluation-plan', async (req, res) => {
    try {
      const user = await authenticateExpressRequest(app, req)
      if (!user) return res.status(401).json({ error: 'Sesión requerida para generar el plan de evaluación PDF.' })
      if (!['admin', 'control_estudio', 'coordinator', 'teacher'].includes(user.role)) {
        return res.status(403).json({ error: 'No autorizado.' })
      }

      const db = app.get('knexClient')
      const inst = await getInstitutionMeta(db)
      const classSubjectId = Number(req.query.class_subject_id)
      const moment = Number(req.query.moment || 1)
      if (!classSubjectId) return res.status(400).json({ error: 'class_subject_id es requerido.' })

      const plan = await app.service('evaluation-plan-items').find({
        query: { class_subject_id: classSubjectId, moment },
        user
      })

      const cs = await db('school.class_subjects as cs')
        .leftJoin('school.classes as c', 'c.id', 'cs.class_id')
        .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
        .leftJoin('school.subjects as s', 's.id', 'cs.subject_id')
        .leftJoin('school.teachers as t', 't.id', 'cs.teacher_id')
        .where('cs.id', classSubjectId)
        .select('cs.*', 'c.name as class_name', 'c.section', 'g.name as grade_name', 'g.education_level as grade_level', 'g.grading_mode', 's.name as subject_name', db.raw("TRIM(CONCAT(t.first_name, ' ', t.last_name)) as teacher_name"))
        .first()

      const pedPlan = await db('school.pedagogical_plans')
        .where({ class_subject_id: classSubjectId, moment })
        .first()
        .catch(() => null)
      const linkedInstruments = await db('school.evaluation_instruments')
        .where({ class_subject_id: classSubjectId, is_deleted: false })
        .select('id', 'title', 'instrument_type', 'evaluation_date')
        .catch(() => [])
      const INST_LABELS = {
        lista_cotejo: 'Lista de Cotejo',
        escala_estimacion: 'Escala de Estimación',
        rubrica_analitica: 'Rúbrica Analítica',
        registro_descriptivo: 'Registro Descriptivo',
        guia_observacion: 'Guía de Observación',
        prueba_escrita: 'Prueba Escrita',
        prueba_practica: 'Prueba Práctica'
      }

      const items = plan?.data || []
      const summary = plan?.summary || {}
      const isQualitative = cs?.grading_mode === 'qualitative' || ['inicial', 'primaria'].includes(String(cs?.grade_level || '').toLowerCase()) || pedPlan?.plan_mode === 'proyecto_aprendizaje'
      const momentLabel = moment === 1 ? '1er Momento' : moment === 2 ? '2do Momento' : '3er Momento'
      const customTitle = req.query.title ? String(req.query.title).trim() : ''
      const customSubtitle = req.query.subtitle ? String(req.query.subtitle).trim() : ''
      const customNotes = req.query.notes ? String(req.query.notes).trim() : ''
      const includeQr = req.query.include_qr !== 'false'
      const includeMppeLogo = req.query.include_mppe !== 'false'

      const vCode = makeVerificationCode(`SL-PLN-M${moment}`)
      const qrBuffer = includeQr ? await generateQrPng(`${DEFAULT_VERIFY_ORIGIN}/verificar-boleta/${vCode}`) : null
      if (includeQr) {
        await recordDocumentVerification(db, {
          code: vCode,
          docType: `Plan de Evaluación (${momentLabel})`,
          title: customTitle || `PLAN DE EVALUACIÓN — ${momentLabel.toUpperCase()}`,
          recipientName: `${cs?.subject_name || 'Asignatura'} · ${cs?.class_name || ''}`.trim(),
          details: `Docente: ${cs?.teacher_name || user.username} · ${items.length} ítems evaluativos`,
          user
        })
      }

      return await sendPdfDocument(res, `Plan_Evaluacion_M${moment}_CS${classSubjectId}.pdf`, () => {
        const doc = new PDFDocument({
          size: 'A4',
          layout: 'portrait',
          margins: { top: 26, bottom: 26, left: 26, right: 26 },
          bufferPages: true,
          info: { Title: `Plan de Evaluación — ${cs?.subject_name || ''}` }
        })

        const margin = doc.page.margins.left
        const usableW = doc.page.width - margin * 2
        const bottomSafeY = doc.page.height - 62

        const renderHeader = () => drawInstitutionalHeader(doc, {
          title: customTitle || `PLAN DE EVALUACIÓN — ${momentLabel.toUpperCase()}`,
          subtitle: customSubtitle || `${pedPlan?.area_formacion || cs?.subject_name || 'Asignatura'}  ·  ${cs?.grade_name || cs?.class_name || '—'} Sección "${cs?.section || 'U'}"  ·  Año Escolar 2026-2027`,
          rightTop: 'Año Escolar 2026-2027',
          rightBottom: `Emitido: ${fmtNowVE()}`,
          qrBuffer,
          verificationCode: vCode,
          includeMppeLogo,
          inst
        })

        let y = renderHeader()

        // Structured 2-row Metadata Card (Executive A4 Layout)
        const metaH = 44
        doc.roundedRect(margin, y, usableW, metaH, 3).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
        const mColW = usableW / 3
        const metaCells = [
          [
            { l: 'ÁREA / ASIGNATURA', v: pedPlan?.area_formacion || cs?.subject_name || '—' },
            { l: 'GRADO / AÑO Y SECCIÓN', v: `${cs?.grade_name || cs?.class_name || '—'} · Sección "${cs?.section || 'U'}"` },
            { l: 'DOCENTE TITULAR', v: cs?.teacher_name || user.username }
          ],
          [
            { l: 'MOMENTO ACADÉMICO', v: `${momentLabel} (2026-2027)` },
            { l: 'ESCALA DE EVALUACIÓN', v: isQualitative ? 'Cualitativa MPPE (C · P · I)' : 'Vigesimal MPPE (1 – 20 Pts · 100%)' },
            { l: 'HORARIO / PROYECTO', v: pedPlan?.schedule_label || pedPlan?.tema_proyecto || 'Según horario oficial' }
          ]
        ]
        metaCells.forEach((row, rIdx) => {
          row.forEach((cell, cIdx) => {
            const cx = margin + cIdx * mColW
            const cy = y + rIdx * 22
            if (cIdx > 0) doc.moveTo(cx, cy + 3).lineTo(cx, cy + 19).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
            if (rIdx === 1 && cIdx === 0) doc.moveTo(margin + 6, cy).lineTo(margin + usableW - 6, cy).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
            doc.fillColor(PALETTE.subtle).font('Helvetica-Bold').fontSize(6).text(cell.l, cx + 7, cy + 3.5, { width: mColW - 14, lineBreak: false })
            doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.5).text(String(cell.v), cx + 7, cy + 11.5, { width: mColW - 14, ellipsis: true, lineBreak: false })
          })
        })
        y += metaH + 10

        const cols = [
          { label: 'N°', w: 46, align: 'center' },
          { label: 'TEMA / COMPETENCIA', w: 162, align: 'left' },
          { label: 'ACTIVIDAD / ESTRATEGIA', w: 138, align: 'left' },
          { label: 'PONDERACIÓN', w: 68, align: 'center' },
          { label: 'FECHA', w: 58, align: 'center' },
          { label: 'INSTRUMENTO', w: usableW - (46 + 162 + 138 + 68 + 58), align: 'center' }
        ]

        const drawPlanTableHeader = (hy) => {
          doc.rect(margin, hy, usableW, 22).fill(PALETTE.headerBg)
          let hx = margin
          for (const c of cols) {
            if (hx > margin) doc.moveTo(hx, hy).lineTo(hx, hy + 22).lineWidth(0.4).strokeColor('#334155').stroke()
            doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.1)
              .text(c.label, hx + 4, hy + 7.5, { width: c.w - 8, align: c.align, lineBreak: false })
            hx += c.w
          }
          return hy + 22
        }

        y = drawPlanTableHeader(y)

        if (!items.length) {
          doc.rect(margin, y, usableW, 36).fillAndStroke('#FFFFFF', PALETTE.border)
          doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(8.5)
            .text('No hay evaluaciones registradas para este momento académico.', margin, y + 13, { width: usableW, align: 'center' })
          y += 36
        } else {
          items.forEach((it, idx) => {
            const evalNum = it.eval_number || idx + 1
            const isTraits = /rasgos\s+personales/i.test(String(it.topic_competency || it.activity_name || ''))
            const matchedInst = linkedInstruments[idx] || linkedInstruments.find(li => li.evaluation_date && it.evaluation_date && String(li.evaluation_date).slice(0, 10) === String(it.evaluation_date).slice(0, 10))
            const instrLabel = it.instrument_file_name
              ? it.instrument_file_name.replace(/\.[^.]+$/, '').slice(0, 22)
              : isTraits
                ? 'Escala de Rasgos'
                : matchedInst
                  ? (INST_LABELS[matchedInst.instrument_type] || 'Instrumento MPPE')
                  : (isQualitative ? 'Lista / Escala C-P-I' : 'Escala de Estimación')

            const pondLabel = isQualitative
              ? 'Cualitativa\n(C · P · I)'
              : `${Number(it.weight_percent || 0)}%\n(${Number(it.max_points || 0)} Pts)`

            const vals = [
              `Eval. ${evalNum}`,
              it.topic_competency || it.short_label || '—',
              it.activity_name || '—',
              pondLabel,
              fmtDateVE(it.evaluation_date),
              instrLabel
            ]

            // Dynamic height calculation so nothing clips!
            doc.font('Helvetica').fontSize(7.6)
            let rowH = 32
            vals.forEach((txt, ci) => {
              const h = doc.heightOfString(String(txt), { width: cols[ci].w - 10, lineGap: 1.5 }) + 12
              if (h > rowH) rowH = h
            })
            rowH = Math.min(82, rowH)

            if (y + rowH > bottomSafeY) {
              doc.addPage()
              y = renderHeader()
              y = drawPlanTableHeader(y)
            }

            const bg = isTraits ? PALETTE.accentSoft : (idx % 2 === 1 ? PALETTE.zebraBg : '#FFFFFF')
            doc.rect(margin, y, usableW, rowH).fillAndStroke(bg, PALETTE.border)
            let cx = margin
            cols.forEach((c, ci) => {
              if (ci > 0) doc.moveTo(cx, y).lineTo(cx, y + rowH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
              const isBold = ci === 0 || ci === 3
              const textH = doc.font(isBold ? 'Helvetica-Bold' : 'Helvetica').fontSize(7.5)
                .heightOfString(String(vals[ci]), { width: c.w - 10, lineGap: 1.5 })
              const ty = y + Math.max(5, (rowH - textH) / 2)
              doc.fillColor(PALETTE.ink).font(isBold ? 'Helvetica-Bold' : 'Helvetica').fontSize(7.5)
                .text(String(vals[ci]), cx + 5, ty, { width: c.w - 10, align: c.align, lineGap: 1.5 })
              cx += c.w
            })
            y += rowH
          })
        }

        // KPI Summary Strip (3 cards)
        y += 10
        const evalPts = Number((summary.evaluated_points ?? items.reduce((a, b) => a + Number(b.max_points || 0), 0)).toFixed(2))
        const evalPct = Number((summary.evaluated_percent ?? items.reduce((a, b) => a + Number(b.weight_percent || 0), 0)).toFixed(2))
        const remPts = Math.max(0, Number((20 - evalPts).toFixed(2)))
        const remPct = Math.max(0, Number((100 - evalPct).toFixed(2)))

        if (y + 38 > bottomSafeY) {
          doc.addPage()
          y = renderHeader()
        }
        const kpiW = (usableW - 12) / 3
        const kpis = isQualitative
          ? [
            { l: 'EVALUACIONES PROGRAMADAS', v: `${items.length} Actividades`, accent: PALETTE.accent },
            { l: 'SISTEMA DE EVALUACIÓN', v: 'Continua y Formativa', accent: PALETTE.ink },
            { l: 'ESCALA DE LOGRO MPPE', v: 'C · P · I  (A – E)', accent: '#047857' }
          ]
          : [
            { l: 'PLANIFICADO / EVALUADO', v: `${evalPts} Pts (${evalPct}%)`, accent: PALETTE.accent },
            { l: 'TOTAL DEL MOMENTO', v: '20 Pts (100%)', accent: PALETTE.ink },
            { l: 'POR PLANIFICAR', v: `${remPts} Pts (${remPct}%)`, accent: remPts === 0 ? '#047857' : '#B45309' }
          ]
        kpis.forEach((k, ki) => {
          const kx = margin + ki * (kpiW + 6)
          doc.roundedRect(kx, y, kpiW, 34, 4).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
          doc.fillColor(PALETTE.subtle).font('Helvetica-Bold').fontSize(6.2).text(k.l, kx + 8, y + 6, { width: kpiW - 16, align: 'center', lineBreak: false })
          doc.fillColor(k.accent).font('Helvetica-Bold').fontSize(9.5).text(k.v, kx + 8, y + 16, { width: kpiW - 16, align: 'center', lineBreak: false })
        })
        y += 46

        // Reference Block: Rasgos Personales (Media General) or Escala Cualitativa (Inicial/Primaria)
        const refBoxH = isQualitative ? 64 : 84
        if (y + refBoxH <= bottomSafeY - 8) {
          doc.rect(margin, y, usableW, 18).fill(PALETTE.headerBg)
          doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.4)
            .text(
              isQualitative
                ? 'CRITERIOS DE EVALUACIÓN CUALITATIVA MPPE (EDUCACIÓN INICIAL Y PRIMARIA)'
                : 'LINEAMIENTOS DE EVALUACIÓN Y RASGOS PERSONALES — SER Y CONVIVIR (MPPE)',
              margin + 8, y + 5.5, { width: usableW - 16, lineBreak: false }
            )
          y += 18
          const bodyH = refBoxH - 18
          doc.rect(margin, y, usableW, bodyH).fillAndStroke('#FFFFFF', PALETTE.border)
          if (isQualitative) {
            doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(7.4)
              .text(
                '• C (Consolidado): El estudiante domina con autonomía los indicadores y competencias esperadas del proyecto.\n' +
                '• P (En Proceso): Avanza satisfactoriamente hacia el logro de los indicadores con mediación docente.\n' +
                '• I (Iniciado): Requiere acompañamiento pedagógico continuo para afianzar las competencias básicas.',
                margin + 8, y + 7, { width: usableW - 16, lineGap: 2.2 }
              )
          } else {
            doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(7.3)
              .text(
                '• Responsabilidad y Puntualidad (0,50 pts): Asistencia regular, entrega oportuna y porte correcto del uniforme escolar.\n' +
                '• Hábitos de Trabajo y Pulcritud (0,50 pts): Orden, cuidado de los equipos/materiales y seguimiento de normas de aula.\n' +
                '• Convivencia, Cortesía y Respeto (0,50 pts): Trato respetuoso hacia docentes y compañeros, trabajo colaborativo.\n' +
                '• Participación e Iniciativa (0,50 pts): Interés activo en clase, formulación de preguntas pertinentes y autonomía.',
                margin + 8, y + 7, { width: usableW - 16, lineGap: 2.2 }
              )
          }
          y += bodyH + 10
        }

        if (customNotes && y + 36 <= bottomSafeY) {
          doc.roundedRect(margin, y, usableW, 34, 3).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
          doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.4).text('OBSERVACIONES PEDAGÓGICAS:', margin + 8, y + 5, { lineBreak: false })
          doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(7.4).text(customNotes, margin + 8, y + 15, { width: usableW - 16 })
        }

        drawFooterSignatures(doc, {
          leftName: cs?.teacher_name || '',
          leftLabel: 'Firma del Docente',
          rightName: inst.coordinator,
          rightLabel: 'Coordinación Pedagógica / Control de Estudios'
        })

        // Safe Page Numbering on all buffered pages (ZERO ghost pages!)
        const range = doc.bufferedPageRange()
        for (let i = range.start; i < range.start + range.count; i++) {
          doc.switchToPage(i)
          const prevB = doc.page.margins.bottom
          doc.page.margins.bottom = 0
          doc.fillColor(PALETTE.subtle).font('Helvetica').fontSize(6.5)
            .text(
              `Página ${i + 1} de ${range.count}  ·  Verificación QR: ${vCode}  ·  ${inst.name} (DEA ${inst.dea})`,
              margin, doc.page.height - 16, { width: usableW, align: 'center', lineBreak: false }
            )
          doc.page.margins.bottom = prevB
        }

        return doc
      })
    } catch (err) {
      console.error('[PDF /evaluation-plan] Error:', err)
      if (!res.headersSent) {
        const httpCode = (typeof err.code === 'number' && err.code >= 400 && err.code < 600) ? err.code : 500
        return res.status(httpCode).json({ error: err.message || 'Error generando plan de evaluación PDF' })
      }
    }
  })

  // 4. NATIVE VECTOR PROPUESTA COMERCIAL & ANÁLISIS DE COSTOS SAAS PDF (+ QR)
  app.get('/reports-pdf/commercial-proposal', async (req, res) => {
    try {
      const user = await authenticateExpressRequest(app, req)
      if (!user) return res.status(401).json({ error: 'Sesión requerida.' })
      if (user.role !== 'admin') {
        return res.status(403).json({ error: 'Solo Dirección / Superusuario puede descargar la Propuesta Comercial SaaS.' })
      }

      const db = app.get('knexClient')
      const inst = await getInstitutionMeta(db)
      const vCode = makeVerificationCode('SL-SAAS')
      const qrBuffer = await generateQrPng(`${DEFAULT_VERIFY_ORIGIN}/verificar-boleta/${vCode}`)
      await recordDocumentVerification(db, {
        code: vCode,
        docType: 'Propuesta Comercial SaaS',
        title: 'PROPUESTA COMERCIAL Y MODELO SAAS DE INFRAESTRUCTURA',
        recipientName: inst.name,
        details: 'Edición Ejecutiva 2026 · Análisis VPS vs AWS Amplify Gen 3',
        user
      })

      return await sendPdfDocument(res, 'Propuesta_Comercial_SaaS_Colegio_Santa_Luisa_2026.pdf', () => {
        const doc = new PDFDocument({
          size: 'A4',
          layout: 'portrait',
          margins: { top: 28, bottom: 28, left: 32, right: 32 },
          info: { Title: 'Propuesta Comercial y Plan de Negocios SaaS — EduCore Santa Luisa' }
        })

        const margin = doc.page.margins.left
        const usableW = doc.page.width - margin * 2

        let y = drawInstitutionalHeader(doc, {
          title: 'PROPUESTA COMERCIAL Y MODELO SAAS DE INFRAESTRUCTURA',
          subtitle: 'Plataforma Integral de Gestión Escolar (MPPE · Dual 1–20 / C-P-I · 2FA Telegram · Reportes Vectoriales)',
          rightTop: 'Edición Ejecutiva 2026',
          rightBottom: `Emitido: ${fmtNowVE()}`,
          qrBuffer,
          verificationCode: vCode,
          includeMppeLogo: true,
          inst
        })

        const sectionTitle = (num, text) => {
          y += 6
          doc.rect(margin, y, usableW, 19).fill(PALETTE.headerBg)
          doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(9)
            .text(`${num}. ${text}`, margin + 8, y + 5)
          y += 24
        }

        const paragraph = (text) => {
          doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(8.4)
            .text(text, margin, y, { width: usableW, align: 'justify', lineGap: 2 })
          y = doc.y + 5
        }

        sectionTitle('1', 'RESUMEN EJECUTIVO Y PROPUESTA DE VALOR')
        paragraph(
          'La Plataforma de Gestión Escolar desarrollada para la U.E. Colegio "Santa Luisa" (Código DEA S0098D0101) transforma la operación académica, administrativa y financiera en un ecosistema digital auditable, multi-rol y normativamente alineado con el MPPE de Venezuela. Combina control estricto RBAC, autenticación de doble factor sin costo vía Telegram Bot (@SantaLuisaAuthBot), evaluación dual (vigesimal 1–20 en Media General y cualitativa C/P/I -> A–E en Inicial y Primaria), detección inteligente de colisiones horarias y emisión de reportes PDF vectoriales con código QR verificable.'
        )

        sectionTitle('2', 'MÓDULOS CLAVE IMPLEMENTADOS (PRODUCCIÓN v2.0)')
        const bullets = [
          'Identidad y Seguridad Bancaria: Correo institucional obligatorio, cambio forzado de clave, 2FA nativo vía Telegram ($0/SMS) y trazabilidad forense de auditoría.',
          'Panel Docente Aislado (Zero-Leak RBAC): Plan de Evaluación por Momentos, Sábana Lineal C1–C10, Boletas de Especialistas, Distinciones, Incidencias, Video-Exámenes y Mensajería Directa.',
          'Control de Horarios y Colisiones: 3 vistas (Media 24h, Primaria 10h, Grado Profesor Guía 3er Año 40h), borrador imprimible a lápiz y validador automático de colisiones con rotación paralela G1/G2.',
          'Reportería PDF Vectorial Universal: Membrete oficial con Escudo del Colegio, Logo MPPE, QR de verificación y edición previa en tiempo real.'
        ]
        for (const b of bullets) {
          doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(8.2)
            .text(`•  ${b}`, margin + 6, y, { width: usableW - 10, lineGap: 1.8 })
          y = doc.y + 3
        }

        sectionTitle('3', 'MATRIZ DE PLANES SAAS (MODELO COMERCIAL MULTI-COLEGIO)')
        const plans = [
          ['Plan / Nivel', 'Matrícula', 'Infraestructura', 'Mensualidad USD', 'Setup Inicial'],
          ['Esencial (Colegio Pequeño)', 'Hasta 250 est.', 'VPS Compartido + Caddy SSL', '$99 / mes', '$350'],
          ['Institucional (Santa Luisa)', '251 – 800 est.', 'VPS Dedicado 4vCPU / Amplify', '$199 / mes', '$650'],
          ['Consorcio / Red Educativa', '801 – 2.500+ est.', 'Multi-Tenant HA + Backups S3', '$390 / mes', '$1.200']
        ]
        const pCols = [155, 90, 148, 82, 73]
        plans.forEach((row, ri) => {
          const rh = 19
          doc.rect(margin, y, usableW, rh).fillAndStroke(ri === 0 ? PALETTE.subHeaderBg : (ri % 2 === 0 ? PALETTE.zebraBg : '#FFFFFF'), PALETTE.border)
          let cx = margin
          row.forEach((cell, ci) => {
            doc.fillColor(PALETTE.ink).font(ri === 0 || ci === 0 ? 'Helvetica-Bold' : 'Helvetica').fontSize(7.6)
              .text(cell, cx + 5, y + 6, { width: pCols[ci] - 10, align: ci >= 3 ? 'right' : 'left' })
            cx += pCols[ci]
          })
          y += rh
        })

        y += 6
        sectionTitle('4', 'COMPARATIVA DE COSTOS DE INFRAESTRUCTURA (VPS vs AWS AMPLIFY GEN 3)')
        const infra = [
          ['Componente', 'Escenario A: VPS (Hetzner/DO)', 'Escenario B: AWS Amplify Gen 3', 'Observación Operativa'],
          ['Cómputo Full-Stack', '$12 – $24 / mes (4 vCPU, 8 GB)', '$0 (Preview/Basic) – $45 / mes', 'Nuxt SSR + Feathers API'],
          ['PostgreSQL 16 + Redis', 'Incluido en Docker del VPS', 'Managed Postgres (Basic $0)', 'Backups automáticos diarios'],
          ['TLS / Subdominios', '$0 (Caddy Let\'s Encrypt auto)', '$0 (AWS Certificate Manager)', 'colegio.midominio.com'],
          ['2FA Mensajería OTP', '$0 (Telegram Bot API)', '$0 (Telegram Bot API)', 'Ahorra $60–$180/mes en SMS'],
          ['TOTAL ESTIMADO / MES', '$14 – $28 / mes (Margen >85%)', '$0 – $55 / mes (Auto-escala)', 'Alta rentabilidad SaaS']
        ]
        const iCols = [118, 148, 148, 134]
        infra.forEach((row, ri) => {
          const rh = 19
          const isTotal = ri === infra.length - 1
          doc.rect(margin, y, usableW, rh).fillAndStroke(ri === 0 ? PALETTE.subHeaderBg : (isTotal ? PALETTE.accentSoft : '#FFFFFF'), PALETTE.border)
          let cx = margin
          row.forEach((cell, ci) => {
            doc.fillColor(PALETTE.ink).font(ri === 0 || isTotal || ci === 0 ? 'Helvetica-Bold' : 'Helvetica').fontSize(7.3)
              .text(cell, cx + 4, y + 6, { width: iCols[ci] - 8 })
            cx += iCols[ci]
          })
          y += rh
        })

        drawFooterSignatures(doc, {
          leftName: inst.coordinator,
          leftLabel: 'Coordinación Técnica / Control de Estudios',
          rightName: inst.principal,
          rightLabel: 'Dirección General',
          footerNote: `Verificación QR: ${vCode}  ·  Documento vectorial generado nativamente por EduCore PDFKit Engine`
        })

        return doc
      })
    } catch (err) {
      console.error('[PDF /commercial-proposal] Error:', err)
      if (!res.headersSent) {
        return res.status(err.code || 500).json({ error: err.message || 'Error generando propuesta comercial PDF' })
      }
    }
  })

  // 5. UNIVERSAL EDITABLE TABULAR REPORT PDF (Supports ALL 10+ modules from /reports with multi-page auto-pagination + QR!)
  app.post('/reports-pdf/custom-report', async (req, res) => {
    try {
      const user = await authenticateExpressRequest(app, req)
      if (!user) return res.status(401).json({ error: 'Sesión requerida para generar el reporte PDF.' })

      const body = req.body || {}
      const moduleKey = String(body.module_key || 'general').toLowerCase()
      // Enforce strict zero-leak on finance/HR modules
      if (user.role === 'teacher' && ['finance', 'payments', 'teachers', 'staff', 'users'].includes(moduleKey)) {
        return res.status(403).json({ error: 'No autorizado para exportar reportes financieros o de nómina.' })
      }
      if (['control_estudio', 'coordinator'].includes(user.role) && ['finance', 'payments', 'staff', 'users'].includes(moduleKey)) {
        return res.status(403).json({ error: 'Los reportes financieros, de nómina y seguridad son exclusivos de la Dirección / Administración.' })
      }

      const db = app.get('knexClient')
      const inst = await getInstitutionMeta(db)

      const title = String(body.title || 'REPORTE OFICIAL INSTITUCIONAL').trim()
      const subtitle = String(body.subtitle || `Año Escolar ${body.academic_year || '2026-2027'}`).trim()
      const orientation = body.orientation === 'landscape' ? 'landscape' : 'portrait'
      const columns = Array.isArray(body.columns) ? body.columns : []
      const rows = Array.isArray(body.rows) ? body.rows : []
      const metadata = Array.isArray(body.metadata) ? body.metadata : []
      const observations = String(body.observations || '').trim()
      const aiSummary = String(body.ai_summary || '').trim()
      const includeQr = body.include_qr !== false
      const includeMppeLogo = body.include_mppe_logo !== false
      const leftSignerName = String(body.coordinator_signer || inst.coordinator).trim()
      const rightSignerName = String(body.principal_signer || inst.principal).trim()
      const reportCode = String(body.report_code || makeVerificationCode('SL-REP')).trim()
      const verifyOrigin = String(body.verify_origin || DEFAULT_VERIFY_ORIGIN).replace(/\/+$/, '')

      const qrBuffer = includeQr ? await generateQrPng(`${verifyOrigin}/verificar-boleta/${reportCode}`) : null
      if (includeQr) {
        await recordDocumentVerification(db, {
          code: reportCode,
          docType: `Reporte Institucional (${moduleKey})`,
          title,
          recipientName: inst.name,
          details: `${subtitle} · ${rows.length} registros`,
          academicYear: body.academic_year || '2026-2027',
          user
        })
      }

      return await sendPdfDocument(res, `${reportCode}.pdf`, () => {
        const doc = new PDFDocument({
          size: 'A4',
          layout: orientation,
          margins: { top: 26, bottom: 28, left: 26, right: 26 },
          bufferPages: true,
          info: { Title: title, Author: inst.name, Creator: 'EduCore Vector PDF Engine' }
        })

        const margin = doc.page.margins.left
        const usableW = doc.page.width - margin * 2
        const bottomLimit = doc.page.height - doc.page.margins.bottom - 52

        const renderHeader = () => drawInstitutionalHeader(doc, {
          title: title.toUpperCase(),
          subtitle,
          rightTop: `Código: ${reportCode}`,
          rightBottom: `Emitido: ${fmtNowVE()}`,
          qrBuffer,
          verificationCode: reportCode,
          includeMppeLogo,
          inst
        })

        let y = renderHeader()

        // Metadata summary bar
        if (metadata.length > 0) {
          const boxH = 26
          doc.roundedRect(margin, y, usableW, boxH, 3).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
          const itemW = usableW / metadata.length
          metadata.forEach((m, idx) => {
            const mx = margin + idx * itemW
            if (idx > 0) doc.moveTo(mx, y + 4).lineTo(mx, y + boxH - 4).lineWidth(0.5).strokeColor(PALETTE.border).stroke()
            doc.fillColor(PALETTE.subtle).font('Helvetica').fontSize(6.5)
              .text(String(m.label || '').toUpperCase(), mx + 6, y + 4, { width: itemW - 12, lineBreak: false, ellipsis: true })
            doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(8)
              .text(String(m.value ?? '—'), mx + 6, y + 13, { width: itemW - 12, lineBreak: false, ellipsis: true })
          })
          y += boxH + 8
        }

        // Optional AI / Executive Summary or Custom Observations
        if (aiSummary || observations) {
          const noteText = [aiSummary, observations].filter(Boolean).join('\n')
          doc.font('Helvetica').fontSize(7.8)
          const textH = doc.heightOfString(noteText, { width: usableW - 16, lineGap: 1.5 })
          const boxH = Math.min(90, textH + 20)
          doc.roundedRect(margin, y, usableW, boxH, 3).fillAndStroke(PALETTE.accentSoft, PALETTE.border)
          doc.fillColor(PALETTE.accent).font('Helvetica-Bold').fontSize(7.5)
            .text('OBSERVACIONES / SÍNTESIS EJECUTIVA:', margin + 8, y + 5)
          doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(7.8)
            .text(noteText, margin + 8, y + 15, { width: usableW - 16, height: boxH - 18, lineGap: 1.5, ellipsis: true })
          y += boxH + 8
        }

        // Dynamic column widths
        const colCount = Math.max(1, columns.length)
        const weights = columns.map(c => {
          const k = String(c.key || '').toLowerCase()
          if (k.includes('name') || k.includes('student') || k.includes('topic') || k.includes('description') || k.includes('remark') || k.includes('email')) return 1.8
          if (k.includes('code') || k.includes('id') || k.includes('age') || k.includes('percent') || k === 'num') return 0.75
          return 1.1
        })
        const totalW = weights.reduce((a, b) => a + b, 0) || 1
        const colWidths = weights.map(w => (w / totalW) * usableW)

        const drawTableHeader = () => {
          const h = 20
          doc.rect(margin, y, usableW, h).fill(PALETTE.headerBg)
          let cx = margin
          columns.forEach((col, ci) => {
            if (ci > 0) doc.moveTo(cx, y).lineTo(cx, y + h).lineWidth(0.4).strokeColor('#334155').stroke()
            doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.2)
              .text(String(col.label || col.key || '').toUpperCase(), cx + 4, y + 6, { width: colWidths[ci] - 8, ellipsis: true, lineBreak: false })
            cx += colWidths[ci]
          })
          y += h
        }

        if (columns.length > 0) {
          drawTableHeader()

          if (rows.length === 0) {
            doc.rect(margin, y, usableW, 28).fillAndStroke('#FFFFFF', PALETTE.border)
            doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(8)
              .text('No existen registros que coincidan con los filtros aplicados.', margin, y + 10, { width: usableW, align: 'center' })
            y += 28
          } else {
            const rowH = 17
            rows.forEach((row, rIdx) => {
              if (y + rowH > bottomLimit) {
                doc.addPage()
                y = renderHeader()
                drawTableHeader()
              }
              const bg = rIdx % 2 === 1 ? PALETTE.zebraBg : '#FFFFFF'
              doc.rect(margin, y, usableW, rowH).fillAndStroke(bg, PALETTE.border)
              let cx = margin
              columns.forEach((col, ci) => {
                if (ci > 0) doc.moveTo(cx, y).lineTo(cx, y + rowH).lineWidth(0.35).strokeColor(PALETTE.border).stroke()
                const val = row[col.key] !== undefined && row[col.key] !== null && String(row[col.key]).trim() !== ''
                  ? String(row[col.key])
                  : '—'
                doc.fillColor(PALETTE.ink).font(col.isBold ? 'Helvetica-Bold' : 'Helvetica').fontSize(7.2)
                  .text(val, cx + 4, y + 5, { width: colWidths[ci] - 8, ellipsis: true, lineBreak: false })
                cx += colWidths[ci]
              })
              y += rowH
            })
          }
        }

        // Signatures on final page
        if (y > bottomLimit - 14) {
          doc.addPage()
          y = renderHeader()
        }
        drawFooterSignatures(doc, {
          leftName: leftSignerName,
          leftLabel: 'Control de Estudios y Evaluación',
          rightName: rightSignerName,
          rightLabel: 'Dirección General'
        })

        // Add page numbers & verification footer on EVERY page (ZERO ghost pages!)
        const range = doc.bufferedPageRange()
        for (let i = range.start; i < range.start + range.count; i++) {
          doc.switchToPage(i)
          const prevB = doc.page.margins.bottom
          doc.page.margins.bottom = 0
          doc.fillColor(PALETTE.subtle).font('Helvetica').fontSize(6.5)
            .text(
              `Página ${i + 1} de ${range.count}  ·  Código QR: ${reportCode}  ·  ${inst.name} (DEA ${inst.dea} · RIF ${inst.rif})`,
              margin,
              doc.page.height - 16,
              { width: usableW, align: 'center', lineBreak: false }
            )
          doc.page.margins.bottom = prevB
        }

        return doc
      })
    } catch (err) {
      console.error('[PDF /custom-report] Error:', err)
      if (!res.headersSent) {
        return res.status(err.code || 500).json({ error: err.message || 'Error generando el reporte PDF.' })
      }
    }
  })

  // 6. OFFICIAL BOLETA DE CALIFICACIONES PDF (3 Models: moderna | clasica | compacta + Scannable QR + Editable!)
  app.post('/reports-pdf/boleta', async (req, res) => {
    try {
      const user = await authenticateExpressRequest(app, req)
      if (!user) return res.status(401).json({ error: 'Sesión requerida para generar la boleta PDF.' })

      const body = req.body || {}
      const db = app.get('knexClient')
      const inst = await getInstitutionMeta(db)

      // STRICT SERVER-SIDE SOLVENCY GATE for parent / student boleta PDF downloads
      if (['parent', 'student'].includes(user.role)) {
        let targetStudentId = body.student_id ? Number(body.student_id) : null
        if (user.role === 'student') {
          const st = await db('school.students').where({ user_id: user.id, is_deleted: false }).first()
          targetStudentId = st?.id || null
        } else if (user.role === 'parent') {
          const parent = await db('school.parents').where({ user_id: user.id, is_deleted: false }).first()
          const links = parent ? await db('school.student_parents').where({ parent_id: parent.id }).select('student_id') : []
          const allowed = links.map(l => Number(l.student_id))
          if (!targetStudentId || !allowed.includes(targetStudentId)) {
            targetStudentId = allowed[0] || null
          }
        }
        if (targetStudentId) {
          const solv = await evaluateStudentSolvency(db, targetStudentId)
          if (!solv.is_solvent) {
            return res.status(403).json({
              error: solv.lock_message,
              solvency_blocked: true,
              solvency: solv
            })
          }
        }
      }

      const model = ['moderna', 'clasica', 'compacta'].includes(body.model) ? body.model : 'moderna'
      const studentName = String(body.student_name || 'Estudiante').trim()
      const studentId = String(body.student_code || body.national_id || '—').trim()
      const gradeLabel = String(body.grade_label || 'Educación Media General').trim()
      const period = String(body.period || '1er Momento').trim()
      const academicYear = String(body.academic_year || '2026-2027').trim()
      const educationLevel = String(body.education_level || 'media').toLowerCase()
      const finalAvg = body.final_average !== undefined && body.final_average !== null ? Number(body.final_average).toFixed(2) : '—'
      const finalLetter = String(body.final_letter || 'A').trim()
      const attendancePct = body.attendance_pct !== undefined && body.attendance_pct !== null ? `${body.attendance_pct}%` : '98%'
      const teacherObs = String(body.teacher_observations || 'Desempeño académico satisfactorio acorde a los objetivos del momento.').trim()
      const principalObs = String(body.principal_observations || '').trim()
      const subjects = Array.isArray(body.subjects) ? body.subjects : []
      const vCode = String(body.verification_code || makeVerificationCode('SL-BOL')).trim()
      const verifyOrigin = String(body.verify_origin || DEFAULT_VERIFY_ORIGIN).replace(/\/+$/, '')
      const includeQr = body.include_qr !== false
      const includeMppeLogo = body.include_mppe_logo !== false
      const leftSigner = String(body.coordinator_signer || inst.coordinator).trim()
      const rightSigner = String(body.principal_signer || inst.principal).trim()

      const qrBuffer = includeQr ? await generateQrPng(`${verifyOrigin}/verificar-boleta/${vCode}`) : null
      if (includeQr) {
        await recordDocumentVerification(db, {
          code: vCode,
          docType: `Boleta de Calificaciones (${period})`,
          title: String(body.title || `BOLETÍN INFORMATIVO DE CALIFICACIONES — ${period.toUpperCase()}`),
          recipientName: studentName,
          details: `${gradeLabel} · Promedio: ${finalAvg} pts (${finalLetter})`,
          academicYear,
          user
        })
      }
      const accent = model === 'clasica' ? '#0F172A' : model === 'compacta' ? '#334155' : PALETTE.accent

      const slug = studentName.replace(/[^a-zA-Z0-9_-]+/g, '_')
      return await sendPdfDocument(res, `Boleta_${slug}_${academicYear}.pdf`, () => {
        const doc = new PDFDocument({
          size: 'A4',
          layout: 'portrait',
          margins: { top: 28, bottom: 28, left: 28, right: 28 },
          info: { Title: `Boletín de Calificaciones — ${studentName}`, Author: inst.name }
        })

        const margin = doc.page.margins.left
        const usableW = doc.page.width - margin * 2

        // Optional outer institutional frame for Clásica model
        if (model === 'clasica') {
          doc.rect(16, 16, doc.page.width - 32, doc.page.height - 32).lineWidth(1.2).strokeColor(PALETTE.headerBg).stroke()
          doc.rect(19, 19, doc.page.width - 38, doc.page.height - 38).lineWidth(0.4).strokeColor(PALETTE.gold).stroke()
        }

        let y = drawInstitutionalHeader(doc, {
          title: String(body.title || `BOLETÍN INFORMATIVO DE CALIFICACIONES — ${period.toUpperCase()}`),
          subtitle: String(body.subtitle || `Año Escolar ${academicYear}  ·  Nivel: ${educationLevel === 'primaria' ? 'Educación Inicial / Primaria (C/P/I -> A–E)' : 'Educación Media General (Escala 1–20)'}`),
          rightTop: `Año Escolar ${academicYear}`,
          rightBottom: `Emitido: ${fmtNowVE()}`,
          qrBuffer,
          verificationCode: vCode,
          includeMppeLogo,
          inst,
          accentColor: accent
        })

        // Student Identification Card
        const cardH = model === 'compacta' ? 42 : 52
        doc.roundedRect(margin, y, usableW, cardH, 4).fillAndStroke(model === 'moderna' ? PALETTE.accentSoft : PALETTE.subHeaderBg, PALETTE.border)
        doc.fillColor(PALETTE.subtle).font('Helvetica-Bold').fontSize(6.5)
          .text('ESTUDIANTE:', margin + 10, y + 7)
          .text('CÉDULA / CÓDIGO:', margin + 275, y + 7)
          .text('GRADO / SECCIÓN:', margin + 405, y + 7)
        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(9.5)
          .text(studentName.toUpperCase(), margin + 10, y + 16, { width: 255, ellipsis: true, lineBreak: false })
        doc.fontSize(8.8)
          .text(studentId, margin + 275, y + 16, { width: 120 })
          .text(gradeLabel, margin + 405, y + 16, { width: usableW - 415 })

        if (cardH >= 50) {
          doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(7.5)
            .text(`Período Evaluado: ${period}   ·   Asistencia: ${attendancePct}   ·   Promedio General: ${finalAvg} pts   ·   Literal MPPE: ${finalLetter}`, margin + 10, y + 34, { width: usableW - 20 })
        }
        y += cardH + 10

        const isQualitative = educationLevel === 'primaria' || educationLevel === 'preescolar'
        // Subjects Grades Table
        const cols = [
          { label: '#', w: 22, align: 'center' },
          { label: isQualitative ? 'ÁREA DE APRENDIZAJE / ESPECIALISTA' : 'ÁREA DE FORMACIÓN / ASIGNATURA', w: 206, align: 'left' },
          { label: isQualitative ? 'NIVEL (C / P / I)' : 'NOTA (1–20)', w: 78, align: 'center' },
          { label: 'LITERAL', w: 50, align: 'center' },
          { label: 'APRECIACIÓN / OBSERVACIÓN PEDAGÓGICA', w: usableW - 356, align: 'left' }
        ]

        doc.rect(margin, y, usableW, 21).fill(accent)
        let cx = margin
        for (const c of cols) {
          doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.4)
            .text(c.label, cx + 4, y + 7, { width: c.w - 8, align: c.align })
          cx += c.w
        }
        y += 21

        const rowH = model === 'compacta' ? 18 : 22
        const list = subjects.length ? subjects : [
          { subject_name: 'Sin asignaturas registradas en esta boleta', score: '—', letter: '—', observations: '' }
        ]

        list.forEach((s, idx) => {
          const bg = idx % 2 === 1 ? PALETTE.zebraBg : '#FFFFFF'
          doc.rect(margin, y, usableW, rowH).fillAndStroke(bg, PALETTE.border)
          const vals = [
            String(idx + 1),
            String(s.subject_name || s.name || 'Asignatura'),
            s.score !== undefined && s.score !== null ? String(s.score) : '—',
            String(s.letter || s.mppe_literal || '—'),
            String(s.observations || s.observation || 'Aprobado')
          ]
          let x = margin
          cols.forEach((c, ci) => {
            if (ci > 0) doc.moveTo(x, y).lineTo(x, y + rowH).lineWidth(0.35).strokeColor(PALETTE.border).stroke()
            const bold = ci === 1 || ci === 2 || ci === 3
            doc.fillColor(PALETTE.ink).font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(model === 'compacta' ? 7.5 : 8)
              .text(vals[ci], x + 4, y + (rowH - 8) / 2, { width: c.w - 8, align: c.align, ellipsis: true, lineBreak: false })
            x += c.w
          })
          y += rowH
        })

        // Summary KPI strip
        y += 10
        doc.roundedRect(margin, y, usableW, 34, 4).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
        const kpiW = usableW / 4
        const kpis = [
          [isQualitative ? 'DESEMPEÑO GLOBAL' : 'PROMEDIO GENERAL', isQualitative ? (finalLetter === 'A' ? 'CONSOLIDADO' : finalLetter === 'B' ? 'EN PROCESO' : 'INICIADO') : `${finalAvg} / 20`],
          ['LITERAL MPPE', finalLetter],
          ['ASISTENCIA', attendancePct],
          ['ESTADO DE SOLVENCIA', 'SOLVENTE · EMITIDA']
        ]
        kpis.forEach(([lbl, val], i) => {
          const kx = margin + i * kpiW
          if (i > 0) doc.moveTo(kx, y + 6).lineTo(kx, y + 28).lineWidth(0.5).strokeColor(PALETTE.border).stroke()
          doc.fillColor(PALETTE.subtle).font('Helvetica-Bold').fontSize(6.4)
            .text(lbl, kx + 4, y + 6, { width: kpiW - 8, align: 'center' })
          doc.fillColor(accent).font('Helvetica-Bold').fontSize(9.5)
            .text(val, kx + 4, y + 17, { width: kpiW - 8, align: 'center' })
        })
        y += 44

        // Qualitative / Teacher Observations box
        doc.roundedRect(margin, y, usableW, 74, 4).fillAndStroke('#FFFFFF', PALETTE.border)
        doc.fillColor(accent).font('Helvetica-Bold').fontSize(8)
          .text('APRECIACIÓN CUALITATIVA Y OBSERVACIONES DEL DOCENTE / PROFESOR GUÍA:', margin + 10, y + 8)
        doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(8.4)
          .text(teacherObs, margin + 10, y + 22, { width: usableW - 20, height: 46, lineGap: 2 })
        y += 82

        if (principalObs) {
          doc.roundedRect(margin, y, usableW, 44, 4).fillAndStroke(PALETTE.zebraBg, PALETTE.border)
          doc.fillColor(PALETTE.muted).font('Helvetica-Bold').fontSize(7.5)
            .text('OBSERVACIONES DE DIRECCIÓN / CONTROL DE ESTUDIOS:', margin + 10, y + 7)
          doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(8)
            .text(principalObs, margin + 10, y + 18, { width: usableW - 20, height: 22 })
          y += 52
        }

        // MPPE Scale Reference Legend
        doc.roundedRect(margin, y, usableW, 24, 3).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
        doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(6.7)
          .text(
            'ESCALA OFICIAL MPPE:  A (19–20 · Superó expectativas)  |  B (16–18 · Alcanzó todas las competencias)  |  C (13–15 · Alcanzó la mayoría)  |  D (10–12 · Alcanzó algunas)  |  E (01–09 · No logró las mínimas)',
            margin + 8, y + 8, { width: usableW - 16, align: 'center' }
          )

        drawFooterSignatures(doc, {
          leftName: leftSigner,
          leftLabel: 'Control de Estudios / Profesor Guía',
          rightName: rightSigner,
          rightLabel: 'Dirección General',
          footerNote: `Verifique la autenticidad escaneando el código QR o en ${verifyOrigin}/verificar-boleta/${vCode}`
        })

        return doc
      })
    } catch (err) {
      console.error('[PDF /boleta] Error:', err)
      if (!res.headersSent) {
        return res.status(err.code || 500).json({ error: err.message || 'Error generando la boleta PDF.' })
      }
    }
  })

  // 7. OFFICIAL CERTIFICATE / DIPLOMA DE HONOR VECTOR PDF (Landscape + Ornamental Borders + Logos + QR)
  app.post('/reports-pdf/certificate', async (req, res) => {
    try {
      const user = await authenticateExpressRequest(app, req)
      if (!user) return res.status(401).json({ error: 'Sesión requerida para generar el diploma PDF.' })

      const body = req.body || {}
      const db = app.get('knexClient')
      const inst = await getInstitutionMeta(db)

      // STRICT SERVER-SIDE SOLVENCY GATE for parent / student boleta PDF downloads
      if (['parent', 'student'].includes(user.role)) {
        let targetStudentId = body.student_id ? Number(body.student_id) : null
        if (user.role === 'student') {
          const st = await db('school.students').where({ user_id: user.id, is_deleted: false }).first()
          targetStudentId = st?.id || null
        } else if (user.role === 'parent') {
          const parent = await db('school.parents').where({ user_id: user.id, is_deleted: false }).first()
          const links = parent ? await db('school.student_parents').where({ parent_id: parent.id }).select('student_id') : []
          const allowed = links.map(l => Number(l.student_id))
          if (!targetStudentId || !allowed.includes(targetStudentId)) {
            targetStudentId = allowed[0] || null
          }
        }
        if (targetStudentId) {
          const solv = await evaluateStudentSolvency(db, targetStudentId)
          if (!solv.is_solvent) {
            return res.status(403).json({
              error: solv.lock_message,
              solvency_blocked: true,
              solvency: solv
            })
          }
        }
      }

      const template = ['classic', 'modern_gold', 'academic'].includes(body.template) ? body.template : 'classic'
      const recipient = String(body.student_name || body.recipient_name || 'Estudiante Distinguido').trim()
      const title = String(body.title || 'DIPLOMA DE HONOR AL MÉRITO ACADÉMICO').trim()
      const subtitle = String(body.subtitle || 'Otorga el presente reconocimiento a:').trim()
      const merit = String(body.reason || body.merit || 'Por haber demostrado sobresaliente dedicación, excelencia académica y valores vicencianos durante el año escolar.').trim()
      const gradeLabel = String(body.grade_label || '').trim()
      const academicYear = String(body.academic_year || '2026-2027').trim()
      const issueDate = String(body.issue_date || `Caracas, ${fmtNowVE().split(' ')[0]}`).trim()
      const leftSigner = String(body.coordinator_signer || inst.coordinator).trim()
      const rightSigner = String(body.principal_signer || inst.principal).trim()
      const vCode = String(body.verification_code || makeVerificationCode('SL-DIP')).trim()
      const verifyOrigin = String(body.verify_origin || DEFAULT_VERIFY_ORIGIN).replace(/\/+$/, '')
      const includeQr = body.include_qr !== false
      const includeMppeLogo = body.include_mppe_logo !== false

      const qrBuffer = includeQr ? await generateQrPng(`${verifyOrigin}/verificar-boleta/${vCode}`) : null
      if (includeQr) {
        await recordDocumentVerification(db, {
          code: vCode,
          docType: 'Diploma / Certificado de Honor',
          title,
          recipientName: recipient,
          details: `${gradeLabel || inst.name} · Año Escolar ${academicYear}`,
          academicYear,
          user
        })
      }
      const primaryColor = template === 'modern_gold' ? '#92400E' : template === 'academic' ? '#0F172A' : PALETTE.accent
      const borderGold = '#B45309'

      const slug = recipient.replace(/[^a-zA-Z0-9_-]+/g, '_')
      return await sendPdfDocument(res, `Diploma_${slug}_${academicYear}.pdf`, () => {
        const doc = new PDFDocument({
          size: 'A4',
          layout: 'landscape',
          margins: { top: 36, bottom: 36, left: 44, right: 44 },
          info: { Title: `${title} — ${recipient}`, Author: inst.name }
        })

        const W = doc.page.width
        const H = doc.page.height

        // Ornamental institutional frames
        doc.rect(18, 18, W - 36, H - 36).lineWidth(3).strokeColor(primaryColor).stroke()
        doc.rect(25, 25, W - 50, H - 50).lineWidth(1).strokeColor(borderGold).stroke()
        doc.rect(29, 29, W - 58, H - 58).lineWidth(0.4).strokeColor(PALETTE.border).stroke()

        // Top emblems: Left Colegio, Center Republic/MPPE, Right MPPE logo
        if (fs.existsSync(LOGO_COLEGIO)) {
          try { doc.image(LOGO_COLEGIO, 48, 44, { fit: [64, 64] }) } catch (_) {}
        }
        if (includeMppeLogo && fs.existsSync(LOGO_MPPE)) {
          try { doc.image(LOGO_MPPE, W - 122, 48, { fit: [72, 56] }) } catch (_) {}
        }

        doc.fillColor(PALETTE.muted).font('Helvetica-Bold').fontSize(8.5)
          .text('REPÚBLICA BOLIVARIANA DE VENEZUELA  ·  MINISTERIO DEL PODER POPULAR PARA LA EDUCACIÓN', 120, 48, { width: W - 240, align: 'center' })
        doc.fillColor(primaryColor).font('Helvetica-Bold').fontSize(17)
          .text(String(inst.name || 'U.E. COLEGIO "SANTA LUISA"').toUpperCase(), 120, 64, { width: W - 240, align: 'center' })
        doc.fillColor(PALETTE.subtle).font('Helvetica').fontSize(8.5)
          .text(`CÓDIGO DEA: ${inst.dea}  ·  RIF: ${inst.rif}  ·  AÑO ESCOLAR ${academicYear}`, 120, 86, { width: W - 240, align: 'center' })

        // Gold divider
        doc.moveTo(180, 114).lineTo(W - 180, 114).lineWidth(1.2).strokeColor(borderGold).stroke()

        // Certificate Title
        doc.fillColor(primaryColor).font('Helvetica-Bold').fontSize(24)
          .text(title.toUpperCase(), 60, 132, { width: W - 120, align: 'center' })

        doc.fillColor(PALETTE.muted).font('Helvetica-Oblique').fontSize(11.5)
          .text(subtitle, 60, 174, { width: W - 120, align: 'center' })

        // Recipient Name
        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(28)
          .text(recipient.toUpperCase(), 60, 202, { width: W - 120, align: 'center' })
        doc.moveTo(190, 240).lineTo(W - 190, 240).lineWidth(0.8).strokeColor(PALETTE.borderStrong).stroke()

        if (gradeLabel) {
          doc.fillColor(borderGold).font('Helvetica-Bold').fontSize(10.5)
            .text(gradeLabel.toUpperCase(), 60, 248, { width: W - 120, align: 'center' })
        }

        // Merit Body
        doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(12)
          .text(merit, 95, gradeLabel ? 274 : 262, { width: W - 190, align: 'center', lineGap: 4 })

        doc.fillColor(PALETTE.muted).font('Helvetica-Oblique').fontSize(10)
          .text(issueDate, 60, 365, { width: W - 120, align: 'center' })

        // Signatures + Center Scannable Verification QR Code
        const sigY = H - 102
        doc.moveTo(78, sigY).lineTo(278, sigY).lineWidth(0.9).strokeColor(PALETTE.ink).stroke()
        doc.moveTo(W - 278, sigY).lineTo(W - 78, sigY).lineWidth(0.9).strokeColor(PALETTE.ink).stroke()

        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(9)
          .text(leftSigner, 78, sigY + 6, { width: 200, align: 'center' })
          .text(rightSigner, W - 278, sigY + 6, { width: 200, align: 'center' })
        doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(7.8)
          .text('Coordinación de Control de Estudios', 78, sigY + 18, { width: 200, align: 'center' })
          .text('Dirección General', W - 278, sigY + 18, { width: 200, align: 'center' })

        if (qrBuffer) {
          const qSize = 62
          const qX = (W - qSize) / 2
          const qY = H - 122
          doc.roundedRect(qX - 4, qY - 4, qSize + 8, qSize + 18, 4).fillAndStroke('#FFFFFF', PALETTE.border)
          try { doc.image(qrBuffer, qX, qY, { fit: [qSize, qSize] }) } catch (_) {}
          doc.fillColor(PALETTE.muted).font('Helvetica-Bold').fontSize(6)
            .text(vCode, qX - 4, qY + qSize + 2, { width: qSize + 8, align: 'center' })
        }

        return doc
      })
    } catch (err) {
      console.error('[PDF /certificate] Error:', err)
      if (!res.headersSent) {
        return res.status(err.code || 500).json({ error: err.message || 'Error generando el diploma PDF.' })
      }
    }
  })

  // 8. OFFICIAL A4 PAYMENT RECEIPT PDF (+ QR) — Admin, Administrativo (staff), and owning Parent
  app.get('/reports-pdf/payment-receipt/:id', async (req, res) => {
    try {
      const user = await authenticateExpressRequest(app, req)
      if (!user) return res.status(401).json({ error: 'Sesión requerida.' })
      if (!['admin', 'staff', 'parent'].includes(user.role)) {
        return res.status(403).json({ error: 'No autorizado para descargar recibos de pago.' })
      }
      const db = app.get('knexClient')
      const payment = await db('school.payments').where({ id: req.params.id }).first()
      if (!payment || payment.is_deleted) {
        return res.status(404).json({ error: 'Pago no encontrado.' })
      }

      // Ownership check for parent
      if (user.role === 'parent') {
        const parent = await db('school.parents').where({ user_id: user.id, is_deleted: false }).first()
        const links = parent ? await db('school.student_parents').where({ parent_id: parent.id }).select('student_id') : []
        const ownedIds = links.map(l => Number(l.student_id))
        if (!payment.student_id || !ownedIds.includes(Number(payment.student_id))) {
          return res.status(403).json({ error: 'Solo puede descargar recibos de sus representados.' })
        }
      }

      const inst = await getInstitutionMeta(db)
      const student = payment.student_id
        ? await db('school.students as s')
            .leftJoin('school.classes as c', 'c.id', 's.current_class_id')
            .where('s.id', payment.student_id)
            .select('s.first_name', 's.last_name', 's.student_id as student_code', 's.national_id', 'c.name as class_name')
            .first()
        : null

      const vCode = makeVerificationCode('SL-REC')
      const qrBuffer = await generateQrPng(`${DEFAULT_VERIFY_ORIGIN}/verificar-boleta/${vCode}`)
      await recordDocumentVerification(db, {
        code: vCode,
        docType: 'Recibo Oficial de Pago',
        title: `RECIBO DE PAGO #${payment.id}`,
        recipientName: `${payment.payer_first_name || ''} ${payment.payer_last_name || ''}`.trim(),
        details: `Monto: $${Number(payment.amount || 0).toFixed(2)} ${payment.currency || 'USD'} · Ref: ${payment.reference_number} · Estado: ${payment.status}`,
        user
      })

      return await sendPdfDocument(res, `Recibo_Pago_${payment.id}.pdf`, () => {
        const doc = new PDFDocument({
          size: 'A4',
          layout: 'portrait',
          margins: { top: 28, bottom: 28, left: 28, right: 28 },
          info: { Title: `Recibo de Pago #${payment.id} — ${inst.name}` }
        })
        const margin = doc.page.margins.left
        const usableW = doc.page.width - margin * 2
        let y = drawInstitutionalHeader(doc, {
          title: `COMPROBANTE OFICIAL DE PAGO — ${payment.id}`,
          subtitle: `Administración y Tesorería Escolar  ·  Estado: ${String(payment.status || 'pendiente').toUpperCase()}`,
          rightTop: `Ref: ${payment.reference_number || '—'}`,
          rightBottom: `Emitido: ${fmtNowVE()}`,
          qrBuffer,
          verificationCode: vCode,
          includeMppeLogo: true,
          inst
        })

        const rows = [
          ['Pagador / Representante:', `${payment.payer_first_name || ''} ${payment.payer_last_name || ''}`.trim()],
          ['Cédula de Identidad:', payment.payer_id_card || '—'],
          ['Estudiante Beneficiario:', student ? `${student.last_name} ${student.first_name} (${student.student_code || '—'} · ${student.class_name || '—'})` : 'Pago general / Sin asignar'],
          ['Fecha del Pago:', fmtDateVE(payment.payment_date || payment.created_at)],
          ['Método / Banco:', `${String(payment.payment_type || 'transferencia').toUpperCase()}  ·  ${payment.bank_origin || '—'}`],
          ['Número de Referencia:', payment.reference_number || '—'],
          ['Monto Pagado:', `$${Number(payment.amount || 0).toFixed(2)} ${payment.currency || 'USD'}${payment.amount_bs ? `  (Bs. ${Number(payment.amount_bs).toLocaleString('es-VE', { minimumFractionDigits: 2 })})` : ''}`],
          ['Estado de Conciliación:', String(payment.status || 'pendiente').toUpperCase()],
          ['Observaciones:', payment.notes || 'Sin observaciones adicionales.']
        ]

        rows.forEach(([lbl, val], idx) => {
          const rh = 24
          const bg = idx % 2 === 1 ? PALETTE.zebraBg : '#FFFFFF'
          doc.rect(margin, y, 165, rh).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
          doc.rect(margin + 165, y, usableW - 165, rh).fillAndStroke(bg, PALETTE.border)
          doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(8).text(lbl, margin + 8, y + 7.5, { width: 149, lineBreak: false })
          doc.fillColor(PALETTE.ink).font(idx === 6 || idx === 7 ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.2)
            .text(String(val), margin + 173, y + 7.5, { width: usableW - 181, ellipsis: true, lineBreak: false })
          y += rh
        })

        drawFooterSignatures(doc, {
          leftName: 'Departamento de Administración',
          leftLabel: 'Tesorería y Cobranzas',
          rightName: inst.principal,
          rightLabel: 'Dirección General / Sello',
          footerNote: `Verificación Digital QR: ${vCode}  ·  ${inst.name} (RIF ${inst.rif})`
        })

        return doc
      })
    } catch (err) {
      console.error('[PDF /payment-receipt] Error:', err)
      if (!res.headersSent) {
        return res.status(500).json({ error: err.message || 'Error generando recibo PDF.' })
      }
    }
  })

  // ===========================================================================
  // SPECIALIST DESCRIPTIVE REPORT CARDS (Inicial & 1er a 6to Grado · A4 PDF + QR)
  // 1) Individual: GET /reports-pdf/specialist-boleta/:id
  // 2) Batch by grade (half = 2/page or single = 1/page): GET /reports-pdf/specialist-boletas-batch
  // 3) Consolidated grade sheet (Sábana): GET /reports-pdf/specialist-boletas-sabana
  // ===========================================================================
  const { evaluateStudentsSolvencyMap } = require('../lib/solvency')

  function parseCompSnap(val) {
    if (Array.isArray(val)) return val
    if (typeof val === 'string') {
      try { const p = JSON.parse(val); return Array.isArray(p) ? p : [] } catch (_) { return [] }
    }
    return []
  }

  function statusBadgeColors(qualStatus) {
    const s = String(qualStatus || '').toLowerCase()
    if (s.startsWith('consolid')) return { label: 'CONSOLIDADO (C)', bg: '#DCFCE7', border: '#16A34A', text: '#166534' }
    if (s.startsWith('inic')) return { label: 'INICIADO (I)', bg: '#FEF3C7', border: '#D97706', text: '#92400E' }
    return { label: 'EN PROCESO (P)', bg: '#DBEAFE', border: '#2563EB', text: '#1E40AF' }
  }

  function drawFullPageSpecialistReport(doc, { rec, inst, qrBuffer, vCode }) {
    const margin = doc.page.margins.left
    const usableW = doc.page.width - margin * 2
    const momentLabel = rec.moment === 1 ? 'I PERÍODO (1ER MOMENTO)' : rec.moment === 2 ? 'II PERÍODO (2DO MOMENTO)' : 'III PERÍODO (3ER MOMENTO)'
    const teacherName = `${rec.teacher_first_name || ''} ${rec.teacher_last_name || ''}`.trim() || 'Profesor Especialista'
    const studentName = `${rec.student_last_name || ''} ${rec.student_first_name || ''}`.trim() || 'Estudiante'
    const badge = statusBadgeColors(rec.qualitative_status)

    let y = drawInstitutionalHeader(doc, {
      title: `INFORME DESCRIPTIVO DE ESPECIALISTA — ÁREA: ${String(rec.specialist_area || 'COMPUTACIÓN').toUpperCase()}`,
      subtitle: `${rec.class_name || rec.grade_name || 'Educación Básica'}  ·  ${momentLabel}  ·  Año Escolar ${inst.academicYear || '2026-2027'}`,
      rightTop: `Literal: ${rec.final_literal || '—'}`,
      rightBottom: `Emitido: ${fmtNowVE()}`,
      qrBuffer,
      verificationCode: vCode,
      includeMppeLogo: true,
      inst
    })

    // Student Identity & Achievement Card
    doc.roundedRect(margin, y, usableW, 56, 4).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
    doc.fillColor(PALETTE.muted).font('Helvetica-Bold').fontSize(7)
      .text('ESTUDIANTE:', margin + 10, y + 8, { lineBreak: false })
      .text('GRADO / SECCIÓN:', margin + 10, y + 24, { lineBreak: false })
      .text('DOCENTE ESPECIALISTA:', margin + 10, y + 40, { lineBreak: false })
    doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(8.8)
      .text(studentName.toUpperCase(), margin + 105, y + 7, { width: usableW - 255, ellipsis: true, lineBreak: false })
    doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(8.2)
      .text(`${rec.class_name || rec.grade_name || '—'}  ·  Cód: ${rec.student_code || '—'}`, margin + 105, y + 23.5, { width: usableW - 255, lineBreak: false })
      .text(`${teacherName}  ·  Área: ${rec.specialist_area || 'Computación'}`, margin + 105, y + 39.5, { width: usableW - 255, lineBreak: false })

    // Status Pill on Right
    const pillW = 132
    const pillX = margin + usableW - pillW - 10
    doc.roundedRect(pillX, y + 12, pillW, 32, 4).fillAndStroke(badge.bg, badge.border)
    doc.fillColor(badge.text).font('Helvetica-Bold').fontSize(8.2)
      .text(badge.label, pillX + 4, y + 18, { width: pillW - 8, align: 'center', lineBreak: false })
    doc.fillColor(badge.text).font('Helvetica').fontSize(7)
      .text(`Literal MPPE: ${rec.final_literal || '—'}`, pillX + 4, y + 31, { width: pillW - 8, align: 'center', lineBreak: false })

    y += 68

    // Descriptive Summary Block
    doc.fillColor(PALETTE.headerBg).font('Helvetica-Bold').fontSize(8.8)
      .text('APRECIACIÓN DESCRIPTIVA Y COMPETENCIAS DEL PERÍODO', margin, y)
    y += 14

    const summaryText = String(rec.qualitative_summary || rec.observations || 'Sin descripción registrada.').replace(/\*+\s*$/, '').trim()
    const summaryH = Math.max(76, doc.heightOfString(summaryText, { width: usableW - 20, font: 'Helvetica', size: 9, lineGap: 2.5 }) + 20)
    doc.roundedRect(margin, y, usableW, summaryH, 4).fillAndStroke('#FFFFFF', PALETTE.borderStrong)
    doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(9)
      .text(summaryText, margin + 10, y + 10, { width: usableW - 20, align: 'justify', lineGap: 2.5 })
    y += summaryH + 14

    // Competencies Evaluation Checklist (2-column compact table)
    const comps = parseCompSnap(rec.competencies_snapshot)
    if (comps.length > 0 && y < doc.page.height - 140) {
      doc.fillColor(PALETTE.headerBg).font('Helvetica-Bold').fontSize(8.5)
        .text(`INDICADORES DE EVALUACIÓN CUALITATIVA (${comps.length} COMPETENCIAS · C = Consolidado · P = En Proceso · I = Iniciado)`, margin, y)
      y += 13

      const half = Math.ceil(comps.length / 2)
      const colW = (usableW - 10) / 2
      const startTableY = y

      for (let side = 0; side < 2; side++) {
        const slice = side === 0 ? comps.slice(0, half) : comps.slice(half)
        const cx = margin + side * (colW + 10)
        let cy = startTableY

        doc.rect(cx, cy, colW, 17).fillAndStroke(PALETTE.headerBg, PALETTE.headerBg)
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7)
          .text('Cód', cx + 4, cy + 5, { width: 24, lineBreak: false })
          .text('Competencia / Indicador', cx + 28, cy + 5, { width: colW - 64, lineBreak: false })
          .text('Est.', cx + colW - 32, cy + 5, { width: 28, align: 'center', lineBreak: false })
        cy += 17

        for (let i = 0; i < slice.length; i++) {
          const item = slice[i]
          const label = String(item.competency || item.label || '').trim()
          const rowH = Math.max(18, Math.min(34, doc.heightOfString(label, { width: colW - 66, font: 'Helvetica', size: 6.8 }) + 7))
          if (cy + rowH > doc.page.height - 96) break
          const bg = i % 2 === 1 ? PALETTE.zebraBg : '#FFFFFF'
          doc.rect(cx, cy, colW, rowH).fillAndStroke(bg, PALETTE.border)
          doc.fillColor(PALETTE.muted).font('Helvetica-Bold').fontSize(6.8)
            .text(item.code || `C${i + 1}`, cx + 4, cy + 4, { width: 24, lineBreak: false })
          doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(6.8)
            .text(label, cx + 28, cy + 3.5, { width: colW - 66, height: rowH - 5, ellipsis: true })
          const val = String(item.value || 'P').toUpperCase()
          const vColor = val === 'C' ? '#166534' : val === 'I' ? '#B45309' : '#1E40AF'
          doc.fillColor(vColor).font('Helvetica-Bold').fontSize(7.5)
            .text(val, cx + colW - 32, cy + 4, { width: 28, align: 'center', lineBreak: false })
          cy += rowH
        }
        if (cy > y) y = cy
      }
      y += 10
    }

    if (rec.observations && y < doc.page.height - 95) {
      const obsText = `Observación adicional: ${rec.observations}`
      const obsH = Math.max(28, doc.heightOfString(obsText, { width: usableW - 16, font: 'Helvetica', size: 7.8 }) + 12)
      doc.roundedRect(margin, y, usableW, obsH, 3).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
      doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(7.8)
        .text(obsText, margin + 8, y + 6, { width: usableW - 16 })
    }

    drawFooterSignatures(doc, {
      leftName: teacherName,
      leftLabel: `Docente Especialista · ${rec.specialist_area || 'Computación'}`,
      rightName: inst.principal,
      rightLabel: 'Dirección General / Sello',
      footerNote: `Verificación Digital QR: ${vCode}  ·  ${inst.name} (DEA ${inst.dea} · RIF ${inst.rif})`
    })
  }

  function drawHalfPageSpecialistCard(doc, { rec, inst, qrBuffer, vCode, topY, boxH }) {
    const margin = doc.page.margins.left
    const usableW = doc.page.width - margin * 2
    const momentLabel = rec.moment === 1 ? 'I Período' : rec.moment === 2 ? 'II Período' : 'III Período'
    const teacherName = `${rec.teacher_first_name || ''} ${rec.teacher_last_name || ''}`.trim() || 'Prof. Especialista'
    const studentName = `${rec.student_last_name || ''} ${rec.student_first_name || ''}`.trim() || 'Estudiante'
    const badge = statusBadgeColors(rec.qualitative_status)

    // Outer neat card border
    doc.roundedRect(margin, topY, usableW, boxH, 5).lineWidth(0.9).strokeColor(PALETTE.borderStrong).stroke()

    // Compact Institutional Header Bar
    let y = topY + 8
    const logoSize = 34
    if (fs.existsSync(LOGO_COLEGIO)) {
      try { doc.image(LOGO_COLEGIO, margin + 10, y, { fit: [logoSize, logoSize], align: 'center', valign: 'center' }) } catch (_) {}
    }

    const qrSize = 38
    if (qrBuffer) {
      try { doc.image(qrBuffer, margin + usableW - qrSize - 10, y - 2, { fit: [qrSize, qrSize] }) } catch (_) {}
    }

    const headTextX = margin + 52
    const headTextW = usableW - 110
    doc.fillColor(PALETTE.muted).font('Helvetica-Bold').fontSize(6)
      .text('REPÚBLICA BOLIVARIANA DE VENEZUELA  ·  MINISTERIO DEL PODER POPULAR PARA LA EDUCACIÓN', headTextX, y, { width: headTextW, lineBreak: false })
    doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(9.5)
      .text(String(inst.name || 'U.E. COLEGIO SANTA LUISA').toUpperCase(), headTextX, y + 8, { width: headTextW, lineBreak: false })
    doc.fillColor(PALETTE.headerBg).font('Helvetica-Bold').fontSize(8)
      .text(`INFORME DESCRIPTIVO — ÁREA: ${String(rec.specialist_area || 'COMPUTACIÓN').toUpperCase()}  ·  ${momentLabel.toUpperCase()} (${inst.academicYear || '2026-2027'})`, headTextX, y + 20, { width: headTextW, lineBreak: false })

    y = topY + 46
    doc.moveTo(margin + 10, y).lineTo(margin + usableW - 10, y).lineWidth(0.7).strokeColor(PALETTE.headerBg).stroke()
    y += 7

    // Student Row + Status Pill
    doc.roundedRect(margin + 10, y, usableW - 20, 32, 3).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
    doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(8.4)
      .text(studentName.toUpperCase(), margin + 18, y + 5, { width: usableW - 175, ellipsis: true, lineBreak: false })
    doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(7.2)
      .text(`${rec.class_name || rec.grade_name || ''}  ·  Docente: ${teacherName}`, margin + 18, y + 18, { width: usableW - 175, ellipsis: true, lineBreak: false })

    const pillW = 122
    const pillX = margin + usableW - pillW - 16
    doc.roundedRect(pillX, y + 6, pillW, 20, 3).fillAndStroke(badge.bg, badge.border)
    doc.fillColor(badge.text).font('Helvetica-Bold').fontSize(7.5)
      .text(badge.label, pillX + 4, y + 12, { width: pillW - 8, align: 'center', lineBreak: false })

    y += 39

    // Descriptive narrative text
    const summaryText = String(rec.qualitative_summary || rec.observations || 'Sin descripción registrada.').replace(/\*+\s*$/, '').trim()
    const maxDescH = boxH - 135
    doc.fillColor(PALETTE.headerBg).font('Helvetica-Bold').fontSize(7.2)
      .text('COMPETENCIAS Y APRECIACIÓN DESCRIPTIVA:', margin + 12, y, { lineBreak: false })
    y += 11
    doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(8)
      .text(summaryText, margin + 12, y, { width: usableW - 24, height: Math.max(85, maxDescH), align: 'justify', lineGap: 1.8, ellipsis: true })

    // Compact signature line at bottom of card
    const sigY = topY + boxH - 28
    doc.moveTo(margin + 24, sigY).lineTo(margin + 190, sigY).lineWidth(0.6).strokeColor(PALETTE.borderStrong).stroke()
    doc.moveTo(margin + usableW - 190, sigY).lineTo(margin + usableW - 24, sigY).lineWidth(0.6).strokeColor(PALETTE.borderStrong).stroke()
    doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(6.8)
      .text(teacherName, margin + 24, sigY + 3, { width: 166, align: 'center', lineBreak: false })
      .text('Dirección / Sello del Plantel', margin + usableW - 190, sigY + 3, { width: 166, align: 'center', lineBreak: false })
    doc.fillColor(PALETTE.subtle).font('Helvetica').fontSize(6)
      .text(`QR: ${vCode}  ·  ${inst.dea}`, margin + 195, sigY + 4, { width: usableW - 390, align: 'center', lineBreak: false })
  }

  app.get('/reports-pdf/specialist-boleta/:id', async (req, res) => {
    try {
      const user = await authenticateExpressRequest(app, req)
      if (!user) return res.status(401).json({ error: 'Sesión requerida.' })
      if (!['admin', 'coordinator', 'control_estudio', 'teacher', 'parent', 'student'].includes(user.role)) {
        return res.status(403).json({ error: 'No autorizado.' })
      }
      const db = app.get('knexClient')
      const rec = await db('school.specialist_report_cards as src')
        .leftJoin('school.students as st', 'st.id', 'src.student_id')
        .leftJoin('school.classes as c', 'c.id', 'src.class_id')
        .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
        .leftJoin('school.teachers as t', 't.id', 'src.teacher_id')
        .where({ 'src.id': Number(req.params.id), 'src.is_deleted': false })
        .select(
          'src.*',
          'st.first_name as student_first_name',
          'st.last_name as student_last_name',
          'st.student_id as student_code',
          'c.name as class_name',
          'g.name as grade_name',
          't.first_name as teacher_first_name',
          't.last_name as teacher_last_name'
        )
        .first()
      if (!rec) return res.status(404).json({ error: 'Boleta de especialista no encontrada.' })

      // Ownership + Solvency check for parents & students
      if (user.role === 'parent') {
        const parent = await db('school.parents').where({ user_id: user.id, is_deleted: false }).first()
        const links = parent ? await db('school.student_parents').where({ parent_id: parent.id }).select('student_id') : []
        const ownedIds = links.map(l => Number(l.student_id))
        if (!rec.student_id || !ownedIds.includes(Number(rec.student_id))) {
          return res.status(403).json({ error: 'Solo puede descargar boletas de sus representados.' })
        }
      } else if (user.role === 'student') {
        const st = await db('school.students').where({ user_id: user.id, is_deleted: false }).first()
        if (!st || Number(rec.student_id) !== Number(st.id)) {
          return res.status(403).json({ error: 'Solo puede descargar su propia boleta.' })
        }
      }
      if (['parent', 'student'].includes(user.role) && rec.student_id) {
        const solvMap = await evaluateStudentsSolvencyMap(db, [rec.student_id])
        const solv = solvMap.get(Number(rec.student_id))
        if (solv && !solv.is_solvent) {
          return res.status(403).json({ error: solv.lock_message || 'Consulta restringida por solvencia administrativa.' })
        }
      }

      const inst = await getInstitutionMeta(db)
      const vCode = makeVerificationCode('SL-ESP')
      const qrBuffer = await generateQrPng(`${DEFAULT_VERIFY_ORIGIN}/verificar-boleta/${vCode}`)
      const studentName = `${rec.student_last_name || ''} ${rec.student_first_name || ''}`.trim()
      await recordDocumentVerification(db, {
        code: vCode,
        docType: 'Informe Descriptivo de Especialista',
        title: `${rec.specialist_area || 'Computación'} · ${rec.class_name || rec.grade_name || ''}`,
        recipientName: studentName,
        details: `${rec.moment}° Momento · Estado: ${rec.qualitative_status || 'Proceso'} · Literal: ${rec.final_literal || '—'}`,
        user
      })

      const slug = (studentName || `boleta_${rec.id}`).replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 40)
      return await sendPdfDocument(res, `Informe_Especialista_${slug}_M${rec.moment}.pdf`, () => {
        const doc = new PDFDocument({
          size: 'A4',
          layout: 'portrait',
          margins: { top: 26, bottom: 26, left: 28, right: 28 },
          info: { Title: `Informe Especialista — ${studentName} — ${inst.name}` }
        })
        drawFullPageSpecialistReport(doc, { rec, inst, qrBuffer, vCode })
        return doc
      })
    } catch (err) {
      console.error('[PDF /specialist-boleta/:id] Error:', err)
      if (!res.headersSent) return res.status(500).json({ error: err.message || 'Error generando informe PDF.' })
    }
  })

  app.get('/reports-pdf/specialist-boletas-batch', async (req, res) => {
    try {
      const user = await authenticateExpressRequest(app, req)
      if (!user) return res.status(401).json({ error: 'Sesión requerida.' })
      if (!['admin', 'coordinator', 'control_estudio', 'teacher'].includes(user.role)) {
        return res.status(403).json({ error: 'No autorizado para impresión masiva.' })
      }
      const db = app.get('knexClient')
      const classId = Number(req.query.class_id || 0)
      const moment = [1, 2, 3].includes(Number(req.query.moment)) ? Number(req.query.moment) : 1
      const area = String(req.query.specialist_area || 'Computación').trim()
      const layout = req.query.layout === 'single' ? 'single' : 'half'
      if (!classId) return res.status(400).json({ error: 'class_id es obligatorio.' })

      const rows = await db('school.specialist_report_cards as src')
        .leftJoin('school.students as st', 'st.id', 'src.student_id')
        .leftJoin('school.classes as c', 'c.id', 'src.class_id')
        .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
        .leftJoin('school.teachers as t', 't.id', 'src.teacher_id')
        .where({ 'src.class_id': classId, 'src.moment': moment, 'src.is_deleted': false })
        .whereILike('src.specialist_area', `%${area}%`)
        .whereNotNull('src.student_id')
        .select(
          'src.*',
          'st.first_name as student_first_name',
          'st.last_name as student_last_name',
          'st.student_id as student_code',
          'c.name as class_name',
          'g.name as grade_name',
          't.first_name as teacher_first_name',
          't.last_name as teacher_last_name'
        )
        .orderByRaw('LOWER(COALESCE(st.last_name, \'\')) ASC, LOWER(COALESCE(st.first_name, \'\')) ASC')

      if (rows.length === 0) return res.status(404).json({ error: 'No hay informes registrados para este grado y momento.' })

      const inst = await getInstitutionMeta(db)
      const gradeLabel = rows[0].class_name || rows[0].grade_name || `Grado_${classId}`
      const vCode = makeVerificationCode('SL-LOT')
      const qrBuffer = await generateQrPng(`${DEFAULT_VERIFY_ORIGIN}/verificar-boleta/${vCode}`)
      await recordDocumentVerification(db, {
        code: vCode,
        docType: 'Lote de Informes de Especialista',
        title: `${area} · ${gradeLabel} · ${moment}° Momento`,
        recipientName: `${rows.length} estudiantes`,
        details: `Formato A4 (${layout === 'half' ? '2 por hoja' : '1 por hoja'})`,
        user
      })

      const safeGrade = gradeLabel.replace(/[^a-zA-Z0-9]+/g, '_')
      return await sendPdfDocument(res, `Lote_Informes_${area}_${safeGrade}_M${moment}.pdf`, () => {
        const doc = new PDFDocument({
          size: 'A4',
          layout: 'portrait',
          margins: { top: 22, bottom: 22, left: 26, right: 26 },
          info: { Title: `Lote Informes Especialista — ${gradeLabel}` }
        })

        if (layout === 'single') {
          rows.forEach((rec, idx) => {
            if (idx > 0) doc.addPage()
            drawFullPageSpecialistReport(doc, { rec, inst, qrBuffer, vCode })
          })
        } else {
          // 2 complete specialist reports per A4 page with dashed scissor-cut line
          const pageH = doc.page.height
          const topMargin = 22
          const gap = 20
          const cardH = Math.floor((pageH - topMargin * 2 - gap) / 2)
          const margin = doc.page.margins.left
          const usableW = doc.page.width - margin * 2

          for (let i = 0; i < rows.length; i += 2) {
            if (i > 0) doc.addPage()
            drawHalfPageSpecialistCard(doc, { rec: rows[i], inst, qrBuffer, vCode, topY: topMargin, boxH: cardH })
            if (rows[i + 1]) {
              const cutY = topMargin + cardH + Math.floor(gap / 2)
              doc.save()
              doc.moveTo(margin, cutY).lineTo(margin + usableW, cutY).dash(4, { space: 4 }).lineWidth(0.6).strokeColor(PALETTE.muted).stroke()
              doc.restore()
              drawHalfPageSpecialistCard(doc, { rec: rows[i + 1], inst, qrBuffer, vCode, topY: topMargin + cardH + gap, boxH: cardH })
            }
          }
        }
        return doc
      })
    } catch (err) {
      console.error('[PDF /specialist-boletas-batch] Error:', err)
      if (!res.headersSent) return res.status(500).json({ error: err.message || 'Error generando lote PDF.' })
    }
  })

  app.get('/reports-pdf/specialist-boletas-sabana', async (req, res) => {
    try {
      const user = await authenticateExpressRequest(app, req)
      if (!user) return res.status(401).json({ error: 'Sesión requerida.' })
      if (!['admin', 'coordinator', 'control_estudio', 'teacher'].includes(user.role)) {
        return res.status(403).json({ error: 'No autorizado.' })
      }
      const db = app.get('knexClient')
      const classId = Number(req.query.class_id || 0)
      const moment = [1, 2, 3].includes(Number(req.query.moment)) ? Number(req.query.moment) : 1
      const area = String(req.query.specialist_area || 'Computación').trim()
      if (!classId) return res.status(400).json({ error: 'class_id es obligatorio.' })

      const rows = await db('school.specialist_report_cards as src')
        .leftJoin('school.students as st', 'st.id', 'src.student_id')
        .leftJoin('school.classes as c', 'c.id', 'src.class_id')
        .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
        .leftJoin('school.teachers as t', 't.id', 'src.teacher_id')
        .where({ 'src.class_id': classId, 'src.moment': moment, 'src.is_deleted': false })
        .whereILike('src.specialist_area', `%${area}%`)
        .whereNotNull('src.student_id')
        .select(
          'src.*',
          'st.first_name as student_first_name',
          'st.last_name as student_last_name',
          db.raw('st.gender::text as student_gender'),
          'c.name as class_name',
          'g.name as grade_name',
          't.first_name as teacher_first_name',
          't.last_name as teacher_last_name'
        )
        .orderByRaw('LOWER(COALESCE(st.last_name, \'\')) ASC, LOWER(COALESCE(st.first_name, \'\')) ASC')

      if (rows.length === 0) return res.status(404).json({ error: 'No hay registros para este grado.' })

      const inst = await getInstitutionMeta(db)
      const gradeLabel = rows[0].class_name || rows[0].grade_name || `Grado_${classId}`
      const teacherName = `${rows[0].teacher_first_name || ''} ${rows[0].teacher_last_name || ''}`.trim() || 'Docente Especialista'
      const total = rows.length
      const cCount = rows.filter(r => String(r.qualitative_status || '').toLowerCase().startsWith('consolid')).length
      const iCount = rows.filter(r => String(r.qualitative_status || '').toLowerCase().startsWith('inic')).length
      const pCount = total - cCount - iCount

      const vCode = makeVerificationCode('SL-SAB')
      const qrBuffer = await generateQrPng(`${DEFAULT_VERIFY_ORIGIN}/verificar-boleta/${vCode}`)
      await recordDocumentVerification(db, {
        code: vCode,
        docType: 'Sábana Cualitativa de Especialista',
        title: `${area} · ${gradeLabel} · ${moment}° Momento`,
        recipientName: gradeLabel,
        details: `Total: ${total} · Consolidados: ${cCount} · En Proceso: ${pCount} · Iniciados: ${iCount}`,
        user
      })

      const safeGrade = gradeLabel.replace(/[^a-zA-Z0-9]+/g, '_')
      return await sendPdfDocument(res, `Sabana_Especialista_${area}_${safeGrade}_M${moment}.pdf`, () => {
        const doc = new PDFDocument({
          size: 'A4',
          layout: 'landscape',
          margins: { top: 22, bottom: 22, left: 24, right: 24 },
          info: { Title: `Sábana Cualitativa — ${gradeLabel}` }
        })
        const margin = doc.page.margins.left
        const usableW = doc.page.width - margin * 2

        const cols = [
          { key: 'num', label: 'N°', w: 24, align: 'center' },
          { key: 'name', label: 'APELLIDOS Y NOMBRES', w: 175, align: 'left' },
          { key: 'sex', label: 'SEXO', w: 30, align: 'center' },
          { key: 'status', label: 'ESTADO', w: 68, align: 'center' },
          { key: 'summary', label: 'RESUMEN DESCRIPTIVO DE COMPETENCIAS', w: usableW - 297, align: 'left' }
        ]

        const drawHeader = () => {
          let y = drawInstitutionalHeader(doc, {
            title: `SÁBANA CONSOLIDADA DE COMPETENCIAS — ÁREA: ${area.toUpperCase()}`,
            subtitle: `${gradeLabel}  ·  ${moment}° Momento (${inst.academicYear || '2026-2027'})  ·  Docente: ${teacherName}`,
            rightTop: `Consolidado: ${cCount} (${Math.round((cCount / total) * 100)}%)  ·  Proceso: ${pCount}  ·  Iniciado: ${iCount}`,
            rightBottom: `Total matrícula evaluada: ${total} estudiantes`,
            qrBuffer,
            verificationCode: vCode,
            includeMppeLogo: true,
            inst
          })
          let x = margin
          doc.rect(margin, y, usableW, 18).fillAndStroke(PALETTE.headerBg, PALETTE.headerBg)
          for (const col of cols) {
            doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.2)
              .text(col.label, x + 4, y + 5.5, { width: col.w - 8, align: col.align, lineBreak: false })
            x += col.w
          }
          return y + 18
        }

        let y = drawHeader()
        const maxY = doc.page.height - 62

        rows.forEach((r, idx) => {
          const fullName = `${r.student_last_name || ''} ${r.student_first_name || ''}`.trim()
          const sexLabel = String(r.student_gender || '').toLowerCase().startsWith('f') ? 'F' : 'M'
          const stLabel = r.qualitative_status || 'Proceso'
          const summaryTxt = String(r.qualitative_summary || '').replace(/\*+\s*$/, '').trim()
          const rowH = Math.max(24, doc.heightOfString(summaryTxt, { width: cols[4].w - 8, font: 'Helvetica', size: 6.4, lineGap: 1 }) + 8)

          if (y + rowH > maxY) {
            doc.addPage()
            y = drawHeader()
          }

          const bg = idx % 2 === 1 ? PALETTE.zebraBg : '#FFFFFF'
          let x = margin
          doc.rect(margin, y, usableW, rowH).fillAndStroke(bg, PALETTE.border)
          const badge = statusBadgeColors(stLabel)

          doc.fillColor(PALETTE.muted).font('Helvetica-Bold').fontSize(7)
            .text(String(idx + 1), x + 2, y + 6, { width: cols[0].w - 4, align: 'center', lineBreak: false })
          x += cols[0].w
          doc.moveTo(x, y).lineTo(x, y + rowH).lineWidth(0.5).strokeColor(PALETTE.border).stroke()

          doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.2)
            .text(fullName, x + 4, y + 6, { width: cols[1].w - 8 })
          x += cols[1].w
          doc.moveTo(x, y).lineTo(x, y + rowH).lineWidth(0.5).strokeColor(PALETTE.border).stroke()

          doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(7)
            .text(sexLabel, x + 2, y + 6, { width: cols[2].w - 4, align: 'center', lineBreak: false })
          x += cols[2].w
          doc.moveTo(x, y).lineTo(x, y + rowH).lineWidth(0.5).strokeColor(PALETTE.border).stroke()

          doc.fillColor(badge.text).font('Helvetica-Bold').fontSize(7)
            .text(stLabel, x + 2, y + 6, { width: cols[3].w - 4, align: 'center', lineBreak: false })
          x += cols[3].w
          doc.moveTo(x, y).lineTo(x, y + rowH).lineWidth(0.5).strokeColor(PALETTE.border).stroke()

          doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(6.4)
            .text(summaryTxt, x + 4, y + 4, { width: cols[4].w - 8, lineGap: 1 })

          y += rowH
        })

        drawFooterSignatures(doc, {
          leftName: teacherName,
          leftLabel: `Profesor Especialista · ${area}`,
          rightName: inst.principal,
          rightLabel: 'Coordinación / Dirección General',
          footerNote: `Sábana Oficial Cualitativa · QR: ${vCode} · ${inst.name}`
        })
        return doc
      })
    } catch (err) {
      console.error('[PDF /specialist-boletas-sabana] Error:', err)
      if (!res.headersSent) return res.status(500).json({ error: err.message || 'Error generando sábana PDF.' })
    }
  })
}
