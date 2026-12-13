const crypto = require('crypto')
const bcrypt = require('bcryptjs')
const { BadRequest } = require('@feathersjs/errors')
const { assertValidPassword, buildTemporaryPassword } = require('../lib/password-policy')
const { sendMail, buildPasswordResetEmail } = require('../lib/mailer')

const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex')

class PasswordResetService {
  setup(app) {
    this.app = app
  }

  // Solicitud de restablecimiento (envío de token por correo / generación / reset administrativo)
  async create(data, params) {
    const db = this.app.get('knexClient')

    // Acción administrativa: Restablecer contraseña a la cédula de un usuario
    if (data.action === 'admin_reset_to_id') {
      let currentUser = params.user
      if (!currentUser && params.headers && params.headers.authorization) {
        try {
          const token = params.headers.authorization.replace(/^Bearer\s+/i, '').trim()
          const payload = await this.app.service('authentication').verifyAccessToken(token)
          currentUser = await db('school.users').where({ id: payload.sub, is_deleted: false }).first()
        } catch (_) {}
      }

      const allowedRoles = ['admin', 'control_estudio']
      if (!currentUser || !allowedRoles.includes(currentUser.role)) {
        throw new BadRequest('No tiene permisos para restablecer contraseñas de usuarios.')
      }

      const { user_id, email, national_id } = data
      let targetUser = null

      if (user_id) {
        targetUser = await db('school.users').where({ id: user_id, is_deleted: false }).first()
      }
      if (!targetUser && email) {
        targetUser = await db('school.users').where({ email: String(email).toLowerCase().trim(), is_deleted: false }).first()
      }

      // Si no existe el usuario en school.users aún, verificar si existe el docente o representante para autoprovisionarlo
      let teacherRecord = null
      let parentRecord = null

      if (!targetUser) {
        // Buscar en teachers
        if (user_id) {
          teacherRecord = await db('school.teachers').where({ id: user_id, is_deleted: false }).orWhere({ user_id, is_deleted: false }).first()
        }
        if (!teacherRecord && email) {
          teacherRecord = await db('school.teachers').where({ email_personal: String(email).toLowerCase().trim(), is_deleted: false }).first()
        }
        if (!teacherRecord && national_id) {
          teacherRecord = await db('school.teachers').where({ national_id: String(national_id).trim(), is_deleted: false }).first()
        }

        // Buscar en parents
        if (!teacherRecord) {
          if (user_id) {
            parentRecord = await db('school.parents').where({ id: user_id, is_deleted: false }).orWhere({ user_id, is_deleted: false }).first()
          }
          if (!parentRecord && email) {
            parentRecord = await db('school.parents').where({ email_primary: String(email).toLowerCase().trim(), is_deleted: false }).first()
          }
          if (!parentRecord && national_id) {
            parentRecord = await db('school.parents').where(function() {
              this.where({ id_number: String(national_id).trim() }).orWhere({ national_id: String(national_id).trim() })
            }).andWhere({ is_deleted: false }).first()
          }
        }

        // Provisionar cuenta institucional si se localizó la ficha
        if (teacherRecord) {
          const userEmail = teacherRecord.email_personal || `${(teacherRecord.employee_id || 'prof').toLowerCase()}@santaluisa.edu.ve`
          const initialPass = buildTemporaryPassword(teacherRecord.national_id || national_id || teacherRecord.employee_id)
          const hash = await bcrypt.hash(initialPass, 10)

          const [created] = await db('school.users').insert({
            institution_id: teacherRecord.institution_id || 1,
            username: userEmail,
            email: userEmail,
            first_name: teacherRecord.first_name,
            last_name: teacherRecord.last_name,
            password_hash: hash,
            role: 'teacher',
            status: 'active',
            is_active: true,
            created_at: db.fn.now(),
            updated_at: db.fn.now()
          }).returning('*')

          targetUser = created
          await db('school.teachers').where({ id: teacherRecord.id }).update({ user_id: created.id, updated_at: db.fn.now() })
        } else if (parentRecord) {
          const userEmail = parentRecord.email_primary || `rep_${(parentRecord.id_number || parentRecord.national_id || 'padre').replace(/[^0-9a-zA-Z]/g, '')}@santaluisa.edu.ve`
          const initialPass = buildTemporaryPassword(parentRecord.id_number || parentRecord.national_id || national_id)
          const hash = await bcrypt.hash(initialPass, 10)

          const [created] = await db('school.users').insert({
            institution_id: parentRecord.institution_id || 1,
            username: userEmail,
            email: userEmail,
            first_name: parentRecord.first_name,
            last_name: parentRecord.last_name,
            password_hash: hash,
            role: 'parent',
            status: 'active',
            is_active: true,
            created_at: db.fn.now(),
            updated_at: db.fn.now()
          }).returning('*')

          targetUser = created
          await db('school.parents').where({ id: parentRecord.id }).update({ user_id: created.id, updated_at: db.fn.now() })
        }
      }

      if (!targetUser) {
        throw new BadRequest('No se encontró el usuario a restablecer.')
      }

      // Determinar la cédula a asignar
      let idToUse = national_id
      if (!idToUse) {
        if (targetUser.role === 'teacher') {
          const t = await db('school.teachers').where(function() {
            this.where({ user_id: targetUser.id }).orWhere({ email: targetUser.email })
          }).first()
          idToUse = t?.national_id || t?.employee_id
        } else if (targetUser.role === 'parent') {
          const p = await db('school.parents').where(function() {
            this.where({ user_id: targetUser.id }).orWhere({ email_primary: targetUser.email })
          }).first()
          idToUse = p?.id_number || p?.national_id
        } else if (['staff', 'control_estudio', 'coordinator'].includes(targetUser.role)) {
          const s = await db('school.staff').where(function() {
            this.where({ user_id: targetUser.id }).orWhere({ email: targetUser.email })
          }).first()
          idToUse = s?.national_id || s?.employee_id
        }
      }

      // Normalizar cédula o clave por defecto a una clave temporal válida
      const cleanId = buildTemporaryPassword(idToUse)

      const passwordHash = await bcrypt.hash(cleanId, 10)

      await db('school.users')
        .where({ id: targetUser.id })
        .update({
          password_hash: passwordHash,
          password_changed_at: db.fn.now(),
          reset_token: null,
          reset_token_exp: null,
          login_attempts: 0,
          locked_until: null,
          updated_at: db.fn.now()
        })

      await db('school.user_sessions')
        .where({ user_id: targetUser.id, is_active: true })
        .update({
          is_active: false,
          ended_at: db.fn.now()
        })

      return {
        success: true,
        message: `Contraseña restablecida exitosamente para ${targetUser.email}. La nueva clave es: ${cleanId}`,
        temporary_password: cleanId,
        user_id: targetUser.id,
        email: targetUser.email
      }
    }

    const { email } = data
    if (!email || !email.includes('@')) {
      throw new BadRequest('Debe proporcionar un correo electrónico válido.')
    }

    const cleanEmail = String(email).toLowerCase().trim()

    const user = await db('school.users')
      .where({ email: cleanEmail, is_deleted: false })
      .first()

    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex')
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000) // 15 minutos

