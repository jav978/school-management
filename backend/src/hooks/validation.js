const { BadRequest } = require('@feathersjs/errors')

/**
 * Legacy lightweight schema validator (preserved for backwards compatibility)
 */
const validateData = (schema) => {
  return async (context) => {
    const data = context.data
    if (!data) return context

    const errors = []

    for (const [key, rules] of Object.entries(schema)) {
      const val = data[key]

      if (rules.required && (val === undefined || val === null || val === '')) {
        errors.push(`El campo '${key}' es obligatorio.`)
        continue
      }

      if (val !== undefined && val !== null && val !== '') {
        if (rules.type === 'email') {
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
          if (!emailRegex.test(val)) {
            errors.push(`El campo '${key}' debe ser un correo electrónico válido.`)
          }
        }

        if (rules.type === 'number') {
          const num = Number(val)
          if (isNaN(num)) {
            errors.push(`El campo '${key}' debe ser un número.`)
          } else {
            if (rules.min !== undefined && num < rules.min) {
              errors.push(`El campo '${key}' no puede ser menor a ${rules.min}.`)
            }
            if (rules.max !== undefined && num > rules.max) {
              errors.push(`El campo '${key}' no puede ser mayor a ${rules.max}.`)
            }
          }
        }

        if (rules.type === 'date') {
          const d = Date.parse(val)
          if (isNaN(d)) {
            errors.push(`El campo '${key}' debe ser una fecha válida (YYYY-MM-DD).`)
          }
        }

        if (rules.enum && !rules.enum.includes(val)) {
          errors.push(`El campo '${key}' debe ser uno de: ${rules.enum.join(', ')}.`)
        }
      }
    }

    if (errors.length > 0) {
      throw new BadRequest('Error de validación de datos', { errors })
    }

    return context
  }
}

/**
 * Zod-based Feathers before-hook validator.
 * Strips unknown keys by default (anti-mass-assignment) and returns Spanish field-level errors.
 */
const validateZod = (zodSchema, { partialOnPatch = true } = {}) => {
  return async (context) => {
    if (!context.data || typeof context.data !== 'object') {
      throw new BadRequest('Se esperaba un cuerpo JSON válido.')
    }

    const schema = (partialOnPatch && context.method === 'patch' && typeof zodSchema.partial === 'function')
      ? zodSchema.partial()
      : zodSchema

    const parsed = schema.safeParse(context.data)
    if (!parsed.success) {
      const issues = parsed.error.issues || parsed.error.errors || []
      const fieldErrors = {}
      const errors = issues.map(i => {
        const field = (i.path || []).join('.') || 'general'
        if (!fieldErrors[field]) fieldErrors[field] = i.message
        return `${field}: ${i.message}`
      })
      throw new BadRequest('Error de validación de datos', { errors, fieldErrors })
    }

    context.data = parsed.data
    return context
  }
}

/**
 * Allowlist sanitizer to block mass-assignment on Knex services without full Zod schemas yet
 */
const allowFields = (fields) => {
  const set = new Set(fields)
  return async (context) => {
    if (!context.data || typeof context.data !== 'object' || Array.isArray(context.data)) {
      return context
    }
    const clean = {}
    for (const [k, v] of Object.entries(context.data)) {
      if (set.has(k)) clean[k] = v
    }
    context.data = clean
    return context
  }
}

module.exports = {
  validateData,
  validateZod,
  allowFields
}
