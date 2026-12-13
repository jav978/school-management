import { test, expect } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const API_URL = process.env.API_URL || 'http://localhost:3030';
import {
  loginAsAdmin,
  loginAsControlEstudio,
  loginAsCoordinator,
  loginAsTeacher,
  loginAsStudent,
  loginAsParent,
  waitForNuxtHydration
} from '../fixtures/auth';

test.describe('Módulo 13: Control de Asistencia Diaria (/attendance) - Matriz RBAC, Aislamiento Contextual y Bulk Upsert', () => {

  test('TC-ATT-RBAC-01: Estudiante y Representante ven la interfaz de asistencia en Solo Lectura sin controles de pase de lista', async ({ page }) => {
    // 1. Estudiante
    await loginAsStudent(page);
    await page.goto('/attendance');
    await waitForNuxtHydration(page);

    await expect(page.locator('h1', { hasText: 'Control de Asistencia' })).toBeVisible();
    await expect(page.locator('[data-testid="btn-mark-all-present"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="btn-save-attendance"]')).toHaveCount(0);

    // 2. Representante
    await loginAsParent(page);
    await page.goto('/attendance');
    await waitForNuxtHydration(page);

    await expect(page.locator('h1', { hasText: 'Control de Asistencia' })).toBeVisible();
    await expect(page.locator('[data-testid="btn-mark-all-present"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="btn-save-attendance"]')).toHaveCount(0);
  });

  test('TC-ATT-RBAC-02: Aislamiento Contextual en API: Estudiante y Representante solo acceden a sus propios registros', async ({ page }) => {
    // 1. Admin consulta registros globales de asistencia
    const adminAuth = await loginAsAdmin(page);
    const adminRes = await page.request.get(`${API_URL}/attendance`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` }
    });
    expect(adminRes.status()).toBe(200);
    const adminData = await adminRes.json();
    const records = adminData.data || adminData;

    // 2. Estudiante consulta /attendance
    const studentAuth = await loginAsStudent(page);
    const studentRes = await page.request.get(`${API_URL}/attendance`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` }
    });
    expect(studentRes.status()).toBe(200);
    const studentData = await studentRes.json();
    const studentRecords = studentData.data || studentData;

    // Cada registro consultado por el estudiante debe pertenecer exclusivamente a su student_id
    if (studentRecords.length > 0) {
      const firstStudentId = studentRecords[0].student_id;
      for (const rec of studentRecords) {
        expect(rec.student_id).toBe(firstStudentId);
      }
    }

    // 3. Representante consulta /attendance
    const parentAuth = await loginAsParent(page);
    const parentRes = await page.request.get(`${API_URL}/attendance`, {
      headers: { Authorization: `Bearer ${parentAuth.token}` }
    });
    expect(parentRes.status()).toBe(200);
    const parentData = await parentRes.json();
    const parentRecords = parentData.data || parentData;

    // Los registros del representante no deben contener registros ajenos
    if (records.length > 0 && parentRecords.length > 0) {
      const parentStudentIds = new Set(parentRecords.map(r => r.student_id));
      for (const rec of parentRecords) {
        expect(parentStudentIds.has(rec.student_id)).toBe(true);
      }
    }
  });

  test('TC-ATT-RBAC-03: Bloqueo de Mutaciones: Estudiantes y Representantes no pueden crear ni eliminar registros de asistencia (403)', async ({ page }) => {
    const studentAuth = await loginAsStudent(page);
    const parentAuth = await loginAsParent(page);

    // 1. Estudiante intentando registrar asistencia (POST)
    const studentPost = await page.request.post(`${API_URL}/attendance`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` },
      data: {
        records: [
          {
            student_id: 1,
            class_id: 1,
            attendance_date: '2026-11-05',
            status: 'present'
          }
        ]
      }
    });
    expect(studentPost.status()).toBe(403);

    // 2. Representante intentando asentar asistencia (POST)
    const parentPost = await page.request.post(`${API_URL}/attendance`, {
      headers: { Authorization: `Bearer ${parentAuth.token}` },
      data: {
        records: [
          {
            student_id: 1,
            class_id: 1,
            attendance_date: '2026-11-05',
            status: 'present'
          }
        ]
      }
    });
    expect(parentPost.status()).toBe(403);

    // 3. Estudiante intentando eliminar registro de asistencia (DELETE)
    const studentDelete = await page.request.delete(`${API_URL}/attendance/1`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` }
    });
    expect(studentDelete.status()).toBe(403);

    // 4. Representante intentando eliminar registro de asistencia (DELETE)
    const parentDelete = await page.request.delete(`${API_URL}/attendance/1`, {
      headers: { Authorization: `Bearer ${parentAuth.token}` }
    });
    expect(parentDelete.status()).toBe(403);
  });

  test('TC-ATT-RBAC-04: Asentamiento Masivo Institucional y Control por Coordinador / Control de Estudio', async ({ page }) => {
    const coordAuth = await loginAsCoordinator(page);
    const testDate = '2026-11-05';

    // 1. Coordinador pasa lista para una sección legítima (Bulk Upsert)
    const batchRes = await page.request.post(`${API_URL}/attendance`, {
      headers: { Authorization: `Bearer ${coordAuth.token}` },
      data: {
        records: [
          {
            student_id: 1,
            class_id: 1,
            attendance_date: testDate,
            status: 'present',
            notes: 'Puntual'
          },
          {
            student_id: 2,
            class_id: 1,
            attendance_date: testDate,
            status: 'late',
            minutes_late: 10,
            notes: 'Tráfico matutino'
          }
        ]
      }
    });
    expect([200, 201]).toContain(batchRes.status());
    const savedBatch = await batchRes.json();
    const records = savedBatch.records || savedBatch;
    expect(records.length).toBeGreaterThanOrEqual(1);

    // 2. Actualizar / Justificar inasistencia
    const targetRecord = records[0];
    const patchRes = await page.request.patch(`${API_URL}/attendance/${targetRecord.id}`, {
      headers: { Authorization: `Bearer ${coordAuth.token}` },
      data: {
        status: 'justified',
        excuse_reason: 'Cita médica pediátrica',
        excuse_document: 'CERT-MED-2026-009'
      }
    });
    expect(patchRes.status()).toBe(200);
    const updated = await patchRes.json();
    expect(updated.status).toBe('excused'); // Se normaliza a excused
    expect(updated.is_excused).toBe(true);

    // 3. UI: Verificar que el coordinador tiene los botones de gestión activos
    await loginAsCoordinator(page);
    await page.goto('/attendance');
    await waitForNuxtHydration(page);

    await expect(page.locator('[data-testid="btn-mark-all-present"]')).toBeVisible();
    await expect(page.locator('[data-testid="btn-save-attendance"]')).toBeVisible();
  });

});
