import { describe, it, expect } from 'vitest'
import {
  parseEvaluationPlan,
  sumEvaluationWeights,
  validateEvaluationPlan
} from '../src/lib/evaluation-weights'

describe('Reglas de ponderación del plan de evaluación', () => {
  describe('parseEvaluationPlan', () => {
    it('acepta arreglo, JSON string y valores vacíos', () => {
      expect(parseEvaluationPlan([{ weight: 50 }])).toHaveLength(1)
      expect(parseEvaluationPlan('[{"weight":50},{"weight":50}]')).toHaveLength(2)
      expect(parseEvaluationPlan(null)).toEqual([])
      expect(parseEvaluationPlan('no-json')).toEqual([])
      expect(parseEvaluationPlan(42)).toEqual([])
    })
  })

  describe('sumEvaluationWeights', () => {
    it('suma weight o percentage indistintamente', () => {
      expect(sumEvaluationWeights([{ weight: 30 }, { percentage: 20 }]).total).toBe(50)
    })

    it('detecta pesos negativos como inválidos', () => {
      const resultado = sumEvaluationWeights([{ weight: 120 }, { weight: -10 }])
      expect(resultado.total).toBe(120)
      expect(resultado.invalid).toHaveLength(1)
    })
  })

  describe('validateEvaluationPlan', () => {
    it('aprueba un plan que suma exactamente 100%', () => {
      const resultado = validateEvaluationPlan(
        [{ weight: 40 }, { weight: 30 }, { weight: 30 }],
        { requireFull: true }
      )
      expect(resultado.valid).toBe(true)
      expect(resultado.total).toBe(100)
    })

    it('rechaza un plan que no suma 100% cuando se exige plan completo', () => {
      const resultado = validateEvaluationPlan([{ weight: 60 }], { requireFull: true })
      expect(resultado.valid).toBe(false)
      expect(resultado.errors[0]).toContain('exactamente el 100%')
    })

    it('permite borradores incompletos cuando no se exige el 100%', () => {
      const resultado = validateEvaluationPlan([{ weight: 60 }])
      expect(resultado.valid).toBe(true)
      expect(resultado.total).toBe(60)
    })

    it('rechaza que la ponderación exceda el 100%', () => {
      const resultado = validateEvaluationPlan([{ weight: 60 }, { weight: 50 }])
      expect(resultado.valid).toBe(false)
      expect(resultado.errors.join(' ')).toContain('excede el 100%')
    })

    it('rechaza pesos negativos', () => {
      const resultado = validateEvaluationPlan([{ weight: 120 }, { weight: -20 }])
      expect(resultado.valid).toBe(false)
      expect(resultado.errors.join(' ')).toContain('valor positivo')
    })

    it('exige plan de evaluación para aprobar', () => {
      const resultado = validateEvaluationPlan(null, { requireFull: true })
      expect(resultado.valid).toBe(false)
      expect(resultado.errors[0]).toContain('se requiere un plan de evaluación')
    })

    it('rechaza un plan que no es un arreglo', () => {
      const resultado = validateEvaluationPlan(42)
      expect(resultado.valid).toBe(false)
      expect(resultado.errors[0]).toContain('debe ser un arreglo')
    })

    it('un JSON inválido se trata como plan vacío (0%)', () => {
      const resultado = validateEvaluationPlan('no-json', { requireFull: true })
      expect(resultado.valid).toBe(false)
      expect(resultado.errors[0]).toContain('exactamente el 100%')
    })
  })
})
