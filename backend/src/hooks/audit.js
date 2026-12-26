const cache = require('../cache')

const SENSITIVE_KEYS = new Set([
  'password',
  'password_hash',
  'two_factor_secret',
  'two_factor_temp_secret',
  'two_factor_backup_codes',
  'reset_token',
  'remember_token'
])

function redact(obj) {
  if (!obj || typeof obj !== 'object') return obj
  if (Array.isArray(obj)) return obj.map(redact)
  const out = {}
  for (const [k, v] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(k)) {
      out[k] = '[REDACTED]'
    } else {
      out[k] = v
    }
  }
  return out
}

/**
 * Before hook: captures previous record state for PATCH / UPDATE / REMOVE
 */
function capturePreviousState(tableName) {
  return async (context) => {
    if (!['patch', 'update', 'remove'].includes(context.method) || !context.id) {
      return context
    }
    try {
      const db = context.app.get('knexClient')
      const prev = await db(`school.${tableName}`).where({ id: context.id }).first()
      if (prev) {
        context.params._auditPrev = redact(prev)
      }
    } catch (_) {
      // Do not fail primary mutation if audit pre-read fails
    }
    return context
  }
}

/**
 * After hook: writes immutable record into school.audit_logs and invalidates dashboard cache
 */
function recordAuditLog(tableName) {
  return async (context) => {
    if (!['create', 'patch', 'update', 'remove'].includes(context.method)) {
      return context
    }
    try {
      const db = context.app.get('knexClient')
      const userId = context.params?.user?.id || null
      const actionMap = {
        create: 'CREATE',
        patch: 'UPDATE',
        update: 'UPDATE',
        remove: 'DISABLE'
      }
      const action = actionMap[context.method] || context.method.toUpperCase()
      const record = Array.isArray(context.result) ? context.result[0] : context.result
      const recordId = record?.id != null
        ? (Number.isInteger(Number(record.id)) ? Number(record.id) : null)
        : (context.id && Number.isInteger(Number(context.id)) ? Number(context.id) : null)

      const headers = context.params?.headers || {}
      const ipAddress = headers['x-forwarded-for']?.split(',')[0]?.trim() || context.params?.ip || null
      const userAgent = headers['user-agent'] || null

      const actionLabel = action === 'DISABLE'
        ? `DESHABILITADO (borrado lógico para auditoría) en ${tableName}${record?.id ? ` (#${record.id})` : ''}`
        : `${action} en ${tableName}${record?.id ? ` (#${record.id})` : ''}`

      await db('school.audit_logs').insert({
        user_id: userId,
        action,
        table_name: tableName,
        record_id: recordId,
        old_values: context.params?._auditPrev ? JSON.stringify(context.params._auditPrev) : null,
        new_values: record ? JSON.stringify(redact(record)) : null,
        ip_address: ipAddress,
        user_agent: userAgent ? String(userAgent).slice(0, 250) : null,
        notes: actionLabel,
        occurred_at: db.fn.now()
      })

      // Invalidate cached dashboard/analytics metrics
      await cache.invalidatePrefix('dashboard:')
    } catch (err) {
      console.warn(`[AuditHook:${tableName}] Warning:`, err.message)
    }
    return context
  }
}

module.exports = {
  capturePreviousState,
  recordAuditLog
}
