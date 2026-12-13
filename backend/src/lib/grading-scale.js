/**
 * Escala de calificación MPPE (República Bolivariana de Venezuela).
 * Escala vigesimal (1-20) y escala literal cualitativa (A-E).
 *
 *   A -> 18 a 20   Excelente
 *   B -> 14 a 17   Bueno
 *   C -> 10 a 13   Satisfactorio
 *   D ->  7 a  9   Insuficiente
 *   E ->  0 a  6   Reprobado
 *
 * Aprobado: C o superior. Reprobado: D o E.
 *
 * Los umbrales se expresan en PORCENTAJE para que el mismo criterio funcione
 * con cualquier total de evaluación (20, 50, 100 puntos). Con total = 20
 * equivalen exactamente a la escala MPPE:
 *   18/20 = 90% -> A   14/20 = 70% -> B   10/20 = 50% -> C
 *    7/20 = 35% -> D    6/20 = 30% -> E
 *
 * Lógica pura: sin acceso a base de datos. Cubierta por tests unitarios.
 */

const PASS_THRESHOLD_PCT = 50

const LETTER_THRESHOLDS = [
  { letter: 'A', minPct: 90, label: 'Excelente' },
  { letter: 'B', minPct: 70, label: 'Bueno' },
  { letter: 'C', minPct: 50, label: 'Satisfactorio' },
  { letter: 'D', minPct: 35, label: 'Insuficiente' },
  { letter: 'E', minPct: 0, label: 'Reprobado' }
]

const LETTER_LABELS = LETTER_THRESHOLDS.reduce((acc, item) => {
  acc[item.letter] = item.label
  return acc
}, {})

const assertTotal = (total) => {
  const value = Number(total)
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`El total de la evaluación debe ser un número mayor que cero (recibido: ${total}).`)
  }
  return value
}

/**
 * Porcentaje obtenido sobre el total, acotado al rango [0, 100].
 */
const toPercentage = (marks, total = 20) => {
  const max = assertTotal(total)
  const value = Number(marks)
  if (!Number.isFinite(value)) {
    throw new RangeError(`La nota debe ser un número (recibido: ${marks}).`)
  }
  const pct = (value / max) * 100
  return Math.min(100, Math.max(0, pct))
}

/**
 * Escala literal MPPE a partir de la nota y el total de la evaluación.
 */
const toGradeLetter = (marks, total = 20) => {
  const pct = toPercentage(marks, total)
  const match = LETTER_THRESHOLDS.find((item) => pct >= item.minPct)
  return (match || LETTER_THRESHOLDS[LETTER_THRESHOLDS.length - 1]).letter
}

/**
 * Escala literal a partir de un promedio ya calculado sobre 20 puntos.
 */
const letterFromAverage = (averageValue) => toGradeLetter(averageValue, 20)

/**
 * Criterio de aprobación MPPE: 50% del total (10/20).
 */
const isPassing = (marks, total = 20) => toPercentage(marks, total) >= PASS_THRESHOLD_PCT

/**
 * Media aritmética. Devuelve null si no hay valores numéricos válidos.
 */
const average = (values) => {
  if (!Array.isArray(values)) return null
  const numbers = values.map(Number).filter((n) => Number.isFinite(n))
  if (!numbers.length) return null
  const sum = numbers.reduce((acc, n) => acc + n, 0)
  return sum / numbers.length
}

/**
 * Promedio ponderado. `items` = [{ value, weight }]. Devuelve null si no hay peso.
 */
const weightedAverage = (items) => {
  if (!Array.isArray(items)) return null
  let weightedSum = 0
  let totalWeight = 0
  for (const item of items) {
    const value = Number(item && item.value)
    const weight = Number(item && item.weight)
    if (!Number.isFinite(value) || !Number.isFinite(weight) || weight <= 0) continue
    weightedSum += value * weight
    totalWeight += weight
  }
  if (!totalWeight) return null
  return weightedSum / totalWeight
}

/**
 * Descriptor cualitativo de una letra MPPE.
 */
const describeLetter = (letter) => LETTER_LABELS[String(letter || '').trim().toUpperCase()] || ''

module.exports = {
  PASS_THRESHOLD_PCT,
  LETTER_THRESHOLDS,
  LETTER_LABELS,
  toPercentage,
  toGradeLetter,
  letterFromAverage,
  isPassing,
  average,
  weightedAverage,
  describeLetter
}
