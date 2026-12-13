import { describe, it, expect } from 'vitest'
import {
  toPercentage,
  toGradeLetter,
  letterFromAverage,
  isPassing,
  average,
  weightedAverage,
  describeLetter
} from '../src/lib/grading-scale'

describe('Escala de calificación MPPE', () => {
  describe('toGradeLetter (escala literal A-E)', () => {
    it('mapea la escala vigesimal de 20 puntos según el MPPE', () => {
      expect(toGradeLetter(20, 20)).toBe('A')
      expect(toGradeLetter(19, 20)).toBe('A')
      expect(toGradeLetter(18, 20)).toBe('A')
      expect(toGradeLetter(17, 20)).toBe('B')
      expect(toGradeLetter(14, 20)).toBe('B')
      expect(toGradeLetter(13, 20)).toBe('C')
      expect(toGradeLetter(10, 20)).toBe('C')
      expect(toGradeLetter(9, 20)).toBe('D')
      expect(toGradeLetter(7, 20)).toBe('D')
      expect(toGradeLetter(6, 20)).toBe('E')
      expect(toGradeLetter(0, 20)).toBe('E')
    })

    it('devuelve E para el rango reprobado (0-6) que antes se reportaba como D', () => {
      // Regresión: el sistema colapsaba D y E, ocultando la reprobación.
      expect(toGradeLetter(5, 20)).toBe('E')
      expect(toGradeLetter(3, 20)).toBe('E')
    })

    it('escala proporcionalmente para evaluaciones con otro total', () => {
      expect(toGradeLetter(45, 50)).toBe('A')
      expect(toGradeLetter(35, 50)).toBe('B')
      expect(toGradeLetter(25, 50)).toBe('C')
      expect(toGradeLetter(18, 50)).toBe('D')
      expect(toGradeLetter(15, 50)).toBe('E')
    })

    it('rechaza totales inválidos', () => {
      expect(() => toGradeLetter(10, 0)).toThrow(RangeError)
      expect(() => toGradeLetter(10, -5)).toThrow(RangeError)
      expect(() => toGradeLetter('abc', 20)).toThrow(RangeError)
    })
  })

  describe('letterFromAverage', () => {
    it('deriva la letra desde un promedio sobre 20 puntos', () => {
      expect(letterFromAverage(18.5)).toBe('A')
      expect(letterFromAverage(15)).toBe('B')
      expect(letterFromAverage(11.4)).toBe('C')
      expect(letterFromAverage(8)).toBe('D')
      expect(letterFromAverage(5.9)).toBe('E')
    })
  })

  describe('isPassing', () => {
    it('aprueba desde 10/20 y reprueba por debajo', () => {
      expect(isPassing(10, 20)).toBe(true)
      expect(isPassing(20, 20)).toBe(true)
      expect(isPassing(9.99, 20)).toBe(false)
      expect(isPassing(0, 20)).toBe(false)
    })
  })

  describe('toPercentage', () => {
    it('acota el resultado al rango 0-100', () => {
      expect(toPercentage(20, 20)).toBe(100)
      expect(toPercentage(25, 20)).toBe(100)
      expect(toPercentage(-5, 20)).toBe(0)
    })
  })

  describe('average / weightedAverage', () => {
    it('calcula la media aritmética', () => {
      expect(average([10, 15, 20])).toBe(15)
      expect(average([10.5, 11.5])).toBe(11)
    })

    it('devuelve null sin valores válidos', () => {
      expect(average([])).toBeNull()
      expect(average(null)).toBeNull()
      expect(average(['x', 'y'])).toBeNull()
    })

    it('calcula el promedio ponderado ignorando pesos no válidos', () => {
      expect(
        weightedAverage([
          { value: 20, weight: 50 },
          { value: 10, weight: 50 }
        ])
      ).toBe(15)

      expect(
        weightedAverage([
          { value: 20, weight: 70 },
          { value: 10, weight: 30 }
        ])
      ).toBe(17)
    })

    it('devuelve null cuando no hay peso válido', () => {
      expect(weightedAverage([{ value: 20, weight: 0 }])).toBeNull()
      expect(weightedAverage([])).toBeNull()
    })
  })

  describe('describeLetter', () => {
    it('describe las letras MPPE', () => {
      expect(describeLetter('A')).toBe('Excelente')
      expect(describeLetter('e')).toBe('Reprobado')
      expect(describeLetter('Z')).toBe('')
    })
  })
})
