import { describe, it, expect, vi } from 'vitest'
import { formatDate, formatCurrency, getInitials, debounce, generateId, truncateText } from '../utils/helpers.js'

describe('Helpers de presentación', () => {
  it('getInitials toma las dos primeras iniciales', () => {
    expect(getInitials('Ana Pérez')).toBe('AP')
    expect(getInitials('José Alejandro Vasquez')).toBe('JA')
  })

  it('truncateText recorta sin exceder el límite visible', () => {
    expect(truncateText('corto', 10)).toBe('corto')
    expect(truncateText('un texto bastante largo', 10)).toBe('un texto b...')
  })

  it('debounce colapsa llamadas rápidas', async () => {
    vi.useFakeTimers()
    const spy = vi.fn()
    const debounced = debounce(spy, 100)

    debounced('a')
    debounced('b')
    debounced('c')
    expect(spy).not.toHaveBeenCalled()

    vi.advanceTimersByTime(100)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith('c')
    vi.useRealTimers()
  })

  it('generateId devuelve identificadores únicos', () => {
    const ids = new Set([generateId(), generateId(), generateId()])
    expect(ids.size).toBe(3)
  })

  it('formatDate y formatCurrency no lanzan con valores inválidos', () => {
    expect(() => formatDate('2026-07-15')).not.toThrow()
    expect(() => formatCurrency(12.5)).not.toThrow()
  })
})
