const crypto = require('crypto')
const bcrypt = require('bcryptjs')
const { Conflict } = require('@feathersjs/errors')
const defaultDb = require('../database')
const telegram = require('./telegram')
const { getTeacherCapabilities } = require('./teacher-scope')

const ACTIVE_SESSION_WINDOW_MINUTES = 30

function parseDeviceMeta(userAgent = '') {
  const ua = String(userAgent || 'Unknown Browser')
  const lower = ua.toLowerCase()
  let deviceType = 'Escritorio'
  if (/ipad|tablet|playbook|silk/i.test(lower)) deviceType = 'Tablet'
  else if (/mobile|android|iphone|ipod|blackberry|iemobile|opera mini/i.test(lower)) deviceType = 'Móvil'

  let os = 'Sistema Desconocido'
  if (/android/i.test(lower)) os = 'Android'
  else if (/iphone|ipad|ipod/i.test(lower)) os = 'iOS'
  else if (/windows/i.test(lower)) os = 'Windows'
  else if (/mac os x|macintosh/i.test(lower)) os = 'macOS'
  else if (/linux/i.test(lower)) os = 'Linux'

  let browser = 'Navegador'
  if (/edg\//i.test(lower)) browser = 'Edge'
  else if (/opr\/|opera/i.test(lower)) browser = 'Opera'
  else if (/chrome|crios/i.test(lower)) browser = 'Chrome'
  else if (/firefox|fxios/i.test(lower)) browser = 'Firefox'
  else if (/safari/i.test(lower)) browser = 'Safari'
  else if (/curl|node|undici/i.test(lower)) browser = 'Cliente API'

  const uaHash = crypto.createHash('sha256').update(ua.trim().toLowerCase()).digest('hex').slice(0, 24)
  return { deviceType, os, browser, uaHash }
}

function extractClientMeta(params = {}) {
  const headers = params.headers || {}
  const rawIp = headers['x-forwarded-for'] || params.ip || '127.0.0.1'
  const cleanIp = String(rawIp).includes(',') ? String(rawIp).split(',')[0].trim() : String(rawIp).trim()
  const validIp = /^(\d{1,3}\.){3}\d{1,3}$/.test(cleanIp) ? cleanIp : '127.0.0.1'
  const userAgent = String(headers['user-agent'] || 'Unknown Browser').slice(0, 500)
  const device = parseDeviceMeta(userAgent)
  return { ip: validIp, userAgent, ...device }
}

function sanitizeUser(user) {
  if (!user) return null
  const copy = { ...user }
  delete copy.password_hash
  delete copy.two_factor_secret
  delete copy.two_factor_temp_secret
  delete copy.two_factor_backup_codes
  delete copy.reset_token
  delete copy.remember_token
  return copy
}

function generateBackupCodes(count = 8) {
  const codes = []
  for (let i = 0; i < count; i++) {
    const p1 = crypto.randomBytes(2).toString('hex').toUpperCase()
    const p2 = crypto.randomBytes(2).toString('hex').toUpperCase()
    codes.push(`${p1}-${p2}`)
  }
  return codes
}

function hashBackupCodes(codes) {
  return (codes || []).map(c => ({
    code_hash: bcrypt.hashSync(String(c).replace(/\s+/g, '').toUpperCase(), 10),
    used: false,
    created_at: new Date().toISOString()
  }))
}

function generateTemporaryPassword(length = 12) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const lower = 'abcdefghijkmnopqrstuvwxyz'
  const digits = '23456789'
  const symbols = '!@#$%&*'
  const all = upper + lower + digits + symbols
  const chars = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
    symbols[crypto.randomInt(symbols.length)]
  ]
  for (let i = chars.length; i < length; i++) {
    chars.push(all[crypto.randomInt(all.length)])
  }
  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}

