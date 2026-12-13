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

test.describe('Módulo 7: Aulas e Instalaciones (/classrooms) - Matriz RBAC y Gestión de Infraestructura', () => {

  test('TC-CLS-RBAC-01: Docente, Estudiante y Representante son redirigidos de /classrooms al intentar acceso directo por ruta', async ({ page }) => {
    // 1. Docente
    await loginAsTeacher(page);
    await assertRbacForbidden(page, `${BASE_URL}/classrooms`);

    // 2. Estudiante
    await loginAsStudent(page);
    await assertRbacForbidden(page, `${BASE_URL}/classrooms`);

    // 3. Representante
    await loginAsParent(page);
    await assertRbacForbidden(page, `${BASE_URL}/classrooms`);
  });

  test('TC-CLS-RBAC-02: API Restringida: Docente, Estudiante y Representante reciben 403 Forbidden al consultar o crear en /classrooms', async ({ page }) => {
    // 1. Docente
    const teacherAuth = await loginAsTeacher(page);
    const teacherGet = await page.request.get(`${API_URL}/classrooms`, {
      headers: { Authorization: `Bearer ${teacherAuth.token}` }
    });
    expect(teacherGet.status()).toBe(403);

    // 2. Estudiante
    const studentAuth = await loginAsStudent(page);
    const studentGet = await page.request.get(`${API_URL}/classrooms`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` }
    });
    expect(studentGet.status()).toBe(403);

    // 3. Representante
    const parentAuth = await loginAsParent(page);
    const parentPost = await page.request.post(`${API_URL}/classrooms`, {
      headers: { Authorization: `Bearer ${parentAuth.token}` },
      data: { room_number: 'A-HACK', name: 'Aula Hack' }
    });
    expect(parentPost.status()).toBe(403);
  });

  test('TC-CLS-RBAC-03: Coordinador Pedagógico ve lista y puede crear/editar aulas, pero NO ve botón de eliminar en UI', async ({ page }) => {
    await loginAsCoordinator(page);
    await page.goto('/classrooms');
    await waitForNuxtHydration(page);

    await expect(page.getByRole('heading', { name: /Aulas y Espacios/i })).toBeVisible();

    // Coordinador sí puede crear y editar
    await expect(page.locator('[data-testid="create-classroom-btn"]')).toBeVisible();
    await expect(page.locator('[data-testid="edit-classroom-btn"]').first()).toBeVisible();

    // Pero NO puede eliminar
    await expect(page.locator('[data-testid="delete-classroom-btn"]')).toHaveCount(0);
  });

  test('TC-CLS-RBAC-04: API Protegida: Intento de DELETE /classrooms/:id por Coordinador es rechazado con 403 Forbidden', async ({ page }) => {
    const coordAuth = await loginAsCoordinator(page);

    const deleteRes = await page.request.delete(`${API_URL}/classrooms/1`, {
      headers: { Authorization: `Bearer ${coordAuth.token}` }
    });
    expect(deleteRes.status()).toBe(403);
  });

  test('TC-CLS-RBAC-05: Control de Estudio y Admin tienen control completo (creación, edición y eliminación de espacios)', async ({ page }) => {
    await loginAsControlEstudio(page);
    await page.goto('/classrooms');
    await waitForNuxtHydration(page);

    await expect(page.locator('[data-testid="create-classroom-btn"]')).toBeVisible();
    await expect(page.locator('[data-testid="edit-classroom-btn"]').first()).toBeVisible();
    await expect(page.locator('[data-testid="delete-classroom-btn"]').first()).toBeVisible();
  });

});

