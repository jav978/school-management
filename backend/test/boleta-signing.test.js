import { describe, it, expect } from 'vitest'
import {
  buildCanonicalPayload,
  computeBoletaHmac,
  verifyBoletaSignature
} from '../src/lib/boleta-signing'

const SECRET = 'secreto-de-prueba-para-tests'

const record = {
  student_id: 42,
  academic_year: '2026-2027',
  period: '1er lapso',
  final_average: 17.456,
  final_letter: 'B',
  issue_date: '2026-07-15'
}

describe('Firma criptográfica de boletas', () => {
  it('construye el payload canónico con el formato institucional', () => {
    expect(buildCanonicalPayload(record)).toBe('42|2026-2027|1er lapso|17.46|B|2026-07-15')
  })

  it('normaliza año y periodo a minúsculas y la letra a mayúsculas', () => {
    const canonical = buildCanonicalPayload({
      ...record,
      academic_year: '2026-2027',
      period: '1ER LAPSO',
      final_letter: 'b'
    })
    expect(canonical).toBe('42|2026-2027|1er lapso|17.46|B|2026-07-15')
  })

  it('genera un código oficial determinista con prefijo del año', () => {
    const signature = computeBoletaHmac(record, SECRET)
    expect(signature.shortCode).toMatch(/^SL-BOL-2026-[0-9A-F]{10}$/)
    expect(signature.fullHash).toMatch(/^[0-9a-f]{64}$/)
    expect(signature.fingerprint).toMatch(/^[0-9A-F]{16}$/)
  })

  it('produce la misma firma para el mismo registro', () => {
    expect(computeBoletaHmac(record, SECRET).fullHash).toBe(computeBoletaHmac(record, SECRET).fullHash)
  })

  it('cambia la firma si se altera cualquier dato canónico', () => {
    const original = computeBoletaHmac(record, SECRET).fullHash
    const alterados = [
      { ...record, final_average: 18.0 },
      { ...record, final_letter: 'A' },
      { ...record, issue_date: '2026-07-16' },
      { ...record, student_id: 43 },
      { ...record, period: '2do lapso' }
    ]
    for (const alterado of alterados) {
      expect(computeBoletaHmac(alterado, SECRET).fullHash).not.toBe(original)
    }
  })

  it('el canónico redondea a 2 decimales: un cambio menor no altera la firma', () => {
    // Documenta el comportamiento real: la firma protege el promedio con 2 decimales.
    const original = computeBoletaHmac(record, SECRET).fullHash
    const redondeo = computeBoletaHmac({ ...record, final_average: 17.457 }, SECRET).fullHash
    expect(redondeo).toBe(original)
  })

  it('usa una clave distinta si se cambia el secreto', () => {
    expect(computeBoletaHmac(record, SECRET).fullHash).not.toBe(
      computeBoletaHmac(record, 'otro-secreto').fullHash
    )
  })

  describe('verifyBoletaSignature', () => {
    it('valida un código emitido correctamente', () => {
      const signature = computeBoletaHmac(record, SECRET)
      const resultado = verifyBoletaSignature(record, signature.shortCode, SECRET)
      expect(resultado.valid).toBe(true)
      expect(resultado.reason).toBe('ok')
    })

    it('acepta el código en minúsculas', () => {
      const signature = computeBoletaHmac(record, SECRET)
      expect(verifyBoletaSignature(record, signature.shortCode.toLowerCase(), SECRET).valid).toBe(true)
    })

    it('rechaza un código adulterado', () => {
      const resultado = verifyBoletaSignature(record, 'SL-BOL-2026-AAAAAAAAAA', SECRET)
      expect(resultado.valid).toBe(false)
      expect(resultado.reason).toBe('signature_mismatch')
    })

    it('rechaza un código emitido con otra clave', () => {
      const signature = computeBoletaHmac(record, 'clave-del-ataque')
      expect(verifyBoletaSignature(record, signature.shortCode, SECRET).valid).toBe(false)
    })

    it('rechaza un registro inexistente o un código vacío', () => {
      expect(verifyBoletaSignature(null, 'SL-BOL-2026-AAAAAAAAAA', SECRET).reason).toBe('not_found')
      expect(verifyBoletaSignature(record, '', SECRET).reason).toBe('missing_code')
    })
  })
})
