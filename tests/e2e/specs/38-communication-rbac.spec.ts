import { test, expect } from '@playwright/test'
import {
  loginAsAdmin,
  loginAsTeacher,
  loginAsStudent,
  loginAsParent
} from '../fixtures/auth'

/**
 * Módulo 15 — Comunicación: segmentación de circulares, aislamiento de
 * notificaciones y de conversaciones/mensajes.
 *
 * Verifica los hallazgos de la auditoría `docs/AUDITORIA-M15-COMUNICACION.md`:
 *   S1 messages sin scoping · S2 notifications sin scoping ·
 *   S3 circulares sin segmentar · S5 UI vs API · S6 rutas del middleware
 */

const API = `${API_URL}`

/** Ejecuta una llamada autenticada contra la API y devuelve status + cuerpo. */
async function call(
  page: any,
  token: string,
  method: string,
  path: string,
  body?: any,
  extraHeaders: Record<string, string> = {}
) {
  const res = await page.request.fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...extraHeaders
    },
    data: body
  })
  let payload: any = null
  try {
    payload = await res.json()
  } catch (_) {
    payload = null
  }
  return { status: res.status(), body: payload }
}

const asArray = (payload: any): any[] => (Array.isArray(payload) ? payload : payload?.data || [])

test.describe('Módulo 15: Comunicación — Segmentación y Aislamiento', () => {
  let announcementId: number | null = null
  let notificationId: number | null = null
  let conversationId: number | null = null

  test('TC-COMM-RBAC-01: Un circular segmentado por rol solo lo ven los destinatarios', async ({ page }) => {
    const admin = await loginAsAdmin(page)
    const teacher = await loginAsTeacher(page)
    const student = await loginAsStudent(page)
    const parent = await loginAsParent(page)

    const title = `Circular segmentado E2E ${Date.now()}`
    const created = await call(page, admin.token, 'POST', '/announcements', {
      title,
      body: 'Reunión interna de coordinación docente.',
      priority: 'high',
      targets: [{ target_type: 'role', target_id: 'teacher' }]
    })

    expect(created.status).toBe(201)
    announcementId = created.body.id

    const forTeacher = await call(page, teacher.token, 'GET', '/announcements?$limit=100')
    expect(asArray(forTeacher.body).some((a) => a.title === title)).toBe(true)

    const forStudent = await call(page, student.token, 'GET', '/announcements?$limit=100')
    expect(asArray(forStudent.body).some((a) => a.title === title)).toBe(false)

    const forParent = await call(page, parent.token, 'GET', '/announcements?$limit=100')
    expect(asArray(forParent.body).some((a) => a.title === title)).toBe(false)

    // Abrir por ID un comunicado no dirigido a ti tampoco es posible.
    const direct = await call(page, student.token, 'GET', `/announcements/${announcementId}`)
    expect(direct.status).toBe(400)
  })

  test('TC-COMM-RBAC-02: Solo los roles gestores pueden publicar circulares', async ({ page }) => {
    const teacher = await loginAsTeacher(page)
    const student = await loginAsStudent(page)

    const byTeacher = await call(page, teacher.token, 'POST', '/announcements', {
      title: 'Intento de circular docente',
      body: 'x'
    })
    expect(byTeacher.status).toBe(403)

    const byStudent = await call(page, student.token, 'POST', '/announcements', {
      title: 'Intento de circular de alumno',
      body: 'x'
    })
    expect(byStudent.status).toBe(403)
  })

  test('TC-COMM-RBAC-03: Las notificaciones están aisladas por usuario', async ({ page }) => {
    const admin = await loginAsAdmin(page)
    const teacher = await loginAsTeacher(page)
    const student = await loginAsStudent(page)

    const users = asArray((await call(page, admin.token, 'GET', '/users?$limit=50')).body)
    const teacherUser = users.find((u) => u.email === 'roberto@colegiosantaluisa.edu')
    expect(teacherUser).toBeDefined()

    const created = await call(page, admin.token, 'POST', '/notifications', {
      user_id: teacherUser.id,
      title: 'Aviso de inasistencia E2E',
      body: 'Registro de inasistencia de un alumno',
      type: 'attendance'
    })
    expect(created.status).toBe(201)
    notificationId = created.body.id

    const forTeacher = await call(page, teacher.token, 'GET', '/notifications?$limit=100')
    expect(asArray(forTeacher.body).some((n) => n.id === notificationId)).toBe(true)

    const forStudent = await call(page, student.token, 'GET', '/notifications?$limit=100')
    expect(asArray(forStudent.body).some((n) => n.id === notificationId)).toBe(false)

    const stolen = await call(page, student.token, 'GET', `/notifications/${notificationId}`)
    expect(stolen.status).toBe(404)
  })

  test('TC-COMM-RBAC-04: Las conversaciones y mensajes están aislados por participante', async ({ page }) => {
    const admin = await loginAsAdmin(page)
    const teacher = await loginAsTeacher(page)
    const student = await loginAsStudent(page)

    const users = asArray((await call(page, admin.token, 'GET', '/users?$limit=50')).body)
    const teacherUser = users.find((u) => u.email === 'roberto@colegiosantaluisa.edu')

    const conv = await call(page, admin.token, 'POST', '/conversations', {
      subject: 'Coordinación E2E',
      user_ids: [teacherUser.id]
    })
    expect(conv.status).toBe(201)
    conversationId = conv.body.id

    const message = await call(page, teacher.token, 'POST', '/messages', {
      conversation_id: conversationId,
      body: 'Confirmo la asistencia del alumno.'
    })
    expect(message.status).toBe(201)

    const teacherConversations = await call(page, teacher.token, 'GET', '/conversations?$limit=100')
    expect(asArray(teacherConversations.body).some((c) => c.id === conversationId)).toBe(true)

    const studentConversations = await call(page, student.token, 'GET', '/conversations?$limit=100')
    expect(asArray(studentConversations.body).some((c) => c.id === conversationId)).toBe(false)

    const studentMessages = await call(page, student.token, 'GET', `/messages?conversation_id=${conversationId}&$limit=100`)
    expect(asArray(studentMessages.body)).toHaveLength(0)

    const peek = await call(page, student.token, 'GET', `/messages/${message.body.id}`)
    expect(peek.status).toBe(404)

    // Método propio: solo los participantes pueden leer el hilo.
    const thread = await call(
      page,
      teacher.token,
      'POST',
      '/conversations',
      { conversation_id: conversationId },
      { 'x-service-method': 'listMessages' }
    )
    expect(thread.status).toBe(200)
    expect(Array.isArray(thread.body)).toBe(true)
    expect(thread.body.length).toBeGreaterThanOrEqual(1)

    const intruderThread = await call(
      page,
      student.token,
      'POST',
      '/conversations',
      { conversation_id: conversationId },
      { 'x-service-method': 'listMessages' }
    )
    expect(intruderThread.status).toBe(404)
  })

  test.afterAll(async () => {
    // Limpieza de los registros creados por la suite.
    try {
      const { execSync } = require('node:child_process')
      const db = require('../../../backend/src/database')
      if (announcementId) await db('school.announcements').where({ id: announcementId }).del()
      if (notificationId) await db('school.notifications').where({ id: notificationId }).del()
      if (conversationId) {
        await db('school.message_receipts').where({ message_id: db('school.messages').select('id').where({ conversation_id: conversationId }) }).del()
        await db('school.messages').where({ conversation_id: conversationId }).del()
        await db('school.conversation_participants').where({ conversation_id: conversationId }).del()
        await db('school.conversations').where({ id: conversationId }).del()
      }
      await db.destroy()
      void execSync
    } catch (_) {}
  })
})
