/**
 * Server-Authoritative Clock Integrity Middleware.
 * - Attaches `X-Server-Time` (epoch ms) on every HTTP response.
 * - Inspects `X-Client-Time` sent by the frontend; if OS clock drift exceeds
 *   MAX_DRIFT_SECONDS (120s), logs CLOCK_TAMPER_DETECTED in school.audit_logs
 *   and blocks operational requests with HTTP 423 Locked until clock is restored.
 */
const MAX_DRIFT_MS = 120 * 1000 // 2 minutes tolerance for network/NTP jitter
const recentAuditByKey = new Map()

const EXEMPT_PREFIXES = [
  '/health',
  '/security/time',
  '/security/alert',
  '/institutions',
  '/public-verify',
  '/oauth/status'
]

function extractClientIp(req) {
  const raw = req.headers?.['x-forwarded-for'] || req.ip || '127.0.0.1'
  const clean = String(raw).includes(',') ? String(raw).split(',')[0].trim() : String(raw).trim()
  return /^(\d{1,3}\.){3}\d{1,3}$/.test(clean) ? clean : '127.0.0.1'
}

module.exports = function clockIntegrityMiddleware(app) {
  return async function (req, res, next) {
    const serverNow = Date.now()
    res.setHeader('X-Server-Time', String(serverNow))
    res.setHeader('Access-Control-Expose-Headers', 'X-Server-Time')

    const rawClientTime = req.headers?.['x-client-time']
    if (!rawClientTime) return next()

    // Always allow exempt time-sync / alert / logout / health endpoints
    const reqPath = String(req.path || req.url || '').split('?')[0]
    if (
      EXEMPT_PREFIXES.some(p => reqPath === p || reqPath.startsWith(`${p}/`)) ||
      (reqPath.startsWith('/authentication') && req.method === 'DELETE')
    ) {
      return next()
    }

    const clientMs = Number(rawClientTime)
    if (!Number.isFinite(clientMs) || clientMs <= 0) return next()

    const driftMs = Math.abs(serverNow - clientMs)
    if (driftMs <= MAX_DRIFT_MS) return next()

    const driftSeconds = Math.round(driftMs / 1000)
    const ip = extractClientIp(req)
    const ua = String(req.headers?.['user-agent'] || '').slice(0, 240)

    // Throttled immutable audit entry (max 1 per minute per IP)
    const throttleKey = `${ip}`
    const lastLogged = recentAuditByKey.get(throttleKey) || 0
    if (serverNow - lastLogged > 60_000) {
      recentAuditByKey.set(throttleKey, serverNow)
      if (recentAuditByKey.size > 500) recentAuditByKey.clear()

      try {
        const db = app.get('knexClient')
        if (db) {
          await db('school.audit_logs').insert({
            user_id: null,
            action: 'CLOCK_TAMPER_DETECTED',
            table_name: 'security',
            ip_address: ip,
            user_agent: ua,
            new_values: JSON.stringify({
              client_iso: new Date(clientMs).toISOString(),
              server_iso: new Date(serverNow).toISOString(),
              drift_seconds: driftSeconds,
              method: req.method,
              path: reqPath
            }),
            notes: `Alerta de reloj manipulado: desfase de ${driftSeconds}s detectado en ${req.method} ${reqPath} desde IP ${ip}`,
            occurred_at: db.fn.now()
          })
        }
      } catch (err) {
        console.warn('[ClockIntegrity] Audit write skipped:', err.message)
      }
    }

    return res.status(423).json({
      name: 'Locked',
      code: 423,
      error_code: 'CLOCK_TAMPER_BLOCKED',
      message: `La hora de su dispositivo presenta un desfase de ${driftSeconds} segundos respecto al servidor oficial. Active la fecha y hora automática en su sistema operativo para continuar.`,
      drift_seconds: driftSeconds,
      server_time_ms: serverNow,
      server_iso: new Date(serverNow).toISOString()
    })
  }
}
