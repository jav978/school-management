const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const PDFDocument = require('pdfkit')
const QRCode = require('qrcode')
const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')
const { capturePreviousState, recordAuditLog } = require('../hooks/audit')
const { resolveTeacherId, getTeacherClassSubjects } = require('../lib/teacher-scope')

const LOGO_COLEGIO_PATHS = [
  path.resolve(__dirname, '../../assets/logocolegio.png'),
  path.resolve(__dirname, '../../../frontend/public/logocolegio.png')
]
const LOGO_MPPE_PATH = path.resolve(__dirname, '../../assets/logomppe.png')
const DEFAULT_VERIFY_ORIGIN = process.env.FRONTEND_URL || 'https://preview-aiq6--school-management.amplify.app'

const INSTRUMENT_TYPE_LABELS = {
  lista_cotejo: 'Lista de Cotejo',
  escala_estimacion: 'Escala de Estimación',
  rubrica_analitica: 'Rúbrica Analítica',
  rubrica_holistica: 'Rúbrica Holística',
  guia_observacion: 'Guía de Observación / Registro Descriptivo',
  prueba_escrita: 'Tabla de Especificaciones (Prueba Escrita)'
}

const EVALUATION_TYPE_LABELS = {
  infografia: 'Infografía',
  exposicion: 'Exposición / Presentación Oral',
  maqueta: 'Maqueta / Modelo Tridimensional',
  cuadro_comparativo: 'Cuadro Comparativo',
  cuaderno: 'Revisión de Cuaderno / Portafolio',
  mapa_mental: 'Mapa Mental / Mapa Conceptual',
  taller_practico: 'Taller Práctico / Laboratorio',
  trabajo_escrito: 'Trabajo Escrito / Ensayo / Informe',
  debate_dramatizacion: 'Debate / Mesa Redonda / Dramatización',
  proyecto_aprendizaje: 'Proyecto de Aprendizaje (PA) / Socioproductivo',
  lectura_produccion: 'Lectura / Dictado / Producción Escrita',
  observacion_aula: 'Observación Continua de Aula',
  examen_abierto: 'Prueba Escrita — Examen Abierto (Desarrollo)',
  examen_mixto: 'Prueba Escrita — Examen Mixto (Objetivo + Desarrollo)',
  demostracion_practica: 'Demostración Física / Artística / Deportiva',
  rasgos_personales: 'Rasgos Personales y Formativos (Ser y Convivir · MPPE)'
}

const LEVEL_LABELS = {
  inicial: 'Educación Inicial',
  primaria: 'Educación Primaria (1er a 6to Grado)',
  media_general: 'Educación Media General (1er a 5to Año)',
  todos: 'Educación Básica y Media General'
}

function findExistingPath(paths) {
  for (const p of paths) {
    if (p && fs.existsSync(p)) return p
  }
  return null
}

function parseJsonField(val, fallback = []) {
  if (Array.isArray(val) || (val && typeof val === 'object')) return val
  if (typeof val === 'string') {
    try { return JSON.parse(val) } catch (_) { return fallback }
  }
  return fallback
}

