const { AuthenticationService, JWTStrategy } = require('@feathersjs/authentication')
const { LocalStrategy } = require('@feathersjs/authentication-local')
const { oauth, OAuthStrategy } = require('@feathersjs/authentication-oauth')
const { NotAuthenticated } = require('@feathersjs/errors')
const bcrypt = require('bcryptjs')
const { authenticateHook } = require('../hooks/auth')
const defaultDb = require('../database')
const {
  sanitizeUser,
  enrichUserWithProfile,
  getEffectiveRolePolicy,
  evaluatePostPasswordFlow,
  writeSecurityAudit
} = require('../lib/session-helper')

const MAX_FAILED_ATTEMPTS = 5
const LOCKOUT_MINUTES = 15

class CustomLocalStrategy extends LocalStrategy {
  get configuration() {
    const config = super.configuration
    return {
      ...config,
      entityPasswordField: 'password_hash'
    }
  }

  async findEntity(emailInput, params) {
    const { errorMessage } = this.configuration
    if (!emailInput || typeof emailInput !== 'string') {
      throw new NotAuthenticated(errorMessage)
    }

    const cleanEmail = emailInput.trim().toLowerCase()
    if (!cleanEmail.includes('@')) {
      throw new NotAuthenticated('Debe ingresar su correo electrónico institucional o registrado.')
    }

    const db = this.app?.get('knexClient') || defaultDb

    const user = await db('school.users')
      .whereRaw('LOWER(email) = ?', [cleanEmail])
      .andWhere('is_deleted', false)
      .first()

    if (!user) {
      throw new NotAuthenticated('Correo electrónico o contraseña incorrectos.')
    }

    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      throw new NotAuthenticated('Cuenta bloqueada temporalmente por múltiples intentos fallidos. Intente en unos minutos o contacte a la Dirección.')
    }

    if (!user.is_active || user.status !== 'active') {
      throw new NotAuthenticated('Su cuenta se encuentra inactiva o pendiente de autorización por la Dirección del plantel.')
    }

    if (user.auth_provider === 'google') {
      throw new NotAuthenticated('Esta cuenta está configurada exclusivamente para acceso con Google.')
    }

    return user
  }

  async comparePassword(entity, password) {
    const db = this.app?.get('knexClient') || defaultDb
    const hash = entity.password_hash
    const valid = Boolean(hash && password && await bcrypt.compare(String(password), hash))

    if (!valid) {
      const nextAttempts = Number(entity.login_attempts || 0) + 1
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS
      const update = {
        login_attempts: nextAttempts,
        updated_at: db.fn.now()
      }
      if (shouldLock) {
        update.locked_until = new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000)
      }
      await db('school.users').where({ id: entity.id }).update(update)

      if (shouldLock) {
        await writeSecurityAudit(db, {
          userId: entity.id,
          action: 'LOGIN_LOCKED',
          tableName: 'users',
          recordId: entity.id,
          notes: `Cuenta ${entity.email} bloqueada ${LOCKOUT_MINUTES} min tras ${nextAttempts} intentos fallidos.`
        })
      }
      throw new NotAuthenticated('Correo electrónico o contraseña incorrectos.')
    }

    return entity
  }

  async getEntity(result, params) {
    const { provider, ...paramsWithoutProvider } = params
    return super.getEntity(result, paramsWithoutProvider)
  }
}

class CustomGoogleStrategy extends OAuthStrategy {
  async getEntityQuery(profile) {
    const email = (profile.email || (profile._json && profile._json.email) || '').toLowerCase().trim()
    return { email, is_deleted: false }
  }

  async findEntity(profile) {
    const db = this.app.get('knexClient') || defaultDb
    const email = (profile.email || (profile._json && profile._json.email) || '').toLowerCase().trim()
    const googleSub = profile.sub || profile.id || null

    if (!email) {
      throw new NotAuthenticated('Google no proporcionó un correo electrónico válido.')
    }

    const user = await db('school.users')
      .where(function () {
        this.whereRaw('LOWER(email) = ?', [email])
        if (googleSub) this.orWhere({ google_sub: String(googleSub) })
      })
      .andWhere('is_deleted', false)
      .first()

    if (!user) {
      // Admin-First strict policy: NO self-registration
      throw new NotAuthenticated('Su correo de Google no está registrado ni autorizado por la Dirección del plantel.')
    }

    if (!user.is_active || user.status !== 'active') {
      throw new NotAuthenticated('Su cuenta está inactiva o pendiente de autorización por la Dirección del plantel.')
    }

    const policy = await getEffectiveRolePolicy(db, user.role)
    const allowedByUser = user.auth_provider === 'google' || user.auth_provider === 'both'
    if (!allowedByUser && !policy.allow_google_login) {
      throw new NotAuthenticated('El acceso con Google aún no está habilitado para su cuenta.')
    }

    return user
  }

