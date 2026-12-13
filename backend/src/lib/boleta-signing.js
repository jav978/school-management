/**
 * Firma criptográfica oficial de las boletas de notas (HMAC-SHA256).
 *
 * El formato canónico NO debe cambiar sin una migración: los códigos emitidos
 * se validan contra el registro histórico de boletas.
 *
 *   Canonical: student_id|academic_year|period|final_average|final_letter|issue_date
 *   Código:    SL-BOL-<YYYY>-<10 HEX en mayúsculas>
 *
 * Lógica pura: sin acceso a base de datos. Cubierta por tests unitarios.
 */

const crypto = require('crypto')

const DEFAULT_HMAC_SECRET = 'santa-luisa-secure-boleta-hmac-key'
const DEFAULT_ACADEMIC_YEAR = '2026-2027'
const DEFAULT_PERIOD = '1er lapso'

const getHmacSecret = () =>
  process.env.BOLETA_HMAC_SECRET || process.env.JWT_SECRET || DEFAULT_HMAC_SECRET

/**
 * Construye la cadena canónica usada como entrada del HMAC.
 */
const buildCanonicalPayload = (record = {}) =>
  [
    String(record.student_id || '').trim(),
    String(record.academic_year || DEFAULT_ACADEMIC_YEAR).trim().toLowerCase(),
    String(record.period || DEFAULT_PERIOD).trim().toLowerCase(),
    Number(record.final_average || 0).toFixed(2),
    String(record.final_letter || 'A').trim().toUpperCase(),
    String(record.issue_date || '').trim()
  ].join('|')

/**
 * Genera la firma criptográfica del documento oficial.
 */
const computeBoletaHmac = (record, secret = getHmacSecret()) => {
  const canonical = buildCanonicalPayload(record)
  const fullHash = crypto.createHmac('sha256', secret).update(canonical).digest('hex')

  const rawYear = String(record.academic_year || '2026').replace(/\D/g, '')
  const year = rawYear.length >= 4 ? rawYear.slice(0, 4) : '2026'
  const shortCode = `SL-BOL-${year}-${fullHash.slice(0, 10).toUpperCase()}`

  return {
    canonical,
    fullHash,
    shortCode,
    fingerprint: fullHash.slice(0, 16).toUpperCase()
  }
}

/**
 * Verifica un código de boleta contra el registro persistido.
 * Devuelve { valid, reason, signature }.
 */
const verifyBoletaSignature = (record, providedCode, secret = getHmacSecret()) => {
  const code = String(providedCode || '').trim().toUpperCase()
  if (!code) {
    return { valid: false, reason: 'missing_code', signature: null }
  }
  if (!record) {
    return { valid: false, reason: 'not_found', signature: null }
  }

  const signature = computeBoletaHmac(record, secret)

  if (code === signature.shortCode.toUpperCase()) {
    return { valid: true, reason: 'ok', signature }
  }

  // El código puede haber sido emitido con el prefijo de otro año lectivo:
  // validamos contra el hash completo aunque el prefijo no coincida.
  const providedHash = code.replace(/^SL-BOL-\d{4}-/, '')
  if (providedHash && providedHash === signature.fullHash.slice(0, 10).toUpperCase()) {
    return { valid: true, reason: 'ok', signature }
  }

  return { valid: false, reason: 'signature_mismatch', signature }
}

module.exports = {
  DEFAULT_ACADEMIC_YEAR,
  DEFAULT_PERIOD,
  getHmacSecret,
  buildCanonicalPayload,
  computeBoletaHmac,
  verifyBoletaSignature
}
