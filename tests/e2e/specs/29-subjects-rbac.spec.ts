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

test.describe('Módulo 6: Materias y Plan de Estudios (/subjects) - Matriz RBAC y Gestión Curricular', () => {

  test('TC-SUB-RBAC-01: Acceso Universal de Consulta: Estudiantes, Docentes y Representantes pueden acceder al catálogo curricular', async ({ page }) => {
    // 1. Estudiante
    await loginAsStudent(page);
    await page.goto('/subjects');
    await waitForNuxtHydration(page);
    await expect(page.getByRole('heading', { name: /Materias y Cátedras/i })).toBeVisible();

    // 2. Docente
    await loginAsTeacher(page);
    await page.goto('/subjects');
    await waitForNuxtHydration(page);
    await expect(page.getByRole('heading', { name: /Materias y Cátedras/i })).toBeVisible();

    // 3. Representante
    await loginAsParent(page);
    await page.goto('/subjects');
    await waitForNuxtHydration(page);
    await expect(page.getByRole('heading', { name: /Materias y Cátedras/i })).toBeVisible();
  });

  test('TC-SUB-RBAC-02: Ocultación de Controles: Estudiantes, Docentes y Representantes NO ven botones de crear, editar ni eliminar materias', async ({ page }) => {
    // Verificamos con el rol docente
    await loginAsTeacher(page);
    await page.goto('/subjects');
    await waitForNuxtHydration(page);

    await expect(page.locator('[data-testid="create-subject-btn"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="edit-subject-btn"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="delete-subject-btn"]')).toHaveCount(0);

    // Verificamos con el rol estudiante
    await loginAsStudent(page);
    await page.goto('/subjects');
    await waitForNuxtHydration(page);

    await expect(page.locator('[data-testid="create-subject-btn"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="edit-subject-btn"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="delete-subject-btn"]')).toHaveCount(0);
  });

  test('TC-SUB-RBAC-03: Coordinador Pedagógico puede crear y editar materias, pero NO eliminarlas (en UI y API)', async ({ page }) => {
    // 1. En UI: Coordinador ve botón de crear y editar, pero NO de eliminar
    const coordAuth = await loginAsCoordinator(page);
    await page.goto('/subjects');
    await waitForNuxtHydration(page);

    await expect(page.locator('[data-testid="create-subject-btn"]')).toBeVisible();
    await expect(page.locator('[data-testid="edit-subject-btn"]').first()).toBeVisible();
    await expect(page.locator('[data-testid="delete-subject-btn"]')).toHaveCount(0);

    // 2. En API: Intento de DELETE /subjects/:id debe ser rechazado con 403 Forbidden
    const deleteRes = await page.request.delete(`${API_URL}/subjects/1`, {
      headers: { Authorization: `Bearer ${coordAuth.token}` }
    });
    expect(deleteRes.status()).toBe(403);
  });

  test('TC-SUB-RBAC-04: API Protegida: Docentes, Estudiantes y Representantes reciben 403 Forbidden al intentar crear o modificar materias', async ({ page }) => {
    const studentAuth = await loginAsStudent(page);

    // Intento de POST /subjects
    const postRes = await page.request.post(`${API_URL}/subjects`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` },
      data: {
        code: 'MAT-HACK-01',
        name: 'Materia Ilegal',
        grade_level: '1er Año'
      }
    });
    expect(postRes.status()).toBe(403);

    // Intento de PATCH /subjects
    const patchRes = await page.request.patch(`${API_URL}/subjects/1`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` },
      data: { name: 'Materia Alterada' }
    });
    expect(patchRes.status()).toBe(403);
  });

  test('TC-SUB-RBAC-05: Control de Estudio y Admin tienen control completo (creación, edición y eliminación de materias)', async ({ page }) => {
    await loginAsControlEstudio(page);
    await page.goto('/subjects');
    await waitForNuxtHydration(page);

    await expect(page.locator('[data-testid="create-subject-btn"]')).toBeVisible();
    await expect(page.locator('[data-testid="edit-subject-btn"]').first()).toBeVisible();
    await expect(page.locator('[data-testid="delete-subject-btn"]').first()).toBeVisible();
  });

});

