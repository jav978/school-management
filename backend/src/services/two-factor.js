let _otplib = null
async function getOtplib() {
  if (!_otplib) {
    _otplib = await import('otplib')
  }
  return _otplib
}
const qrcode = require('qrcode')
const crypto = require('crypto')
const bcrypt = require('bcryptjs')
const { BadRequest, NotAuthenticated, Forbidden } = require('@feathersjs/errors')
const { authenticateHook } = require('../hooks/auth')
const telegram = require('../lib/telegram')
const { syncPendingTelegramUpdates } = require('./telegram-webhook')
const {
  generateBackupCodes,
  hashBackupCodes,
  getEffectiveRolePolicy,
  createActiveSession,
  createTelegramOtpChallenge,
  writeSecurityAudit
} = require('../lib/session-helper')

const RESEND_COOLDOWN_SECONDS = 60

class TwoFactorService {
  constructor(app) {
    this.app = app
  }

  get db() {
    return this.app.get('knexClient')
  }

  async resolveEnrollmentOrAuthUser(data, params) {
    if (params.user && params.user.id) {
      const dbUser = await this.db('school.users').where({ id: params.user.id, is_deleted: false }).first()
      return { user: dbUser, isEnrollmentFlow: false }
    }
    const tempToken = data && data.temp_token
    if (!tempToken) {
      throw new NotAuthenticated('Debe iniciar sesión para configurar 2FA.')
    }
    const authService = this.app.service('authentication')
    let payload
    try {
      payload = await authService.verifyAccessToken(tempToken)
    } catch (_) {
      throw new NotAuthenticated('La sesión temporal de configuración 2FA expiró. Inicie sesión nuevamente.')
    }
    if (!payload || !payload.two_factor_enrollment || !payload.sub) {
      throw new BadRequest('Token temporal inválido para vinculación 2FA.')
    }
    const dbUser = await this.db('school.users').where({ id: payload.sub, is_deleted: false }).first()
    if (!dbUser || !dbUser.is_active || dbUser.status !== 'active') {
      throw new NotAuthenticated('Cuenta no autorizada.')
    }
    return { user: dbUser, isEnrollmentFlow: true }
  }

  // GET /two-factor (Checks 2FA & Telegram status for the logged-in user)
  async find(params) {
    const user = params.user
    if (!user) throw new NotAuthenticated('Usuario no autenticado')

    const dbUser = await this.db('school.users')
      .where({ id: user.id })
      .select(
        'id', 'email', 'role',
        'two_factor_enabled', 'two_factor_required', 'two_factor_method',
        'telegram_chat_id', 'telegram_username', 'telegram_linked_at'
      )
      .first()

    const policy = await getEffectiveRolePolicy(this.db, dbUser?.role)

    return {
      two_factor_enabled: Boolean(dbUser && dbUser.two_factor_enabled),
      two_factor_method: dbUser?.two_factor_method || 'none',
      two_factor_required: Boolean(dbUser && dbUser.two_factor_required),
      effective_two_factor_required: Boolean(dbUser?.two_factor_required || policy.two_factor_required),
      telegram_linked: Boolean(dbUser && dbUser.telegram_chat_id),
      telegram_username: dbUser?.telegram_username || null,
      telegram_linked_at: dbUser?.telegram_linked_at || null,
      bot_configured: telegram.isConfigured(),
      bot_username: telegram.getBotUsername() || null
    }
  }

