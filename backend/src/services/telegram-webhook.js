const crypto = require('crypto')
const telegram = require('../lib/telegram')
const {
  generateBackupCodes,
  hashBackupCodes,
  enrichUserWithProfile,
  writeSecurityAudit
} = require('../lib/session-helper')

async function handleTelegramUpdate(app, update, params = {}) {
  const db = app.get('knexClient')
  const msg = update && update.message
  if (!msg || !msg.chat || !msg.text) {
    return { ok: true, ignored: true }
  }

  const chatId = msg.chat.id
  const text = String(msg.text).trim()
  const tgUsername = msg.from && msg.from.username ? `@${msg.from.username}` : null

  // 1. Handle /start <pairing_token>
  const startMatch = text.match(/^\/start(?:\s+([A-Za-z0-9_-]{12,128}))?$/)
  if (startMatch) {
    const rawToken = startMatch[1]
    if (!rawToken) {
      await telegram.sendMessage(
        chatId,
        '<b>U.E. Colegio "Santa Luisa"</b>\n\nPara vincular tu cuenta, abre el enlace de vinculación desde tu perfil o desde el asistente de seguridad en la plataforma escolar.'
      )
      return { ok: true, action: 'start_no_token' }
    }

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex')
    const challenge = await db('school.auth_challenges')
      .where({ purpose: 'telegram_link', token_hash: tokenHash })
      .whereNull('consumed_at')
      .andWhere('expires_at', '>', db.fn.now())
      .first()

    if (!challenge) {
      await telegram.sendMessage(
        chatId,
        '<b>Enlace expirado o inválido</b>\n\nEste enlace de vinculación ya caducó o fue utilizado. Genera uno nuevo desde la plataforma del colegio.'
      )
      return { ok: true, action: 'link_expired' }
    }

    const user = await db('school.users')
      .where({ id: challenge.user_id, is_deleted: false })
      .first()

    if (!user || !user.is_active || user.status !== 'active') {
      await telegram.sendMessage(
        chatId,
        '<b>Cuenta no habilitada</b>\n\nTu cuenta no está activa. Contacta a la Dirección del plantel.'
      )
      return { ok: true, action: 'user_inactive' }
    }

    // Generate 8 backup recovery codes when activating Telegram 2FA
    const plainBackupCodes = generateBackupCodes(8)
    const hashedBackups = hashBackupCodes(plainBackupCodes)

    await db.transaction(async trx => {
      await trx('school.users')
        .where({ id: user.id })
        .update({
          telegram_chat_id: chatId,
          telegram_username: tgUsername,
          telegram_linked_at: trx.fn.now(),
          two_factor_enabled: true,
          two_factor_method: 'telegram',
          two_factor_backup_codes: JSON.stringify(hashedBackups),
          updated_at: trx.fn.now()
        })

      await trx('school.auth_challenges')
        .where({ id: challenge.id })
        .update({
          consumed_at: trx.fn.now(),
          metadata: JSON.stringify({
            telegram_chat_id: chatId,
            telegram_username: tgUsername,
            backup_codes_once: plainBackupCodes,
            linked_at: new Date().toISOString()
          })
        })
    })

    const enriched = await enrichUserWithProfile({ ...user }, db)
    await telegram.sendLinkConfirmation(chatId, {
      email: user.email,
      fullName: enriched.full_name
    })

    await writeSecurityAudit(db, {
      userId: user.id,
      action: 'TELEGRAM_2FA_LINKED',
      tableName: 'users',
      recordId: user.id,
      newValues: { telegram_username: tgUsername, two_factor_method: 'telegram' },
      notes: `Usuario ${user.email} vinculó 2FA con Telegram (${tgUsername || chatId})`,
      params
    })

    return { ok: true, action: 'linked', user_id: user.id }
  }

  // 2. Handle /estado
  if (text.startsWith('/estado')) {
    const linkedUser = await db('school.users')
      .where({ telegram_chat_id: chatId, is_deleted: false })
      .first()
    if (linkedUser) {
      await telegram.sendMessage(
        chatId,
        `<b>Estado de seguridad</b>\n\nCuenta vinculada: <b>${linkedUser.email}</b>\nRol: <code>${linkedUser.role}</code>\n2FA activo: <b>${linkedUser.two_factor_enabled ? 'Sí (Telegram)' : 'No'}</b>`
      )
    } else {
      await telegram.sendMessage(
        chatId,
        'Este chat de Telegram aún no está vinculado a ninguna cuenta del sistema escolar.'
      )
    }
    return { ok: true, action: 'status' }
  }

  // 3. Default help response
  await telegram.sendMessage(
    chatId,
    '<b>Bot de Seguridad — U.E. Colegio "Santa Luisa"</b>\n\nComandos disponibles:\n• <code>/estado</code> — Consultar cuenta vinculada\n\nPara vincular tu cuenta, inicia el proceso desde la plataforma web del colegio.'
  )
  return { ok: true, action: 'help' }
}

let _lastUpdateOffset = 0

async function syncPendingTelegramUpdates(app, params = {}) {
  if (!telegram.isConfigured() || process.env.TELEGRAM_USE_WEBHOOK === 'true') {
    return { synced: 0 }
  }
  const res = await telegram.callTelegramApi('getUpdates', {
    offset: _lastUpdateOffset || undefined,
    timeout: 0,
    limit: 20,
    allowed_updates: ['message']
  })
  if (!res || !res.ok || !Array.isArray(res.result) || res.result.length === 0) {
    return { synced: 0 }
  }

  let maxId = _lastUpdateOffset
  for (const update of res.result) {
    if (typeof update.update_id === 'number' && update.update_id >= maxId) {
      maxId = update.update_id + 1
    }
    try {
      await handleTelegramUpdate(app, update, params)
    } catch (err) {
      console.error('[TelegramSync] Update error:', err.message)
    }
  }

  // Acknowledge processed updates on Telegram servers so they are not re-delivered
  if (maxId > _lastUpdateOffset) {
    _lastUpdateOffset = maxId
    await telegram.callTelegramApi('getUpdates', {
      offset: _lastUpdateOffset,
      timeout: 0,
      limit: 1
    })
  }
  return { synced: res.result.length }
}

module.exports = function (app) {
  app.post('/telegram-webhook', async (req, res) => {
    const secretHeader = req.headers['x-telegram-bot-api-secret-token']
    if (!telegram.verifyWebhookSecret(secretHeader)) {
      return res.status(401).json({ ok: false, message: 'Webhook secret inválido' })
    }

    try {
      const result = await handleTelegramUpdate(app, req.body, {
        ip: req.ip,
        headers: req.headers
      })
      return res.status(200).json(result)
    } catch (err) {
      console.error('[TelegramWebhook] Error:', err.message)
      // Return 200 to prevent Telegram retry storm while logging internally
      return res.status(200).json({ ok: false, error: 'internal_error' })
    }
  })
}

module.exports.handleTelegramUpdate = handleTelegramUpdate
module.exports.syncPendingTelegramUpdates = syncPendingTelegramUpdates
