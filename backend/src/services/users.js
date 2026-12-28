const { KnexService } = require('@feathersjs/knex')
const { hashPassword, protect } = require('@feathersjs/authentication-local').hooks
const { BadRequest, Forbidden, NotAuthenticated, NotFound } = require('@feathersjs/errors')
const bcrypt = require('bcryptjs')
const { authenticateHook, restrictToAdmin, restrictToSelfOrAdmin } = require('../hooks/auth')
const { capturePreviousState, recordAuditLog } = require('../hooks/audit')
const {
  generateTemporaryPassword,
  validatePasswordStrength,
  writeSecurityAudit
} = require('../lib/session-helper')

const VALID_ROLES = new Set(['admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent', 'staff'])
const VALID_STATUSES = new Set(['active', 'inactive', 'suspended', 'pending', 'graduated'])
const VALID_PROVIDERS = new Set(['local', 'google', 'both'])

const ALLOWED_USER_COLUMNS = new Set([
  'id', 'uuid', 'institution_id', 'username', 'email', 'phone',
  'password_hash', 'password', 'role', 'status', 'avatar_url', 'locale',
  'timezone', 'two_factor_enabled', 'two_factor_required', 'two_factor_method',
  'auth_provider', 'must_change_password',
  'preferences', 'is_active', 'is_deleted',
  'updated_at', 'created_at', 'deleted_at'
])

class UsersService extends KnexService {
  setup(app) {
    this.app = app
  }

  async find(params) {
    const query = { ...params?.query }
    if (query.is_deleted === undefined) {
      query.is_deleted = false
    }
    return super.find({ ...params, query })
  }

  async get(id, params) {
    return super.get(id, params)
  }

  async create(data, params) {
    const db = this.getModel(params)
    const email = String(data.email || '').trim().toLowerCase()
    const existing = await db('school.users')
      .whereRaw('LOWER(email) = ?', [email])
      .andWhere('is_deleted', false)
      .first()
    if (existing) {
      throw new BadRequest('Ya existe un usuario registrado con ese correo electrónico.')
    }
    return super.create(data, params)
  }

  async patch(id, data, params) {
    if (data.email) {
      const db = this.getModel(params)
      const email = String(data.email).trim().toLowerCase()
      const conflict = await db('school.users')
        .whereRaw('LOWER(email) = ?', [email])
        .andWhere('is_deleted', false)
        .andWhereNot('id', id)
        .first()
      if (conflict) {
        throw new BadRequest('Otro usuario ya utiliza ese correo electrónico.')
      }
    }
    return super.patch(id, data, params)
  }

  async remove(id, params) {
    const db = this.getModel(params)
    await db('school.users')
      .where({ id })
      .update({
        is_deleted: true,
        is_active: false,
        status: 'disabled',
        deleted_at: db.fn.now(),
        deleted_by: params?.user?.id || null,
        updated_at: db.fn.now()
      })
    await db('school.user_sessions')
      .where({ user_id: id, is_active: true })
      .update({ is_active: false, ended_at: db.fn.now() })
    return { id: Number(id), is_deleted: true, status: 'disabled', message: 'Usuario deshabilitado y conservado para auditoría.' }
  }
}

const mapPassword = (context) => {
  if (context.data && context.data.password) {
    context.data.password_hash = context.data.password
    delete context.data.password
  }
  return context
}

const sanitizeUserUpdate = (context) => {
  if (!context.params.provider) return context
  const currentUser = context.params.user
  if (!currentUser || currentUser.role !== 'admin') {
    if (context.data) {
      delete context.data.role
      delete context.data.user_type
      delete context.data.is_active
      delete context.data.status
      delete context.data.is_verified
      delete context.data.two_factor_required
      delete context.data.auth_provider
      delete context.data.must_change_password
      delete context.data.id
      delete context.data.uuid
    }
  }
  return context
}

