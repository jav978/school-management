const { writeSecurityAudit } = require('../lib/session-helper')

const ALLOWED_ALERT_TYPES = new Set([
  'CLOCK_TAMPER_DETECTED',
  'DEVTOOLS_OPENED',
  'CONSOLE_TAMPER_ATTEMPT',
  'INTEGRITY_VIOLATION'
])

const alertRateLimit = new Map()

module.exports = function (app) {
  // Lightweight authoritative server clock endpoint
  app.get(['/security/time', '/api/security/time'], (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
    const now = Date.now()
    return res.json({
      server_time_ms: now,
      server_iso: new Date(now).toISOString(),
      max_drift_seconds: 120
    })
  })

  // Client-reported security telemetry (clock tamper, devtools, integrity warnings)
  app.post(['/security/alert', '/api/security/alert'], async (req, res) => {
    try {
      const body = req.body || {}
      const rawType = String(body.type || '').trim().toUpperCase()
      const alertType = ALLOWED_ALERT_TYPES.has(rawType) ? rawType : 'INTEGRITY_VIOLATION'

      const ip = String(req.headers?.['x-forwarded-for'] || req.ip || '127.0.0.1').split(',')[0].trim()
      const throttleKey = `${ip}:${alertType}`
      const now = Date.now()
      const last = alertRateLimit.get(throttleKey) || 0
      if (now - last < 30_000) {
        return res.status(200).json({ recorded: false, throttled: true })
      }
      alertRateLimit.set(throttleKey, now)
      if (alertRateLimit.size > 1000) alertRateLimit.clear()

      // Resolve user if Bearer token is present (best-effort)
      let userId = null
      try {
        const authHeader = req.headers?.authorization || req.headers?.Authorization
        if (authHeader && authHeader.startsWith('Bearer ')) {
          const payload = await app.service('authentication').verifyAccessToken(authHeader.slice(7).trim())
          if (payload?.sub) userId = Number(payload.sub)
        }
      } catch (_) {}

      const db = app.get('knexClient')
      const details = {
        path: String(body.path || '').slice(0, 200),
        drift_seconds: body.drift_seconds !== undefined ? Number(body.drift_seconds) : undefined,
        client_iso: body.client_iso ? String(body.client_iso).slice(0, 40) : undefined,
        server_iso: new Date(now).toISOString(),
        note: body.note ? String(body.note).slice(0, 300) : undefined
      }

      await writeSecurityAudit(db, {
        userId,
        action: alertType,
        tableName: 'security',
        newValues: details,
        notes: `[Escudo de Seguridad] ${alertType}${details.drift_seconds ? ` (desfase ${details.drift_seconds}s)` : ''}${details.path ? ` en ${details.path}` : ''}`,
        params: { ip, headers: req.headers }
      })

      return res.status(201).json({ recorded: true, action: alertType, server_time_ms: now })
    } catch (err) {
      return res.status(200).json({ recorded: false })
    }
  })
}
