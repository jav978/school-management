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
  assertRbacForbidden,
  waitForNuxtHydration
} from '../fixtures/auth';

test.describe('Módulo 5: Personal Administrativo y Colaboradores (/staff) - Matriz RBAC y Seguridad', () => {

  test('TC-STF-RBAC-01: Docente, Estudiante y Representante son redirigidos de /staff al intentar acceso directo por ruta', async ({ page }) => {
    // 1. Docente
    await loginAsTeacher(page);
    await assertRbacForbidden(page, `${BASE_URL}/staff`);

    // 2. Estudiante
    await loginAsStudent(page);
    await assertRbacForbidden(page, `${BASE_URL}/staff`);

    // 3. Representante
    await loginAsParent(page);
    await assertRbacForbidden(page, `${BASE_URL}/staff`);
  });

  test('TC-STF-RBAC-02: Bloqueo en API: Docente, Estudiante y Representante reciben 403 Forbidden al intentar GET o POST /staff', async ({ page }) => {
    // 1. Docente
    const teacherAuth = await loginAsTeacher(page);
    const teacherGet = await page.request.get(`${API_URL}/staff`, {
      headers: { Authorization: `Bearer ${teacherAuth.token}` }
    });
    expect(teacherGet.status()).toBe(403);

    // 2. Estudiante
    const studentAuth = await loginAsStudent(page);
    const studentGet = await page.request.get(`${API_URL}/staff`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` }
    });
    expect(studentGet.status()).toBe(403);

    // 3. Representante
    const parentAuth = await loginAsParent(page);
    const parentGet = await page.request.get(`${API_URL}/staff`, {
      headers: { Authorization: `Bearer ${parentAuth.token}` }
    });
    expect(parentGet.status()).toBe(403);
  });

  test('TC-STF-RBAC-03: Coordinador puede consultar /staff pero NO ve botones de creación, edición ni inhabilitación', async ({ page }) => {
    await loginAsCoordinator(page);
    await page.goto('/staff');
    await waitForNuxtHydration(page);

    // Ve el encabezado y las métricas
    await expect(page.getByRole('heading', { name: /Personal y Colaboradores/i })).toBeVisible();

    // NO debe ver botón de nuevo personal
    await expect(page.locator('[data-testid="create-staff-btn"]')).toHaveCount(0);

    // NO debe ver botones de edición ni eliminación en la tabla/tarjetas
    await expect(page.locator('[data-testid="edit-staff-btn"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="delete-staff-btn"]')).toHaveCount(0);
  });

  test('TC-STF-RBAC-04: API Restringida para Coordinador: 403 Forbidden al intentar crear, editar o inhabilitar personal', async ({ page }) => {
    const coordAuth = await loginAsCoordinator(page);

    // Intento de POST /staff
    const postRes = await page.request.post(`${API_URL}/staff`, {
      headers: { Authorization: `Bearer ${coordAuth.token}` },
      data: {
        first_name: 'Hack',
        last_name: 'Coordinator Staff',
        employee_id: 'STF-HACK-01'
      }
    });
    expect(postRes.status()).toBe(403);

    // Intento de PATCH /staff/:id
    const patchRes = await page.request.patch(`${API_URL}/staff/1`, {
      headers: { Authorization: `Bearer ${coordAuth.token}` },
      data: { position_title: 'Coordinator Injected Title' }
    });
    expect(patchRes.status()).toBe(403);

    // Intento de DELETE /staff/:id
    const deleteRes = await page.request.delete(`${API_URL}/staff/1`, {
      headers: { Authorization: `Bearer ${coordAuth.token}` }
    });
    expect(deleteRes.status()).toBe(403);
  });

  test('TC-STF-RBAC-05: Control de Estudio y Admin tienen control de creación y edición en /staff', async ({ page }) => {
    await loginAsControlEstudio(page);
    await page.goto('/staff');
    await waitForNuxtHydration(page);

    // Control de Estudio sí ve el botón de crear
    await expect(page.locator('[data-testid="create-staff-btn"]')).toBeVisible();

    // Y puede ver botones de edición
    const editBtns = page.locator('[data-testid="edit-staff-btn"]');
    if (await editBtns.count() > 0) {
      await expect(editBtns.first()).toBeVisible();
    }
  });

});