      await db('school.users')
        .where({ id: user.id })
        .update({
          reset_token: hashToken(rawToken),
          reset_token_exp: expiresAt,
          updated_at: db.fn.now()
        })

      const baseUrl = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/$/, '')
      const resetUrl = `${baseUrl}/auth/reset-password?token=${rawToken}`
      const emailContent = buildPasswordResetEmail({
        name: user.first_name || user.username,
        email: cleanEmail,
        resetUrl
      })

      try {
        const delivery = await sendMail({ to: cleanEmail, ...emailContent })
        if (!delivery.sent) {
          console.warn('[PASSWORD RESET] Servicio de correo no configurado; no se envió el enlace.')
        }
      } catch (err) {
        console.error('[PASSWORD RESET] Error al enviar el correo de recuperación:', err.message)
      }
    }

    // Respuesta neutra por seguridad (anti-enumeración de usuarios)
    return {
      success: true,
      message: 'Si el correo electrónico se encuentra registrado en el sistema, recibirá las instrucciones para restablecer su contraseña.'
    }
  }

  // Verificación de validez de token
  async get(token, params) {
    if (!token) {
      throw new BadRequest('El token de restablecimiento es requerido.')
    }

    const db = this.app.get('knexClient')
    const user = await db('school.users')
      .where({ reset_token: hashToken(token), is_deleted: false })
      .andWhere('reset_token_exp', '>', db.fn.now())
      .first()

    if (!user) {
      throw new BadRequest('El enlace de recuperación es inválido o ha expirado. Por favor solicite uno nuevo.')
    }

    return {
      valid: true,
      email: user.email,
      name: user.username || user.first_name || 'Usuario'
    }
  }

  // Aplicación de nueva contraseña
  async patch(id, data, params) {
    const token = data.token || id
    const { password } = data

    if (!token) {
      throw new BadRequest('El token de recuperación es requerido.')
    }
    if (!password) {
      throw new BadRequest('La nueva contraseña es requerida.')
    }
    assertValidPassword(password)

    const db = this.app.get('knexClient')
    const tokenHash = hashToken(token)
    const user = await db('school.users')
      .where({ reset_token: tokenHash, is_deleted: false })
      .andWhere('reset_token_exp', '>', db.fn.now())
      .first()

    if (!user) {
      throw new BadRequest('El token de recuperación es inválido o ha expirado.')
    }

    const passwordHash = await bcrypt.hash(password, 10)

    // Actualizar contraseña y limpiar token en un solo paso atómico
    const consumed = await db('school.users')
      .where({ id: user.id, reset_token: tokenHash })
      .andWhere('reset_token_exp', '>', db.fn.now())
      .update({
        password_hash: passwordHash,
        password_changed_at: db.fn.now(),
        reset_token: null,
        reset_token_exp: null,
        login_attempts: 0,
        locked_until: null,
        updated_at: db.fn.now()
      })
      .returning('id')

    if (!consumed || consumed.length === 0) {
      throw new BadRequest('El token de recuperación es inválido o ha expirado.')
    }

    // Revocar todas las sesiones activas anteriores del usuario
    await db('school.user_sessions')
      .where({ user_id: user.id, is_active: true })
      .update({
        is_active: false,
        ended_at: db.fn.now()
      })

    return {
      success: true,
      message: 'Contraseña restablecida exitosamente. Ya puede iniciar sesión con sus nuevas credenciales.'
    }
  }
}

module.exports = function (app) {
  app.use('password-reset', new PasswordResetService())
}
