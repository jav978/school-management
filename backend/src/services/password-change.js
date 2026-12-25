const bcrypt = require('bcryptjs')
const { BadRequest, NotAuthenticated } = require('@feathersjs/errors')
const {
  validatePasswordStrength,
  evaluatePostPasswordFlow,
  writeSecurityAudit
} = require('../lib/session-helper')

class PasswordChangeService {
  constructor(app) {
    this.app = app
  }

  get db() {
    return this.app.get('knexClient')
  }

  async create(data, params) {
    const { temp_token, current_password, new_password } = data || {}
    if (!new_password) {
      throw new BadRequest('Debe ingresar la nueva contraseña.')
    }

    const strengthError = validatePasswordStrength(new_password)
    if (strengthError) {
      throw new BadRequest(strengthError)
    }

    const authService = this.app.service('authentication')
    let userId = null
    let isMandatoryTempFlow = false

    // Path 1: Mandatory password change after login with temporary password
    if (temp_token) {
      let payload
      try {
        payload = await authService.verifyAccessToken(temp_token)
      } catch (_) {
        throw new NotAuthenticated('El enlace o sesión temporal para cambiar la contraseña ha expirado. Inicie sesión nuevamente.')
      }
      if (!payload || !payload.password_change_pending || !payload.sub) {
        throw new BadRequest('Token no válido para cambio obligatorio de contraseña.')
      }
      userId = payload.sub
      isMandatoryTempFlow = true
    } else {
      // Path 2: Voluntary password change from authenticated profile
      const authHeader = params.headers && (params.headers.authorization || params.headers.Authorization)
      const bearer = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null
      if (!bearer) {
        throw new NotAuthenticated('Autenticación requerida para cambiar la contraseña.')
      }
      let payload
      try {
        payload = await authService.verifyAccessToken(bearer)
      } catch (_) {
        throw new NotAuthenticated('Sesión inválida o expirada.')
      }
      if (!payload || !payload.sub || payload.two_factor_pending || payload.two_factor_enrollment) {
        throw new NotAuthenticated('Debe completar su autenticación antes de cambiar la contraseña.')
      }
      userId = payload.sub
    }

    const user = await this.db('school.users')
      .where({ id: userId, is_deleted: false })
      .first()

    if (!user || !user.is_active || user.status !== 'active') {
      throw new NotAuthenticated('Cuenta inactiva o no autorizada.')
    }

    if (!isMandatoryTempFlow) {
      if (!current_password) {
        throw new BadRequest('Debe ingresar su contraseña actual.')
      }
      const matchesCurrent = user.password_hash && await bcrypt.compare(current_password, user.password_hash)
      if (!matchesCurrent) {
        throw new BadRequest('La contraseña actual es incorrecta.')
      }
    }

    // Prevent reusing the exact same temporary/current password
    const isSamePassword = user.password_hash && await bcrypt.compare(new_password, user.password_hash)
    if (isSamePassword) {
      throw new BadRequest('La nueva contraseña debe ser diferente a la contraseña actual o temporal.')
    }

    const newHash = await bcrypt.hash(new_password, 10)
    const [updatedUser] = await this.db('school.users')
      .where({ id: user.id })
      .update({
        password_hash: newHash,
        must_change_password: false,
        password_changed_at: this.db.fn.now(),
        login_attempts: 0,
        locked_until: null,
        updated_at: this.db.fn.now()
      })
      .returning('*')

    // Revoke previous sessions on password change
    await this.db('school.user_sessions')
      .where({ user_id: user.id, is_active: true })
      .update({ is_active: false, ended_at: this.db.fn.now() })

    await writeSecurityAudit(this.db, {
      userId: user.id,
      action: isMandatoryTempFlow ? 'FIRST_LOGIN_PASSWORD_CHANGED' : 'PASSWORD_CHANGED',
      tableName: 'users',
      recordId: user.id,
      notes: `Contraseña actualizada por ${user.email} (${isMandatoryTempFlow ? 'clave temporal inicial' : 'cambio voluntario'})`,
      params
    })

    if (isMandatoryTempFlow) {
      const nextStep = await evaluatePostPasswordFlow({
        app: this.app,
        db: this.db,
        user: updatedUser,
        params
      })
      return {
        password_updated: true,
        ...nextStep
      }
    }

    // Voluntary change: issue fresh session token so current user isn't logged out unexpectedly
    const sessionRes = await evaluatePostPasswordFlow({
      app: this.app,
      db: this.db,
      user: { ...updatedUser, two_factor_enabled: false, two_factor_required: false },
      params
    })
    return {
      password_updated: true,
      message: 'Contraseña actualizada exitosamente.',
      ...sessionRes
    }
  }
}

module.exports = function (app) {
  app.use('password-change', new PasswordChangeService(app))
}
