const { KnexService } = require('@feathersjs/knex')
const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/

function safeHex(val, fallback) {
  const s = String(val || '').trim()
  return HEX_COLOR_RE.test(s) ? s.toUpperCase() : fallback
}

function _enrichInstitution(inst) {
  if (!inst) return inst
  let settings = inst.settings || {}
  if (typeof settings === 'string') {
    try {
      settings = JSON.parse(settings)
    } catch (_) {
      settings = {}
    }
  }

  const deaCode = inst.accreditation_no || settings.dea_code || 'S0098D0101'
  const systemSubtitle = settings.system_subtitle || 'Gestión Escolar'
  const statisticalCode = settings.statistical_code || '10845'
  const educationalZone = settings.educational_zone || 'DISTRITO CAPITAL'
  const dependency = settings.dependency || 'Privada Subvencionada por MPPE'
  const officialSealUrl = settings.official_seal_url || null
  const federationLogoUrl = settings.federation_logo_url || null
  const federationName = settings.federation_name || ''
  const municipality = settings.municipality || 'LIBERTADOR'
  const cdceeName = settings.cdcee_name || 'LOS CARMENES'
  const directorIdCard = settings.director_id_card || '7008993'
  const primaryColor = safeHex(settings.primary_color, '#1E3A8A')
  const secondaryColor = safeHex(settings.secondary_color, '#0F1E46')
  const accentColor = safeHex(settings.accent_color, '#D97706')
  const cityLabel = settings.city_label || 'Caracas, Venezuela'
  const academicYearLabel = settings.academic_year_label || '2026–2027'
  const heroBadge = settings.hero_badge || 'Plataforma Académica y Administrativa'
  const heroTitle = settings.hero_title || 'Gestión escolar ágil, trazable y en tiempo real para toda la comunidad educativa'
  const heroDescription = settings.hero_description || 'Centraliza matrícula, planificación, calificaciones, asistencia diaria, control de solvencia y emisión oficial de boletas con verificación QR.'
  const heroHighlights = Array.isArray(settings.hero_highlights) && settings.hero_highlights.length === 3
    ? settings.hero_highlights
    : [
        { icon: 'grades', title: 'Control de Estudios', description: 'Escala vigesimal (1–20) y cualitativa (C/P/I) con cálculo determinístico.' },
        { icon: 'finance', title: 'Cobranzas y BCV', description: 'Conciliación bimoneda y desbloqueo automático de solvencia.' },
        { icon: 'reports', title: 'Reportes PDF + QR', description: 'Indicadores en vivo, alertas tempranas y documentos verificables.' }
      ]
  const footerText = settings.footer_text || `© ${new Date().getFullYear()} ${inst.name || 'Institución Educativa'} — ${cityLabel}`
  const videoExamsEnabled = Boolean(settings.video_exams_enabled === true)
  const signatures = settings.signatures || [
    { role: 'Directora', name: inst.principal_name || 'Dirección General', title: 'Directora General', id_card: '', signature_url: null },
    { role: 'Control de Estudios', name: 'Coordinación de Control de Estudios', title: 'Control de Estudios', id_card: '', signature_url: null },
    { role: 'Docente Guía', name: 'Profesor Guía', title: 'Docente Guía', id_card: '', signature_url: null }
  ]

  return {
    ...inst,
    rif: inst.tax_id,
    dea_code: deaCode,
    system_subtitle: systemSubtitle,
    statistical_code: statisticalCode,
    educational_zone: educationalZone,
    dependency: dependency,
    official_seal_url: officialSealUrl,
    federation_logo_url: federationLogoUrl,
    federation_name: federationName,
    municipality,
    cdcee_name: cdceeName,
    director_id_card: directorIdCard,
    primary_color: primaryColor,
    secondary_color: secondaryColor,
    accent_color: accentColor,
    city_label: cityLabel,
    academic_year_label: academicYearLabel,
    hero_badge: heroBadge,
    hero_title: heroTitle,
    hero_description: heroDescription,
    hero_highlights: heroHighlights,
    footer_text: footerText,
    video_exams_enabled: videoExamsEnabled,
    favicon_url: settings.favicon_url || inst.logo_url || null,
    signatures: signatures,
    settings: {
      ...settings,
      dea_code: deaCode,
      system_subtitle: systemSubtitle,
      statistical_code: statisticalCode,
      educational_zone: educationalZone,
      dependency: dependency,
      official_seal_url: officialSealUrl,
      federation_logo_url: federationLogoUrl,
      federation_name: federationName,
      municipality,
      cdcee_name: cdceeName,
      director_id_card: directorIdCard,
      primary_color: primaryColor,
      secondary_color: secondaryColor,
      accent_color: accentColor,
      city_label: cityLabel,
      academic_year_label: academicYearLabel,
      hero_badge: heroBadge,
      hero_title: heroTitle,
      hero_description: heroDescription,
      hero_highlights: heroHighlights,
      footer_text: footerText,
      video_exams_enabled: videoExamsEnabled,
      favicon_url: settings.favicon_url || inst.logo_url || null,
      signatures: signatures
    }
  }
}

