import { test, expect } from '@playwright/test';
import {
  loginAsAdmin,
  loginAsControlEstudio,
  loginAsCoordinator,
  loginAsTeacher,
  loginAsStudent,
  loginAsParent,
  waitForNuxtHydration
} from '../fixtures/auth';

const API_URL = process.env.API_URL || 'http://localhost:3030';

test.describe('Módulo 8: Horarios Escolares (/schedules) - Matriz RBAC y Prevención de Conflictos', () => {

  test('TC-SCH-RBAC-01: Docente, Estudiante y Representante ven el horario en Solo Lectura sin controles de gestión', async ({ page }) => {
    // 1. Docente
    await loginAsTeacher(page);
    await page.goto('/schedules');
    await waitForNuxtHydration(page);

    await expect(page.locator('h1', { hasText: 'Horarios Escolares' })).toBeVisible();
    await expect(page.locator('text=👁 Consulta (Solo Lectura)')).toBeVisible();
    await expect(page.locator('[data-testid="create-schedule-btn"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="edit-schedule-btn"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="delete-schedule-btn"]')).toHaveCount(0);

    // 2. Estudiante
    await loginAsStudent(page);
    await page.goto('/schedules');
    await waitForNuxtHydration(page);

    await expect(page.locator('h1', { hasText: 'Horarios Escolares' })).toBeVisible();
    await expect(page.locator('text=👁 Consulta (Solo Lectura)')).toBeVisible();
    await expect(page.locator('[data-testid="create-schedule-btn"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="edit-schedule-btn"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="delete-schedule-btn"]')).toHaveCount(0);

    // 3. Representante
    await loginAsParent(page);
    await page.goto('/schedules');
    await waitForNuxtHydration(page);

    await expect(page.locator('h1', { hasText: 'Horarios Escolares' })).toBeVisible();
    await expect(page.locator('text=👁 Consulta (Solo Lectura)')).toBeVisible();
    await expect(page.locator('[data-testid="create-schedule-btn"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="edit-schedule-btn"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="delete-schedule-btn"]')).toHaveCount(0);
  });

  test('TC-SCH-RBAC-02: API Restringida: Docente, Estudiante y Representante reciben 403 Forbidden al intentar POST, PATCH o DELETE en /schedules', async ({ page }) => {
    // 1. Docente intentando crear
    const teacherAuth = await loginAsTeacher(page);
    const teacherPost = await page.request.post(`${API_URL}/schedules`, {
      headers: { Authorization: `Bearer ${teacherAuth.token}` },
      data: {
        subject_id: 1,
        teacher_id: 1,
        day_of_week: 'monday',
        start_time: '12:00',
        end_time: '12:45'
      }
    });
    expect(teacherPost.status()).toBe(403);

    // 2. Estudiante intentando modificar
    const studentAuth = await loginAsStudent(page);
    const studentPatch = await page.request.patch(`${API_URL}/schedules/1`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` },
      data: { start_time: '08:00' }
    });
    expect(studentPatch.status()).toBe(403);

    // 3. Representante intentando eliminar
    const parentAuth = await loginAsParent(page);
    const parentDelete = await page.request.delete(`${API_URL}/schedules/1`, {
      headers: { Authorization: `Bearer ${parentAuth.token}` }
    });
    expect(parentDelete.status()).toBe(403);
  });

  test('TC-SCH-RBAC-03: Detección y Prevención de Conflictos en Backend (Sección, Docente y Aula)', async ({ page }) => {
    const adminAuth = await loginAsAdmin(page);

    const subRes = await page.request.get(`${API_URL}/subjects?$limit=5`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` }
    });
    const subData = await subRes.json();
    const subjects = subData.data || subData;
    const s1 = subjects[0]?.id;
    const s2 = subjects[1]?.id || s1;
    const s3 = subjects[2]?.id || s1;

    const tchRes = await page.request.get(`${API_URL}/teachers?$limit=5`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` }
    });
    const tchData = await tchRes.json();
    const teachers = tchData.data || tchData;
    const t1 = teachers[0]?.id;
    const t2 = teachers[1]?.id || t1;
    const t3 = teachers[2]?.id || t1;

    // 1. Crear un bloque inicial
    const uniqueSlot = `11:${Math.floor(10 + Math.random() * 40)}`;
    const createRes = await page.request.post(`${API_URL}/schedules`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` },
      data: {
        subject_id: s1,
        teacher_id: t1,
        classroom_id: 'LAB-INF-01',
        grade: '5to Año',
        section: 'A',
        day_of_week: 'wednesday',
        start_time: uniqueSlot,
        end_time: '12:00'
      }
    });
    expect(createRes.status()).toBe(201);
    const createdSlot = await createRes.json();

    // 2. Intentar duplicar la misma sección en el mismo horario -> Error 400
    const conflictSection = await page.request.post(`${API_URL}/schedules`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` },
      data: {
        subject_id: s2,
        teacher_id: t2,
        classroom_id: 'AULA-202',
        grade: '5to Año',
        section: 'A',
        day_of_week: 'wednesday',
        start_time: uniqueSlot,
        end_time: '12:00'
      }
    });
    expect(conflictSection.status()).toBe(400);
    const secErr = await conflictSection.json();
    expect(secErr.message).toContain('Conflicto de Horario');

    // 3. Intentar asignar al mismo docente en otra sección a la misma hora -> Error 400
    const conflictTeacher = await page.request.post(`${API_URL}/schedules`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` },
      data: {
        subject_id: s3,
        teacher_id: t1, // Mismo profesor
        classroom_id: 'AULA-101',
        grade: '3er Año',
        section: 'B',
        day_of_week: 'wednesday',
        start_time: uniqueSlot,
        end_time: '12:00'
      }
    });
    expect(conflictTeacher.status()).toBe(400);
    const tchErr = await conflictTeacher.json();
    expect(tchErr.message).toContain('Conflicto de Docente');

    // 4. Intentar asignar la misma aula física a otra sección a la misma hora -> Error 400
    const conflictRoom = await page.request.post(`${API_URL}/schedules`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` },
      data: {
        subject_id: s3,
        teacher_id: t3,
        classroom_id: 'LAB-INF-01', // Misma aula
        grade: '4to Año',
        section: 'U',
        day_of_week: 'wednesday',
        start_time: uniqueSlot,
        end_time: '12:00'
      }
    });
    expect(conflictRoom.status()).toBe(400);
    const roomErr = await conflictRoom.json();
    expect(roomErr.message).toContain('Conflicto de Aula');

    // Limpieza vía soft-delete
    await page.request.delete(`${API_URL}/schedules/${createdSlot.id}`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` }
    });
  });

  test('TC-SCH-RBAC-04: Coordinador Pedagógico y Control de Estudio tienen permisos completos de edición y asignación', async ({ page }) => {
    // Coordinador
    await loginAsCoordinator(page);
    await page.goto('/schedules');
    await waitForNuxtHydration(page);

    await expect(page.locator('h1', { hasText: 'Horarios Escolares' })).toBeVisible();
    await expect(page.locator('[data-testid="create-schedule-btn"]')).toBeVisible();

    // Control de Estudio
    await loginAsControlEstudio(page);
    await page.goto('/schedules');
    await waitForNuxtHydration(page);

    await expect(page.locator('h1', { hasText: 'Horarios Escolares' })).toBeVisible();
    await expect(page.locator('[data-testid="create-schedule-btn"]')).toBeVisible();
  });

});