function fmtDate(val) {
  if (!val) return '____/____/______'
  const str = String(val).trim()
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (match) return `${match[3]}/${match[2]}/${match[1]}`
  const d = new Date(str)
  if (isNaN(d.getTime())) return str
  const pad = n => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

async function buildInstrumentPdf({ instrument, inst, students = [], printMode = 'sheet', verificationCode, verifyUrl }) {
  const qrBuffer = await QRCode.toBuffer(verifyUrl || DEFAULT_VERIFY_ORIGIN, {
    type: 'png',
    width: 130,
    margin: 1,
    color: { dark: '#0F172A', light: '#FFFFFF' }
  }).catch(() => null)

  const criteria = parseJsonField(instrument.criteria_json, []).filter(c => c && c.selected !== false && String(c.label || '').trim())
  const scaleLabels = parseJsonField(instrument.scale_labels_json, [])
  const groups = parseJsonField(instrument.groups_json, [])
  const traits = parseJsonField(instrument.traits_json, []).filter(t => t && t.selected !== false && String(t.label || '').trim())
  const includeTraits = Boolean(instrument.include_traits) && traits.length > 0 && instrument.evaluation_type !== 'rasgos_personales'
  const traitsPts = Number(instrument.traits_points || 2)
  const weightPct = Number(instrument.weight_percent || Math.round((Number(instrument.max_points || 20) / 20) * 1000) / 10)
  const maxPts = Number(instrument.max_points || Number(((weightPct * 20) / 100).toFixed(2)))
  const isQualitative = instrument.grading_scale === 'cualitativa_cpi'
  const isGroup = instrument.work_mode === 'grupal'
  const isRoster = printMode === 'roster'
  const isLandscape = isRoster || instrument.instrument_type === 'rubrica_analitica'

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: isLandscape ? 'landscape' : 'portrait',
      margins: { top: 28, bottom: 28, left: 32, right: 32 },
      info: {
        Title: `${instrument.title || 'Instrumento de Evaluación'} — ${inst.name || 'Institución Educativa'}`,
        Author: inst.name || 'Control de Estudios',
        Subject: `Instrumento Evaluativo MPPE (${INSTRUMENT_TYPE_LABELS[instrument.instrument_type] || instrument.instrument_type})`
      }
    })

    const chunks = []
    doc.on('data', c => chunks.push(c))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)

    const margin = 32
    const pageW = doc.page.width - margin * 2

    const drawHeader = (pageTitle) => {
      const startY = 24
      const logoPath = findExistingPath(LOGO_COLEGIO_PATHS)
      if (logoPath) {
        try { doc.image(logoPath, margin, startY, { fit: [42, 42] }) } catch (_) {}
      }
      if (fs.existsSync(LOGO_MPPE_PATH)) {
        try { doc.image(LOGO_MPPE_PATH, margin + pageW - 42, startY, { fit: [42, 42] }) } catch (_) {}
      }

      doc.fillColor('#334155').font('Helvetica-Bold').fontSize(7.2)
        .text('REPÚBLICA BOLIVARIANA DE VENEZUELA · MINISTERIO DEL PODER POPULAR PARA LA EDUCACIÓN', margin + 48, startY + 1, { width: pageW - 96, align: 'center' })
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(11.5)
        .text(String(inst.legal_name || inst.name || 'U.E. COLEGIO "SANTA LUISA"').toUpperCase(), margin + 48, startY + 11, { width: pageW - 96, align: 'center' })
      const meta = [
        inst.rif ? `R.I.F. ${inst.rif}` : null,
        inst.dea_code ? `DEA: ${inst.dea_code}` : null,
        `Año Escolar ${instrument.academic_year || inst.academic_year_label || '2026-2027'}`,
        instrument.term_label || '1er Momento'
      ].filter(Boolean).join('  •  ')
      doc.fillColor('#475569').font('Helvetica').fontSize(7.2)
        .text(meta, margin + 48, startY + 26, { width: pageW - 96, align: 'center' })

      const barY = startY + 43
      doc.rect(margin, barY, pageW, 18).fill('#0F172A')
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.2)
        .text(pageTitle.toUpperCase(), margin + 8, barY + 5, { width: pageW - 165, lineBreak: false })
      doc.fillColor('#CBD5E1').font('Helvetica-Bold').fontSize(7.2)
        .text(`MODALIDAD: ${isGroup ? 'TRABAJO GRUPAL' : 'EVALUACIÓN INDIVIDUAL'}`, margin + pageW - 160, barY + 5.5, { width: 152, align: 'right', lineBreak: false })

      return barY + 23
    }

    const drawMetaBox = (y) => {
      const boxH = 54
      doc.rect(margin, y, pageW, boxH).fill('#F8FAFC').strokeColor('#CBD5E1').lineWidth(0.65).stroke()
      const colW = pageW / 3
      const rows = [
        [
          ['INSTRUMENTO MPPE', INSTRUMENT_TYPE_LABELS[instrument.instrument_type] || instrument.instrument_type],
          ['ESTRATEGIA / PRODUCTO', EVALUATION_TYPE_LABELS[instrument.evaluation_type] || instrument.evaluation_type],
          ['PONDERACIÓN / ESCALA MPPE', isQualitative ? 'Cualitativa MPPE (C · P · I)' : `${weightPct}% = ${maxPts} pts (Base 20 pts)`]
        ],
        [
          ['ÁREA / MATERIA', instrument.subject_name || 'Área Académica'],
          ['GRADO / AÑO Y SECCIÓN', instrument.class_name || LEVEL_LABELS[instrument.education_level] || 'Educación Básica / Media'],
          ['DOCENTE / FECHA', `${instrument.teacher_name || 'Docente Titular'} · ${fmtDate(instrument.evaluation_date)}`]
        ]
      ]
      rows.forEach((r, rIdx) => {
        r.forEach(([lbl, val], cIdx) => {
          const cx = margin + cIdx * colW + 7
          const cy = y + 5 + rIdx * 25
          doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(6.2).text(lbl, cx, cy, { width: colW - 14, lineBreak: false })
          doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(7.8).text(String(val || '—'), cx, cy + 9, { width: colW - 14, ellipsis: true, lineBreak: false })
        })
      })
      y += boxH + 6

      // Topic / Title strip (dynamic height so long titles never touch borders)
      const topicTxt = [instrument.title, instrument.topic].filter(Boolean).join(' — ') || '—'
      const topicTextH = doc.font('Helvetica').fontSize(7.8).heightOfString(topicTxt, { width: pageW - 14, lineGap: 1.4 })
      const topicBoxH = Math.max(26, Math.min(44, topicTextH + 16))
      doc.rect(margin, y, pageW, topicBoxH).strokeColor('#CBD5E1').lineWidth(0.55).stroke()
      doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(6.2)
        .text('TÍTULO / CONTENIDO A EVALUAR', margin + 7, y + 4, { lineBreak: false })
      doc.fillColor('#0F172A').font('Helvetica').fontSize(7.8)
        .text(topicTxt, margin + 7, y + 13, { width: pageW - 14, height: topicBoxH - 15, lineGap: 1.4, ellipsis: true })
      return y + topicBoxH + 5
    }

    const drawFooter = () => {
      const prevBottom = doc.page.margins.bottom
      doc.page.margins.bottom = 0
      try {
        const fy = doc.page.height - 64
        doc.moveTo(margin, fy - 4).lineTo(margin + pageW, fy - 4).strokeColor('#CBD5E1').lineWidth(0.5).stroke()

        const sigW = (pageW - 76) / 2
        doc.moveTo(margin + 12, fy + 26).lineTo(margin + sigW - 20, fy + 26).strokeColor('#475569').lineWidth(0.75).stroke()
        doc.fillColor('#334155').font('Helvetica-Bold').fontSize(7)
          .text('FIRMA DEL DOCENTE', margin + 12, fy + 29, { width: sigW - 32, align: 'center', lineBreak: false })

        doc.moveTo(margin + sigW + 12, fy + 26).lineTo(margin + sigW * 2 - 20, fy + 26).strokeColor('#475569').lineWidth(0.75).stroke()
        doc.fillColor('#334155').font('Helvetica-Bold').fontSize(7)
          .text(isRoster ? 'CONTROL DE ESTUDIOS / SELLO' : 'FIRMA DEL ESTUDIANTE / REPRESENTANTE', margin + sigW + 12, fy + 29, { width: sigW - 32, align: 'center', lineBreak: false })

        if (qrBuffer) {
          const qrX = margin + pageW - 50
          doc.image(qrBuffer, qrX, fy - 1, { width: 46, height: 46 })
          doc.fillColor('#475569').font('Helvetica-Bold').fontSize(5.5)
            .text(verificationCode, qrX - 12, fy + 46, { width: 70, align: 'center', lineBreak: false })
        }
      } finally {
        doc.page.margins.bottom = prevBottom
      }
    }

    // ==================== MODE 1: SECTION ROSTER MATRIX ====================
    if (isRoster) {
      let y = drawHeader(`MATRIZ DE EVALUACIÓN POR SECCIÓN — ${INSTRUMENT_TYPE_LABELS[instrument.instrument_type] || 'INSTRUMENTO'}`)
      y = drawMetaBox(y)

      // Legend of Criteria (C1..Cn)
      const critCols = criteria.slice(0, 8)
      const legendText = critCols.map((c, i) => `I${i + 1}: ${c.label}${!isQualitative && c.points ? ` (${c.points} pts)` : ''}`).join('  |  ')
      doc.fillColor('#334155').font('Helvetica').fontSize(6.8)
        .text(legendText || 'Sin criterios definidos', margin, y, { width: pageW })
      y = doc.y + 6

      const numW = 24
      const nameW = 190
      const finalW = 54
      const obsW = 100
      const indW = critCols.length > 0 ? Math.floor((pageW - numW - nameW - finalW - obsW) / critCols.length) : 60

      const drawRosterHeader = (hy) => {
        let tx = margin
        doc.rect(margin, hy, pageW, 18).fill('#0F172A')
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7)
        doc.text('#', tx + 3, hy + 5.5, { width: numW - 6, align: 'center' }); tx += numW
        doc.text('APELLIDOS Y NOMBRES', tx + 4, hy + 5.5, { width: nameW - 8 }); tx += nameW
        critCols.forEach((c, idx) => {
          doc.text(`I${idx + 1}${!isQualitative && c.points ? `\n(${c.points}p)` : ''}`, tx + 1, hy + 2.5, { width: indW - 2, align: 'center' })
          tx += indW
        })
        doc.text(isQualitative ? 'LITERAL\n(C/P/I)' : `TOTAL\n/${maxPts}p (${weightPct}%)`, tx + 1, hy + 2.5, { width: finalW - 2, align: 'center' }); tx += finalW
        doc.text('OBSERVACIONES', tx + 4, hy + 5.5, { width: obsW - 8 })
        return hy + 18
      }

      y = drawRosterHeader(y)
      const rowsToPrint = students.length > 0
        ? students
        : Array.from({ length: 20 }, (_, i) => ({ full_name: '', idx: i + 1 }))

      for (let i = 0; i < rowsToPrint.length; i++) {
        if (y > doc.page.height - 82) {
          drawFooter()
          doc.addPage()
          y = drawHeader(`MATRIZ DE EVALUACIÓN POR SECCIÓN (CONT.)`)
          y = drawRosterHeader(y)
        }
        const stu = rowsToPrint[i]
        const rowH = 16
        if (i % 2 === 1) {
          doc.rect(margin, y, pageW, rowH).fill('#F8FAFC')
        }
        let tx = margin
        doc.rect(tx, y, numW, rowH).strokeColor('#CBD5E1').lineWidth(0.45).stroke()
        doc.fillColor('#475569').font('Helvetica').fontSize(7).text(String(i + 1), tx + 2, y + 4.5, { width: numW - 4, align: 'center' })
        tx += numW

        doc.rect(tx, y, nameW, rowH).strokeColor('#CBD5E1').lineWidth(0.45).stroke()
        doc.fillColor('#0F172A').font('Helvetica').fontSize(7.2)
          .text(stu.full_name || `${stu.last_name || ''} ${stu.first_name || ''}`.trim(), tx + 4, y + 4.5, { width: nameW - 8, ellipsis: true, lineBreak: false })
        tx += nameW

        for (let k = 0; k < critCols.length; k++) {
          doc.rect(tx, y, indW, rowH).strokeColor('#CBD5E1').lineWidth(0.45).stroke()
          tx += indW
        }
        doc.rect(tx, y, finalW, rowH).strokeColor('#CBD5E1').lineWidth(0.45).stroke()
        tx += finalW
        doc.rect(tx, y, obsW, rowH).strokeColor('#CBD5E1').lineWidth(0.45).stroke()
        y += rowH
      }
      drawFooter()
      doc.end()
      return
    }

    // ==================== MODE 2: STUDENT / GROUP EVALUATION SHEET ====================
    let y = drawHeader(`${INSTRUMENT_TYPE_LABELS[instrument.instrument_type] || 'INSTRUMENTO DE EVALUACIÓN'} — ${EVALUATION_TYPE_LABELS[instrument.evaluation_type] || ''}`)
    y = drawMetaBox(y)

    // Student or Group Identification Box
    if (isGroup) {
      const groupList = groups.length > 0 ? groups : [{ name: 'Equipo / Grupo Nº _____', members: [] }]
      const firstGroup = groupList[0]
      const membersList = Array.isArray(firstGroup.members) ? firstGroup.members : []
      const slots = Math.max(Number(instrument.group_size || 4), membersList.length, 3)
      const gRows = Math.ceil(slots / 2)
      const gBoxH = 18 + gRows * 16 + 4
      doc.rect(margin, y, pageW, gBoxH).strokeColor('#94A3B8').lineWidth(0.65).stroke()
      doc.rect(margin, y, pageW, 16).fill('#F1F5F9')
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(7.5)
        .text(`IDENTIFICACIÓN DEL EQUIPO (TRABAJO GRUPAL — ${slots} INTEGRANTES): ${firstGroup.name || ''}`, margin + 7, y + 4.5)
      let gy = y + 20
      const halfW = pageW / 2
      for (let i = 0; i < slots; i++) {
        const col = i % 2
        const r = Math.floor(i / 2)
        const mName = membersList[i]?.full_name || membersList[i] || '________________________________________'
        doc.fillColor('#1E293B').font('Helvetica').fontSize(7.6)
          .text(`${i + 1}. ${mName}`, margin + col * halfW + 8, gy + r * 16, { width: halfW - 16, ellipsis: true, lineBreak: false })
      }
      y += gBoxH + 8
    } else {
      const idBoxH = 26
      doc.rect(margin, y, pageW, idBoxH).strokeColor('#94A3B8').lineWidth(0.65).stroke()
      doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(6.2).text('ESTUDIANTE (APELLIDOS Y NOMBRES)', margin + 7, y + 3.5)
      doc.fillColor('#0F172A').font('Helvetica').fontSize(8.2).text('____________________________________________________________', margin + 7, y + 12.5)
      doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(6.2).text('C.I. / C.E.', margin + pageW - 150, y + 3.5)
      doc.fillColor('#0F172A').font('Helvetica').fontSize(8.2).text('____________________', margin + pageW - 150, y + 12.5)
      y += idBoxH + 8
    }

    // Optional instructions
    if (instrument.instructions) {
      doc.fillColor('#334155').font('Helvetica-Oblique').fontSize(7.5)
        .text(`Instrucciones: ${instrument.instructions}`, margin, y, { width: pageW })
      y = doc.y + 6
    }

    // Main Criteria Table adapted to Instrument Type
    if (instrument.instrument_type === 'rubrica_analitica') {
      const levels = scaleLabels.length >= 3 ? scaleLabels.slice(0, 4) : ['Sobresaliente (4)', 'Satisfactorio (3)', 'En Proceso (2)', 'Inicial (1)']
      const critW = 145
      const ptsW = isQualitative ? 0 : 42
      const lvW = Math.floor((pageW - critW - ptsW) / levels.length)

      // Header
      let tx = margin
      doc.rect(margin, y, pageW, 20).fill('#0F172A')
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.2)
      doc.text('CRITERIO / INDICADOR', tx + 5, y + 6, { width: critW - 10 }); tx += critW
      levels.forEach(lv => {
        doc.text(lv.toUpperCase(), tx + 3, y + 6, { width: lvW - 6, align: 'center' })
        tx += lvW
      })
      if (!isQualitative) {
        doc.text('PTS', tx + 2, y + 6, { width: ptsW - 4, align: 'center' })
      }
      y += 20

      for (const c of criteria) {
        const descs = Array.isArray(c.levels) ? c.levels : []
        const rowH = 44
        if (y + rowH > doc.page.height - 86) {
          drawFooter()
          doc.addPage()
          y = drawHeader(`${instrument.title} (CONT.)`)
        }
        tx = margin
        doc.rect(tx, y, critW, rowH).strokeColor('#CBD5E1').lineWidth(0.55).stroke()
        doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(7.4)
          .text(c.label, tx + 5, y + 5, { width: critW - 10, height: rowH - 8 })
        tx += critW

        for (let k = 0; k < levels.length; k++) {
          doc.rect(tx, y, lvW, rowH).strokeColor('#CBD5E1').lineWidth(0.55).stroke()
          doc.fillColor('#334155').font('Helvetica').fontSize(6.6)
            .text(descs[k] || '☐', tx + 4, y + 5, { width: lvW - 8, height: rowH - 8 })
          tx += lvW
        }
        if (!isQualitative) {
          doc.rect(tx, y, ptsW, rowH).strokeColor('#CBD5E1').lineWidth(0.55).stroke()
          doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(7.5)
            .text(`___/${c.points || 0}`, tx + 2, y + 16, { width: ptsW - 4, align: 'center' })
        }
        y += rowH
      }
    } else if (instrument.instrument_type === 'lista_cotejo') {
      const numW = 24
      const ptsW = isQualitative ? 0 : 52
      const chkW = 46
      const critW = pageW - numW - ptsW - chkW * 2

      let tx = margin
      doc.rect(margin, y, pageW, 18).fill('#0F172A')
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.2)
      doc.text('Nº', tx + 2, y + 5.5, { width: numW - 4, align: 'center' }); tx += numW
      doc.text('INDICADORES / CRITERIOS A VERIFICAR', tx + 5, y + 5.5, { width: critW - 10 }); tx += critW
      doc.text('SÍ', tx + 2, y + 5.5, { width: chkW - 4, align: 'center' }); tx += chkW
      doc.text('NO', tx + 2, y + 5.5, { width: chkW - 4, align: 'center' }); tx += chkW
      if (!isQualitative) doc.text('PUNTOS', tx + 2, y + 5.5, { width: ptsW - 4, align: 'center' })
      y += 18

      criteria.forEach((c, idx) => {
        const rowH = 24
        tx = margin
        if (idx % 2 === 1) doc.rect(margin, y, pageW, rowH).fill('#F8FAFC')
        doc.rect(tx, y, numW, rowH).strokeColor('#CBD5E1').lineWidth(0.5).stroke()
        doc.fillColor('#475569').font('Helvetica-Bold').fontSize(7.5).text(String(idx + 1), tx + 2, y + 8, { width: numW - 4, align: 'center' }); tx += numW
        doc.rect(tx, y, critW, rowH).strokeColor('#CBD5E1').lineWidth(0.5).stroke()
        doc.fillColor('#0F172A').font('Helvetica').fontSize(7.8).text(c.label, tx + 5, y + 6, { width: critW - 10 }); tx += critW
        doc.rect(tx, y, chkW, rowH).strokeColor('#CBD5E1').lineWidth(0.5).stroke()
        doc.rect(tx + chkW / 2 - 5, y + 7, 10, 10).strokeColor('#475569').lineWidth(0.75).stroke(); tx += chkW
        doc.rect(tx, y, chkW, rowH).strokeColor('#CBD5E1').lineWidth(0.5).stroke()
        doc.rect(tx + chkW / 2 - 5, y + 7, 10, 10).strokeColor('#475569').lineWidth(0.75).stroke(); tx += chkW
        if (!isQualitative) {
          doc.rect(tx, y, ptsW, rowH).strokeColor('#CBD5E1').lineWidth(0.5).stroke()
          doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(7.5).text(`___ / ${c.points || 0}`, tx + 2, y + 8, { width: ptsW - 4, align: 'center' })
        }
        y += rowH
      })
    } else if (instrument.instrument_type === 'prueba_escrita') {
      const numW = 28
      const ptsW = 68
      const obtW = 68
      const critW = pageW - numW - ptsW - obtW

      let tx = margin
      doc.rect(margin, y, pageW, 18).fill('#0F172A')
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.2)
      doc.text('ÍTEM', tx + 2, y + 5.5, { width: numW - 4, align: 'center' }); tx += numW
      doc.text('ESPECIFICACIÓN / REACTIVO / CRITERIO DE CORRECCIÓN', tx + 5, y + 5.5, { width: critW - 10 }); tx += critW
      doc.text('VALOR MÁX.', tx + 2, y + 5.5, { width: ptsW - 4, align: 'center' }); tx += ptsW
      doc.text('OBTENIDO', tx + 2, y + 5.5, { width: obtW - 4, align: 'center' })
      y += 18

      criteria.forEach((c, idx) => {
        const rowH = 26
        tx = margin
        if (idx % 2 === 1) doc.rect(margin, y, pageW, rowH).fill('#F8FAFC')
        doc.rect(tx, y, numW, rowH).strokeColor('#CBD5E1').lineWidth(0.5).stroke()
        doc.fillColor('#475569').font('Helvetica-Bold').fontSize(7.5).text(String(idx + 1), tx + 2, y + 9, { width: numW - 4, align: 'center' }); tx += numW
        doc.rect(tx, y, critW, rowH).strokeColor('#CBD5E1').lineWidth(0.5).stroke()
        doc.fillColor('#0F172A').font('Helvetica').fontSize(8).text(c.label, tx + 5, y + 7, { width: critW - 10 }); tx += critW
        doc.rect(tx, y, ptsW, rowH).strokeColor('#CBD5E1').lineWidth(0.5).stroke()
        doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(8).text(`${c.points || 0} pts`, tx + 2, y + 9, { width: ptsW - 4, align: 'center' }); tx += ptsW
        doc.rect(tx, y, obtW, rowH).strokeColor('#CBD5E1').lineWidth(0.5).stroke()
        y += rowH
      })
    } else if (isQualitative && criteria.some(c => Array.isArray(c.levels) && c.levels.length >= 3)) {
      // Escala de Estimación Cualitativa MPPE con Observaciones Descriptivas (C / P / I)
      const numW = 22
      const indW = Math.round((pageW - numW) * 0.28)
      const descW = Math.floor((pageW - numW - indW) / 3)
      const lastW = pageW - numW - indW - descW * 2

      const drawCpiHeader = (hy) => {
        let hx = margin
        doc.rect(margin, hy, pageW, 22).fill('#0F172A')
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(6.6)
        doc.text('Nº', hx + 2, hy + 7, { width: numW - 4, align: 'center' }); hx += numW
        doc.text('TEMA / INDICADORES A EVALUAR', hx + 4, hy + 7, { width: indW - 8 }); hx += indW
        doc.text('CONSOLIDADO (C)\nObservación Descriptiva', hx + 3, hy + 3.5, { width: descW - 6, align: 'center' }); hx += descW
        doc.text('EN PROCESO (P)\nObservación Descriptiva', hx + 3, hy + 3.5, { width: descW - 6, align: 'center' }); hx += descW
        doc.text('INICIADO (I)\nObservación Descriptiva', hx + 3, hy + 3.5, { width: lastW - 6, align: 'center' })
        return hy + 22
      }

      y = drawCpiHeader(y)

      criteria.forEach((c, idx) => {
        const descs = Array.isArray(c.levels) ? c.levels : []
        const indText = c.topic ? `${c.topic}\n${c.label}` : String(c.label || '')
        const dC = String(descs[0] || '')
        const dP = String(descs[1] || '')
        const dI = String(descs[2] || '')

        doc.font('Helvetica').fontSize(6.6)
        const hInd = doc.heightOfString(indText, { width: indW - 8, lineGap: 1.2 })
        const hC = doc.heightOfString(dC, { width: descW - 8, lineGap: 1.2 })
        const hP = doc.heightOfString(dP, { width: descW - 8, lineGap: 1.2 })
        const hI = doc.heightOfString(dI, { width: lastW - 8, lineGap: 1.2 })
        const rowH = Math.max(30, Math.ceil(Math.max(hInd, hC, hP, hI)) + 11)

        if (y + rowH > doc.page.height - 82) {
          drawFooter()
          doc.addPage()
          y = drawHeader(`${instrument.title} (CONT.)`)
          y = drawCpiHeader(y)
        }

        let tx = margin
        if (idx % 2 === 1) doc.rect(margin, y, pageW, rowH).fill('#F8FAFC')

        doc.rect(tx, y, numW, rowH).strokeColor('#CBD5E1').lineWidth(0.5).stroke()
        doc.fillColor('#334155').font('Helvetica-Bold').fontSize(7.2)
          .text(String(idx + 1), tx + 2, y + Math.max(6, (rowH - 9) / 2), { width: numW - 4, align: 'center' })
        tx += numW

        doc.rect(tx, y, indW, rowH).strokeColor('#CBD5E1').lineWidth(0.5).stroke()
        if (c.topic) {
          doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(6.7)
            .text(String(c.topic), tx + 4, y + 4.5, { width: indW - 8, lineGap: 1 })
          const afterTopicY = doc.y + 1.5
          doc.fillColor('#334155').font('Helvetica').fontSize(6.4)
            .text(String(c.label || ''), tx + 4, afterTopicY, { width: indW - 8, height: Math.max(8, y + rowH - afterTopicY - 3), lineGap: 1.1 })
        } else {
          doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(6.6)
            .text(String(c.label || ''), tx + 4, y + 5, { width: indW - 8, height: rowH - 8, lineGap: 1.1 })
        }
        tx += indW

        const colDefs = [[descW, dC], [descW, dP], [lastW, dI]]
        for (const [cw, txt] of colDefs) {
          doc.rect(tx, y, cw, rowH).strokeColor('#CBD5E1').lineWidth(0.5).stroke()
          doc.fillColor('#1E293B').font('Helvetica').fontSize(6.5)
            .text(txt, tx + 4, y + 5, { width: cw - 8, height: rowH - 8, lineGap: 1.15 })
          tx += cw
        }
        y += rowH
      })
    } else {
      // Escala de Estimación, Guía de Observación, Rúbrica Holística
      const cols = isQualitative
        ? ['C', 'P', 'I', 'NE']
        : (scaleLabels.length >= 3 ? scaleLabels.slice(0, 4).map(s => s.split(' ')[0]) : ['Exc', 'Bue', 'Reg', 'Mej'])
      const numW = 24
      const ptsW = isQualitative ? 0 : 48
      const colOptW = 36
      const critW = pageW - numW - ptsW - colOptW * cols.length

      let tx = margin
      doc.rect(margin, y, pageW, 18).fill('#0F172A')
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7)
      doc.text('Nº', tx + 2, y + 5.5, { width: numW - 4, align: 'center' }); tx += numW
      doc.text('INDICADORES / CRITERIOS A EVALUAR', tx + 5, y + 5.5, { width: critW - 10 }); tx += critW
      cols.forEach(lbl => {
        doc.text(lbl.toUpperCase(), tx + 1, y + 5.5, { width: colOptW - 2, align: 'center' })
        tx += colOptW
      })
      if (!isQualitative) doc.text('PTS', tx + 2, y + 5.5, { width: ptsW - 4, align: 'center' })
      y += 18

      criteria.forEach((c, idx) => {
        const rowH = 25
        tx = margin
        if (idx % 2 === 1) doc.rect(margin, y, pageW, rowH).fill('#F8FAFC')
        doc.rect(tx, y, numW, rowH).strokeColor('#CBD5E1').lineWidth(0.5).stroke()
        doc.fillColor('#475569').font('Helvetica-Bold').fontSize(7.5).text(String(idx + 1), tx + 2, y + 8.5, { width: numW - 4, align: 'center' }); tx += numW
        doc.rect(tx, y, critW, rowH).strokeColor('#CBD5E1').lineWidth(0.5).stroke()
        doc.fillColor('#0F172A').font('Helvetica').fontSize(7.8).text(c.label, tx + 5, y + 6, { width: critW - 10 }); tx += critW
        for (let k = 0; k < cols.length; k++) {
          doc.rect(tx, y, colOptW, rowH).strokeColor('#CBD5E1').lineWidth(0.5).stroke()
          tx += colOptW
        }
        if (!isQualitative) {
          doc.rect(tx, y, ptsW, rowH).strokeColor('#CBD5E1').lineWidth(0.5).stroke()
          doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(7.5).text(`___/${c.points || 0}`, tx + 2, y + 8.5, { width: ptsW - 4, align: 'center' })
        }
        y += rowH
      })
    }

    // Optional Annex at end: MPPE Personal & Formative Traits (Ser y Convivir — 2 pts / 10%)
    if (includeTraits) {
      y += 8
      const neededH = 20 + 16 + traits.length * 16 + 20
      if (y + neededH > doc.page.height - 130) {
        drawFooter()
        doc.addPage()
        y = drawHeader(`${instrument.title} — RASGOS PERSONALES Y FORMATIVOS MPPE`)
      }
      doc.rect(margin, y, pageW, 16).fill('#1E293B')
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.4)
        .text(`RASGOS PERSONALES Y FORMATIVOS (SER Y CONVIVIR · MPPE) — VALOR: ${traitsPts} PTS (${Number((traitsPts * 5).toFixed(1))}%)`, margin + 7, y + 4.5)
      y += 16

      const tNumW = 22
      const tOptW = 26
      const tPtsW = 48
      const tLblW = pageW - tNumW - tOptW * 3 - tPtsW
      let tx = margin
      doc.rect(margin, y, pageW, 15).fill('#F1F5F9').strokeColor('#CBD5E1').lineWidth(0.5).stroke()
      doc.fillColor('#334155').font('Helvetica-Bold').fontSize(6.6)
      doc.text('Nº', tx + 2, y + 4.5, { width: tNumW - 4, align: 'center' }); tx += tNumW
      doc.text('RASGO ACTITUDINAL / FORMATIVO (LOE · MPPE)', tx + 4, y + 4.5, { width: tLblW - 8 }); tx += tLblW
      doc.text('S', tx + 1, y + 4.5, { width: tOptW - 2, align: 'center' }); tx += tOptW
      doc.text('AV', tx + 1, y + 4.5, { width: tOptW - 2, align: 'center' }); tx += tOptW
      doc.text('N', tx + 1, y + 4.5, { width: tOptW - 2, align: 'center' }); tx += tOptW
      doc.text('PUNTOS', tx + 1, y + 4.5, { width: tPtsW - 2, align: 'center' })
      y += 15

      traits.forEach((tr, idx) => {
        const rh = 16
        tx = margin
        if (idx % 2 === 1) doc.rect(margin, y, pageW, rh).fill('#F8FAFC')
        doc.rect(tx, y, tNumW, rh).strokeColor('#CBD5E1').lineWidth(0.45).stroke()
        doc.fillColor('#475569').font('Helvetica-Bold').fontSize(6.8).text(String(idx + 1), tx + 2, y + 4.5, { width: tNumW - 4, align: 'center' }); tx += tNumW
        doc.rect(tx, y, tLblW, rh).strokeColor('#CBD5E1').lineWidth(0.45).stroke()
        doc.fillColor('#0F172A').font('Helvetica').fontSize(6.8).text(tr.label, tx + 4, y + 4.5, { width: tLblW - 8, ellipsis: true, lineBreak: false }); tx += tLblW
        for (let k = 0; k < 3; k++) {
          doc.rect(tx, y, tOptW, rh).strokeColor('#CBD5E1').lineWidth(0.45).stroke()
          tx += tOptW
        }
        doc.rect(tx, y, tPtsW, rh).strokeColor('#CBD5E1').lineWidth(0.45).stroke()
        doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(6.8).text(`__/${Number(tr.points || 0.25)}`, tx + 1, y + 4.5, { width: tPtsW - 2, align: 'center' })
        y += rh
      })
    }

    // Final Score & Observations Summary Box (balanced ruled lines on A4)
    y += 10
    const availForObs = doc.page.height - y - 82
    const sumH = Math.min(92, Math.max(62, availForObs > 68 ? 78 : 62))
    if (y + sumH > doc.page.height - 74) {
      drawFooter()
      doc.addPage()
      y = drawHeader(`${instrument.title} — RESULTADO FINAL`)
    }
    const obsBoxW = pageW - 170
    doc.rect(margin, y, obsBoxW, sumH).strokeColor('#CBD5E1').lineWidth(0.6).stroke()
    doc.fillColor('#64748B').font('Helvetica-Bold').fontSize(6.5)
      .text('OBSERVACIONES PEDAGÓGICAS / RETROALIMENTACIÓN AL ESTUDIANTE', margin + 7, y + 5, { lineBreak: false })
    for (let ly = y + 22; ly <= y + sumH - 10; ly += 16) {
      doc.moveTo(margin + 7, ly).lineTo(margin + obsBoxW - 7, ly).lineWidth(0.35).strokeColor('#E2E8F0').stroke()
    }

    doc.rect(margin + obsBoxW + 8, y, 162, sumH).fill('#F8FAFC').strokeColor('#0F172A').lineWidth(0.9).stroke()
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(7)
      .text(isQualitative ? 'VALORACIÓN FINAL MPPE' : `CALIFICACIÓN (${weightPct}% = ${maxPts} PTS)`, margin + obsBoxW + 12, y + 8, { width: 154, align: 'center', lineBreak: false })
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(13)
      .text(isQualitative ? '[ C ]   [ P ]   [ I ]' : `_____ / ${maxPts} pts`, margin + obsBoxW + 12, y + (sumH / 2) - 5, { width: 154, align: 'center', lineBreak: false })
    if (!isQualitative && includeTraits) {
      doc.fillColor('#475569').font('Helvetica-Bold').fontSize(6.4)
        .text(`+ Rasgos MPPE: ___ / ${traitsPts} pts`, margin + obsBoxW + 12, y + sumH - 16, { width: 154, align: 'center', lineBreak: false })
    }

    drawFooter()
    doc.end()
  })
}

