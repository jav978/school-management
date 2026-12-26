/**
 * Query & Body Sanitizer + SQL Injection / Prototype Pollution Defense Middleware.
 * Protege todos los endpoints REST contra:
 * - Polución de prototipos (__proto__, constructor, prototype)
 * - Operadores peligrosos ($where, $regex, $expr)
 * - Inyección SQL flagrante en parámetros de consulta (UNION SELECT, OR 1=1, pg_sleep, ; DROP)
 * - Desbordamiento de paginación ($limit <= 500)
 */

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype', '$where', '$regex', '$expr', '$function'])
const SQLI_VALUE_PATTERN = /(\bUNION\s+(?:ALL\s+)?SELECT\b|\bSELECT\s+.+\s+FROM\s+|\bDROP\s+(?:TABLE|DATABASE|SCHEMA)\b|\bTRUNCATE\s+TABLE\b|\bDELETE\s+FROM\b|\bINSERT\s+INTO\b|\bEXEC\s*\(|\bPG_SLEEP\s*\(|\bWAITFOR\s+DELAY\b|;\s*(?:DROP|DELETE|UPDATE|INSERT|ALTER)\b|'\s*OR\s*['"]?\d+['"]?\s*=\s*['"]?\d+)/i
const SORT_SQLI_PATTERN = /(\b(UNION|SELECT|INSERT|UPDATE|DELETE|DROP|ALTER|EXEC|TRUNCATE|MERGE)\b|--|\/\*|\*\/|;)/i

function sanitizeObject(obj, depth = 0, { scanSqli = false, sqliHits = [] } = {}) {
  if (depth > 6 || !obj || typeof obj !== 'object') {
    return obj
  }

  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item, depth + 1, { scanSqli, sqliHits }))
  }

  const clean = {}
  for (const [key, value] of Object.entries(obj)) {
    if (FORBIDDEN_KEYS.has(key.toLowerCase())) {
      continue
    }

    if (scanSqli && !/^[a-zA-Z0-9_$.-]+$/.test(key)) {
      continue
    }

    if (typeof value === 'object' && value !== null) {
      clean[key] = sanitizeObject(value, depth + 1, { scanSqli, sqliHits })
    } else if (typeof value === 'string') {
      if (scanSqli) {
        if (key === '$sort' && SORT_SQLI_PATTERN.test(value)) {
          sqliHits.push(`${key}=${value.slice(0, 80)}`)
          continue
        }
        if (SQLI_VALUE_PATTERN.test(value)) {
          sqliHits.push(`${key}=${value.slice(0, 80)}`)
          continue
        }
      }
      clean[key] = value
    } else {
      clean[key] = value
    }
  }

  return clean
}

module.exports = function querySanitizer(req, res, next) {
  const sqliHits = []

  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeObject(req.query, 0, { scanSqli: true, sqliHits })

    // Block flagrant SQL injection attempts on query params and record audit trail
    if (sqliHits.length > 0) {
      const app = req.app
      const db = app && typeof app.get === 'function' ? app.get('knexClient') : null
      const ip = String(req.headers?.['x-forwarded-for'] || req.ip || '127.0.0.1').split(',')[0].trim()
      if (db) {
        db('school.audit_logs').insert({
          user_id: null,
          action: 'SQLI_ATTEMPT_BLOCKED',
          table_name: 'security',
          ip_address: /^(\d{1,3}\.){3}\d{1,3}$/.test(ip) ? ip : '127.0.0.1',
          user_agent: String(req.headers?.['user-agent'] || '').slice(0, 240),
          new_values: JSON.stringify({ path: req.path, method: req.method, patterns: sqliHits }),
          notes: `Intento de inyección SQL bloqueado en ${req.method} ${req.path} desde IP ${ip}`,
          occurred_at: db.fn.now()
        }).catch(() => {})
      }
      return res.status(400).json({
        name: 'BadRequest',
        code: 400,
        error_code: 'SECURITY_INPUT_REJECTED',
        message: 'Solicitud bloqueada por el escudo de seguridad: se detectaron patrones no permitidos en los parámetros.'
      })
    }

    // Normalizar paginación segura (soporta matrícula completa hasta 500 registros por página)
    if (req.query.$limit !== undefined) {
      const parsed = parseInt(req.query.$limit, 10)
      req.query.$limit = isNaN(parsed) ? 10 : Math.min(Math.max(1, parsed), 500)
    }

    if (req.query.$skip !== undefined) {
      const parsed = parseInt(req.query.$skip, 10)
      req.query.$skip = isNaN(parsed) ? 0 : Math.max(0, parsed)
    }

    if (typeof req.query.$sort === 'string' && req.query.$sort.trim().startsWith('{')) {
      try {
        req.query.$sort = JSON.parse(req.query.$sort)
      } catch (_) {
        delete req.query.$sort
      }
    }

    if (req.query.$sort && typeof req.query.$sort === 'object') {
      for (const sortCol of Object.keys(req.query.$sort)) {
        if (!/^[a-zA-Z0-9_]+$/.test(sortCol)) {
          delete req.query.$sort[sortCol]
        }
      }
    }
  }

  // Strip prototype-pollution keys from JSON body as well
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body, 0, { scanSqli: false })
  }

  next()
}