const sanitizeUserData = (context) => {
  if (!context.data) return context
  const data = { ...context.data }

  if (data.email !== undefined) {
    const cleanEmail = String(data.email).trim().toLowerCase()
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new BadRequest('Ingrese un correo electrónico válido.')
    }
    data.email = cleanEmail
  }

  // 1. Preferences JSONB handling
  if (data.preferences !== undefined || data.full_name !== undefined) {
    let preferences = data.preferences || {}
    if (typeof preferences === 'string') {
      try { preferences = JSON.parse(preferences) } catch (_) { preferences = {} }
    }
    if (data.full_name) {
      preferences.full_name = String(data.full_name).trim()
    }
    data.preferences = preferences
  }

  // 2. Role normalization
  const rawRole = data.role || data.user_type
  if (rawRole) {
    const roleLower = String(rawRole).toLowerCase().trim()
    if (VALID_ROLES.has(roleLower)) {
      data.role = roleLower
    } else if (roleLower === 'academic_control') {
      data.role = 'control_estudio'
    } else if (roleLower === 'administrative') {
      data.role = 'staff'
      data.preferences = { ...(data.preferences || {}), sub_role: roleLower }
    } else {
      data.role = 'staff'
    }
  }

  // 3. Status normalization
  if (data.status) {
    const statusLower = String(data.status).toLowerCase().trim()
    if (VALID_STATUSES.has(statusLower)) {
      data.status = statusLower
      data.is_active = statusLower === 'active'
    }
  }

  // 4. Auth provider normalization
  if (data.auth_provider) {
    const prov = String(data.auth_provider).toLowerCase().trim()
    if (VALID_PROVIDERS.has(prov)) {
      data.auth_provider = prov
    } else {
      delete data.auth_provider
    }
  }

  // 5. Default required fields on create
  if (context.method === 'create') {
    data.institution_id = data.institution_id || 1
    if (!data.email) {
      throw new BadRequest('El correo electrónico es requerido.')
    }
    if (!data.username) {
      const emailPrefix = String(data.email).split('@')[0].replace(/[^a-zA-Z0-9_]/g, '')
      data.username = `${emailPrefix}_${Math.floor(1000 + Math.random() * 9000)}`
    }
    if (!data.role) {
      data.role = 'staff'
    }
    if (!data.status) {
      data.status = 'active'
      data.is_active = true
    }
    if (!data.auth_provider) {
      data.auth_provider = 'local'
    }
    if (data.must_change_password === undefined) {
      data.must_change_password = true
    }
    if (data.two_factor_required === undefined && data.role !== 'admin') {
      data.two_factor_required = true
      data.two_factor_method = data.two_factor_method || 'telegram'
    }
  }

  // 6. Column Whitelist for Knex
  const clean = {}
  for (const [key, val] of Object.entries(data)) {
    if (ALLOWED_USER_COLUMNS.has(key)) {
      clean[key] = val
    }
  }
  context.data = clean
  return context
}

const computeUserVirtuals = (user) => {
  if (!user || typeof user !== 'object') return user
  let prefs = user.preferences
  if (typeof prefs === 'string') {
    try { prefs = JSON.parse(prefs) } catch (_) { prefs = {} }
  }
  user.full_name = (prefs && prefs.full_name) || user.username || (user.email ? user.email.split('@')[0] : 'Usuario')
  user.user_type = (prefs && prefs.sub_role) || user.role
  user.telegram_linked = Boolean(user.telegram_chat_id)
  return user
}

const afterUserVirtuals = async (context) => {
  if (context.result) {
    if (Array.isArray(context.result.data)) {
      context.result.data = context.result.data.map(computeUserVirtuals)
    } else if (Array.isArray(context.result)) {
      context.result = context.result.map(computeUserVirtuals)
    } else {
      context.result = computeUserVirtuals(context.result)
    }
  }
  return context
}

const syncProfileTables = async (context) => {
  const db = context.app.get('knexClient')
  const user = context.result
  if (!user || !context.data) return context

  const phone = context.data.phone
  const avatarUrl = context.data.avatar_url

  try {
    if (user.role === 'parent') {
      const parentUpdate = {}
      if (phone !== undefined) parentUpdate.phone_mobile = phone
      if (avatarUrl !== undefined) parentUpdate.photo_url = avatarUrl
      if (Object.keys(parentUpdate).length > 0) {
        await db('school.parents')
          .where('user_id', user.id)
          .update({ ...parentUpdate, updated_at: db.fn.now() })
      }
    } else if (user.role === 'teacher') {
      const teacherUpdate = {}
      if (phone !== undefined) teacherUpdate.phone = phone
      if (avatarUrl !== undefined) teacherUpdate.photo_url = avatarUrl
      if (Object.keys(teacherUpdate).length > 0) {
        await db('school.teachers')
          .where('user_id', user.id)
          .update({ ...teacherUpdate, updated_at: db.fn.now() })
      }
    } else if (user.role === 'staff') {
      const staffUpdate = {}
      if (phone !== undefined) staffUpdate.phone_mobile = phone
      if (avatarUrl !== undefined) staffUpdate.photo_url = avatarUrl
      if (Object.keys(staffUpdate).length > 0) {
        await db('school.staff')
          .where('user_id', user.id)
          .update({ ...staffUpdate, updated_at: db.fn.now() })
      }
    }
  } catch (err) {
    console.error('Error syncing profile tables:', err.message)
  }

  return context
}