class EvaluationInstrumentTemplatesService {
  constructor(db) { this.db = db }

  async find(params) {
    const q = params?.query || {}
    let builder = this.db('school.evaluation_instrument_templates').where({ is_deleted: false })
    if (q.status) builder = builder.where('status', q.status)
    else builder = builder.where('status', 'active')
    if (q.instrument_type) builder = builder.where('instrument_type', q.instrument_type)
    if (q.evaluation_type) builder = builder.where('evaluation_type', q.evaluation_type)
    if (q.education_level && q.education_level !== 'todos') {
      builder = builder.whereIn('education_level', [q.education_level, 'todos'])
    }
    const data = await builder.orderBy('is_system', 'desc').orderBy('name', 'asc')
    return { total: data.length, data }
  }

  async get(id) {
    const row = await this.db('school.evaluation_instrument_templates').where({ id: Number(id), is_deleted: false }).first()
    if (!row) throw new NotFound('Plantilla de instrumento no encontrada.')
    return row
  }

  async create(data, params) {
    const name = String(data.name || '').trim()
    const instrumentType = String(data.instrument_type || '').trim()
    const evaluationType = String(data.evaluation_type || '').trim()
    if (!name || !instrumentType || !evaluationType) {
      throw new BadRequest('Nombre, tipo de instrumento y tipo de evaluación son obligatorios.')
    }
    const code = String(data.code || `INST-${Date.now().toString(36).toUpperCase()}`).trim().toUpperCase().slice(0, 60)
    const criteria = parseJsonField(data.criteria_json, [])
    const scaleLabels = parseJsonField(data.scale_labels_json, [])

    const [created] = await this.db('school.evaluation_instrument_templates')
      .insert({
        code,
        name: name.slice(0, 160),
        instrument_type: instrumentType,
        evaluation_type: evaluationType,
        education_level: data.education_level || 'todos',
        grading_scale: data.grading_scale || 'cuantitativa_20',
        default_max_points: Number(data.default_max_points || 20),
        default_weight_percent: Number(data.default_weight_percent || Math.round((Number(data.default_max_points || 20) / 20) * 1000) / 10),
        supports_group: data.supports_group !== false,
        description: data.description ? String(data.description).trim() : null,
        scale_labels_json: JSON.stringify(scaleLabels),
        criteria_json: JSON.stringify(criteria),
        is_system: false,
        status: 'active',
        created_by: params?.user?.id || null
      })
      .returning('*')
    return created
  }