  async createEntity() {
    // Admin-First strict policy: never auto-create accounts from OAuth
    throw new NotAuthenticated('El auto-registro está deshabilitado. Solicite su alta a la Dirección del plantel.')
  }

  async updateEntity(entity, profile) {
    const db = this.app.get('knexClient') || defaultDb
    const googleSub = String(profile.sub || profile.id || '')
    const nextProvider = entity.auth_provider === 'local' ? 'both' : entity.auth_provider

    const [updatedUser] = await db('school.users')
      .where({ id: entity.id })
      .update({
        google_sub: googleSub || entity.google_sub,
        auth_provider: nextProvider,
        avatar_url: entity.avatar_url || profile.picture || null,
        updated_at: db.fn.now()
      })
      .returning('*')

    return updatedUser || entity
  }
}

class CustomAuthenticationService extends AuthenticationService {
  async create(data, params) {
    const db = this.app.get('knexClient')
    const strategy = data && data.strategy

    // Authenticate credentials via configured Feathers strategy
    const authResult = await this.authenticate(data, params, ...this.configuration.authStrategies)
    const user = authResult && authResult.user
    if (!user) {
      throw new NotAuthenticated('No se pudo autenticar al usuario.')
    }

    // Re-fetch authoritative DB row so all security flags are fresh
    const dbUser = await db('school.users')
      .where({ id: user.id, is_deleted: false })
      .first()

    if (!dbUser || !dbUser.is_active || dbUser.status !== 'active') {
      throw new NotAuthenticated('Su cuenta está inactiva o pendiente de autorización por la Dirección del plantel.')
    }

    // For local/google interactive login, enforce first-login password change & 2FA state machine
    if (strategy === 'local' || strategy === 'google') {
      if (strategy === 'local' && dbUser.must_change_password) {
        const tempToken = await this.createAccessToken(
          { sub: dbUser.id, password_change_pending: true },
          { expiresIn: '10m' }
        )
        const cleanUser = sanitizeUser(dbUser)
        await enrichUserWithProfile(cleanUser, db)
        return {
          password_change_required: true,
          temp_token: tempToken,
          user: {
            id: cleanUser.id,
            email: cleanUser.email,
            full_name: cleanUser.full_name,
            role: cleanUser.role
          }
        }
      }

      return evaluatePostPasswordFlow({
        app: this.app,
        db,
        user: dbUser,
        params
      })
    }

    // JWT refresh/verify path
    const cleanUser = sanitizeUser(dbUser)
    await enrichUserWithProfile(cleanUser, db)
    return {
      accessToken: authResult.accessToken,
      user: cleanUser
    }
  }

  async find(params) {
    if (!params.user) {
      throw new NotAuthenticated('No autenticado')
    }
    const db = this.app.get('knexClient')
    const enrichedUser = await enrichUserWithProfile(sanitizeUser(params.user), db)
    return {
      authenticated: true,
      user: enrichedUser,
      session_id: params.authentication?.payload?.session_id || null
    }
  }

  async get(id, params) {
    return this.find(params)
  }

  async remove(id, params) {
    const user = params.user
    const sessionId = params.authentication?.payload?.session_id
    if (user && sessionId) {
      const db = this.app.get('knexClient')
      await db('school.user_sessions')
        .where({ user_id: user.id, token: sessionId })
        .update({
          is_active: false,
          ended_at: db.fn.now()
        })
    }
    return {
      success: true,
      message: 'Sesión finalizada exitosamente'
    }
  }
}

module.exports = function (app) {
  const authentication = new CustomAuthenticationService(app)

  authentication.register('jwt', new JWTStrategy())
  authentication.register('local', new CustomLocalStrategy())

  app.use('authentication', authentication)

  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    app.configure(oauth())
    authentication.register('google', new CustomGoogleStrategy())
  }

  const service = app.service('authentication')

  service.hooks({
    before: {
      find: [authenticateHook],
      get: [authenticateHook],
      remove: [authenticateHook]
    }
  })
}
