const { BadRequest } = require('@feathersjs/errors')
const { authenticateHook, restrictToAdmin } = require('../hooks/auth')
const telegram = require('../lib/telegram')
const { writeSecurityAudit } = require('../lib/session-helper')

const VALID_ROLES = new Set(['admin', 'control_estudio', 'coordinator', 'teacher', 'staff', 'parent', 'student'])

class SecurityPoliciesService {
  constructor(app) {
    this.app = app
  }

  get db() {
    return this.app.get('knexClient')
  }

  async find() {
    const policies = await this.db('school.role_security_policies')
      .select('*')
      .orderByRaw("CASE role WHEN 'admin' THEN 1 WHEN 'control_estudio' THEN 2 WHEN 'coordinator' THEN 3 WHEN 'teacher' THEN 4 WHEN 'staff' THEN 5 WHEN 'parent' THEN 6 ELSE 7 END")

    return {
      policies,
      integrations: {
        telegram_configured: telegram.isConfigured(),
        telegram_bot_username: telegram.getBotUsername() || null,
        google_oauth_configured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)
      }
    }
  }

  async patch(role, data, params) {
    const cleanRole = String(role || '').toLowerCase().trim()
    if (!VALID_ROLES.has(cleanRole)) {
      throw new BadRequest(`Rol no válido: ${role}`)
    }

    const prev = await this.db('school.role_security_policies').where({ role: cleanRole }).first()
    const update = {
      updated_by: params.user ? params.user.id : null,
      updated_at: this.db.fn.now()
    }

    if (typeof data.two_factor_required === 'boolean') {
      update.two_factor_required = data.two_factor_required
    }
    if (typeof data.allow_local_login === 'boolean') {
      update.allow_local_login = data.allow_local_login
    }
    if (typeof data.allow_google_login === 'boolean') {
      update.allow_google_login = data.allow_google_login
    }
    if (data.otp_ttl_seconds !== undefined) {
      const ttl = Number(data.otp_ttl_seconds)
      if (!Number.isInteger(ttl) || ttl < 60 || ttl > 900) {
        throw new BadRequest('La vigencia del código OTP debe estar entre 60 y 900 segundos.')
      }
      update.otp_ttl_seconds = ttl
    }

    const [updated] = await this.db('school.role_security_policies')
      .where({ role: cleanRole })
      .update(update)
      .returning('*')

    await writeSecurityAudit(this.db, {
      userId: params.user ? params.user.id : null,
      action: 'SECURITY_POLICY_UPDATED',
      tableName: 'role_security_policies',
      oldValues: prev,
      newValues: updated,
      notes: `Política de seguridad actualizada para rol ${cleanRole} (2FA obligatorio: ${updated.two_factor_required})`,
      params
    })

    return updated
  }
}

module.exports = function (app) {
  app.use('security-policies', new SecurityPoliciesService(app))
  const service = app.service('security-policies')
  service.hooks({
    before: {
      all: [authenticateHook, restrictToAdmin]
    }
  })
}