  async patch(id, data) {
    const patch = { updated_at: new Date() }
    const allowed = ['name', 'instrument_type', 'evaluation_type', 'education_level', 'grading_scale', 'default_max_points', 'default_weight_percent', 'supports_group', 'description', 'status']
    for (const k of allowed) {
      if (data[k] !== undefined) patch[k] = data[k]
    }
    if (data.criteria_json !== undefined) patch.criteria_json = JSON.stringify(parseJsonField(data.criteria_json, []))
    if (data.scale_labels_json !== undefined) patch.scale_labels_json = JSON.stringify(parseJsonField(data.scale_labels_json, []))

    const [updated] = await this.db('school.evaluation_instrument_templates')
      .where({ id: Number(id), is_deleted: false })
      .update(patch)
      .returning('*')
    if (!updated) throw new NotFound('Plantilla de instrumento no encontrada.')
    return updated
  }

  async remove(id, params) {
    const [disabled] = await this.db('school.evaluation_instrument_templates')
      .where({ id: Number(id), is_deleted: false })
      .update({
        status: 'disabled',
        is_deleted: true,
        deleted_at: new Date(),
        deleted_by: params?.user?.id || null,
        updated_at: new Date()
      })
      .returning('*')
    if (!disabled) throw new NotFound('Plantilla no encontrada.')
    return disabled
  }
}