  // POST /two-factor
  async create(data, params) {
    const action = (data && data.action) || 'setup'

    // =========================================================================
    // TELEGRAM 2FA ACTIONS
    // =========================================================================

    // A. Initialize Telegram Deep-Link Pairing (authenticated OR mandatory enrollment)
    if (action === 'telegram_link_init') {
      const { user } = await this.resolveEnrollmentOrAuthUser(data, params)

      // Invalidate previous pending link tokens for this user
      await this.db('school.auth_challenges')
        .where({ user_id: user.id, purpose: 'telegram_link' })
        .whereNull('consumed_at')
        .update({ consumed_at: this.db.fn.now() })

      const rawToken = crypto.randomBytes(20).toString('hex')
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex')
      const expiresIn = 900 // 15 minutes
      const expiresAt = new Date(Date.now() + expiresIn * 1000)

      await this.db('school.auth_challenges').insert({
        user_id: user.id,
        purpose: 'telegram_link',
        token_hash: tokenHash,
        attempts: 0,
        max_attempts: 3,
        expires_at: expiresAt,
        metadata: JSON.stringify({ initiated_by: user.email })
      })

      const botUsername = telegram.getBotUsername() || 'SantaLuisaAuthBot'
      const deepLink = `https://t.me/${botUsername}?start=${rawToken}`
      const startCommand = `/start ${rawToken}`
      const qrCode = await qrcode.toDataURL(deepLink, {
        errorCorrectionLevel: 'M',
        margin: 2,
        scale: 6,
        color: { dark: '#0F1E46', light: '#FFFFFF' }
      })

      return {
        deep_link: deepLink,
        start_command: startCommand,
        qr_code: qrCode,
        bot_username: botUsername,
        bot_configured: telegram.isConfigured(),
        expires_in: expiresIn,
        ...(process.env.NODE_ENV !== 'production' && !telegram.isConfigured() ? { dev_start_command: startCommand } : {})
      }
    }

    // B. Poll Telegram Link Status (returns one-time backup codes right after pairing)
    if (action === 'telegram_link_status') {
      const resolved = await this.resolveEnrollmentOrAuthUser(data, params)
      let user = resolved.user
      const isEnrollmentFlow = resolved.isEnrollmentFlow
      let linked = Boolean(user.telegram_chat_id && user.two_factor_enabled && user.two_factor_method === 'telegram')

      // On serverless platforms whose CDN blocks User-Agent-less Telegram webhooks (e.g. CloudFront),
      // sync pending /start <token> updates on demand right here during link-status polling.
      if (!linked && telegram.isConfigured()) {
        await syncPendingTelegramUpdates(this.app, params)
        user = await this.db('school.users').where({ id: user.id, is_deleted: false }).first()
        linked = Boolean(user && user.telegram_chat_id && user.two_factor_enabled && user.two_factor_method === 'telegram')
      }

      let backupCodes = null
      if (linked) {
        const latestLink = await this.db('school.auth_challenges')
          .where({ user_id: user.id, purpose: 'telegram_link' })
          .whereNotNull('consumed_at')
          .orderBy('consumed_at', 'desc')
          .first()

        if (latestLink && latestLink.metadata) {
          let meta = latestLink.metadata
          if (typeof meta === 'string') {
            try { meta = JSON.parse(meta) } catch (_) { meta = {} }
          }
          if (Array.isArray(meta.backup_codes_once) && meta.backup_codes_once.length > 0) {
            backupCodes = meta.backup_codes_once
            // Wipe plaintext backup codes immediately after one-time delivery
            const cleanedMeta = { ...meta }
            delete cleanedMeta.backup_codes_once
            await this.db('school.auth_challenges')
              .where({ id: latestLink.id })
              .update({ metadata: JSON.stringify(cleanedMeta) })
          }
        }
      }

      return {
        linked,
        is_enrollment_flow: isEnrollmentFlow,
        telegram_username: user.telegram_username || null,
        telegram_linked_at: user.telegram_linked_at || null,
        backup_codes: backupCodes
      }
    }

    // C. Complete Mandatory 2FA Enrollment -> issue active session JWT
    if (action === 'complete_enrollment') {
      const { user, isEnrollmentFlow } = await this.resolveEnrollmentOrAuthUser(data, params)
      if (!isEnrollmentFlow) {
        throw new BadRequest('No hay un proceso de inscripción 2FA pendiente.')
      }
      if (!user.two_factor_enabled) {
        throw new BadRequest('Debe completar primero la vinculación de Telegram o app autenticadora.')
      }
      return createActiveSession({ app: this.app, db: this.db, user, params })
    }

    // D. Resend Telegram OTP during 2FA challenge (with 60s cooldown)
    if (action === 'telegram_resend_otp') {
      const { temp_token } = data || {}
      if (!temp_token) throw new BadRequest('Token temporal requerido.')

      const authService = this.app.service('authentication')
      let payload
      try {
        payload = await authService.verifyAccessToken(temp_token)
      } catch (_) {
        throw new NotAuthenticated('El token de verificación expiró. Inicie sesión nuevamente.')
      }
      if (!payload || !payload.two_factor_pending || !payload.sub) {
        throw new BadRequest('Token no válido para reenvío de código.')
      }

      const dbUser = await this.db('school.users').where({ id: payload.sub, is_deleted: false }).first()
      if (!dbUser || !dbUser.telegram_chat_id) {
        throw new BadRequest('Esta cuenta no tiene Telegram vinculado.')
      }

      const lastOtp = await this.db('school.auth_challenges')
        .where({ user_id: dbUser.id, purpose: 'telegram_2fa_otp' })
        .orderBy('created_at', 'desc')
        .first()

      if (lastOtp && lastOtp.created_at) {
        const elapsedSec = Math.floor((Date.now() - new Date(lastOtp.created_at).getTime()) / 1000)
        if (elapsedSec < RESEND_COOLDOWN_SECONDS) {
          throw new BadRequest(`Espere ${RESEND_COOLDOWN_SECONDS - elapsedSec} segundos antes de solicitar un nuevo código.`)
        }
      }

      const policy = await getEffectiveRolePolicy(this.db, dbUser.role)
      const otpMeta = await createTelegramOtpChallenge({
        db: this.db,
        user: dbUser,
        ttlSeconds: policy.otp_ttl_seconds || 300,
        params
      })

      return {
        success: true,
        otp_sent: otpMeta.otpSent,
        otp_ttl_seconds: otpMeta.ttlSeconds,
        otp_delivery_note: otpMeta.deliveryNote,
        ...(otpMeta.devCode ? { dev_otp_code: otpMeta.devCode } : {})
      }
    }

    // E. Unlink Telegram from authenticated Profile
    if (action === 'telegram_unlink') {
      const user = params.user
      if (!user) throw new NotAuthenticated('Debe iniciar sesión para desvincular Telegram.')
      const { password } = data || {}

      const dbUser = await this.db('school.users').where({ id: user.id }).first()
      const policy = await getEffectiveRolePolicy(this.db, dbUser.role)
      const isMandatory = Boolean(dbUser.two_factor_required || policy.two_factor_required)

      if (isMandatory && !dbUser.two_factor_secret) {
        throw new Forbidden('La Dirección exige 2FA obligatorio para su cuenta. Configure una app TOTP antes de desvincular Telegram o solicite soporte al Administrador.')
      }

      if (!password || !dbUser.password_hash || !bcrypt.compareSync(String(password), dbUser.password_hash)) {
        throw new BadRequest('Debe confirmar su contraseña actual para desvincular Telegram.')
      }

      const fallbackTotp = Boolean(dbUser.two_factor_secret)
      await this.db('school.users')
        .where({ id: dbUser.id })
        .update({
          telegram_chat_id: null,
          telegram_username: null,
          telegram_linked_at: null,
          two_factor_enabled: fallbackTotp,
          two_factor_method: fallbackTotp ? 'totp' : 'none',
          updated_at: this.db.fn.now()
        })

      await writeSecurityAudit(this.db, {
        userId: dbUser.id,
        action: 'TELEGRAM_2FA_UNLINKED',
        tableName: 'users',
        recordId: dbUser.id,
        notes: `Usuario ${dbUser.email} desvinculó Telegram 2FA.`,
        params
      })

      return {
        success: true,
        message: 'Cuenta de Telegram desvinculada correctamente.'
      }
    }

    // =========================================================================
    // TOTP (APP AUTHENTICATOR) ACTIONS
    // =========================================================================

    if (action === 'setup') {
      const { user } = await this.resolveEnrollmentOrAuthUser(data, params)

      const otplib = await getOtplib()
      const secret = otplib.generateSecret()
      const otpauth = otplib.generateURI({
        issuer: 'U.E Colegio Santa Luisa',
        label: user.email,
        secret
      })

      const qrCode = await qrcode.toDataURL(otpauth, {
        errorCorrectionLevel: 'M',
        margin: 2,
        scale: 6,
        color: { dark: '#0F1E46', light: '#FFFFFF' }
      })

      const backupCodes = generateBackupCodes(8)

      await this.db('school.users')
        .where({ id: user.id })
        .update({
          two_factor_temp_secret: secret,
          updated_at: this.db.fn.now()
        })

      return {
        secret,
        qrCode,
        backupCodes,
        issuer: 'U.E Colegio Santa Luisa',
        account: user.email
      }
    }

    if (action === 'enable') {
      const { user } = await this.resolveEnrollmentOrAuthUser(data, params)
      const { code, backupCodes } = data || {}

      if (!code) throw new BadRequest('Debe ingresar el código de verificación de 6 dígitos.')
      if (!user.two_factor_temp_secret) {
        throw new BadRequest('No hay una configuración 2FA pendiente. Inicie la configuración primero.')
      }

      const otplib = await getOtplib()
      const verification = otplib.verifySync({
        token: String(code).trim(),
        secret: user.two_factor_temp_secret,
        epochTolerance: 1
      })

      if (!verification || !verification.valid) {
        throw new BadRequest('Código de verificación inválido o expirado.')
      }

      const hashedBackupCodes = hashBackupCodes(backupCodes || generateBackupCodes(8))

      await this.db('school.users')
        .where({ id: user.id })
        .update({
          two_factor_secret: user.two_factor_temp_secret,
          two_factor_temp_secret: null,
          two_factor_enabled: true,
          two_factor_method: 'totp',
          two_factor_backup_codes: JSON.stringify(hashedBackupCodes),
          updated_at: this.db.fn.now()
        })

      await writeSecurityAudit(this.db, {
        userId: user.id,
        action: 'TOTP_2FA_ENABLED',
        tableName: 'users',
        recordId: user.id,
        notes: `Usuario ${user.email} activó 2FA mediante aplicación autenticadora (TOTP).`,
        params
      })

      return {
        success: true,
        message: 'Autenticación en dos pasos (TOTP) activada exitosamente.'
      }
    }

    if (action === 'disable') {
      const user = params.user
      if (!user) throw new NotAuthenticated('Debe iniciar sesión para desactivar 2FA')
      const { code, password } = data || {}

      const dbUser = await this.db('school.users').where({ id: user.id }).first()
      if (!dbUser || !dbUser.two_factor_enabled) {
        return { success: true, message: 'La autenticación en dos pasos ya está desactivada.' }
      }

      const policy = await getEffectiveRolePolicy(this.db, dbUser.role)
      if (dbUser.two_factor_required || policy.two_factor_required) {
        throw new Forbidden('El 2FA es obligatorio para su cuenta por política institucional. Contacte a la Dirección si necesita restablecerlo.')
      }

      let authorized = false
      if (code && dbUser.two_factor_secret) {
        const otplib = await getOtplib()
        const verification = otplib.verifySync({
          token: String(code).trim(),
          secret: dbUser.two_factor_secret,
          epochTolerance: 1
        })
        if (verification && verification.valid) authorized = true
      }

      if (!authorized && password && dbUser.password_hash) {
        authorized = bcrypt.compareSync(String(password), dbUser.password_hash)
      }

      if (!authorized) {
        throw new BadRequest('Código de autenticación o contraseña incorrecta.')
      }

      await this.db('school.users')
        .where({ id: user.id })
        .update({
          two_factor_secret: null,
          two_factor_temp_secret: null,
          two_factor_enabled: false,
          two_factor_method: 'none',
          two_factor_backup_codes: null,
          telegram_chat_id: null,
          telegram_username: null,
          telegram_linked_at: null,
          updated_at: this.db.fn.now()
        })

      await writeSecurityAudit(this.db, {
        userId: user.id,
        action: '2FA_DISABLED',
        tableName: 'users',
        recordId: user.id,
        notes: `Usuario ${dbUser.email} desactivó 2FA.`,
        params
      })

      return {
        success: true,
        message: 'Autenticación en dos pasos desactivada exitosamente.'
      }
    }

    // =========================================================================
    // CHALLENGE VERIFICATION (Telegram OTP + TOTP + Backup Codes)
    // =========================================================================

    if (action === 'challenge') {
      const { temp_token, code } = data || {}
      if (!temp_token || !code) {
        throw new BadRequest('Token temporal y código de verificación son requeridos.')
      }

      const authService = this.app.service('authentication')
      let payload
      try {
        payload = await authService.verifyAccessToken(temp_token)
      } catch (_) {
        throw new NotAuthenticated('El token de sesión 2FA ha expirado. Inicie sesión nuevamente.')
      }

      if (!payload || !payload.two_factor_pending || !payload.sub) {
        throw new BadRequest('Token no válido para desafío 2FA.')
      }

      const dbUser = await this.db('school.users')
        .where({ id: payload.sub, is_deleted: false })
        .first()

      if (!dbUser || !dbUser.two_factor_enabled) {
        throw new BadRequest('El usuario no tiene 2FA configurado.')
      }

      const cleanCode = String(code).trim().replace(/\s+/g, '').toUpperCase()
      let isValid = false
      let usedBackup = false

      // 1. Verify Telegram 6-digit OTP when Telegram method is active
      if (/^\d{6}$/.test(cleanCode) && (dbUser.two_factor_method === 'telegram' || payload.two_factor_method === 'telegram')) {
        const otpRow = await this.db('school.auth_challenges')
          .where({ user_id: dbUser.id, purpose: 'telegram_2fa_otp' })
          .whereNull('consumed_at')
          .orderBy('created_at', 'desc')
          .first()

        if (otpRow) {
          if (new Date(otpRow.expires_at) <= new Date()) {
            throw new BadRequest('El código enviado a Telegram ha expirado. Solicite un nuevo código.')
          }
          if (Number(otpRow.attempts) >= Number(otpRow.max_attempts || 5)) {
            await this.db('school.auth_challenges')
              .where({ id: otpRow.id })
              .update({ consumed_at: this.db.fn.now() })
            throw new BadRequest('Superó el límite de intentos para este código. Solicite uno nuevo.')
          }

          const matchesOtp = await bcrypt.compare(cleanCode, otpRow.token_hash)
          if (matchesOtp) {
            isValid = true
            await this.db('school.auth_challenges')
              .where({ id: otpRow.id })
              .update({ consumed_at: this.db.fn.now() })
          } else {
            await this.db('school.auth_challenges')
              .where({ id: otpRow.id })
              .update({ attempts: Number(otpRow.attempts) + 1 })
          }
        }
      }

      // 2. Verify TOTP (App Authenticator) fallback if configured
      if (!isValid && /^\d{6}$/.test(cleanCode) && dbUser.two_factor_secret) {
        const otplib = await getOtplib()
        const verification = otplib.verifySync({
          token: cleanCode,
          secret: dbUser.two_factor_secret,
          epochTolerance: 1
        })
        if (verification && verification.valid) {
          isValid = true
        }
      }

      // 3. Verify 8-char Backup Code fallback (XXXX-XXXX)
      if (!isValid && dbUser.two_factor_backup_codes) {
        let backupList = []
        try {
          backupList = JSON.parse(dbUser.two_factor_backup_codes) || []
        } catch (_) {
          backupList = []
        }

        const matchedIndex = backupList.findIndex(b => !b.used && bcrypt.compareSync(cleanCode, b.code_hash))
        if (matchedIndex !== -1) {
          isValid = true
          usedBackup = true
          backupList[matchedIndex].used = true
          backupList[matchedIndex].used_at = new Date().toISOString()
          await this.db('school.users')
            .where({ id: dbUser.id })
            .update({
              two_factor_backup_codes: JSON.stringify(backupList),
              updated_at: this.db.fn.now()
            })
        }
      }

      if (!isValid) {
        throw new BadRequest('Código de verificación o de respaldo incorrecto. Intente nuevamente.')
      }

      const sessionRes = await createActiveSession({
        app: this.app,
        db: this.db,
        user: dbUser,
        params
      })

      return {
        ...sessionRes,
        used_backup: usedBackup
      }
    }

    throw new BadRequest(`Acción '${action}' no reconocida`)
  }
}

const TEMP_TOKEN_PUBLIC_ACTIONS = new Set([
  'challenge',
  'telegram_resend_otp',
  'telegram_link_init',
  'telegram_link_status',
  'complete_enrollment',
  'setup',
  'enable'
])

module.exports = function (app) {
  app.use('two-factor', new TwoFactorService(app))
  const service = app.service('two-factor')

  service.hooks({
    before: {
      all: [],
      find: [authenticateHook],
      create: [
        (context) => {
          const action = context.data && context.data.action
          // Allow public temp_token flows; if no temp_token is passed, require full JWT auth
          if (action && TEMP_TOKEN_PUBLIC_ACTIONS.has(action) && context.data.temp_token) {
            return context
          }
          return authenticateHook(context)
        }
      ]
    }
  })
}
