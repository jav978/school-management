const { FeathersError } = require('@feathersjs/errors')
const { translateError } = require('../middleware/error-handler')

/**
 * Global Feathers Error Hook:
 * Ensures every service exception (PG constraint, syntax, timeout, validation)
 * is cleanly converted into a sanitized Spanish HTTP error before reaching the client.
 */
function sanitizeServiceError(context) {
  if (!context.error) return context
  const err = context.error
  const pgCode = String(err.code || err.original?.code || '')

  // Always translate raw PostgreSQL / Knex / DB connection errors
  const isDbError =
    /^[0-9A-Z]{5}$/.test(pgCode) ||
    ['ECONNREFUSED', 'ETIMEDOUT', 'ECONNRESET'].includes(pgCode) ||
    /knex|select\s|insert\s+into|update\s+school|delete\s+from|relation\s+"|syntax error|violates\s+/i.test(String(err.message || ''))

  if (isDbError || !(err instanceof FeathersError)) {
    const translated = translateError(err)
    const wrapped = new FeathersError(
      translated.message,
      translated.name,
      translated.status,
      translated.className,
      translated.data
    )
    if (translated.errors) wrapped.errors = translated.errors
    context.error = wrapped
  }

  return context
}

module.exports = {
  sanitizeServiceError
}
