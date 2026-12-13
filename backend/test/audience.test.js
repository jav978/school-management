import { describe, it, expect } from 'vitest'
import {
  resolveAudience,
  filterByAudience,
  describeAudience,
  normalizeTarget,
  PRIVILEGED_ROLES
} from '../src/lib/audience'

const docente = { id: 7, role: 'teacher', classIds: [10], gradeIds: [3] }
const alumno = { id: 21, role: 'student', classIds: [10], gradeIds: [3] }
const alumnoOtraSeccion = { id: 22, role: 'student', classIds: [11], gradeIds: [4] }
const representante = { id: 31, role: 'parent', classIds: [10], gradeIds: [3] }

describe('Audiencia de comunicados institucionales', () => {
  it('un comunicado sin segmentación es visible para toda la comunidad', () => {
    expect(resolveAudience([], alumno).visible).toBe(true)
    expect(resolveAudience([], alumno).reason).toBe('institutional')
  })

  it('target_type=all alcanza a cualquier autenticado', () => {
    const targets = [{ target_type: 'all', target_id: null }]
    expect(resolveAudience(targets, alumno).visible).toBe(true)
    expect(resolveAudience(targets, alumnoOtraSeccion).visible).toBe(true)
  })

  it('target_type=role alcanza solo a ese rol', () => {
    const targets = [{ target_type: 'role', target_id: 'teacher' }]
    expect(resolveAudience(targets, docente).visible).toBe(true)
    expect(resolveAudience(targets, alumno).visible).toBe(false)
  })

  it('target_type=class alcanza a quienes pertenecen a esa sección', () => {
    const targets = [{ target_type: 'class', target_id: 10 }]
    expect(resolveAudience(targets, alumno).visible).toBe(true)
    expect(resolveAudience(targets, docente).visible).toBe(true)
    expect(resolveAudience(targets, alumnoOtraSeccion).visible).toBe(false)
  })

  it('target_type=grade alcanza a quienes pertenecen a ese grado', () => {
    const targets = [{ target_type: 'grade', target_id: 3 }]
    expect(resolveAudience(targets, alumno).visible).toBe(true)
    expect(resolveAudience(targets, alumnoOtraSeccion).visible).toBe(false)
  })

  it('target_type=specific_user alcanza solo a ese usuario', () => {
    const targets = [{ target_type: 'specific_user', target_id: 21 }]
    expect(resolveAudience(targets, alumno).visible).toBe(true)
    expect(resolveAudience(targets, alumnoOtraSeccion).visible).toBe(false)
  })

  it('los roles de gestión ven todos los comunicados', () => {
    const targets = [{ target_type: 'specific_user', target_id: 999 }]
    for (const role of PRIVILEGED_ROLES) {
      const resultado = resolveAudience(targets, { id: 1, role, classIds: [], gradeIds: [] })
      expect(resultado.visible).toBe(true)
      expect(resultado.reason).toBe('privileged_role')
    }
  })

  it('un comunicado dirigido a un rol no se muestra a otro rol', () => {
    const targets = [{ target_type: 'role', target_id: 'teacher' }]
    expect(resolveAudience(targets, representante).visible).toBe(false)
    expect(resolveAudience(targets, representante).reason).toBe('not_targeted')
  })

  it('ignora targets con tipo desconocido', () => {
    const targets = [{ target_type: 'invalido', target_id: 1 }]
    expect(resolveAudience(targets, alumno).visible).toBe(true)
  })

  describe('normalizeTarget', () => {
    it('tolera variantes de nombre de campo', () => {
      expect(normalizeTarget({ type: 'role', id: 'teacher' })).toEqual({ type: 'role', id: 'teacher' })
      expect(normalizeTarget({ target_type: 'CLASS', target_id: 4 })).toEqual({ type: 'class', id: 4 })
      expect(normalizeTarget(null)).toBeNull()
    })
  })

  describe('filterByAudience', () => {
    const anuncios = [
      { id: 1, title: 'General' },
      { id: 2, title: 'Solo docentes' },
      { id: 3, title: 'Sección 10' }
    ]
    const targetsPorAnuncio = {
      2: [{ target_type: 'role', target_id: 'teacher' }],
      3: [{ target_type: 'class', target_id: 10 }]
    }

    it('filtra según la audiencia de cada comunicado', () => {
      const visibles = filterByAudience(anuncios, targetsPorAnuncio, alumno)
      expect(visibles.map((a) => a.id)).toEqual([1, 3])
    })

    it('un docente ve los tres', () => {
      const visibles = filterByAudience(anuncios, targetsPorAnuncio, docente)
      expect(visibles.map((a) => a.id)).toEqual([1, 2, 3])
    })

    it('un alumno de otra sección solo ve el comunicado general', () => {
      const visibles = filterByAudience(anuncios, targetsPorAnuncio, alumnoOtraSeccion)
      expect(visibles.map((a) => a.id)).toEqual([1])
    })
  })

  describe('describeAudience', () => {
    it('describe la audiencia en texto legible', () => {
      expect(describeAudience([])).toBe('Toda la comunidad')
      expect(describeAudience([{ target_type: 'all' }])).toBe('Toda la comunidad')
      expect(describeAudience([{ target_type: 'role', target_id: 'teacher' }])).toContain('Rol: teacher')
      expect(describeAudience([{ target_type: 'class', target_id: 10 }])).toContain('Sección #10')
    })
  })
})
