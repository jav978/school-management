const { authenticate } = require('@feathersjs/authentication')
const { Forbidden, NotAuthenticated } = require('@feathersjs/errors')
const { extractClientMeta, writeSecurityAudit } = require('../lib/session-helper')

const baseAuthenticate = authenticate('jwt')
const sessionHeartbeatCache = new Map()
const SERVER_IDLE_TIMEOUT_MS = Number(process.env.SESSION_IDLE_TIMEOUT_MS || 60 * 60 * 1000)
const SERVER_IDLE_GRACE_MS = 60_000
const HEARTBEAT_THROTTLE_MS = 60_000

const authenticateHook = async (context) => {
  if (!context.params.provider) {
    return context
  }

  const authService = context.app.defaultAuthentication ? context.app.defaultAuthentication() : context.app.service('authentication')
  if (context.service === authService || context.path === 'authentication') {
    if (!context.params.authentication) {
      throw new NotAuthenticated('Autenticación requerida')
    }
    const { provider, authentication, ...authParams } = context.params
    const authResult = await authService.authenticate(authentication, authParams, 'jwt')
    const { accessToken, ...authResultWithoutToken } = authResult
    context.params = {
      ...context.params,
      ...authResultWithoutToken,
      authenticated: true
    }
  } else {
    await baseAuthenticate(context)
  }

  const authPayload = context.params.authentication && context.params.authentication.payload
  if (!authPayload) {
    throw new NotAuthenticated('Autenticación requerida')
  }

  if (authPayload.two_factor_pending) {
    throw new Forbidden('Se requiere verificación de dos factores (2FA) para acceder a este recurso')
  }

  if (authPayload.password_change_pending) {
    throw new Forbidden('Debe actualizar su contraseña temporal antes de acceder al sistema')
  }

  if (authPayload.two_factor_enrollment) {
    throw new Forbidden('Debe completar la vinculación de 2FA antes de acceder al sistema')
  }

  // Active Single Session Verification + Device/UA Fingerprint Binding
  if (authPayload.session_id) {
    const db = context.app.get('knexClient')
    const session = await db('school.user_sessions')
      .where({
        token: authPayload.session_id,
        user_id: authPayload.sub,
        is_active: true
      })
      .andWhere('expires_at', '>', db.fn.now())
      .first()

    if (!session) {
      throw new NotAuthenticated('Su sesión ha caducado o fue cerrada desde Dirección / otro dispositivo.')
    }

    // Strict 5-minute Server-Side Inactivity Timeout (protects data integrity even if browser sleeps or is tampered)
    const now = Date.now()
    const lastActivityAt = new Date(session.updated_at || session.created_at || now).getTime()
    if (Number.isFinite(lastActivityAt) && now - lastActivityAt > SERVER_IDLE_TIMEOUT_MS + SERVER_IDLE_GRACE_MS) {
      sessionHeartbeatCache.delete(authPayload.session_id)
      await db('school.user_sessions')
        .where({ id: session.id })
        .update({ is_active: false, ended_at: db.fn.now(), updated_at: db.fn.now() })
        .catch(() => {})
      await writeSecurityAudit(db, {
        userId: authPayload.sub,
        action: 'SESSION_IDLE_TIMEOUT',
        table_name: 'user_sessions',
        notes: `Sesión ${authPayload.session_id} cerrada automáticamente por inactividad prolongada (${Math.round(SERVER_IDLE_TIMEOUT_MS / 60000)} min)`,
        params: context.params
      }).catch(() => {})
      throw new NotAuthenticated('Su sesión se cerró automáticamente por inactividad para proteger la integridad de los datos.')
    }

    // Bind JWT strictly to originating browser/device UA hash to stop stolen-token replay,
    // while allowing harmless same-IP + same-browser UA changes (e.g. Chrome DevTools mobile emulation / F12 or minor updates).
    if (authPayload.ua_hash && context.params?.headers?.['user-agent']) {
      const incomingMeta = extractClientMeta(context.params)
      if (incomingMeta.uaHash !== authPayload.ua_hash) {
        const sameBrowser = Boolean(session.browser && incomingMeta.browser === session.browser)
        const sameIp = Boolean(session.ip_address && incomingMeta.ip === session.ip_address)
        if (!(sameBrowser && sameIp)) {
          await writeSecurityAudit(db, {
            userId: authPayload.sub,
            action: 'SESSION_HIJACK_BLOCKED',
            tableName: 'user_sessions',
            notes: `Token JWT rechazado por cambio de dispositivo/navegador en sesión ${authPayload.session_id} (${session.browser}/${session.ip_address} -> ${incomingMeta.browser}/${incomingMeta.ip})`,
            params: context.params
          }).catch(() => {})
          throw new NotAuthenticated('Sesión bloqueada por cambio de navegador o dispositivo. Inicie sesión nuevamente.')
        }
      }
    }

    // Throttled heartbeat (1 DB update every 15s per active session to keep 5-min idle window accurate)
    const lastBeat = sessionHeartbeatCache.get(authPayload.session_id) || 0
    if (now - lastBeat > HEARTBEAT_THROTTLE_MS) {
      sessionHeartbeatCache.set(authPayload.session_id, now)
      if (sessionHeartbeatCache.size > 1000) sessionHeartbeatCache.clear()
      db('school.user_sessions')
        .where({ id: session.id })
        .update({ updated_at: db.fn.now() })
        .catch(() => {})
    }
  }

  return context
}

const restrictToAdmin = (context) => {
  if (!context.params.provider) {
    return context
  }
  if (!context.params.user || context.params.user.role !== 'admin') {
    throw new Forbidden('Not authorized')
  }
  return context
}

const restrictToRoles = (...roles) => {
  return (context) => {
    if (!context.params.provider) {
      return context
    }
    if (!context.params.user || !roles.includes(context.params.user.role)) {
      throw new Forbidden('Not authorized')
    }
    return context
  }
}

const restrictToSelfOrAdmin = (context) => {
  if (!context.params.provider) {
    return context
  }
  if (!context.params.user) {
    throw new Forbidden('Not authorized')
  }
  if (context.params.user.role === 'admin') {
    return context
  }
  // Allow if the user is requesting their own record
  const userId = context.id
  const currentUserId = context.params.user.id || context.params.user.uuid
  if (userId && currentUserId && String(userId) === String(currentUserId)) {
    return context
  }
  throw new Forbidden('Not authorized')
}

module.exports = {
  authenticateHook,
  restrictToAdmin,
  restrictToRoles,
  restrictToSelfOrAdmin
}