class EvaluationInstrumentsService {
  constructor(db) { this.db = db }

  async find(params) {
    const user = params?.user
    const q = params?.query || {}
    let builder = this.db('school.evaluation_instruments as ei')
      .leftJoin('school.classes as cl', 'cl.id', 'ei.class_id')
      .leftJoin('school.subjects as sub', 'sub.id', 'ei.subject_id')
      .leftJoin('school.teachers as t', 't.id', 'ei.teacher_id')
      .where('ei.is_deleted', false)
      .select(
        'ei.*',
        'cl.name as class_name',
        'sub.name as subject_name',
        this.db.raw("TRIM(COALESCE(t.first_name, '') || ' ' || COALESCE(t.last_name, '')) as teacher_name")
      )

    if (user?.role === 'teacher') {
      const teacherId = await resolveTeacherId(this.db, user)
      if (!teacherId) return { total: 0, data: [] }
      builder = builder.where('ei.teacher_id', teacherId)
    }

    if (q.class_subject_id) builder = builder.where('ei.class_subject_id', Number(q.class_subject_id))
    if (q.class_id) builder = builder.where('ei.class_id', Number(q.class_id))
    if (q.grading_scale) builder = builder.where('ei.grading_scale', q.grading_scale)
    if (q.education_level) builder = builder.where('ei.education_level', q.education_level)
    if (q.instrument_type) builder = builder.where('ei.instrument_type', q.instrument_type)
    if (q.work_mode) builder = builder.where('ei.work_mode', q.work_mode)
    if (q.term_label) builder = builder.where('ei.term_label', q.term_label)

    const data = await builder.orderBy('ei.created_at', 'desc')
    return { total: data.length, data }
  }

