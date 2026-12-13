/**
 * Reglas de ponderación del plan de evaluación docente (regla del 100%).
 *
 * Lógica pura: sin acceso a base de datos. Cubierta por tests unitarios.
 */

/**
 * Normaliza el plan de evaluación a un arreglo.
 * Acepta arreglo, JSON string o null.
 */
const parseEvaluationPlan = (plan) => {
  if (!plan) return []
  if (Array.isArray(plan)) return plan
  if (typeof plan === 'string') {
    try {
      const parsed = JSON.parse(plan)
      return Array.isArray(parsed) ? parsed : []
    } catch (e) {
      return []
    }
  }
  return []
}

/**
 * Suma de ponderaciones y lista de pesos inválidos (negativos o no numéricos).
 */
const sumEvaluationWeights = (list) => {
  const items = parseEvaluationPlan(list)
  let total = 0
  const invalid = []

  items.forEach((item, index) => {
    const raw = item && item.weight !== undefined ? item.weight : item && item.percentage
    const weight = Number(raw) || 0
    if (!Number.isFinite(weight) || weight < 0) {
      invalid.push({ index, weight: raw })
      return
    }
    total += weight
  })

  return { total, invalid, count: items.length }
}

/**
 * Valida el plan de evaluación.
 * @param {Array|string} plan
 * @param {{ requireFull?: boolean }} options  requireFull=true exige suma exacta de 100%
 * @returns {{ valid: boolean, total: number, errors: string[] }}
 */
const validateEvaluationPlan = (plan, options = {}) => {
  const requireFull = Boolean(options.requireFull)
  const errors = []

  if (!plan) {
    if (requireFull) {
      errors.push('Para aprobar la planificación, se requiere un plan de evaluación que sume el 100%.')
    }
    return { valid: errors.length === 0, total: 0, errors }
  }

  const items = parseEvaluationPlan(plan)
  if (!Array.isArray(plan) && typeof plan !== 'string') {
    errors.push('El plan de evaluación debe ser un arreglo de evaluaciones.')
    return { valid: false, total: 0, errors }
  }

  const { total, invalid } = sumEvaluationWeights(items)

  if (invalid.length) {
    errors.push('El peso de cada evaluación debe ser un valor positivo.')
  }

  if (total > 100) {
    errors.push(`La ponderación total del plan de evaluación excede el 100% (suma actual: ${total}%).`)
  }

  if (requireFull && total !== 100) {
    errors.push(`Para aprobar la planificación, el plan de evaluación debe sumar exactamente el 100% (suma actual: ${total}%).`)
  }

  return { valid: errors.length === 0, total, errors }
}

module.exports = {
  parseEvaluationPlan,
  sumEvaluationWeights,
  validateEvaluationPlan
}
