const bcrypt = require('bcryptjs')
const { KnexService } = require('@feathersjs/knex')
const { hashPassword, protect } = require('@feathersjs/authentication-local').hooks
const { BadRequest, Forbidden } = require('@feathersjs/errors')
const { authenticateHook, restrictToAdmin, restrictToSelfOrAdmin } = require('../hooks/auth')
const { assertValidPassword } = require('../lib/password-policy')

const VALID_ROLES = new Set(['admin', 'control_estudio', 'coordinator', 'teacher', 'student', 'parent'])
const VALID_STATUSES = new Set(['active', 'inactive', 'suspended', 'pending', 'graduated'])

const ALLOWED_USER_COLUMNS = new Set([
  'id', 'uuid', 'institution_id', 'username', 'email', 'phone',
  'password_hash', 'password', 'role', 'status', 'avatar_url', 'locale',
  'timezone', 'two_factor_enabled', 'preferences', 'is_active', 'is_deleted',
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
    return super.create(data, params)
  }

  async patch(id, data, params) {
    const db = this.getModel(params)
    const targetId = Number(id)

    // Protección: no permitir desactivar o cambiar rol si es el último admin activo
    if (data.status === 'inactive' || data.is_active === false || (data.role && data.role !== 'admin')) {
      const targetUser = await db('school.users').where({ id: targetId }).first()
      if (targetUser && targetUser.role === 'admin' && !targetUser.is_deleted) {
        const activeAdminsCount = await db('school.users')
          .where({ role: 'admin', is_deleted: false })
          .andWhere(function() {
            this.where('status', 'active').orWhere('is_active', true)
          })
          .count('id as count')
          .first()
        
        if (Number(activeAdminsCount?.count || 0) <= 1) {
          throw new BadRequest('No es posible desactivar ni cambiar el rol del único Administrador activo del sistema.')
        }
      }
    }

    return super.patch(id, data, params)
  }

  async remove(id, params) {
    const db = this.getModel(params)
    const targetId = Number(id)
    const currentUser = params.user

    // El admin no puede borrarse a sí mismo
    if (currentUser && Number(currentUser.id) === targetId) {
      throw new BadRequest('No puedes eliminar tu propia cuenta en sesión activa.')
    }

    // Proteger contra eliminación del último admin activo
    const targetUser = await db('school.users').where({ id: targetId }).first()
    if (targetUser && targetUser.role === 'admin' && !targetUser.is_deleted) {
      const activeAdminsCount = await db('school.users')
        .where({ role: 'admin', is_deleted: false })
        .andWhere(function() {
          this.where('status', 'active').orWhere('is_active', true)
        })
        .count('id as count')
        .first()
      
      if (Number(activeAdminsCount?.count || 0) <= 1) {
        throw new BadRequest('No es posible eliminar al único Administrador activo del sistema.')
      }
    }

    await db('school.users')
      .where({ id: targetId })
      .update({
        is_deleted: true,
        is_active: false,
        status: 'inactive',
        deleted_at: db.fn.now()
      })
    return { id: targetId, is_deleted: true, status: 'inactive' }
  }
}

const validatePasswordPolicy = (context) => {
  if (context.data && context.data.password) {
    assertValidPassword(context.data.password)
  }
  return context
}

const mapPassword = (context) => {
  if (context.data && context.data.password) {
    context.data.password_hash = context.data.password
    delete context.data.password
  }
  return context
}