class InstitutionsService extends KnexService {
  setup(app) {
    this.app = app
  }

  async find(params) {
    const db = this.getModel(params)
    const items = await db('school.institutions').where({ is_deleted: false }).orderBy('id', 'asc')
    const enriched = items.map(_enrichInstitution)
    return {
      total: enriched.length,
      limit: 10,
      skip: 0,
      data: enriched
    }
  }

  async get(id, params) {
    const db = this.getModel(params)
    const item = await db('school.institutions').where({ id, is_deleted: false }).first()
    if (!item) {
      throw new NotFound(`Institución con ID ${id} no encontrada`)
    }
    return _enrichInstitution(item)
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const current = await db('school.institutions').where({ id, is_deleted: false }).first()
    if (!current) {
      throw new NotFound(`Institución con ID ${id} no encontrada`)
    }

    let currentSettings = current.settings || {}
    if (typeof currentSettings === 'string') {
      try {
        currentSettings = JSON.parse(currentSettings)
      } catch (_) {
        currentSettings = {}
      }
    }

    const patchData = {}

    if (data.name !== undefined) patchData.name = String(data.name).trim()
    if (data.legal_name !== undefined) patchData.legal_name = String(data.legal_name).trim()
    if (data.principal_name !== undefined) patchData.principal_name = String(data.principal_name).trim()
    if (data.email !== undefined) patchData.email = String(data.email).trim()
    if (data.phone_primary !== undefined) patchData.phone_primary = String(data.phone_primary).trim()
    if (data.phone_secondary !== undefined) patchData.phone_secondary = data.phone_secondary ? String(data.phone_secondary).trim() : null
    if (data.address_line1 !== undefined) patchData.address_line1 = String(data.address_line1).trim()
    if (data.website !== undefined) patchData.website = data.website ? String(data.website).trim() : null

    // Logo URL (can be null or string)
    if (data.logo_url !== undefined) {
      patchData.logo_url = data.logo_url ? String(data.logo_url).trim() : null
    }

    // RIF
    if (data.rif !== undefined) {
      patchData.tax_id = String(data.rif).trim().toUpperCase()
    } else if (data.tax_id !== undefined) {
      patchData.tax_id = String(data.tax_id).trim().toUpperCase()
    }

    // Código DEA
    if (data.dea_code !== undefined) {
      patchData.accreditation_no = String(data.dea_code).trim().toUpperCase()
    } else if (data.accreditation_no !== undefined) {
      patchData.accreditation_no = String(data.accreditation_no).trim().toUpperCase()
    }

    // Merged Settings JSONB
    const mergedSettings = {
      ...currentSettings,
      ...(data.settings || {})
    }

    if (data.system_subtitle !== undefined) {
      mergedSettings.system_subtitle = String(data.system_subtitle).trim()
    }
    if (patchData.accreditation_no !== undefined) {
      mergedSettings.dea_code = patchData.accreditation_no
    }
    if (data.statistical_code !== undefined) {
      mergedSettings.statistical_code = String(data.statistical_code).trim()
    }
    if (data.educational_zone !== undefined) {
      mergedSettings.educational_zone = String(data.educational_zone).trim()
    }
    if (data.dependency !== undefined) {
      mergedSettings.dependency = String(data.dependency).trim()
    }
    if (data.official_seal_url !== undefined) {
      mergedSettings.official_seal_url = data.official_seal_url ? String(data.official_seal_url).trim() : null
    }
    if (data.federation_logo_url !== undefined) {
      mergedSettings.federation_logo_url = data.federation_logo_url ? String(data.federation_logo_url).trim() : null
    }
    if (data.federation_name !== undefined) {
      mergedSettings.federation_name = String(data.federation_name || '').trim().slice(0, 140)
    }
    if (data.municipality !== undefined) {
      mergedSettings.municipality = String(data.municipality || '').trim().toUpperCase().slice(0, 100)
    }
    if (data.cdcee_name !== undefined) {
      mergedSettings.cdcee_name = String(data.cdcee_name || '').trim().toUpperCase().slice(0, 140)
    }
    if (data.director_id_card !== undefined) {
      mergedSettings.director_id_card = String(data.director_id_card || '').trim().slice(0, 40)
    }
    if (data.signatures !== undefined) {
      mergedSettings.signatures = Array.isArray(data.signatures) ? data.signatures : mergedSettings.signatures
    }
    if (data.primary_color !== undefined) mergedSettings.primary_color = safeHex(data.primary_color, '#1E3A8A')
    if (data.secondary_color !== undefined) mergedSettings.secondary_color = safeHex(data.secondary_color, '#0F1E46')
    if (data.accent_color !== undefined) mergedSettings.accent_color = safeHex(data.accent_color, '#D97706')
    if (data.city_label !== undefined) mergedSettings.city_label = String(data.city_label).trim().slice(0, 120)
    if (data.academic_year_label !== undefined) mergedSettings.academic_year_label = String(data.academic_year_label).trim().slice(0, 30)
    if (data.hero_badge !== undefined) mergedSettings.hero_badge = String(data.hero_badge).trim().slice(0, 120)
    if (data.hero_title !== undefined) mergedSettings.hero_title = String(data.hero_title).trim().slice(0, 220)
    if (data.hero_description !== undefined) mergedSettings.hero_description = String(data.hero_description).trim().slice(0, 500)
    if (data.footer_text !== undefined) mergedSettings.footer_text = String(data.footer_text).trim().slice(0, 200)
    if (data.video_exams_enabled !== undefined) mergedSettings.video_exams_enabled = Boolean(data.video_exams_enabled)
    if (data.favicon_url !== undefined) mergedSettings.favicon_url = data.favicon_url ? String(data.favicon_url).trim() : null
    if (Array.isArray(data.hero_highlights) && data.hero_highlights.length === 3) {
      mergedSettings.hero_highlights = data.hero_highlights.map(h => ({
        icon: String(h?.icon || 'grades').slice(0, 30),
        title: String(h?.title || '').trim().slice(0, 80),
        description: String(h?.description || '').trim().slice(0, 200)
      }))
    }

    patchData.settings = JSON.stringify(mergedSettings)
    patchData.updated_at = new Date()

    await db('school.institutions').where({ id }).update(patchData)
    const updated = await db('school.institutions').where({ id }).first()
    return _enrichInstitution(updated)
  }

