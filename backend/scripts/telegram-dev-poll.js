#!/usr/bin/env node
/**
 * Local development helper: polls Telegram Bot API getUpdates and routes
 * incoming messages through the exact same handleTelegramUpdate() handler
 * used by POST /telegram-webhook in AWS Amplify Gen 3.
 *
 * Usage: npm run telegram:dev-poll
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') })
const app = require('../index')
const telegram = require('../src/lib/telegram')
const { handleTelegramUpdate } = require('../src/services/telegram-webhook')

async function poll() {
  if (!telegram.isConfigured()) {
    console.error('❌ Define TELEGRAM_BOT_TOKEN y TELEGRAM_BOT_USERNAME en backend/.env para usar telegram:dev-poll')
    process.exit(1)
  }

  // Ensure webhook is cleared locally before getUpdates
  await telegram.callTelegramApi('deleteWebhook', { drop_pending_updates: false })
  console.log(`🤖 Polling Telegram @${telegram.getBotUsername()} en modo desarrollo local...`)

  let offset = 0
  while (true) {
    try {
      const res = await telegram.callTelegramApi('getUpdates', {
        offset,
        timeout: 25,
        allowed_updates: ['message']
      })
      if (res && res.ok && Array.isArray(res.result)) {
        for (const update of res.result) {
          offset = Math.max(offset, update.update_id + 1)
          const outcome = await handleTelegramUpdate(app, update, { ip: '127.0.0.1' })
          console.log(`[TelegramDevPoll] update #${update.update_id}:`, JSON.stringify(outcome))
        }
      }
    } catch (err) {
      console.error('[TelegramDevPoll] Error:', err.message)
      await new Promise(r => setTimeout(r, 3000))
    }
  }
}

poll()
