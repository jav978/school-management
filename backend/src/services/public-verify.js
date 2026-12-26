const crypto = require('crypto')

async function getInstitutionPublicMeta(db) {
  try {
    const inst = await db('school.institutions').where({ id: 1 }).first()
    return {
      name: inst?.name || 'U.E. Colegio "Santa Luisa"',
      dea: inst?.accreditation_no || 'S0098D0101',
      rif: inst?.tax_id || 'J-31562801-5',
      location: 'Caracas, Venezuela'
    }
  } catch (_) {
    return {
      name: 'U.E. Colegio "Santa Luisa"',
      dea: 'S0098D0101',
      rif: 'J-31562801-5',
      location: 'Caracas, Venezuela'
    }
  }
}

module.exports = function (app) {
  // Public, unauthenticated endpoint returning ONLY non-sensitive authenticity metadata
  app.get('/public-verify/:code', async (req, res) => {
    try {
      const rawCode = String(req.params.code || '').trim()
      const cleanCode = rawCode.toUpperCase()
      if (!cleanCode || cleanCode.length < 4 || cleanCode.length > 64 || cleanCode === 'CONSULTA') {
        return res.status(400).json({ found: false, error: 'Código de verificación inválido.' })
      }

      const db = app.get('knexClient')
      const institution = await getInstitutionPublicMeta(db)

      // 1. Check unified PDF document verification registry (all native PDFKit reports, boletas, diplomas, schedules, sabanas)
      try {
        const docRow = await db('school.document_verifications')
          .whereRaw('UPPER(verification_code) = ?', [cleanCode])
          .first()
        if (docRow) {
          return res.json({
            found: true,
            document: {
              code: docRow.verification_code,
              doc_type: docRow.doc_type,
              title: docRow.title,
              recipient: docRow.recipient_name || 'U.E. Colegio "Santa Luisa"',
              details: docRow.details || `Año Escolar ${docRow.academic_year || '2026-2027'}`,
              academic_year: docRow.academic_year || '2026-2027',
              issued_by: docRow.issued_by_name || 'Control de Estudios',
              issued_at: docRow.issued_at,
              status: docRow.status === 'anulado' ? 'anulado' : 'valido',
              sha256_short: docRow.sha256_hash ? docRow.sha256_hash.slice(0, 16).toUpperCase() : null,
              source: 'document_verifications'
            },
            institution
          })
        }
      } catch (_) {}

      // 2. Check official Report Cards (Boletas)
      try {
        const rc = await db('school.report_cards as rc')
          .leftJoin('school.students as st', 'st.id', 'rc.student_id')
          .whereRaw('UPPER(rc.verification_code) = ?', [cleanCode])
          .select('rc.*', 'st.first_name', 'st.last_name')
          .first()
        if (rc) {
          const fullName = `${rc.first_name || ''} ${rc.last_name || ''}`.trim() || `Estudiante #${rc.student_id}`
          const isRevoked = Boolean(rc.is_deleted) || String(rc.status || '').toLowerCase() === 'anulada'
          const hash = crypto.createHash('sha256').update(`${rc.verification_code}|${fullName}|${rc.academic_year}|${rc.period}`).digest('hex')
          return res.json({
            found: true,
            document: {
              code: rc.verification_code,
              doc_type: `Boleta de Calificaciones (${rc.period || 'Momento'})`,
              title: `Boletín Informativo de Calificaciones · ${rc.period || ''}`,
              recipient: fullName,
              details: `Año Escolar ${rc.academic_year || '2026-2027'} · Promedio: ${rc.final_average ?? '—'} pts (${rc.final_letter || '—'})`,
              academic_year: rc.academic_year || '2026-2027',
              issued_by: 'Control de Estudios',
              issued_at: rc.issue_date || rc.created_at,
              status: isRevoked ? 'anulado' : 'valido',
              sha256_short: hash.slice(0, 16).toUpperCase(),
              source: 'report_cards'
            },
            institution
          })
        }
      } catch (_) {}

      // 3. Check Certificates / Diplomas de Honor
      try {
        const cert = await db('school.certificates')
          .whereRaw('UPPER(verification_code) = ?', [cleanCode])
          .first()
        if (cert) {
          const isRevoked = Boolean(cert.is_deleted) || String(cert.status || '').toLowerCase() === 'anulado'
          const hash = crypto.createHash('sha256').update(`${cert.verification_code}|${cert.recipient_name}|${cert.academic_year}`).digest('hex')
          return res.json({
            found: true,
            document: {
              code: cert.verification_code,
              doc_type: 'Certificado / Diploma de Honor',
              title: cert.title || 'Reconocimiento al Mérito Académico',
              recipient: cert.recipient_name || 'Titular',
              details: `${cert.grade_level || cert.position || 'U.E. Colegio Santa Luisa'} · Año Escolar ${cert.academic_year || '2026-2027'}`,
              academic_year: cert.academic_year || '2026-2027',
              issued_by: cert.issued_by || 'Dirección General',
              issued_at: cert.issue_date || cert.created_at,
              status: isRevoked ? 'anulado' : 'valido',
              sha256_short: hash.slice(0, 16).toUpperCase(),
              source: 'certificates'
            },
            institution
          })
        }
      } catch (_) {}

      // 4. Check Official ID Cards (Carnets)
      try {
        const card = await db('school.id_cards')
          .whereRaw('UPPER(card_code) = ?', [cleanCode])
          .first()
        if (card) {
          const isRevoked = Boolean(card.is_deleted) || ['anulado', 'inactivo', 'revocado'].includes(String(card.status || '').toLowerCase())
          const hash = crypto.createHash('sha256').update(`${card.card_code}|${card.recipient_name}`).digest('hex')
          return res.json({
            found: true,
            document: {
              code: card.card_code,
              doc_type: `Carnet Escolar Oficial (${card.recipient_type || 'Miembro'})`,
              title: 'Credencial de Identificación Institucional',
              recipient: card.recipient_name || 'Miembro Institucional',
              details: `${card.position || card.recipient_type || 'Comunidad Educativa'} · U.E. Colegio "Santa Luisa"`,
              academic_year: '2026-2027',
              issued_by: 'Dirección General',
              issued_at: card.issue_date || card.created_at,
              status: isRevoked ? 'anulado' : 'valido',
              sha256_short: hash.slice(0, 16).toUpperCase(),
              source: 'id_cards'
            },
            institution
          })
        }
      } catch (_) {}

      return res.json({ found: false, code: cleanCode, institution })
    } catch (err) {
      console.error('[public-verify] Error:', err)
      return res.status(500).json({ found: false, error: 'Error consultando la verificación del documento.' })
    }
  })
}