  async remove(id) {
    throw new Forbidden('La institución principal no puede ser eliminada; sus registros se conservan íntegros para auditoría.')
  }
}

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.institutions',
    paginate: {
      default: 10,
      max: 20
    }
  }

  app.use('institutions', new InstitutionsService(options))

  const service = app.service('institutions')

  service.hooks({
    before: {
      all: [],
      find: [],
      get: [],
      create: [authenticateHook, restrictToRoles('admin', 'control_estudio')],
      patch: [authenticateHook, restrictToRoles('admin', 'control_estudio')],
      update: [authenticateHook, restrictToRoles('admin', 'control_estudio')],
      remove: [authenticateHook, restrictToRoles('admin')]
    }
  })

  // Editable institutional bank accounts & payment instructions (shared between Admin/Staff & Parents)
  app.use('payment-instructions', {
    async find() {
      const db = app.get('knexClient')
      const inst = await db('school.institutions').where({ is_deleted: false }).orderBy('id', 'asc').first()
      const settings = typeof inst?.settings === 'string'
        ? (() => { try { return JSON.parse(inst.settings) } catch { return {} } })()
        : (inst?.settings || {})
      return settings.payment_instructions || { accounts: [] }
    },
    async create(data, params) {
      const db = app.get('knexClient')
      if (data?.action === 'notify_parents') {
        const inst = await db('school.institutions').where({ is_deleted: false }).orderBy('id', 'asc').first()
        const settings = typeof inst?.settings === 'string'
          ? (() => { try { return JSON.parse(inst.settings) } catch { return {} } })()
          : (inst?.settings || {})
        const info = settings.payment_instructions || { accounts: [] }
        const parents = await db('school.users')
          .where({ role: 'parent', is_active: true })
          .select('id')
        if (parents.length === 0) return { notified: 0 }
        const accSummary = (info.accounts || [])
          .map(a => `${a.bank_name} (${a.bank_code}) · Pago Móvil ${a.pago_movil_phone}`)
          .join(' | ')
        await db('school.notifications').insert(
          parents.map(p => ({
            user_id: p.id,
            title: 'Datos bancarios y aranceles actualizados',
            body: `${accSummary}. ${info.due_note || ''} RIF: ${info.rif || ''}. Reporta tu comprobante en Finanzas.`,
            type: 'payment_info',
            priority: 'high',
            action_url: '/finance',
            icon: 'finance',
            data: JSON.stringify({ updated_by: params?.user?.id || null })
          }))
        )
        return { notified: parents.length }
      }

      const inst = await db('school.institutions').where({ is_deleted: false }).orderBy('id', 'asc').first()
      if (!inst) throw new NotFound('Institución no encontrada')
      const currentSettings = typeof inst.settings === 'string'
        ? (() => { try { return JSON.parse(inst.settings) } catch { return {} } })()
        : (inst.settings || {})
      const merged = { ...currentSettings, payment_instructions: data }
      await db('school.institutions')
        .where({ id: inst.id })
        .update({ settings: JSON.stringify(merged), updated_at: db.fn.now() })
      return data
    }
  })

  app.service('payment-instructions').hooks({
    before: {
      find: [authenticateHook],
      create: [authenticateHook, restrictToRoles('admin', 'staff')]
    }
  })
}
