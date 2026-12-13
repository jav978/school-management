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

test.describe('Módulo 3: Padres y Representantes (/parents) - Matriz RBAC y Seguridad', () => {

  test('TC-PAR-RBAC-01: Estudiante y Representante son redirigidos de /parents al intentar acceso directo por ruta', async ({ page }) => {
    await loginAsStudent(page);
    await assertRbacForbidden(page, `${BASE_URL}/parents`);

    await loginAsParent(page);
    await assertRbacForbidden(page, `${BASE_URL}/parents`);
  });

  test('TC-PAR-RBAC-02: Aislamiento en API: Estudiante recibe 403 al intentar consultar GET /parents', async ({ page }) => {
    const studentAuth = await loginAsStudent(page);

    const res = await page.request.get(`${API_URL}/parents`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` }
    });
    expect(res.status()).toBe(403);
  });

  test('TC-PAR-RBAC-03: Aislamiento en API: Representante solo obtiene su propio registro al consultar GET /parents', async ({ page }) => {
    const parentAuth = await loginAsParent(page);
    const parentEmail = parentAuth.user.email;

    const findRes = await page.request.get(`${API_URL}/parents`, {
      headers: { Authorization: `Bearer ${parentAuth.token}` }
    });
    expect(findRes.ok()).toBeTruthy();
    const findData = await findRes.json();
    const parents = findData.data || findData;

    // Solo debe venir el registro vinculado a su usuario/email
    expect(parents.length).toBeLessThanOrEqual(1);
    for (const p of parents) {
      expect(p.email_primary).toBe(parentEmail);
    }

    // Y no puede consultar el ID de otro representante
    const otherParentRes = await page.request.get(`${API_URL}/parents/99999`, {
      headers: { Authorization: `Bearer ${parentAuth.token}` }
    });
    expect(otherParentRes.status()).toBe(403);
  });

  test('TC-PAR-RBAC-04: Controles de Creación y Eliminación visibles para Admin y Control de Estudios, pero ocultos para Docentes', async ({ page }) => {
    // 1. Docente puede ver representantes pero NO el botón de nuevo representante ni el de eliminar
    await loginAsTeacher(page);
    await page.goto('/parents');
    await waitForNuxtHydration(page);

    await expect(page.getByRole('heading', { name: /Padres y Representantes Legales/i })).toBeVisible();
    await expect(page.locator('[data-testid="create-parent-btn"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="delete-parent-btn"]')).toHaveCount(0);

    // 2. Control de Estudios sí ve el botón de crear y eliminar
    await loginAsControlEstudio(page);
    await page.goto('/parents');
    await waitForNuxtHydration(page);

    await expect(page.locator('[data-testid="create-parent-btn"]')).toBeVisible();
    await expect(page.locator('[data-testid="delete-parent-btn"]').first()).toBeVisible();
  });

  test('TC-PAR-RBAC-05: Creación protegida en API: Docente recibe 403 al intentar POST /parents', async ({ page }) => {
    const teacherAuth = await loginAsTeacher(page);

    const createRes = await page.request.post(`${API_URL}/parents`, {
      headers: { Authorization: `Bearer ${teacherAuth.token}` },
      data: {
        first_name: 'QA Hacking Parent',
        last_name: 'Forbidden',
        national_id: 'V-99988776'
      }
    });

    expect(createRes.status()).toBe(403);
  });

});

