const { AuthenticationService, JWTStrategy } = require('@feathersjs/authentication')
const { LocalStrategy } = require('@feathersjs/authentication-local')
const { oauth, OAuthStrategy } = require('@feathersjs/authentication-oauth')
const { NotAuthenticated } = require('@feathersjs/errors')
const crypto = require('crypto')
const { authenticateHook } = require('../hooks/auth')
const defaultDb = require('../database')

async function enrichUserWithProfile(user, dbInstance) {
  const db = dbInstance || defaultDb
  if (!user || !user.role || !db) return user
  try {
    if (user.role === 'parent') {
      const parent = await db('school.parents')
        .where(function() {
          this.where({ user_id: user.id }).orWhere({ email_primary: user.email })
        })
        .first()
      if (parent) {
        user.first_name = parent.first_name
        user.last_name = parent.last_name
        user.full_name = `${parent.first_name || ''} ${parent.last_name || ''}`.trim()
        user.name = user.full_name
        user.avatar_url = parent.photo_url || user.avatar_url
        user.phone = parent.phone_mobile || user.phone
        user.profile_id = parent.id

        // Linked children
        const children = await db('school.student_parents')
          .join('school.students', 'school.student_parents.student_id', 'school.students.id')
          .where('school.student_parents.parent_id', parent.id)
          .andWhere('school.students.is_deleted', false)
          .select(
            'school.students.id',
            'school.students.student_id',
            'school.students.first_name',
            'school.students.last_name',
            'school.students.gender',
            'school.students.status',
            'school.students.photo_url'
          )
        user.children = children.map(c => ({
          id: c.id,
          key: c.first_name.toLowerCase().includes('mar') ? 'maria' : 'carlos',
          first_name: c.first_name,
          last_name: c.last_name,
          full_name: `${c.first_name} ${c.last_name}`.trim(),
          student_code: c.student_id,
          avatar: c.photo_url || ''
        }))
      }
    } else if (user.role === 'teacher') {
      const teacher = await db('school.teachers')
        .where(function() {
          this.where({ user_id: user.id }).orWhere({ email_personal: user.email })
        })
        .first()
      if (teacher) {
        user.first_name = teacher.first_name
        user.last_name = teacher.last_name
        user.full_name = `${teacher.first_name || ''} ${teacher.last_name || ''}`.trim()
        user.name = user.full_name
        user.avatar_url = teacher.photo_url || user.avatar_url
        user.phone = teacher.phone_mobile || user.phone
        user.profile_id = teacher.id
      }
    } else if (user.role === 'staff') {
      const staff = await db('school.staff')
        .where(function() {
          this.where({ user_id: user.id }).orWhere({ email_personal: user.email })
        })
        .first()
      if (staff) {
        user.first_name = staff.first_name
        user.last_name = staff.last_name
        user.full_name = `${staff.first_name || ''} ${staff.last_name || ''}`.trim()
        user.name = user.full_name
        user.avatar_url = staff.photo_url || user.avatar_url
        user.phone = staff.phone_mobile || user.phone
        user.profile_id = staff.id
      }
    } else if (user.role === 'student') {
      const student = await db('school.students')
        .where(function() {
          this.where({ user_id: user.id }).orWhere({ email_personal: user.email })
        })
        .first()
      if (student) {
        user.first_name = student.first_name
        user.last_name = student.last_name
        user.full_name = `${student.first_name || ''} ${student.last_name || ''}`.trim()
        user.name = user.full_name
        user.avatar_url = student.photo_url || user.avatar_url
        user.phone = student.phone_mobile || user.phone
        user.profile_id = student.id
      }
    } else if (user.role === 'admin') {
      user.first_name = user.first_name || 'Steven'
      user.last_name = user.last_name || 'Jhon'
      user.full_name = `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'Administrador'
      user.name = user.full_name
    }
  } catch (err) {
    console.error('Error enriching user profile:', err)
  }
  return user
}

class CustomLocalStrategy extends LocalStrategy {
  get configuration() {
    const config = super.configuration
    return {
      ...config,
      entityPasswordField: 'password_hash'
    }
  }

  async findEntity(username, params) {
    const { errorMessage } = this.configuration
    if (!username) {
      throw new NotAuthenticated(errorMessage)
    }

    const cleanInput = String(username).trim().toLowerCase()
    const db = this.app?.get('knexClient') || defaultDb

    let queryEmails = [cleanInput]
    if (cleanInput.includes('@santaluisa.edu.ve')) {
      queryEmails.push(cleanInput.replace('@santaluisa.edu.ve', '@colegiosantaluisa.edu'))
    } else if (cleanInput.includes('@colegiosantaluisa.edu')) {
      queryEmails.push(cleanInput.replace('@colegiosantaluisa.edu', '@santaluisa.edu.ve'))
    }

    const user = await db('school.users')
      .where(function() {
        this.whereIn(db.raw('LOWER(email)'), queryEmails)
            .orWhereRaw('LOWER(username) = ?', [cleanInput])
      })
      .andWhere('is_deleted', false)
      .first()

    if (!user) {
      throw new NotAuthenticated(errorMessage)
    }

    return user
  }

  async getEntity(result, params) {
    const { provider, ...paramsWithoutProvider } = params
    return super.getEntity(result, paramsWithoutProvider)
  }
}

class CustomAuthenticationService extends AuthenticationService {
  async getPayload(authResult, params) {
    const payload = await super.getPayload(authResult, params)
    const user = authResult.user
    if (user) {
      payload.session_id = params.sessionId || crypto.randomUUID()
      payload.role = user.role
      payload.email = user.email
    }
    return payload
  }

  async create(data, params) {
    const sessionId = crypto.randomUUID()
    params.sessionId = sessionId

    const result = await super.create(data, params)

    if (result.two_factor_required || !result.user) {
      return result
    }

    const user = result.user
    const db = this.app.get('knexClient')

    // 1. Kick-out: Invalidate all previous active sessions for this user in school.user_sessions
    await db('school.user_sessions')
      .where({ user_id: user.id, is_active: true })
      .update({
        is_active: false,
        ended_at: db.fn.now()
      })

    // 2. Insert new active session
    const rawIp = params.ip || (params.headers && params.headers['x-forwarded-for']) || '127.0.0.1'
    const cleanIp = String(rawIp).includes(',') ? String(rawIp).split(',')[0].trim() : String(rawIp)
    const validIp = cleanIp.match(/^(\d{1,3}\.){3}\d{1,3}$/) ? cleanIp : '127.0.0.1'
    const userAgent = (params.headers && params.headers['user-agent']) || 'Unknown Browser'

    await db('school.user_sessions').insert({
      user_id: user.id,
      token: sessionId,
      ip_address: validIp,
      user_agent: String(userAgent).substring(0, 500),
      started_at: db.fn.now(),
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
      is_active: true
    })

    await enrichUserWithProfile(user, db)
    result.session_id = sessionId
    result.user = user
    return result
  }

  async find(params) {
    if (!params.user) {
      throw new NotAuthenticated('No autenticado')
    }
    const db = this.app.get('knexClient')
    const enrichedUser = await enrichUserWithProfile({ ...params.user }, db)
    return {
      authenticated: true,
      user: enrichedUser,
      session_id: params.authentication?.payload?.session_id || null
    }
  }

  async get(id, params) {
    if (!params.user) {
      throw new NotAuthenticated('No autenticado')
    }
    const db = this.app.get('knexClient')
    const enrichedUser = await enrichUserWithProfile({ ...params.user }, db)
    return {
      authenticated: true,
      user: enrichedUser,
      session_id: params.authentication?.payload?.session_id || null
    }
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

class CustomGoogleStrategy extends OAuthStrategy {
  async getEntityQuery(profile, _params) {
    const email = (profile.email || (profile._json && profile._json.email) || '').toLowerCase().trim()
    return { email, is_deleted: false }
  }

  async findEntity(profile, params) {
    const db = this.app.get('knexClient') || defaultDb
    const email = (profile.email || (profile._json && profile._json.email) || '').toLowerCase().trim()
    if (!email) return null
    const user = await db('school.users')
      .where({ email, is_deleted: false })
      .first()
    return user || null
  }

  async createEntity(profile, params) {
    const db = this.app.get('knexClient') || defaultDb
    const email = (profile.email || (profile._json && profile._json.email) || '').toLowerCase().trim()
    const name = profile.name || profile.displayName || ''
    const parts = name.trim().split(' ')
    const firstName = parts[0] || 'Usuario'
    const lastName = parts.slice(1).join(' ') || 'Google'
    const avatar = profile.picture || profile.avatar_url || null

    const [newUser] = await db('school.users').insert({
      email,
      username: email,
      role: 'parent',
      status: 'active',
      is_active: true,
      avatar_url: avatar,
      first_name: firstName,
      last_name: lastName,
      preferences: JSON.stringify({
        google_id: profile.sub || profile.id,
        onboarding_completed: false
      }),
      created_at: db.fn.now(),
      updated_at: db.fn.now()
    }).returning('*')

    return newUser
  }

  async updateEntity(entity, profile, params) {
    const db = this.app.get('knexClient') || defaultDb
    let prefs = {}
    try {
      prefs = typeof entity.preferences === 'string' ? JSON.parse(entity.preferences) : (entity.preferences || {})
    } catch (_) {}

    prefs.google_id = profile.sub || profile.id

    const [updatedUser] = await db('school.users')
      .where({ id: entity.id })
      .update({
        avatar_url: entity.avatar_url || profile.picture || null,
        preferences: JSON.stringify(prefs),
        updated_at: db.fn.now()
      })
      .returning('*')

    return updatedUser || entity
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
    },
    after: {
      create: [
        async (context) => {
          const user = context.result && context.result.user
          if (user && user.two_factor_enabled) {
            // User has 2FA enabled: return temporary token requiring 2FA challenge
            const tempToken = await service.createAccessToken(
              { sub: user.id, two_factor_pending: true },
              { expiresIn: '5m' }
            )
            context.result = {
              two_factor_required: true,
              temp_token: tempToken,
              user: {
                id: user.id,
                email: user.email,
                first_name: user.first_name,
                last_name: user.last_name,
                role: user.role
              }
            }
          }
          return context
        }
      ]
    }
  })
}


