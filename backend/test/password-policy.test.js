import { describe, it, expect } from 'vitest'
import {
  checkPassword,
  assertValidPassword,
  buildTemporaryPassword,
  MIN_LENGTH,
  MAX_LENGTH
} from '../src/lib/password-policy'

describe('Política institucional de contraseñas', () => {
  it('acepta una contraseña alfanumérica de 8 o más caracteres', () => {
    expect(checkPassword('Santa2026').valid).toBe(true)
    expect(checkPassword('abc12345').valid).toBe(true)
    expect(checkPassword('A1b2C3d4E5').valid).toBe(true)
  })

  it('rechaza contraseñas cortas', () => {
    const { valid, errors } = checkPassword('Abc123')
    expect(valid).toBe(false)
    expect(errors.join(' ')).toContain(`al menos ${MIN_LENGTH}`)
  })

  it('rechaza contraseñas sin letra o sin número', () => {
    expect(checkPassword('12345678').valid).toBe(false)
    expect(checkPassword('abcdefgh').valid).toBe(false)
  })

  it('rechaza espacios y símbolos', () => {
    expect(checkPassword('Santa 2026').valid).toBe(false)
    expect(checkPassword('Santa2026!').valid).toBe(false)
    expect(checkPassword('Santa-2026').valid).toBe(false)
  })

  it('rechaza contraseñas que superan el límite de bcrypt', () => {
    const tooLong = 'A1' + 'b'.repeat(MAX_LENGTH)
    expect(checkPassword(tooLong).valid).toBe(false)
  })

  it('assertValidPassword lanza un error de solicitud con el detalle', () => {
    expect(() => assertValidPassword('corta')).toThrow(/Contraseña no válida/)
    expect(() => assertValidPassword('Santa2026')).not.toThrow()
  })

  it('genera claves temporales que cumplen la política a partir de la cédula', () => {
    expect(buildTemporaryPassword('V12345678')).toBe('V12345678')
    expect(checkPassword(buildTemporaryPassword('12345678')).valid).toBe(true)
    expect(checkPassword(buildTemporaryPassword('1234')).valid).toBe(true)
    expect(buildTemporaryPassword('')).toBe('SantaLuisa2026')
  })
})