const sanitizeUserUpdate = async (context) => {
  if (!context.params.provider) return context
  const currentUser = context.params.user
  if (!currentUser) throw new Forbidden('No autorizado')

  if (currentUser.role !== 'admin') {
    // Si el usuario no es admin, solo se permite editar su propio perfil y campos estrictamente seguros
    const allowedSelfFields = new Set(['full_name', 'phone', 'avatar_url', 'locale', 'timezone', 'password', 'current_password'])
    const incomingData = context.data || {}
    const sanitized = {}

    for (const key of Object.keys(incomingData)) {
      if (allowedSelfFields.has(key)) {
        sanitized[key] = incomingData[key]
      }
    }

    // Validación de cambio de contraseña: exige y valida current_password
    if (sanitized.password) {
      if (!incomingData.current_password) {
        throw new BadRequest('Para cambiar la contraseña debes ingresar tu contraseña actual.')
      }

      const db = context.app.get('knexClient')
      const targetUser = await db('school.users').where({ id: currentUser.id }).first()
      if (!targetUser || !targetUser.password_hash) {
        throw new BadRequest('No se pudo verificar la contraseña actual del usuario.')
      }

      const isValid = await bcrypt.compare(incomingData.current_password, targetUser.password_hash)
      if (!isValid) {
        throw new BadRequest('La contraseña actual ingresada es incorrecta.')
      }
    }

    delete sanitized.current_password
    context.data = sanitized
  } else {
    // Admin editando: no permitir que el admin se inactive ni se cambie el rol a sí mismo
    if (context.id && Number(context.id) === Number(currentUser.id)) {
      if (context.data) {
        if (context.data.role && context.data.role !== 'admin') {
          throw new BadRequest('No puedes revocar tu propio rol de Administrador en sesión activa.')
        }
        if (context.data.status === 'inactive' || context.data.is_active === false) {
          throw new BadRequest('No puedes desactivar tu propia cuenta de Administrador en sesión activa.')
        }
      }
    }
  }

  return context
}

const sanitizeUserData = (context) => {
  if (!context.data) return context
  const data = { ...context.data }

  // 1. Preferences JSONB handling
  let preferences = data.preferences || {}
  if (typeof preferences === 'string') {
    try { preferences = JSON.parse(preferences) } catch (_) { preferences = {} }
  }
  if (data.full_name) {
    preferences.full_name = String(data.full_name).trim()
  }
  data.preferences = preferences

  // 2. Role normalization to PostgreSQL school.user_role enum
  const rawRole = data.role || data.user_type
  if (rawRole) {
    const roleLower = String(rawRole).toLowerCase().trim()
    if (!VALID_ROLES.has(roleLower)) {
      throw new BadRequest(`Rol no válido: ${rawRole}. Roles permitidos: ${Array.from(VALID_ROLES).join(', ')}`)
    }
    data.role = roleLower
  }

  // 3. Status normalization
  if (data.status) {
    const statusLower = String(data.status).toLowerCase().trim()
    if (VALID_STATUSES.has(statusLower)) {
      data.status = statusLower
      data.is_active = statusLower === 'active'
    }
  }

  // 4. Default required fields on create
  if (context.method === 'create') {
    data.institution_id = data.institution_id || 1
    if (!data.email) {
      throw new BadRequest('El correo electrónico es requerido')
    }
    if (!data.username) {
      const emailPrefix = String(data.email).split('@')[0].replace(/[^a-zA-Z0-9_]/g, '')
      data.username = `${emailPrefix}_${Math.floor(1000 + Math.random() * 9000)}`
    }
    if (!data.role) {
      throw new BadRequest('El rol de usuario es requerido')
    }
    if (!data.status) {
      data.status = 'active'
      data.is_active = true
    }
  }

  // 5. Column Whitelist for Knex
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
  user.user_type = user.role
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
    } else if (['staff', 'control_estudio', 'coordinator'].includes(user.role)) {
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

module.exports = function (app) {
  const options = {
    Model: app.get('knexClient'),
    name: 'school.users',
    paginate: {
      default: 20,
      max: 100
    }
  }

  app.use('users', new UsersService(options))

  const service = app.service('users')

  service.hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToAdmin],
      get: [restrictToSelfOrAdmin],
      create: [restrictToAdmin, sanitizeUserData, validatePasswordPolicy, hashPassword('password'), mapPassword],
      update: [restrictToAdmin, sanitizeUserUpdate, sanitizeUserData, validatePasswordPolicy, hashPassword('password'), mapPassword],
      patch: [restrictToSelfOrAdmin, sanitizeUserUpdate, sanitizeUserData, validatePasswordPolicy, hashPassword('password'), mapPassword],
      remove: [restrictToAdmin]
    },
    after: {
      all: [protect('password_hash'), afterUserVirtuals],
      patch: [syncProfileTables]
    }
  })
}