  async get(id, params) {
    const row = await this.db('school.evaluation_instruments as ei')
      .leftJoin('school.classes as cl', 'cl.id', 'ei.class_id')
      .leftJoin('school.subjects as sub', 'sub.id', 'ei.subject_id')
      .leftJoin('school.teachers as t', 't.id', 'ei.teacher_id')
      .where({ 'ei.id': Number(id), 'ei.is_deleted': false })
      .select(
        'ei.*',
        'cl.name as class_name',
        'sub.name as subject_name',
        this.db.raw("TRIM(COALESCE(t.first_name, '') || ' ' || COALESCE(t.last_name, '')) as teacher_name")
      )
      .first()
    if (!row) throw new NotFound('Instrumento de evaluación no encontrado.')
    if (params?.user?.role === 'teacher') {
      const teacherId = await resolveTeacherId(this.db, params.user)
      if (!teacherId || Number(row.teacher_id) !== Number(teacherId)) {
        throw new Forbidden('Solo puede consultar sus propios instrumentos de evaluación.')
      }
    }
    return row
  }

  async create(data, params) {
    const user = params?.user
    const title = String(data.title || '').trim()
    if (!title) throw new BadRequest('El título de la evaluación es obligatorio.')
    if (!data.instrument_type) throw new BadRequest('Debe seleccionar el tipo de instrumento evaluativo.')
    if (!data.evaluation_type) throw new BadRequest('Debe seleccionar el tipo de evaluación o producto.')

    const criteria = parseJsonField(data.criteria_json, []).filter(c => c && c.selected !== false && String(c.label || '').trim())
    if (criteria.length === 0) {
      throw new BadRequest('Debe seleccionar o definir al menos un criterio/indicador a evaluar.')
    }

    let teacherId = data.teacher_id ? Number(data.teacher_id) : null
    let classId = data.class_id ? Number(data.class_id) : null
    let subjectId = data.subject_id ? Number(data.subject_id) : null
    let educationLevel = data.education_level || 'media_general'

    if (user?.role === 'teacher') {
      teacherId = await resolveTeacherId(this.db, user)
      if (!teacherId) throw new Forbidden('Perfil docente no vinculado.')
    }

    if (data.class_subject_id) {
      const cs = await this.db('school.class_subjects as cs')
        .join('school.classes as cl', 'cl.id', 'cs.class_id')
        .join('school.grades as g', 'g.id', 'cl.grade_id')
        .where({ 'cs.id': Number(data.class_subject_id), 'cs.is_deleted': false })
        .select('cs.*', 'g.education_level')
        .first()
      if (!cs) throw new BadRequest('La asignación de materia/sección indicada no existe.')
      if (user?.role === 'teacher' && Number(cs.teacher_id) !== Number(teacherId)) {
        throw new Forbidden('Solo puede crear instrumentos para sus propias materias y secciones asignadas.')
      }
      teacherId = Number(cs.teacher_id) || teacherId
      classId = Number(cs.class_id)
      subjectId = Number(cs.subject_id)
      educationLevel = cs.education_level || educationLevel
    }

    const workMode = data.work_mode === 'grupal' ? 'grupal' : 'individual'
    const weightPercent = data.weight_percent !== undefined
      ? Math.max(0, Math.min(100, Number(data.weight_percent)))
      : Math.max(0, Math.min(100, Number(((Number(data.max_points || 20) / 20) * 100).toFixed(2))))
    const maxPoints = data.max_points !== undefined
      ? Math.max(0, Math.min(20, Number(data.max_points)))
      : Number(((weightPercent * 20) / 100).toFixed(2))

    const [created] = await this.db('school.evaluation_instruments')
      .insert({
        template_id: data.template_id ? Number(data.template_id) : null,
        teacher_id: teacherId,
        class_subject_id: data.class_subject_id ? Number(data.class_subject_id) : null,
        class_id: classId,
        subject_id: subjectId,
        term_label: String(data.term_label || '1er Momento').slice(0, 40),
        academic_year: String(data.academic_year || '2026-2027').slice(0, 20),
        title: title.slice(0, 200),
        topic: data.topic ? String(data.topic).trim() : null,
        evaluation_date: data.evaluation_date || null,
        instrument_type: String(data.instrument_type),
        evaluation_type: String(data.evaluation_type),
        education_level: educationLevel,
        grading_scale: String(data.grading_scale || (['inicial', 'primaria'].includes(educationLevel) ? 'cualitativa_cpi' : 'cuantitativa_20')),
        max_points: maxPoints,
        weight_percent: weightPercent,
        include_traits: Boolean(data.include_traits),
        traits_points: Number(data.traits_points || 2),
        traits_json: JSON.stringify(parseJsonField(data.traits_json, [])),
        work_mode: workMode,
        group_size: workMode === 'grupal' ? Math.max(2, Number(data.group_size || 3)) : 1,
        groups_json: JSON.stringify(parseJsonField(data.groups_json, [])),
        scale_labels_json: JSON.stringify(parseJsonField(data.scale_labels_json, [])),
        criteria_json: JSON.stringify(criteria),
        instructions: data.instructions ? String(data.instructions).trim() : null,
        status: 'active',
        created_by: user?.id || null
      })
      .returning('*')

    return this.get(created.id, params)
  }

