const fs = require('fs')
const path = require('path')
const PDFDocument = require('pdfkit')
const { resolveTeacherId } = require('../lib/teacher-scope')

const LOGO_COLEGIO = path.resolve(__dirname, '../../assets/logocolegio.png')
const LOGO_MPPE = path.resolve(__dirname, '../../assets/logomppe.png')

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

const HOMEROOM_SLOTS = MEDIA_SLOTS // Full 10 blocks (07:00-15:15) including 13:25-13:45 Recreo/Almuerzo (40h = 38 Acad + 2 Ed. Fe)

const PRIMARIA_SLOTS = [
  { start: '07:00', end: '07:10', type: 'break', label: 'ACTO ESPIRITUAL Y CÍVICO' },
  { start: '07:10', end: '07:55', type: 'slot' },
  { start: '07:55', end: '08:40', type: 'slot' },
  { start: '08:40', end: '08:55', type: 'break', label: 'D E S A Y U N O' },
  { start: '08:55', end: '09:40', type: 'slot' },
  { start: '09:40', end: '10:25', type: 'slot' },
  { start: '10:25', end: '10:40', type: 'break', label: 'R E C E S O' },
  { start: '10:40', end: '11:25', type: 'slot' },
  { start: '11:25', end: '12:10', type: 'slot' }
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
  accentSoft: '#EFF6FF'
}

function fmtNowVE() {
  const d = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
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
  } catch (err) {
    return null
  }
}

function drawInstitutionalHeader(doc, { title, subtitle, rightTop, rightBottom }) {
  const margin = doc.page.margins.left
  const usableWidth = doc.page.width - margin * 2
  const startY = doc.page.margins.top

  // Left logo
  if (fs.existsSync(LOGO_COLEGIO)) {
    try {
      doc.image(LOGO_COLEGIO, margin, startY, { fit: [42, 42] })
    } catch (_) {}
  }

  // Right MPPE or info block
  const textX = margin + 52
  const textW = usableWidth - 210

  doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(12)
    .text('U.E. COLEGIO "SANTA LUISA"', textX, startY + 2, { width: textW })
  doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(7.5)
    .text('CÓDIGO DEA: S0098D0101  ·  RIF: J-31562801-5  ·  CARACAS, VENEZUELA', textX, startY + 17, { width: textW })
  doc.fillColor(PALETTE.accent).font('Helvetica-Bold').fontSize(10.5)
    .text(title, textX, startY + 28, { width: textW })

  if (subtitle) {
    doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(8)
      .text(subtitle, textX, startY + 41, { width: textW })
  }

  // Right aligned meta box
  const boxW = 152
  const boxX = margin + usableWidth - boxW
  doc.roundedRect(boxX, startY + 1, boxW, 40, 4).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
  doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(8.5)
    .text(rightTop || 'Año Escolar 2026-2027', boxX + 6, startY + 7, { width: boxW - 12, align: 'right' })
  doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(7.5)
    .text(rightBottom || `Emitido: ${fmtNowVE()}`, boxX + 6, startY + 21, { width: boxW - 12, align: 'right' })

  const lineY = startY + 54
  doc.moveTo(margin, lineY).lineTo(margin + usableWidth, lineY).lineWidth(1).strokeColor(PALETTE.headerBg).stroke()
  return lineY + 8
}

