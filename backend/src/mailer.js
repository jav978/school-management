const nodemailer = require('nodemailer')

let transporter = null

function getTransporter() {
  if (transporter) return transporter
  const host = process.env.SMTP_HOST || 'localhost'
  const port = parseInt(process.env.SMTP_PORT || '1025', 10)
  const secure = process.env.SMTP_SECURE === 'true'
  const auth = process.env.SMTP_USER
    ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' }
    : undefined

  transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth,
    connectionTimeout: 3000,
    greetingTimeout: 3000
  })
  return transporter
}

async function sendMail({ to, subject, text, html }) {
  if (!to) return { sent: false, reason: 'missing_recipient' }
  try {
    const t = getTransporter()
    const info = await t.sendMail({
      from: process.env.SMTP_FROM || '"U.E. Colegio Santa Luisa" <no-reply@santaluisa.edu.ve>',
      to,
      subject,
      text,
      html
    })
    return { sent: true, messageId: info.messageId }
  } catch (err) {
    console.warn('[Mailer] SMTP send skipped/failed:', err.message)
    return { sent: false, error: err.message }
  }
}

module.exports = { sendMail }
