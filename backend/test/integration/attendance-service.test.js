/**
 * Prueba de integración del servicio de asistencia.
 *
 * Requiere una base de datos real y escribe filas reales: se ejecuta solo de
 * forma explícita y contra la base de pruebas (DATABASE_URL de .env.test).
 *
 *   npm run test:integration   (backend)
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const RUN_DB_TESTS = process.env.RUN_DB_TESTS === 'true'
const db = require('../src/database')
const TEST_DATE = '2026-10-30'

const buildService = () => {
  const feathers = require('@feathersjs/feathers')
  const app = feathers()
  app.set('knexClient', db)
  require('../src/services/attendance')(app)
  return app.service('attendance')
}

describe.skipIf(!RUN_DB_TESTS)('Attendance Service - Atomic Batch & Upsert Integrity', () => {
  beforeAll(() => {
    if (!RUN_DB_TESTS) return
  })

  beforeEach(async () => {
    await db('school.attendance').where('attendance_date', TEST_DATE).del()
  })

  afterAll(async () => {
    if (!RUN_DB_TESTS) return
    try {
      await db('school.attendance').where('attendance_date', TEST_DATE).del()
    } finally {
      await db.destroy()
    }
  })

  it('inserta registros en lote atómicamente con Bulk Upsert', async () => {
    const students = await db('school.students').where({ is_deleted: false }).limit(2)
    const cls = await db('school.classes').where({ is_deleted: false }).first()
    expect(students.length).toBeGreaterThanOrEqual(2)
    expect(cls).toBeTruthy()

    const batch = [
      {
        student_id: students[0].id,
        class_id: cls.id,
        attendance_date: TEST_DATE,
        status: 'present',
        notes: 'Puntual'
      },
      {
        student_id: students[1].id,
        class_id: cls.id,
        attendance_date: TEST_DATE,
        status: 'justified',
        excuse_reason: 'Cita médica certificada'
      }
    ]

    const service = buildService()
    const result = await service.create({ records: batch }, { authenticated: true })

    expect(result.saved).toBe(2)
    expect(result.records).toHaveLength(2)

    const persisted = await db('school.attendance')
      .where({ attendance_date: TEST_DATE, class_id: cls.id })
      .orderBy('student_id', 'asc')

    expect(persisted).toHaveLength(2)
    expect(persisted[0].status).toBe('present')
    expect(persisted[1].status).toBe('excused')
    expect(persisted[1].is_excused).toBe(true)
    expect(persisted[1].excuse_reason).toBe('Cita médica certificada')
  })

  it('actualiza el registro en conflicto (Upsert) e incrementa la versión', async () => {
    const student = await db('school.students').where({ is_deleted: false }).first()
    const cls = await db('school.classes').where({ is_deleted: false }).first()
    const service = buildService()

    await service.create(
      {
        records: [
          {
            student_id: student.id,
            class_id: cls.id,
            attendance_date: TEST_DATE,
            status: 'present'
          }
        ]
      },
      { authenticated: true }
    )

    const initial = await db('school.attendance')
      .where({ student_id: student.id, class_id: cls.id, attendance_date: TEST_DATE })
      .first()

    expect(initial.status).toBe('present')
    const initialVersion = initial.version || 1

    await service.create(
      {
        records: [
          {
            student_id: student.id,
            class_id: cls.id,
            attendance_date: TEST_DATE,
            status: 'late',
            minutes_late: 25,
            notes: 'Llegada con retraso'
          }
        ]
      },
      { authenticated: true }
    )

    const updated = await db('school.attendance')
      .where({ student_id: student.id, class_id: cls.id, attendance_date: TEST_DATE })
      .first()

    expect(updated.status).toBe('late')
    expect(updated.minutes_late).toBe(25)
    expect(updated.notes).toBe('Llegada con retraso')
    expect(updated.version).toBeGreaterThanOrEqual(initialVersion + 1)
  })

  it('rechaza el lote si falta student_id o attendance_date', async () => {
    const service = buildService()

    await expect(
      service.create(
        { records: [{ class_id: 1, status: 'present' }] },
        { authenticated: true }
      )
    ).rejects.toThrow(/student_id es requerido/)
  })
})