  async patch(id, data, params) {
    const existing = await this.get(id, params)
    if (params?.user?.role === 'teacher') {
      const teacherId = await resolveTeacherId(this.db, params.user)
      if (Number(existing.teacher_id) !== Number(teacherId)) {
        throw new Forbidden('Solo puede modificar sus propios instrumentos.')
      }
    }
    const patch = { updated_at: new Date() }
    const allowed = ['title', 'topic', 'term_label', 'evaluation_date', 'instrument_type', 'evaluation_type', 'education_level', 'grading_scale', 'max_points', 'weight_percent', 'include_traits', 'traits_points', 'work_mode', 'group_size', 'instructions', 'status']
    for (const k of allowed) {
      if (data[k] !== undefined) patch[k] = data[k]
    }
    if (data.criteria_json !== undefined) patch.criteria_json = JSON.stringify(parseJsonField(data.criteria_json, []))
    if (data.scale_labels_json !== undefined) patch.scale_labels_json = JSON.stringify(parseJsonField(data.scale_labels_json, []))
    if (data.groups_json !== undefined) patch.groups_json = JSON.stringify(parseJsonField(data.groups_json, []))
    if (data.traits_json !== undefined) patch.traits_json = JSON.stringify(parseJsonField(data.traits_json, []))

    await this.db('school.evaluation_instruments').where({ id: Number(id) }).update(patch)
    return this.get(id, params)
  }

