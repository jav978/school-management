const { BadRequest } = require('@feathersjs/errors')

// Política institucional de contraseñas:
// - mínimo 8 caracteres, máximo 72 (límite real de bcrypt)
// - solo letras y números (sin espacios ni símbolos)
// - al menos una letra y al menos un número
const MIN_LENGTH = 8
const MAX_LENGTH = 72
const ALPHANUMERIC = /^[A-Za-z0-9]+$/

function checkPassword(password) {
  const errors = []

  if (typeof password !== 'string' || password.length === 0) {
    return { valid: false, errors: ['La contraseña es requerida.'] }
  }
  if (password.length < MIN_LENGTH) {
    errors.push(`Debe tener al menos ${MIN_LENGTH} caracteres.`)
  }
  if (password.length > MAX_LENGTH) {
    errors.push(`No puede superar ${MAX_LENGTH} caracteres.`)
  }
  if (!ALPHANUMERIC.test(password)) {
    errors.push('Solo puede contener letras y números, sin espacios ni símbolos.')
  }
  if (!/[A-Za-z]/.test(password)) {
    errors.push('Debe incluir al menos una letra.')
  }
  if (!/[0-9]/.test(password)) {
    errors.push('Debe incluir al menos un número.')
  }

  return { valid: errors.length === 0, errors }
}

function assertValidPassword(password) {
  const { valid, errors } = checkPassword(password)
  if (!valid) {
    throw new BadRequest(`Contraseña no válida: ${errors.join(' ')}`)
  }
  return password
}

// Construye una clave temporal que cumpla la política a partir de una cédula,
// código de empleado o correo. Si la base ya cumple, se conserva legible.
function buildTemporaryPassword(seed, fallback = 'SantaLuisa2026') {
  const clean = String(seed || '').replace(/[^0-9a-zA-Z]/g, '').toUpperCase().slice(0, 60)

  if (!clean) return fallback
  if (checkPassword(clean).valid) return clean

  // Garantiza longitud, letra y número sin perder la referencia original.
  const hasLetter = /[A-Za-z]/.test(clean)
  const hasDigit = /[0-9]/.test(clean)
  const candidate = `${hasLetter ? '' : 'SL'}${clean}${hasDigit ? '' : '2026'}`
  const padded = candidate.length >= MIN_LENGTH ? candidate : `${candidate}2026`

  return checkPassword(padded).valid ? padded : fallback
}

module.exports = {
  MIN_LENGTH,
  MAX_LENGTH,
  checkPassword,
  assertValidPassword,
  buildTemporaryPassword
}
