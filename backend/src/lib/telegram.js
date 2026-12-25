const crypto = require('crypto')

function getBotToken() {
  return (process.env.TELEGRAM_BOT_TOKEN || '').trim()
}

function getBotUsername() {
  return (process.env.TELEGRAM_BOT_USERNAME || '').trim().replace(/^@/, '')
}

function getWebhookSecret() {
  return (process.env.TELEGRAM_WEBHOOK_SECRET || '').trim()
}

function isConfigured() {
  return Boolean(getBotToken() && getBotUsername())
}

function verifyWebhookSecret(providedHeader) {
  const expected = getWebhookSecret()
  if (!expected) {
    // Allow unauthenticated webhook only in local non-production tests when secret is unset
    return process.env.NODE_ENV !== 'production'
  }
  if (!providedHeader || typeof providedHeader !== 'string') return false
  const a = Buffer.from(providedHeader.trim())
  const b = Buffer.from(expected)
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

async function callTelegramApi(method, payload) {
  const token = getBotToken()
  if (!token) {
    console.warn(`[Telegram] Bot token not configured; skipping ${method}`)
    return { ok: false, skipped: true, description: 'TELEGRAM_BOT_TOKEN no configurado' }
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    })
    const json = await res.json().catch(() => ({ ok: false, description: `HTTP ${res.status}` }))
    if (!json.ok) {
      console.error(`[Telegram] API error on ${method}:`, json.description || res.status)
    }
    return json
  } catch (err) {
    console.error(`[Telegram] Network error on ${method}:`, err.message)
    return { ok: false, description: err.message }
  } finally {
    clearTimeout(timer)
  }
}

async function sendMessage(chatId, text, extra = {}) {
  if (!chatId) return { ok: false, description: 'chat_id requerido' }
  return callTelegramApi('sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...extra
  })
}

async function sendOtp(chatId, { code, email, ttlSeconds = 300, ipAddress = '' }) {
  const mins = Math.max(1, Math.round(ttlSeconds / 60))
  const safeEmail = String(email || '').replace(/[<>&]/g, '')
  const lines = [
    '<b>U.E. Colegio "Santa Luisa" — Verificación de Acceso</b>',
    '',
    `Tu código de verificación de un solo uso es:`,
    `<code>${code}</code>`,
    '',
    `Cuenta: <b>${safeEmail}</b>`,
    `Vigencia: <b>${mins} minutos</b>`,
    ...(ipAddress ? [`Origen IP: <code>${String(ipAddress).replace(/[<>&]/g, '')}</code>`] : []),
    '',
    'Si no solicitaste este ingreso, ignora este mensaje e informa a la Dirección del plantel.'
  ]
  return sendMessage(chatId, lines.join('\n'))
}

async function sendLinkConfirmation(chatId, { email, fullName }) {
  const safeName = String(fullName || email || 'Usuario').replace(/[<>&]/g, '')
  const safeEmail = String(email || '').replace(/[<>&]/g, '')
  const lines = [
    '<b>Vinculación completada — U.E. Colegio "Santa Luisa"</b>',
    '',
    `Hola, <b>${safeName}</b>.`,
    `Tu cuenta de Telegram quedó vinculada a <b>${safeEmail}</b> para la autenticación en dos pasos (2FA).`,
    '',
    'A partir de ahora recibirás por este chat los códigos de 6 dígitos cada vez que inicies sesión en la plataforma escolar.'
  ]
  return sendMessage(chatId, lines.join('\n'))
}

function buildDeepLink(token) {
  const username = getBotUsername()
  if (!username) return null
  return `https://t.me/${username}?start=${encodeURIComponent(token)}`
}

module.exports = {
  getBotToken,
  getBotUsername,
  getWebhookSecret,
  isConfigured,
  verifyWebhookSecret,
  callTelegramApi,
  sendMessage,
  sendOtp,
  sendLinkConfirmation,
  buildDeepLink
}
