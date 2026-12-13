const RESEND_ENDPOINT = 'https://api.resend.com/emails'

function isMailConfigured() {
  return Boolean(process.env.RESEND_API_KEY)
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

async function sendMail({ to, subject, html, text }) {
  if (!isMailConfigured()) {
    return { sent: false, reason: 'not_configured' }
  }

  const from = process.env.RESEND_FROM_EMAIL || 'U.E. Santa Luisa <onboarding@resend.dev>'
  const response = await fetch(RESEND_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ from, to: [to], subject, html, text }),
    signal: AbortSignal.timeout(10000)
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`Resend respondió ${response.status}: ${detail.slice(0, 300)}`)
  }

  const data = await response.json().catch(() => ({}))
  return { sent: true, id: data.id }
}

function buildPasswordResetEmail({ name, email, resetUrl, expiresMinutes = 15 }) {
  const safeName = escapeHtml(name || 'usuario')
  const safeUrl = escapeHtml(resetUrl)
  const subject = 'Recuperación de contraseña - U.E. Santa Luisa'

  const text = [
    `Hola ${name || 'usuario'}:`,
    '',
    'Recibimos una solicitud para restablecer la contraseña de tu cuenta en la U.E. Colegio Santa Luisa.',
    `Abre este enlace (válido ${expiresMinutes} minutos): ${resetUrl}`,
    '',
    'Si no solicitaste este cambio, ignora este mensaje: tu contraseña actual sigue vigente.',
    'También puedes pedir al administrador del sistema que restablezca tu clave.'
  ].join('\n')

  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;background:#f5f3ff;padding:24px;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;border:1px solid #e5e1f5;">
      <h2 style="margin:0 0 8px;color:#281470;font-size:20px;">U.E. Colegio Santa Luisa</h2>
      <p style="margin:0 0 20px;color:#64748b;font-size:13px;">Recuperación de contraseña</p>
      <p style="color:#1e293b;font-size:14px;line-height:1.6;">Hola <strong>${safeName}</strong>:</p>
      <p style="color:#1e293b;font-size:14px;line-height:1.6;">
        Recibimos una solicitud para restablecer la contraseña de la cuenta <strong>${escapeHtml(email)}</strong>.
        El enlace es válido por ${expiresMinutes} minutos y solo puede usarse una vez.
      </p>
      <p style="text-align:center;margin:28px 0;">
        <a href="${safeUrl}" style="background:#EA580C;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:12px;font-size:14px;display:inline-block;">
          Restablecer contraseña
        </a>
      </p>
      <p style="color:#64748b;font-size:12px;line-height:1.6;">
        Si el botón no funciona, copia este enlace en tu navegador:<br>
        <span style="word-break:break-all;color:#3e229c;">${safeUrl}</span>
      </p>
      <p style="color:#64748b;font-size:12px;line-height:1.6;">
        Si no solicitaste este cambio, ignora este mensaje: tu contraseña actual sigue vigente.
        También puedes pedir al administrador del sistema que restablezca tu clave.
      </p>
    </div>
  </div>`

  return { subject, html, text }
}

module.exports = {
  isMailConfigured,
  sendMail,
  buildPasswordResetEmail,
  escapeHtml
}