  async remove(id, params) {
    const existing = await this.get(id, params)
    if (params?.user?.role === 'teacher') {
      const teacherId = await resolveTeacherId(this.db, params.user)
      if (Number(existing.teacher_id) !== Number(teacherId)) {
        throw new Forbidden('Solo puede deshabilitar sus propios instrumentos.')
      }
    }
    const [disabled] = await this.db('school.evaluation_instruments')
      .where({ id: Number(id) })
      .update({
        status: 'disabled',
        is_deleted: true,
        deleted_at: new Date(),
        deleted_by: params?.user?.id || null,
        updated_at: new Date()
      })
      .returning('*')
    return disabled
  }
}

module.exports = function (app) {
  const db = app.get('knexClient')

  app.use('evaluation-instrument-templates', new EvaluationInstrumentTemplatesService(db))
  app.use('evaluation-instruments', new EvaluationInstrumentsService(db))

  app.service('evaluation-instrument-templates').hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      get: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      create: [restrictToRoles('admin', 'control_estudio')],
      patch: [restrictToRoles('admin', 'control_estudio'), capturePreviousState('evaluation_instrument_templates')],
      remove: [restrictToRoles('admin', 'control_estudio'), capturePreviousState('evaluation_instrument_templates')]
    },
    after: {
      create: [recordAuditLog('evaluation_instrument_templates')],
      patch: [recordAuditLog('evaluation_instrument_templates')],
      remove: [recordAuditLog('evaluation_instrument_templates')]
    }
  })

  app.service('evaluation-instruments').hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      get: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      create: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher')],
      patch: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher'), capturePreviousState('evaluation_instruments')],
      remove: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher'), capturePreviousState('evaluation_instruments')]
    },
    after: {
      create: [recordAuditLog('evaluation_instruments')],
      patch: [recordAuditLog('evaluation_instruments')],
      remove: [recordAuditLog('evaluation_instruments')]
    }
  })

  // Native Vector PDF Download for any saved Evaluation Instrument (Individual/Group Sheet OR Full Section Roster)
  const handleInstrumentPdf = async (req, res) => {
    try {
      const authHeader = req.headers.authorization || ''
      if (!authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Autenticación requerida.' })
      }
      const token = authHeader.slice(7)
      let payload
      try {
        payload = await app.service('authentication').verifyAccessToken(token)
      } catch (_) {
        return res.status(401).json({ error: 'Token inválido o expirado.' })
      }

      const user = await db('school.users').where({ id: payload.sub, is_deleted: false }).first()
      if (!user || !['admin', 'control_estudio', 'coordinator', 'teacher'].includes(user.role)) {
        return res.status(403).json({ error: 'No autorizado para emitir instrumentos de evaluación.' })
      }

      const instrument = await app.service('evaluation-instruments').get(req.params.id, { user })
      const requestedMode = req.body?.mode || req.query?.mode
      const printMode = requestedMode === 'roster' ? 'roster' : 'sheet'

      let students = []
      if (printMode === 'roster' && instrument.class_id) {
        students = await db('school.students')
          .where({ current_class_id: instrument.class_id, is_deleted: false, status: 'active' })
          .orderBy('last_name', 'asc')
          .orderBy('first_name', 'asc')
          .select('id', 'student_id', 'first_name', 'last_name')
      }

      const inst = (await db('school.institutions').where({ id: 1 }).first().catch(() => null)) || {}
      const verificationCode = `SL-EVL-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
      const verifyUrl = `${DEFAULT_VERIFY_ORIGIN}/verificar-boleta?code=${encodeURIComponent(verificationCode)}`

      try {
        const sha256 = crypto
          .createHash('sha256')
          .update(`${verificationCode}|${instrument.title}|${instrument.class_name || ''}|${instrument.term_label}`)
          .digest('hex')
        await db('school.document_verifications')
          .insert({
            verification_code: verificationCode,
            doc_type: INSTRUMENT_TYPE_LABELS[instrument.instrument_type] || 'Instrumento de Evaluación',
            title: `${instrument.title} (${printMode === 'roster' ? 'Matriz de Sección' : (instrument.work_mode === 'grupal' ? 'Grupal' : 'Individual')})`,
            recipient_name: instrument.class_name || LEVEL_LABELS[instrument.education_level] || 'Sección Escolar',
            details: `${instrument.subject_name || 'Área'} · ${instrument.term_label} · ${instrument.teacher_name || ''}`.slice(0, 320),
            academic_year: instrument.academic_year || '2026-2027',
            issued_by_name: user.username || user.email,
            issued_by_user_id: user.id,
            sha256_hash: sha256,
            status: 'valido',
            issued_at: new Date()
          })
          .onConflict('verification_code')
          .ignore()
      } catch (_) {}

      const pdfBuffer = await buildInstrumentPdf({
        instrument,
        inst,
        students,
        printMode,
        verificationCode,
        verifyUrl
      })

      const slug = String(instrument.title || 'Instrumento')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^A-Za-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 48) || 'Instrumento'
      const modeSlug = printMode === 'roster' ? 'Matriz_Seccion' : (instrument.work_mode === 'grupal' ? 'Grupal' : 'Individual')
      const filename = `Instrumento_${slug}_${modeSlug}.pdf`

      res.setHeader('Content-Type', 'application/pdf')
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
      res.setHeader('Content-Length', pdfBuffer.length)
      return res.send(pdfBuffer)
    } catch (err) {
      console.error('Error generating evaluation instrument PDF:', err)
      const status = err.code && err.code >= 400 && err.code < 600 ? err.code : 500
      return res.status(status).json({ error: err.message || 'Error al generar el PDF del instrumento.' })
    }
  }

  app.post('/evaluation-instruments/:id/pdf', handleInstrumentPdf)
  app.get('/evaluation-instruments/:id/pdf', handleInstrumentPdf)
}
