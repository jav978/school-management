import { describe, it, expect } from 'vitest'
import { validators, validateForm } from '../utils/validators.js'

describe('Validadores de formulario', () => {
  describe('email', () => {
    it('acepta correos válidos', () => {
      expect(validators.email('docente@colegiosantaluisa.edu')).toBe(true)
      expect(validators.email('nombre.apellido@correo.com')).toBe(true)
    })

    it('rechaza correos inválidos', () => {
      expect(validators.email('sin-arroba')).toBe('Correo electrónico inválido')
      expect(validators.email('a@b')).toBe('Correo electrónico inválido')
      expect(validators.email('con espacio@correo.com')).toBe('Correo electrónico inválido')
      expect(validators.email('')).toBe('Correo electrónico inválido')
    })
  })

  describe('required', () => {
    it('exige contenido', () => {
      expect(validators.required('valor')).toBe(true)
      expect(validators.required('')).toBe('Este campo es requerido')
      expect(validators.required(null)).toBe('Este campo es requerido')
    })
  })

  describe('límites numéricos y de longitud', () => {
    it('minLength / maxLength', () => {
      expect(validators.minLength(3)('abc')).toBe(true)
      expect(validators.minLength(3)('ab')).toBe('Mínimo 3 caracteres')
      expect(validators.maxLength(5)('abcde')).toBe(true)
      expect(validators.maxLength(5)('abcdef')).toBe('Máximo 5 caracteres')
    })

    it('min / max', () => {
      expect(validators.min(10)(10)).toBe(true)
      expect(validators.min(10)(9)).toBe('Valor mínimo: 10')
      expect(validators.max(20)(20)).toBe(true)
      expect(validators.max(20)(21)).toBe('Valor máximo: 20')
    })
  })

  describe('phone', () => {
    it('acepta formatosfolios woe', () => {
      expect(validators.phone('+58 412-1234567')).toBe(true)
      expect(validators.phone('04121234567')).toBe(true)
      expect(validators.phone('abc')).toBe('Número de teléfono inválido')
    })
  })

  describe('date', () => {
    it('valida fechas parseables', () => {
      expect(validators.date('2026-07-15')).toBe(true)
      expect(validators.date('no-es-fecha')).toBe('Fecha inválida')
    })
  })

  describe('password', () => {
    it('acepta claves alfanuméricas de 8 o más caracteres', () => {
      expect(validators.password('Santa2026')).toBe(true)
      expect(validators.password('abc12345')).toBe(true)
    })

    it('rechaza claves débiles o con símbolos', () => {
      expect(validators.password('Abc123')).toBe('Mínimo 8 caracteres')
      expect(validators.password('abcdefgh')).toBe('Debe incluir al menos un número')
      expect(validators.password('12345678')).toBe('Debe incluir al menos una letra')
      expect(validators.password('Santa 2026')).toBe('Solo letras y números, sin espacios ni símbolos')
      expect(validators.password('')).toBe('La contraseña es requerida')
    })
  })

  describe('validateForm', () => {
    it('devuelve errores por campo y corta en la primera falla', () => {
      const resultado = validateForm(
        { email: 'malo', nombre: 'Ana' },
        {
          email: [validators.required, validators.email],
          nombre: [validators.required]
        }
      )

      expect(resultado.isValid).toBe(false)
      expect(resultado.errors.email).toBe('Correo electrónico inválido')
      expect(resultado.errors.nombre).toBeUndefined()
    })

    it('aprueba un formulario válido', () => {
      const resultado = validateForm(
        { email: 'ana@colegio.edu', nombre: 'Ana' },
        {
          email: [validators.required, validators.email],
          nombre: [validators.required]
        }
      )

      expect(resultado.isValid).toBe(true)
      expect(resultado.errors).toEqual({})
    })
  })
})