function sendPdfDocument(res, filename, buildFn) {
  return new Promise((resolve, reject) => {
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`)
    const doc = buildFn()
    doc.on('error', reject)
    res.on('finish', resolve)
    doc.pipe(res)
    doc.end()
  })
}

function renderSchedulePdf({ res, filename, title, subtitle, metaRightTop, metaRightBottom, slots, rows, isBlank, footerNotes, totalsLabel }) {
  return sendPdfDocument(res, filename, () => {
    const doc = new PDFDocument({
      size: 'LETTER',
      layout: 'landscape',
      margins: { top: 26, bottom: 26, left: 28, right: 28 },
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
      rightBottom: metaRightBottom
    })

    // Index rows by day + start_time
    const cellMap = new Map()
    for (const r of (rows || [])) {
      const key = `${r.day_of_week}__${String(r.start_time || '').slice(0, 5)}`
      if (!cellMap.has(key)) cellMap.set(key, [])
      cellMap.get(key).push(r)
    }

    const timeColW = 78
    const dayColW = (usableW - timeColW) / 5
    const headerH = 22

    // Compute dynamic row heights so everything fits comfortably on 1 landscape page
    const availableH = doc.page.height - doc.page.margins.bottom - y - headerH - (isBlank ? 48 : 34)
    const breakCount = slots.filter(s => s.type === 'break').length
    const slotCount = slots.filter(s => s.type === 'slot').length
    const breakH = 16
    const slotH = Math.min(44, Math.max(24, Math.floor((availableH - breakCount * breakH) / Math.max(1, slotCount))))

    // Table Header
    doc.rect(margin, y, usableW, headerH).fill(PALETTE.headerBg)
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5)
      .text('HORA', margin + 4, y + 7, { width: timeColW - 8, align: 'center' })

    DAYS.forEach((day, idx) => {
      const cx = margin + timeColW + idx * dayColW
      doc.moveTo(cx, y).lineTo(cx, y + headerH).lineWidth(0.5).strokeColor('#334155').stroke()
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5)
        .text(day.toUpperCase(), cx + 4, y + 7, { width: dayColW - 8, align: 'center' })
    })
    y += headerH

    // Table Rows
    for (const s of slots) {
      if (s.type === 'break') {
        const isLunch = String(s.label || '').includes('ALMUERZO')
        const bBg = isLunch ? '#FEF3C7' : PALETTE.breakBg
        const bText = isLunch ? '#92400E' : PALETTE.muted
        doc.rect(margin, y, usableW, breakH).fillAndStroke(bBg, PALETTE.border)
        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.5)
          .text(`${s.start} – ${s.end}`, margin + 4, y + 4.5, { width: timeColW - 8, align: 'center' })
        doc.moveTo(margin + timeColW, y).lineTo(margin + timeColW, y + breakH).lineWidth(0.5).strokeColor(PALETTE.border).stroke()
        doc.fillColor(bText).font('Helvetica-Bold').fontSize(7.5)
          .text(s.label, margin + timeColW, y + 4.5, { width: usableW - timeColW, align: 'center' })
        y += breakH
        continue
      }

      // Time cell (with block number N° when present)
      doc.rect(margin, y, timeColW, slotH).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
      const timeLabel = s.num ? `${s.num} · ${s.start}–${s.end}` : `${s.start} – ${s.end}`
      doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.4)
        .text(timeLabel, margin + 3, y + (slotH - 9) / 2, { width: timeColW - 6, align: 'center' })

      // Day cells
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

          const fontSize = mainText.length > 26 ? 6.8 : 7.8
          const topPad = subParts.length ? Math.max(3, (slotH - 20) / 2) : Math.max(4, (slotH - 10) / 2)
          doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(fontSize)
            .text(mainText, cx + 4, y + topPad, { width: dayColW - 8, align: 'center', lineGap: 1 })
          if (subParts.length && slotH >= 26) {
            doc.fillColor(PALETTE.subtle).font('Helvetica').fontSize(6.5)
              .text(subParts.join(' · '), cx + 4, y + slotH - 11, { width: dayColW - 8, align: 'center' })
          }
        }
      })

      y += slotH
    }

    // Footer bar
    y += 8
    if (isBlank) {
      doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(8)
        .text('DATOS PARA LLENADO EN LÁPIZ (DISPONIBILIDAD DOCENTE):', margin, y)
      y += 14
      doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(8)
        .text(
          'Docente: ________________________________________   C.I.: ___________________   Área / Materia: ___________________________',
          margin, y, { width: usableW }
        )
      y += 14
      doc.text(
        'Firma del Docente: _______________________________   Recibido por Control de Estudios: _______________________   Fecha: ___/___/2026',
        margin, y, { width: usableW }
      )
    } else {
      doc.roundedRect(margin, y, usableW, 22, 3).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
      doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(8)
        .text(totalsLabel || '', margin + 8, y + 7, { width: usableW * 0.55 })
      doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(7.5)
        .text(footerNotes || 'Documento vectorial oficial · U.E. Colegio "Santa Luisa"', margin + usableW * 0.55, y + 7, { width: usableW * 0.45 - 8, align: 'right' })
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
      const view = String(req.query.view || 'teacher_media').trim()
      const academicYear = String(req.query.academic_year || '2026-2027').trim()

      if (view === 'blank_media' || view === 'blank_primaria') {
        const isPrim = view === 'blank_primaria'
        return await renderSchedulePdf({
          res,
          filename: isPrim ? 'Borrador_Disponibilidad_Primaria_SantaLuisa.pdf' : 'Borrador_Disponibilidad_Media_SantaLuisa.pdf',
          title: isPrim
            ? 'BORRADOR DE DISPONIBILIDAD HORARIA · INICIAL Y PRIMARIA'
            : 'BORRADOR DE DISPONIBILIDAD HORARIA · EDUCACIÓN MEDIA GENERAL',
          subtitle: 'Plantilla oficial en blanco para planificación a lápiz previo a la carga en Control de Estudios (Bloques de 45 min)',
          metaRightTop: `Año Escolar ${academicYear}`,
          metaRightBottom: 'Formato Borrador (En Blanco)',
          slots: isPrim ? PRIMARIA_SLOTS : MEDIA_SLOTS,
          rows: [],
          isBlank: true
        })
      }

      // Delegate strictly to SchedulesService (enforces full RBAC!)
      const query = { view, academic_year: academicYear }
      if (req.query.teacher_id) query.teacher_id = req.query.teacher_id
      if (req.query.class_id) query.class_id = req.query.class_id

      const result = await app.service('schedules').find({
        query,
        user
      })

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
        subtitle = `Profesor Guía: ${meta.teacher_name || user.username || user.email}  ·  Educación Media General`
        slots = HOMEROOM_SLOTS
        totalsLabel = `Horas Académicas: ${summary.academic_hours || 0}  ·  Edc. de la Fe: ${summary.ed_fe_hours || 0}  ·  Total Bloques: ${summary.view_total_hours || rows.length}`
        filename = `Horario_Grado_${gradeLabel.replace(/\s+/g, '_')}_${academicYear}.pdf`
      }

      return await renderSchedulePdf({
        res,
        filename,
        title,
        subtitle,
        metaRightTop: `Año Escolar ${academicYear}`,
        metaRightBottom: `Emitido: ${fmtNowVE()}`,
        slots,
        rows,
        isBlank: false,
        totalsLabel,
        footerNotes: 'Verificado sin colisiones · Control de Estudios U.E. Colegio Santa Luisa'
      })
    } catch (err) {
      console.error('[PDF /schedule] Error:', err)
      if (!res.headersSent) {
        return res.status(err.code || 500).json({ error: err.message || 'Error generando horario PDF' })
      }
    }
  })

  // 2. NATIVE VECTOR SÁBANA DE CALIFICACIONES (1-Page Official MPPE Grid C1–C10)
  app.get('/reports-pdf/sabana', async (req, res) => {
    try {
      const user = await authenticateExpressRequest(app, req)
      if (!user) return res.status(401).json({ error: 'Sesión requerida para generar la sábana PDF.' })
      if (!['admin', 'control_estudio', 'coordinator', 'teacher'].includes(user.role)) {
        return res.status(403).json({ error: 'No autorizado para descargar la sábana de calificaciones.' })
      }

      const classSubjectId = Number(req.query.class_subject_id)
      const moment = Number(req.query.moment || 1)
      if (!classSubjectId) return res.status(400).json({ error: 'class_subject_id es requerido.' })

      const gb = await app.service('linear-gradebook').find({
        query: { class_subject_id: classSubjectId, moment },
        user
      })

      const meta = gb.meta || {}
      const columns = (gb.columns || []).filter(c => c.plan_item_id || c.topic_competency)
      const students = gb.rows || []
      const isQual = meta.grading_mode === 'qualitative'
      const momentLabel = moment === 1 ? '1er Momento' : moment === 2 ? '2do Momento' : '3er Momento'

      const safeSubj = String(meta.subject_name || 'Asignatura').replace(/[^a-zA-Z0-9_-]+/g, '_')
      const filename = `Sabana_Calificaciones_${safeSubj}_M${moment}.pdf`

      return await sendPdfDocument(res, filename, () => {
        const doc = new PDFDocument({
          size: 'LETTER',
          layout: 'portrait',
          margins: { top: 24, bottom: 24, left: 24, right: 24 },
          info: { Title: `Sábana de Calificaciones — ${meta.subject_name || ''}` }
        })

        const margin = doc.page.margins.left
        const usableW = doc.page.width - margin * 2
        let y = drawInstitutionalHeader(doc, {
          title: `SÁBANA DE CALIFICACIONES — ${momentLabel.toUpperCase()}`,
          subtitle: `${meta.subject_name || 'Asignatura'}  ·  ${meta.class_name || meta.grade_name || ''}  ·  Docente: ${meta.teacher_name || user.username}  ·  Escala: ${isQual ? 'Cualitativa (C/P/I -> A–E)' : 'Cuantitativa MPPE (1–20)'}`,
          rightTop: `Año Escolar ${meta.academic_year || '2026-2027'}`,
          rightBottom: `Emitido: ${fmtNowVE()}`
        })

        // Columns: # (18), Cédula (58), Apellidos y Nombres (158), C1..C10 (10 * 24 = 240), Acum (30), Def (30), Lit (30) -> Total = 564pt
        const colDefs = [
          { key: 'num', label: '#', w: 18, align: 'center' },
          { key: 'ci', label: 'CÉDULA / DNI', w: 58, align: 'center' },
          { key: 'name', label: 'APELLIDOS Y NOMBRES', w: 158, align: 'left' },
          ...Array.from({ length: 10 }, (_, i) => ({ key: `c${i + 1}`, label: `C${i + 1}`, w: 24, align: 'center' })),
          { key: 'acum', label: 'Acum', w: 30, align: 'center' },
          { key: 'def', label: 'Def.', w: 30, align: 'center' },
          { key: 'lit', label: 'Lit.', w: 30, align: 'center' }
        ]

        const headerH = 20
        const legendH = Math.max(58, Math.ceil(Math.max(1, columns.length) / 2) * 12 + 34)
        const availH = doc.page.height - doc.page.margins.bottom - y - headerH - legendH - 34
        const rowH = Math.min(18, Math.max(11.5, Math.floor(availH / Math.max(1, students.length))))

        // Header row
        doc.rect(margin, y, usableW, headerH).fill(PALETTE.headerBg)
        let cx = margin
        for (const c of colDefs) {
          doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7)
            .text(c.label, cx + 2, y + 6, { width: c.w - 4, align: c.align })
          cx += c.w
        }
        y += headerH

        // Student rows
        students.forEach((st, idx) => {
          const bg = idx % 2 === 1 ? PALETTE.zebraBg : '#FFFFFF'
          doc.rect(margin, y, usableW, rowH).fillAndStroke(bg, PALETTE.border)
          const cells = st.cells || {}
          let x = margin
          const fontSize = rowH < 14 ? 6.5 : 7.2
          const textY = y + Math.max(2, (rowH - fontSize - 1) / 2)

          const values = {
            num: String(st.row_num || idx + 1),
            ci: st.dni || '—',
            name: st.full_name || `${st.last_name || ''} ${st.first_name || ''}`.trim(),
            acum: st.accumulated_score !== null && st.accumulated_score !== undefined ? String(st.accumulated_score) : '',
            def: st.final_cohort_value || '',
            lit: st.mppe_literal || ''
          }
          for (let i = 1; i <= 10; i++) {
            values[`c${i}`] = cells[i] !== undefined && cells[i] !== null ? String(cells[i]) : ''
          }

          for (const c of colDefs) {
            if (x > margin) {
              doc.moveTo(x, y).lineTo(x, y + rowH).lineWidth(0.35).strokeColor(PALETTE.border).stroke()
            }
            const bold = c.key === 'def' || c.key === 'lit'
            doc.fillColor(PALETTE.ink).font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(fontSize)
              .text(values[c.key] || '', x + 2, textY, { width: c.w - 4, align: c.align, ellipsis: true, lineBreak: false })
            x += c.w
          }
          y += rowH
        })

        // Legend box (C1..C10 descriptions)
        y += 8
        doc.roundedRect(margin, y, usableW, legendH, 3).fillAndStroke(PALETTE.subHeaderBg, PALETTE.border)
        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(7.5)
          .text('LEYENDA DE COMPETENCIAS / EVALUACIONES DEL MOMENTO:', margin + 8, y + 6)
        const legendText = columns.length
          ? columns.map(it => `C${it.slot_index}: ${it.topic_competency || it.short_label} (${it.max_points || 0} pts / ${it.weight_percent || 0}%)`).join('   |**|   ')
          : 'Sin ítems definidos en el plan de evaluación para este momento.'
        doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(6.8)
          .text(legendText, margin + 8, y + 18, { width: usableW - 16, lineGap: 2 })
        doc.fillColor(PALETTE.subtle).font('Helvetica').fontSize(6.5)
          .text(
            `Acrónimos: ${isQual ? 'C=Consolidado · P=En Proceso · I=Iniciado · NE=No Evaluado · NA=No Asistió' : '0–20=Escala Vigesimal MPPE · NP=No Presentó · NA=No Asistió'}   |   Iniciales: ${meta.teacher_initials || 'DOC'}   |   ${fmtNowVE()}`,
            margin + 8, y + legendH - 12, { width: usableW - 16 }
          )

        // Signature lines
        const sigY = doc.page.height - doc.page.margins.bottom - 18
        doc.moveTo(margin + 30, sigY).lineTo(margin + 220, sigY).lineWidth(0.7).strokeColor(PALETTE.borderStrong).stroke()
        doc.moveTo(margin + usableW - 220, sigY).lineTo(margin + usableW - 30, sigY).lineWidth(0.7).strokeColor(PALETTE.borderStrong).stroke()
        doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(7)
          .text('Firma del Docente de la Cátedra', margin + 30, sigY + 4, { width: 190, align: 'center' })
          .text('V°B° Control de Estudios / Dirección', margin + usableW - 220, sigY + 4, { width: 190, align: 'center' })

        return doc
      })
    } catch (err) {
      console.error('[PDF /sabana] Error:', err)
      if (!res.headersSent) {
        return res.status(err.code || 500).json({ error: err.message || 'Error generando sábana PDF' })
      }
    }
  })

  // 3. NATIVE VECTOR PLAN DE EVALUACIÓN POR MOMENTO
  app.get('/reports-pdf/evaluation-plan', async (req, res) => {
    try {
      const user = await authenticateExpressRequest(app, req)
      if (!user) return res.status(401).json({ error: 'Sesión requerida para generar el plan de evaluación PDF.' })
      if (!['admin', 'control_estudio', 'coordinator', 'teacher'].includes(user.role)) {
        return res.status(403).json({ error: 'No autorizado.' })
      }

      const classSubjectId = Number(req.query.class_subject_id)
      const moment = Number(req.query.moment || 1)
      if (!classSubjectId) return res.status(400).json({ error: 'class_subject_id es requerido.' })

      const plan = await app.service('evaluation-plan-items').find({
        query: { class_subject_id: classSubjectId, moment },
        user
      })

      const db = app.get('knexClient')
      const cs = await db('school.class_subjects as cs')
        .leftJoin('school.classes as c', 'c.id', 'cs.class_id')
        .leftJoin('school.subjects as s', 's.id', 'cs.subject_id')
        .leftJoin('school.teachers as t', 't.id', 'cs.teacher_id')
        .where('cs.id', classSubjectId)
        .select('cs.*', 'c.name as class_name', 's.name as subject_name', db.raw("TRIM(CONCAT(t.first_name, ' ', t.last_name)) as teacher_name"))
        .first()

      const items = plan?.data || []
      const summary = plan?.summary || {}
      const momentLabel = moment === 1 ? '1er Momento' : moment === 2 ? '2do Momento' : '3er Momento'

      return await sendPdfDocument(res, `Plan_Evaluacion_M${moment}_CS${classSubjectId}.pdf`, () => {
        const doc = new PDFDocument({
          size: 'LETTER',
          layout: 'portrait',
          margins: { top: 28, bottom: 28, left: 28, right: 28 },
          info: { Title: `Plan de Evaluación — ${cs?.subject_name || ''}` }
        })

        const margin = doc.page.margins.left
        const usableW = doc.page.width - margin * 2
        let y = drawInstitutionalHeader(doc, {
          title: `PLAN DE EVALUACIÓN — ${momentLabel.toUpperCase()}`,
          subtitle: `Asignatura: ${cs?.subject_name || '—'}  ·  Grado/Sección: ${cs?.class_name || '—'}  ·  Docente: ${cs?.teacher_name || user.username}`,
          rightTop: 'Año Escolar 2026-2027',
          rightBottom: `Emitido: ${fmtNowVE()}`
        })

        // Table Header
        const cols = [
          { label: 'COL', w: 32, align: 'center' },
          { label: 'TEMA / COMPETENCIA', w: 185, align: 'left' },
          { label: 'ACTIVIDAD / ESTRATEGIA', w: 155, align: 'left' },
          { label: 'PONDERACIÓN', w: 72, align: 'center' },
          { label: 'FECHA', w: 58, align: 'center' },
          { label: 'INSTRUMENTO', w: 54, align: 'center' }
        ]
        doc.rect(margin, y, usableW, 22).fill(PALETTE.headerBg)
        let x = margin
        for (const c of cols) {
          doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.5)
            .text(c.label, x + 4, y + 7, { width: c.w - 8, align: c.align })
          x += c.w
        }
        y += 22

        if (!items.length) {
          doc.rect(margin, y, usableW, 34).fillAndStroke('#FFFFFF', PALETTE.border)
          doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(8.5)
            .text('No hay evaluaciones registradas para este momento académico.', margin, y + 12, { width: usableW, align: 'center' })
          y += 34
        } else {
          items.forEach((it, idx) => {
            const rowH = 38
            const bg = idx % 2 === 1 ? PALETTE.zebraBg : '#FFFFFF'
            doc.rect(margin, y, usableW, rowH).fillAndStroke(bg, PALETTE.border)
            const vals = [
              `C${it.slot_index}\n#${it.item_code || ''}`,
              it.topic_competency || it.short_label || '—',
              it.activity_name || '—',
              `${it.max_points || 0} Pts\n${it.weight_percent || 0}%`,
              it.evaluation_date ? String(it.evaluation_date).slice(0, 10) : 'Por definir',
              it.instrument_file_name || it.instrument_external_url ? 'Adjunto' : 'Sin adj.'
            ]
            let cx = margin
            cols.forEach((c, ci) => {
              if (ci > 0) doc.moveTo(cx, y).lineTo(cx, y + rowH).lineWidth(0.4).strokeColor(PALETTE.border).stroke()
              doc.fillColor(PALETTE.ink).font(ci === 0 || ci === 3 ? 'Helvetica-Bold' : 'Helvetica').fontSize(7.5)
                .text(vals[ci], cx + 4, y + 6, { width: c.w - 8, height: rowH - 8, align: c.align, ellipsis: true })
              cx += c.w
            })
            y += rowH
          })
        }

        // Totals Bar
        y += 10
        doc.roundedRect(margin, y, usableW, 28, 4).fillAndStroke(PALETTE.accentSoft, PALETTE.border)
        const evalPts = summary.evaluated_points ?? items.reduce((a, b) => a + Number(b.max_points || 0), 0)
        const evalPct = summary.evaluated_percent ?? items.reduce((a, b) => a + Number(b.weight_percent || 0), 0)
        const remPts = Math.max(0, 20 - evalPts)
        const remPct = Math.max(0, 100 - evalPct)

        doc.fillColor(PALETTE.ink).font('Helvetica-Bold').fontSize(8.5)
          .text(`Planificado / Evaluado: ${evalPts} Pts (${evalPct}%)`, margin + 12, y + 9, { width: 190 })
          .text('Total Momento: 20 Pts (100%)', margin + 205, y + 9, { width: 160, align: 'center' })
          .text(`Por Evaluar: ${remPts} Pts (${remPct}%)`, margin + usableW - 180, y + 9, { width: 168, align: 'right' })

        // Signatures
        const sigY = doc.page.height - doc.page.margins.bottom - 24
        doc.moveTo(margin + 30, sigY).lineTo(margin + 215, sigY).lineWidth(0.7).strokeColor(PALETTE.borderStrong).stroke()
        doc.moveTo(margin + usableW - 215, sigY).lineTo(margin + usableW - 30, sigY).lineWidth(0.7).strokeColor(PALETTE.borderStrong).stroke()
        doc.fillColor(PALETTE.muted).font('Helvetica').fontSize(7.5)
          .text('Firma del Docente', margin + 30, sigY + 5, { width: 185, align: 'center' })
          .text('Coordinación Pedagógica / Control de Estudios', margin + usableW - 215, sigY + 5, { width: 185, align: 'center' })

        return doc
      })
    } catch (err) {
      console.error('[PDF /evaluation-plan] Error:', err)
      if (!res.headersSent) {
        return res.status(err.code || 500).json({ error: err.message || 'Error generando plan de evaluación PDF' })
      }
    }
  })

  // 4. NATIVE VECTOR PROPUESTA COMERCIAL & ANÁLISIS DE COSTOS SAAS PDF (Admin / Coordinación)
  app.get('/reports-pdf/commercial-proposal', async (req, res) => {
    try {
      const user = await authenticateExpressRequest(app, req)
      if (!user) return res.status(401).json({ error: 'Sesión requerida.' })
      if (!['admin', 'control_estudio', 'coordinator'].includes(user.role)) {
        return res.status(403).json({ error: 'Solo Dirección, Administración o Control de Estudios puede descargar la Propuesta Comercial SaaS.' })
      }

      return await sendPdfDocument(res, 'Propuesta_Comercial_SaaS_Colegio_Santa_Luisa_2026.pdf', () => {
        const doc = new PDFDocument({
          size: 'LETTER',
          layout: 'portrait',
          margins: { top: 32, bottom: 32, left: 36, right: 36 },
          info: { Title: 'Propuesta Comercial y Plan de Negocios SaaS — EduCore Santa Luisa' }
        })

        const margin = doc.page.margins.left
        const usableW = doc.page.width - margin * 2

        let y = drawInstitutionalHeader(doc, {
          title: 'PROPUESTA COMERCIAL Y MODELO SAAS DE INFRAESTRUCTURA',
          subtitle: 'Plataforma Integral de Gestión Escolar (MPPE · Dual 1–20 / C-P-I · 2FA Telegram · Reportes Vectoriales)',
          rightTop: 'Edición Ejecutiva 2026',
          rightBottom: `Emitido: ${fmtNowVE()}`
        })

        const sectionTitle = (num, text) => {
          y += 8
          doc.rect(margin, y, usableW, 20).fill(PALETTE.headerBg)
          doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(9.5)
            .text(`${num}. ${text}`, margin + 8, y + 5.5)
          y += 26
        }

        const paragraph = (text) => {
          doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(8.8)
            .text(text, margin, y, { width: usableW, align: 'justify', lineGap: 2.5 })
          y = doc.y + 6
        }

        sectionTitle('1', 'RESUMEN EJECUTIVO Y PROPUESTA DE VALOR')
        paragraph(
          'La Plataforma de Gestión Escolar desarrollada para la U.E. Colegio "Santa Luisa" (Código DEA S0098D0101) transforma la operación académica, administrativa y financiera en un ecosistema digital auditable, multi-rol y normativamente alineado con el MPPE de Venezuela. Combina control estricto RBAC, autenticación de doble factor sin costo vía Telegram Bot (@SantaLuisaAuthBot), evaluación dual (vigesimal 1–20 en Media General y cualitativa C/P/I -> A–E en Inicial y Primaria), detección inteligente de colisiones horarias y emisión de reportes PDF vectoriales de grado oficial.'
        )

        sectionTitle('2', 'MÓDULOS CLAVE IMPLEMENTADOS (PRODUCCIÓN v2.0)')
        const bullets = [
          'Identidad y Seguridad Bancaria: Correo institucional obligatorio, cambio forzado de clave, 2FA nativo vía Telegram (costo $0/SMS) y trazabilidad forense de auditoría.',
          'Panel Docente Aislado (Zero-Leak RBAC): Plan de Evaluación por Momentos (1er/2do/3er), Sábana Lineal C1–C10 con Acrónimos Permitidos, Boletas de Especialistas (Preescolar–6to), Distinciones, Incidencias, Video-Exámenes y Mensajería Directa.',
          'Control de Horarios y Colisiones: 3 vistas especializadas (Media General 24h, Inicial/Primaria 10h, Grado Profesor Guía 3er Año 40h), borrador imprimible en blanco para lápiz y validador automático de colisiones con soporte de rotación paralela G1/G2.',
          'Cobranzas Bimoneda (USD/VES) y Solvencia: Conciliación referenciada al BCV, emisión de constancias con QR de verificación pública y bloqueo de fuga financiera hacia roles docentes.'
        ]
        for (const b of bullets) {
          doc.fillColor(PALETTE.ink).font('Helvetica').fontSize(8.4)
            .text(`•  ${b}`, margin + 6, y, { width: usableW - 10, lineGap: 2 })
          y = doc.y + 4
        }

        sectionTitle('3', 'MATRIZ DE PLANES SAAS (MODELO COMERCIAL MULTI-COLEGIO)')
        const plans = [
          ['Plan / Nivel', 'Matrícula', 'Infraestructura', 'Mensualidad USD', 'Setup Inicial'],
          ['Esencial (Colegio Pequeño)', 'Hasta 250 est.', 'VPS Compartido + Caddy SSL', '$99 / mes', '$350'],
          ['Institucional (Santa Luisa)', '251 – 800 est.', 'VPS Dedicado 4vCPU / Amplify', '$199 / mes', '$650'],
          ['Consorcio / Red Educativa', '801 – 2.500+ est.', 'Multi-Tenant HA + Backups S3', '$390 / mes', '$1.200']
        ]
        const pCols = [155, 88, 142, 80, 75]
        plans.forEach((row, ri) => {
          const rh = ri === 0 ? 20 : 19
          doc.rect(margin, y, usableW, rh).fillAndStroke(ri === 0 ? PALETTE.subHeaderBg : (ri % 2 === 0 ? PALETTE.zebraBg : '#FFFFFF'), PALETTE.border)
          let cx = margin
          row.forEach((cell, ci) => {
            doc.fillColor(PALETTE.ink).font(ri === 0 || ci === 0 ? 'Helvetica-Bold' : 'Helvetica').fontSize(7.8)
              .text(cell, cx + 5, y + 6, { width: pCols[ci] - 10, align: ci >= 3 ? 'right' : 'left' })
            cx += pCols[ci]
          })
          y += rh
        })

        y += 8
        sectionTitle('4', 'COMPARATIVA DE COSTOS DE INFRAESTRUCTURA (VPS vs AWS AMPLIFY GEN 3)')
        const infra = [
          ['Componente', 'Escenario A: VPS (Hetzner/DO)', 'Escenario B: AWS Amplify Gen 3', 'Observación Operativa'],
          ['Cómputo Full-Stack', '$12 – $24 / mes (4 vCPU, 8 GB)', '$0 (Preview/Basic) – $45 / mes', 'Nuxt SSR + Feathers API'],
          ['PostgreSQL 16 + Redis', 'Incluido en Docker del VPS', 'Managed Postgres (Basic $0)', 'Backups automáticos diarios'],
          ['TLS / Subdominios', '$0 (Caddy Let\'s Encrypt auto)', '$0 (AWS Certificate Manager)', 'colegio.midominio.com'],
          ['2FA Mensajería OTP', '$0 (Telegram Bot API)', '$0 (Telegram Bot API)', 'Ahorra $60–$180/mes en SMS'],
          ['TOTAL ESTIMADO / MES', '$14 – $28 / mes (Margen >85%)', '$0 – $55 / mes (Auto-escala)', 'Alta rentabilidad SaaS']
        ]
        const iCols = [115, 145, 145, 135]
        infra.forEach((row, ri) => {
          const rh = ri === 0 ? 20 : 19
          const isTotal = ri === infra.length - 1
          doc.rect(margin, y, usableW, rh).fillAndStroke(ri === 0 ? PALETTE.subHeaderBg : (isTotal ? PALETTE.accentSoft : '#FFFFFF'), PALETTE.border)
          let cx = margin
          row.forEach((cell, ci) => {
            doc.fillColor(PALETTE.ink).font(ri === 0 || isTotal || ci === 0 ? 'Helvetica-Bold' : 'Helvetica').fontSize(7.4)
              .text(cell, cx + 4, y + 6, { width: iCols[ci] - 8 })
            cx += iCols[ci]
          })
          y += rh
        })

        // Footer
        const footY = doc.page.height - doc.page.margins.bottom - 18
        doc.moveTo(margin, footY - 4).lineTo(margin + usableW, footY - 4).lineWidth(0.6).strokeColor(PALETTE.border).stroke()
        doc.fillColor(PALETTE.subtle).font('Helvetica').fontSize(7)
          .text('Documento vectorial confidencial · Generado nativamente por Plataforma Escolar U.E. Colegio "Santa Luisa" (PDFKit Engine)', margin, footY, { width: usableW, align: 'center' })

        return doc
      })
    } catch (err) {
      console.error('[PDF /commercial-proposal] Error:', err)
      if (!res.headersSent) {
        return res.status(err.code || 500).json({ error: err.message || 'Error generando propuesta comercial PDF' })
      }
    }
  })
}