async function verifyAdminRequest(app, req) {
  const authHeader = req.headers && (req.headers.authorization || req.headers.Authorization)
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null
  if (!token) throw new NotAuthenticated('Autenticación requerida')

  const authService = app.service('authentication')
  let payload
  try {
    payload = await authService.verifyAccessToken(token)
  } catch (_) {
    throw new NotAuthenticated('Token inválido o expirado')
  }

  if (!payload || !payload.sub || payload.two_factor_pending || payload.password_change_pending || payload.two_factor_enrollment) {
    throw new Forbidden('Sesión no autorizada')
  }

  const db = app.get('knexClient')
  if (payload.session_id) {
    const session = await db('school.user_sessions')
      .where({ token: payload.session_id, user_id: payload.sub, is_active: true })
      .andWhere('expires_at', '>', db.fn.now())
      .first()
    if (!session) throw new NotAuthenticated('Sesión expirada o revocada')
  }

  const adminUser = await db('school.users')
    .where({ id: payload.sub, is_deleted: false, is_active: true })
    .first()

  if (!adminUser || adminUser.role !== 'admin') {
    throw new Forbidden('Solo un Administrador puede ejecutar esta operación.')
  }
  return adminUser
}

module.exports = function (app) {
  // Admin custom security endpoints (registered before Feathers users/:id routes)
  app.post('/users/:id/reset-password', async (req, res, next) => {
    try {
      const adminUser = await verifyAdminRequest(app, req)
      const targetId = Number(req.params.id)
      if (!Number.isInteger(targetId) || targetId <= 0) {
        throw new BadRequest('ID de usuario inválido.')
      }

      const db = app.get('knexClient')
      const targetUser = await db('school.users').where({ id: targetId, is_deleted: false }).first()
      if (!targetUser) throw new NotFound('Usuario no encontrado.')

      const body = req.body || {}
      const rawPassword = body.password ? String(body.password).trim() : generateTemporaryPassword(12)
      const strengthErr = validatePasswordStrength(rawPassword)
      if (strengthErr) throw new BadRequest(strengthErr)

      const mustChange = body.must_change_password !== false
      const hash = await bcrypt.hash(rawPassword, 10)

      await db('school.users')
        .where({ id: targetId })
        .update({
          password_hash: hash,
          must_change_password: mustChange,
          login_attempts: 0,
          locked_until: null,
          updated_at: db.fn.now(),
          updated_by: adminUser.id
        })

      // Revoke existing sessions for target user
      await db('school.user_sessions')
        .where({ user_id: targetId, is_active: true })
        .update({ is_active: false, ended_at: db.fn.now() })

      await writeSecurityAudit(db, {
        userId: adminUser.id,
        action: 'ADMIN_PASSWORD_RESET',
        tableName: 'users',
        recordId: targetId,
        newValues: { must_change_password: mustChange },
        notes: `Administrador ${adminUser.email} asignó nueva clave temporal a ${targetUser.email}`,
        params: { ip: req.ip, headers: req.headers }
      })

      return res.status(200).json({
        success: true,
        user_id: targetId,
        email: targetUser.email,
        temporary_password: rawPassword,
        must_change_password: mustChange,
        message: 'Contraseña temporal asignada y sesiones anteriores cerradas.'
      })
    } catch (err) {
      const code = Number(err.code) >= 400 && Number(err.code) < 600 ? Number(err.code) : 500
      return res.status(code).json({
        name: err.name || 'Error',
        message: err.message || 'Error interno en gestión de seguridad de usuario',
        code
      })
    }
  })

  app.post('/users/:id/reset-2fa', async (req, res, next) => {
    try {
      const adminUser = await verifyAdminRequest(app, req)
      const targetId = Number(req.params.id)
      if (!Number.isInteger(targetId) || targetId <= 0) {
        throw new BadRequest('ID de usuario inválido.')
      }

      const db = app.get('knexClient')
      const targetUser = await db('school.users').where({ id: targetId, is_deleted: false }).first()
      if (!targetUser) throw new NotFound('Usuario no encontrado.')

      await db.transaction(async trx => {
        await trx('school.users')
          .where({ id: targetId })
          .update({
            two_factor_enabled: false,
            two_factor_method: 'none',
            two_factor_secret: null,
            two_factor_temp_secret: null,
            two_factor_backup_codes: null,
            telegram_chat_id: null,
            telegram_username: null,
            telegram_linked_at: null,
            updated_at: trx.fn.now(),
            updated_by: adminUser.id
          })

        await trx('school.auth_challenges')
          .where({ user_id: targetId })
          .whereNull('consumed_at')
          .update({ consumed_at: trx.fn.now() })
      })

      await writeSecurityAudit(db, {
        userId: adminUser.id,
        action: 'ADMIN_2FA_RESET',
        tableName: 'users',
        recordId: targetId,
        oldValues: {
          two_factor_method: targetUser.two_factor_method,
          telegram_username: targetUser.telegram_username
        },
        newValues: { two_factor_enabled: false, two_factor_method: 'none' },
        notes: `Administrador ${adminUser.email} reinició el 2FA y desvinculó Telegram de ${targetUser.email}`,
        params: { ip: req.ip, headers: req.headers }
      })

      return res.status(200).json({
        success: true,
        user_id: targetId,
        email: targetUser.email,
        message: '2FA y vinculación de Telegram reiniciados correctamente.'
      })
    } catch (err) {
      const code = Number(err.code) >= 400 && Number(err.code) < 600 ? Number(err.code) : 500
      return res.status(code).json({
        name: err.name || 'Error',
        message: err.message || 'Error interno en gestión de seguridad de usuario',
        code
      })
    }
  })

  // Admin force-close active sessions (unlocks user if they forgot to logout on phone/PC)
  app.post('/users/:id/revoke-sessions', async (req, res) => {
    try {
      const adminUser = await verifyAdminRequest(app, req)
      const targetId = Number(req.params.id)
      if (!Number.isInteger(targetId) || targetId <= 0) {
        throw new BadRequest('ID de usuario inválido.')
      }

      const db = app.get('knexClient')
      const targetUser = await db('school.users').where({ id: targetId, is_deleted: false }).first()
      if (!targetUser) throw new NotFound('Usuario no encontrado.')

      const closedCount = await db('school.user_sessions')
        .where({ user_id: targetId, is_active: true })
        .update({ is_active: false, ended_at: db.fn.now(), updated_at: db.fn.now() })

      await writeSecurityAudit(db, {
        userId: adminUser.id,
        action: 'ADMIN_SESSIONS_REVOKED',
        tableName: 'user_sessions',
        recordId: targetId,
        newValues: { closed_sessions: closedCount },
        notes: `Administrador ${adminUser.email} cerró ${closedCount} sesión(es) activa(s) de ${targetUser.email}`,
        params: { ip: req.ip, headers: req.headers }
      })

      return res.status(200).json({
        success: true,
        user_id: targetId,
        closed_sessions: closedCount,
        message: closedCount > 0
          ? `Se cerraron ${closedCount} sesión(es) activa(s) de ${targetUser.email}.`
          : `${targetUser.email} no tenía sesiones activas abiertas.`
      })
    } catch (err) {
      const code = Number(err.code) >= 400 && Number(err.code) < 600 ? Number(err.code) : 500
      return res.status(code).json({
        name: err.name || 'Error',
        message: err.message || 'Error al cerrar las sesiones activas',
        code
      })
    }
  })

  // Admin-only: Quick 1-click portal access activation for any existing Parent or Student
  // Uses 2-segment path under /users/ so Feathers express.rest() does not treat it as /users/:id
  app.post('/users/family/activate', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || ''
      if (!authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Sesión requerida.' })
      }
      const token = authHeader.slice(7).trim()
      const payload = await app.service('authentication').verifyAccessToken(token)
      const db = app.get('knexClient')
      const actor = await db('school.users').where({ id: payload.sub, is_active: true, is_deleted: false }).first()
      if (!actor || actor.role !== 'admin') {
        return res.status(403).json({ message: 'Solo el Administrador (Superusuario) puede habilitar accesos familiares.' })
      }

      const targetType = String(req.body?.target_type || '').toLowerCase()
      const targetId = Number(req.body?.target_id)
      const email = String(req.body?.email || '').trim().toLowerCase()
      const tempPassword = String(req.body?.temporary_password || 'SantaLuisa2026*').trim()

      if (!['parent', 'student'].includes(targetType) || !targetId) {
        return res.status(400).json({ message: 'Debe seleccionar un representante o estudiante válido.' })
      }
      if (!email || !email.includes('@')) {
        return res.status(400).json({ message: 'Debe ingresar un correo electrónico válido para el acceso.' })
      }
      if (tempPassword.length < 8) {
        return res.status(400).json({ message: 'La contraseña temporal debe tener al menos 8 caracteres.' })
      }

      const table = targetType === 'parent' ? 'school.parents' : 'school.students'
      const record = await db(table).where({ id: targetId, is_deleted: false }).first()
      if (!record) return res.status(404).json({ message: 'Registro no encontrado.' })

      const existingEmail = await db('school.users')
        .whereRaw('LOWER(email) = ?', [email])
        .andWhere('is_deleted', false)
        .first()
      if (existingEmail && Number(existingEmail.id) !== Number(record.user_id)) {
        return res.status(409).json({ message: `El correo ${email} ya pertenece a otro usuario del sistema.` })
      }

      const bcrypt = require('bcryptjs')
      const passwordHash = await bcrypt.hash(tempPassword, 10)
      const baseUser = email.split('@')[0].replace(/[^a-z0-9_.-]/gi, '').slice(0, 28) || `${targetType}_${targetId}`
      const username = `${baseUser}_${targetId}`

      let userRow = null
      if (record.user_id) {
        const [upd] = await db('school.users')
          .where({ id: record.user_id })
          .update({
            email,
            password_hash: passwordHash,
            must_change_password: true,
            is_active: true,
            status: 'active',
            updated_at: db.fn.now()
          })
          .returning(['id', 'username', 'email', 'role', 'is_active', 'must_change_password'])
        userRow = upd
      } else {
        const [ins] = await db('school.users')
          .insert({
            institution_id: actor.institution_id || 1,
            username,
            email,
            password_hash: passwordHash,
            role: targetType,
            status: 'active',
            is_active: true,
            is_deleted: false,
            must_change_password: true,
            email_verified_at: db.fn.now(),
            created_by: actor.id
          })
          .returning(['id', 'username', 'email', 'role', 'is_active', 'must_change_password'])
        userRow = ins
        const emailCol = targetType === 'parent' ? 'email_primary' : 'email_personal'
        await db(table).where({ id: targetId }).update({ user_id: ins.id, [emailCol]: email, updated_at: db.fn.now() })
      }

      return res.json({
        success: true,
        user: userRow,
        temporary_password: tempPassword,
        linked_name: `${record.first_name || ''} ${record.last_name || ''}`.trim()
      })
    } catch (err) {
      console.error('[activate-family-access] Error:', err)
      return res.status(500).json({ message: err.message || 'Error activando el acceso familiar.' })
    }
  })

  const options = {
    Model: app.get('knexClient'),
    name: 'school.users',
    paginate: {
      default: 50,
      max: 200
    }
  }

  app.use('users', new UsersService(options))

  const service = app.service('users')

  service.hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToAdmin],
      get: [restrictToSelfOrAdmin],
      create: [restrictToAdmin, sanitizeUserData, hashPassword('password'), mapPassword],
      update: [restrictToAdmin, capturePreviousState('users'), sanitizeUserUpdate, sanitizeUserData, hashPassword('password'), mapPassword],
      patch: [restrictToSelfOrAdmin, capturePreviousState('users'), sanitizeUserUpdate, sanitizeUserData, hashPassword('password'), mapPassword],
      remove: [restrictToAdmin, capturePreviousState('users')]
    },
    after: {
      all: [
        protect('password_hash', 'two_factor_secret', 'two_factor_temp_secret', 'two_factor_backup_codes'),
        afterUserVirtuals
      ],
      create: [recordAuditLog('users')],
      patch: [syncProfileTables, recordAuditLog('users')],
      remove: [recordAuditLog('users')]
    }
  })
}