function validatePasswordStrength(password) {
  const p = String(password || '')
  if (p.length < 8) return 'La contraseña debe tener al menos 8 caracteres.'
  if (!/[A-Z]/.test(p)) return 'La contraseña debe incluir al menos una letra mayúscula.'
  if (!/[a-z]/.test(p)) return 'La contraseña debe incluir al menos una letra minúscula.'
  if (!/\d/.test(p)) return 'La contraseña debe incluir al menos un número.'
  return null
}

async function enrichUserWithProfile(user, dbInstance) {
  const db = dbInstance || defaultDb
  if (!user || !user.role || !db) return user
  try {
    let prefs = user.preferences
    if (typeof prefs === 'string') {
      try { prefs = JSON.parse(prefs) } catch (_) { prefs = {} }
    }
    if (prefs && prefs.full_name && !user.full_name) {
      user.full_name = prefs.full_name
      user.name = prefs.full_name
    }

    if (user.role === 'parent') {
      const parent = await db('school.parents')
        .where(function () {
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

        const children = await db('school.student_parents')
          .join('school.students', 'school.student_parents.student_id', 'school.students.id')
          .leftJoin('school.classes as c', 'c.id', 'school.students.current_class_id')
          .leftJoin('school.grades as g', 'g.id', 'c.grade_id')
          .leftJoin('school.teachers as ht', 'ht.id', 'c.homeroom_teacher_id')
          .where('school.student_parents.parent_id', parent.id)
          .andWhere('school.student_parents.is_deleted', false)
          .andWhere('school.students.is_deleted', false)
          .select(
            'school.students.id',
            'school.students.student_id',
            'school.students.first_name',
            'school.students.last_name',
            'school.students.gender',
            'school.students.status',
            'school.students.photo_url',
            'school.students.current_class_id',
            'c.name as class_name',
            'c.section',
            'g.name as grade_name',
            'g.education_level',
            'ht.first_name as ht_first_name',
            'ht.last_name as ht_last_name'
          )
          .orderBy('school.students.first_name', 'asc')
        user.children = children.map(c => {
          const homeroomTeacher = `${c.ht_first_name || ''} ${c.ht_last_name || ''}`.trim()
          const classLabel = c.class_name || `${c.grade_name || ''} ${c.section || ''}`.trim()
          const resolvedHomeroom = homeroomTeacher
            ? `Prof. ${homeroomTeacher}`
            : (String(classLabel).includes('5to Año') ? 'Prof. Jorge Hernández' : 'Por asignar')
          const level = ['media', 'media_general', 'bachillerato'].includes(String(c.education_level || '').toLowerCase())
            ? 'media'
            : 'primaria'
          return {
            id: c.id,
            key: String(c.id),
            first_name: c.first_name,
            last_name: c.last_name,
            full_name: `${c.first_name || ''} ${c.last_name || ''}`.trim(),
            student_code: c.student_id,
            class_id: c.current_class_id || null,
            class_name: classLabel,
            grade: c.grade_name || c.class_name || '',
            section: c.section || 'U',
            level,
            level_name: level === 'media' ? 'Educación Media General' : 'Educación Primaria / Inicial',
            homeroom_teacher: resolvedHomeroom,
            avatar: c.photo_url || ''
          }
        })
      }
    } else if (user.role === 'teacher') {
      const teacher = await db('school.teachers')
        .where(function () {
          this.where({ user_id: user.id }).orWhereRaw('LOWER(email_personal) = ?', [String(user.email || '').toLowerCase()])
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
        user.teacher_type = teacher.teacher_type || 'specialist'
      }
      user.capabilities = await getTeacherCapabilities(db, user)
    } else if (user.role === 'control_estudio') {
      user.first_name = user.first_name || 'Control de Estudios'
      user.last_name = user.last_name || 'Santa Luisa'
      user.full_name = (prefs && prefs.full_name) || `${user.first_name} ${user.last_name}`.trim()
      user.name = user.full_name
      user.capabilities = {
        can_manage_schedules: true,
        can_manage_subjects: true,
        can_manage_roster: true,
        can_author_planning: false,
        can_access_finance: false,
        can_access_hr_staff: false,
        can_access_iam_admin: false,
        can_access_supplies: true,
        can_access_behavior: true,
        can_access_specialist_boletas: true
      }
    } else if (user.role === 'coordinator') {
      user.first_name = user.first_name || 'Coordinación'
      user.last_name = user.last_name || 'Académica'
      user.full_name = (prefs && prefs.full_name) || `${user.first_name} ${user.last_name}`.trim()
      user.name = user.full_name
      user.capabilities = {
        can_manage_schedules: false,
        can_manage_subjects: false,
        can_manage_roster: false,
        can_author_planning: false,
        can_access_finance: false,
        can_access_hr_staff: false,
        can_access_iam_admin: false,
        can_access_supplies: true,
        can_access_behavior: true,
        can_access_specialist_boletas: true
      }
    } else if (user.role === 'staff') {
      const staff = await db('school.staff')
        .where(function () {
          this.where({ user_id: user.id }).orWhere({ email_personal: user.email })
        })
        .first()
      if (staff) {
        user.first_name = staff.first_name
        user.last_name = staff.last_name
        user.full_name = `${staff.first_name || ''} ${staff.last_name || ''}`.trim()
        user.name = user.full_name
        user.avatar_url = staff.photo_url || user.avatar_url
        user.profile_id = staff.id
      }
    } else if (user.role === 'student') {
      const student = await db('school.students')
        .where(function () {
          this.where({ user_id: user.id }).orWhereRaw('LOWER(email_personal) = ?', [String(user.email || '').toLowerCase()])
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
      user.first_name = user.first_name || 'Dirección'
      user.last_name = user.last_name || 'Santa Luisa'
      user.full_name = user.full_name || `${user.first_name} ${user.last_name}`.trim()
      user.name = user.full_name
      user.capabilities = {
        is_superadmin: true,
        can_manage_schedules: true,
        can_manage_subjects: true,
        can_manage_roster: true,
        can_author_planning: true,
        can_access_finance: true,
        can_access_hr_staff: true,
        can_access_iam_admin: true,
        can_access_supplies: true,
        can_access_behavior: true,
        can_access_specialist_boletas: true
      }
    }
  } catch (err) {
    console.error('Error enriching user profile:', err.message)
  }
  return user
}

async function getEffectiveRolePolicy(db, role) {
  const defaults = {
    role: role || 'staff',
    two_factor_required: false,
    allow_local_login: true,
    allow_google_login: false,
    otp_ttl_seconds: 300
  }
  try {
    const row = await db('school.role_security_policies').where({ role }).first()
    return row ? { ...defaults, ...row } : defaults
  } catch (_) {
    return defaults
  }
}

async function writeSecurityAudit(db, { userId, action, tableName = 'users', recordId = null, oldValues = null, newValues = null, notes = '', params = {} }) {
  try {
    const { ip, userAgent } = extractClientMeta(params)
    await db('school.audit_logs').insert({
      user_id: userId || null,
      action,
      table_name: tableName,
      record_id: recordId,
      old_values: oldValues ? JSON.stringify(oldValues) : null,
      new_values: newValues ? JSON.stringify(newValues) : null,
      ip_address: ip,
      user_agent: userAgent.slice(0, 250),
      notes,
      occurred_at: db.fn.now()
    })
  } catch (err) {
    console.warn('[SecurityAudit] Warning:', err.message)
  }
}

async function createActiveSession({ app, db, user, params = {}, allowReplace = false }) {
  const authService = app.service('authentication')
  const sessionId = crypto.randomUUID()
  const { ip, userAgent, deviceType, os, browser, uaHash } = extractClientMeta(params)

  // Strict Anti-Double-Session Check (e.g. Phone open -> block Desktop browser login!)
  if (!allowReplace && params?.provider) {
    const activeCutoff = new Date(Date.now() - ACTIVE_SESSION_WINDOW_MINUTES * 60 * 1000)
    const activeExisting = await db('school.user_sessions')
      .where({ user_id: user.id, is_active: true })
      .andWhere('expires_at', '>', db.fn.now())
      .orderBy('started_at', 'desc')
      .first()

    if (activeExisting) {
      const existingLastSeen = new Date(activeExisting.updated_at || activeExisting.started_at)
      const existingUaHash = parseDeviceMeta(activeExisting.user_agent || '').uaHash
      const isSameBrowserAndIp = Boolean(
        activeExisting.browser &&
        activeExisting.ip_address &&
        activeExisting.browser === browser &&
        activeExisting.ip_address === ip
      )
      const isDifferentDevice = existingUaHash !== uaHash && !isSameBrowserAndIp
      const isRecentlyActive = existingLastSeen > activeCutoff

      if (isDifferentDevice && isRecentlyActive) {
        const activeDeviceLabel = [activeExisting.device_type || 'Otro dispositivo', activeExisting.browser || 'Navegador', activeExisting.os || ''].filter(Boolean).join(' · ')
        await writeSecurityAudit(db, {
          userId: user.id,
          action: 'DUPLICATE_SESSION_BLOCKED',
          tableName: 'user_sessions',
          recordId: user.id,
          newValues: {
            active_device: activeDeviceLabel,
            active_ip: activeExisting.ip_address,
            attempted_device: `${deviceType} · ${browser} · ${os}`,
            attempted_ip: ip
          },
          notes: `Doble sesión bloqueada para ${user.email}: ya tiene sesión activa en ${activeDeviceLabel} (IP ${activeExisting.ip_address || 'N/A'}) e intentó ingresar desde ${deviceType} · ${browser}.`,
          params
        })

        throw new Conflict(
          `Ya tienes una sesión activa en otro dispositivo (${activeDeviceLabel}). Por seguridad no se permite doble sesión simultánea; cierra sesión primero en ese dispositivo o solicita a la Dirección cerrarla.`,
          {
            error_code: 'ACTIVE_SESSION_EXISTS',
            active_device: activeDeviceLabel
          }
        )
      }
    }
  }

  await db('school.user_sessions')
    .where({ user_id: user.id, is_active: true })
    .update({
      is_active: false,
      ended_at: db.fn.now(),
      updated_at: db.fn.now()
    })

  await db('school.user_sessions').insert({
    user_id: user.id,
    token: sessionId,
    ip_address: ip,
    user_agent: userAgent,
    device_type: deviceType,
    os,
    browser,
    started_at: db.fn.now(),
    updated_at: db.fn.now(),
    expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
    is_active: true
  })

  await db('school.users')
    .where({ id: user.id })
    .update({
      last_login_at: db.fn.now(),
      last_login_ip: ip,
      login_attempts: 0,
      locked_until: null,
      updated_at: db.fn.now()
    })

  const accessToken = await authService.createAccessToken({
    sub: user.id,
    session_id: sessionId,
    role: user.role,
    email: user.email,
    ua_hash: uaHash
  })

  const cleanUser = sanitizeUser(user)
  await enrichUserWithProfile(cleanUser, db)

  return {
    accessToken,
    session_id: sessionId,
    device: { device_type: deviceType, os, browser },
    user: cleanUser
  }
}

async function createTelegramOtpChallenge({ db, user, ttlSeconds = 300, params = {} }) {
  const { ip } = extractClientMeta(params)
  // Invalidate any previous unconsumed OTP for this user
  await db('school.auth_challenges')
    .where({ user_id: user.id, purpose: 'telegram_2fa_otp' })
    .whereNull('consumed_at')
    .update({ consumed_at: db.fn.now() })

  const code = String(crypto.randomInt(100000, 1000000))
  const tokenHash = await bcrypt.hash(code, 10)
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000)

  const [challenge] = await db('school.auth_challenges')
    .insert({
      user_id: user.id,
      purpose: 'telegram_2fa_otp',
      token_hash: tokenHash,
      attempts: 0,
      max_attempts: 5,
      expires_at: expiresAt,
      ip_address: ip,
      metadata: JSON.stringify({ channel: 'telegram' })
    })
    .returning('*')

  let otpSent = false
  let deliveryNote = null
  if (user.telegram_chat_id) {
    const sendRes = await telegram.sendOtp(user.telegram_chat_id, {
      code,
      email: user.email,
      ttlSeconds,
      ipAddress: ip
    })
    otpSent = Boolean(sendRes && sendRes.ok)
    if (!otpSent) {
      deliveryNote = sendRes?.description || 'No se pudo enviar el código por Telegram'
    }
  }

  return {
    challengeId: challenge.id,
    expiresAt,
    ttlSeconds,
    otpSent,
    deliveryNote,
    // Expose dev_code ONLY in non-production when bot token is absent (for local QA)
    devCode: (!otpSent && process.env.NODE_ENV !== 'production' && !telegram.getBotToken()) ? code : undefined
  }
}

async function evaluatePostPasswordFlow({ app, db, user, params = {} }) {
  const authService = app.service('authentication')
  const policy = await getEffectiveRolePolicy(db, user.role)
  const effective2FARequired = Boolean(user.two_factor_required || policy.two_factor_required)
  const cleanUser = sanitizeUser(user)
  await enrichUserWithProfile(cleanUser, db)

  // Case A: User already has 2FA enabled (Telegram or TOTP)
  if (user.two_factor_enabled) {
    const method = user.two_factor_method === 'telegram' && user.telegram_chat_id
      ? 'telegram'
      : (user.two_factor_secret ? 'totp' : (user.telegram_chat_id ? 'telegram' : 'totp'))

    let otpMeta = null
    if (method === 'telegram') {
      otpMeta = await createTelegramOtpChallenge({
        db,
        user,
        ttlSeconds: policy.otp_ttl_seconds || 300,
        params
      })
    }

    const tempToken = await authService.createAccessToken(
      { sub: user.id, two_factor_pending: true, two_factor_method: method },
      { expiresIn: '10m' }
    )

    return {
      two_factor_required: true,
      two_factor_method: method,
      telegram_username: user.telegram_username || null,
      otp_ttl_seconds: otpMeta ? otpMeta.ttlSeconds : 30,
      otp_sent: otpMeta ? otpMeta.otpSent : true,
      otp_delivery_note: otpMeta ? otpMeta.deliveryNote : null,
      ...(otpMeta?.devCode ? { dev_otp_code: otpMeta.devCode } : {}),
      temp_token: tempToken,
      user: {
        id: cleanUser.id,
        email: cleanUser.email,
        full_name: cleanUser.full_name,
        role: cleanUser.role
      }
    }
  }

  // Case B: 2FA is mandatory (by user or role policy), but not yet configured -> guided enrollment
  if (effective2FARequired) {
    const tempToken = await authService.createAccessToken(
      { sub: user.id, two_factor_enrollment: true },
      { expiresIn: '15m' }
    )
    return {
      two_factor_enrollment_required: true,
      temp_token: tempToken,
      bot_configured: telegram.isConfigured(),
      bot_username: telegram.getBotUsername() || null,
      user: {
        id: cleanUser.id,
        email: cleanUser.email,
        full_name: cleanUser.full_name,
        role: cleanUser.role
      }
    }
  }

  // Case C: Standard login complete
  return createActiveSession({ app, db, user, params })
}

module.exports = {
  parseDeviceMeta,
  extractClientMeta,
  sanitizeUser,
  generateBackupCodes,
  hashBackupCodes,
  generateTemporaryPassword,
  validatePasswordStrength,
  enrichUserWithProfile,
  getEffectiveRolePolicy,
  writeSecurityAudit,
  createActiveSession,
  createTelegramOtpChallenge,
  evaluatePostPasswordFlow
}
