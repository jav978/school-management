import { describe, it, expect } from 'vitest'
import { buildPasswordResetEmail, escapeHtml } from '../src/lib/mailer'

describe('Correo de recuperación de contraseña', () => {
  it('escapa HTML en nombres y enlaces', () => {
    expect(escapeHtml('<b>"Ana" & Luis</b>')).toBe('&lt;b&gt;&quot;Ana&quot; &amp; Luis&lt;/b&gt;')
  })

  it('incluye el enlace de un solo uso y el tiempo de validez', () => {
    const url = 'http://localhost:3000/auth/reset-password?token=abc123'
    const mail = buildPasswordResetEmail({ name: 'Ana', email: 'ana@colegio.edu', resetUrl: url })
    expect(mail.subject).toContain('Recuperación de contraseña')
    expect(mail.html).toContain('abc123')
    expect(mail.text).toContain('15')
    expect(mail.text).toContain(url)
  })

  it('no permite inyectar HTML desde el nombre del usuario', () => {
    const mail = buildPasswordResetEmail({
      name: '<script>alert(1)</script>',
      email: 'ana@colegio.edu',
      resetUrl: 'http://localhost:3000/auth/reset-password?token=abc'
    })
    expect(mail.html).not.toContain('<script>alert(1)</script>')
    expect(mail.html).toContain('&lt;script&gt;')
  })
})
