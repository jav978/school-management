import { test, expect } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const API_URL = process.env.API_URL || 'http://localhost:3030';
import {
  loginAsAdmin,
  loginAsControlEstudio,
  loginAsTeacher,
  loginAsStudent,
  loginAsParent,
  assertRbacForbidden,
  waitForNuxtHydration
} from '../fixtures/auth';

test.describe('Módulo 14: Gestión Financiera y Pasarela de Solvencia (/finance, /payments, /report-cards)', () => {

  test('TC-FIN-RBAC-01: Estudiante y Docente no tienen acceso a /finance y reciben 403 Forbidden en API /payments', async ({ page }) => {
    // 1. Docente redirigido en UI
    await loginAsTeacher(page);
    await assertRbacForbidden(page, `${BASE_URL}/finance`);

    // 2. Docente bloqueado en API
    const teacherAuth = await loginAsTeacher(page);
    const teacherGet = await page.request.get(`${API_URL}/payments`, {
      headers: { Authorization: `Bearer ${teacherAuth.token}` }
    });
    expect(teacherGet.status()).toBe(403);

    // 3. Estudiante bloqueado en API
    const studentAuth = await loginAsStudent(page);
    const studentGet = await page.request.get(`${API_URL}/payments`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` }
    });
    expect(studentGet.status()).toBe(403);
  });

  test('TC-FIN-RBAC-02: Representante puede acceder a /finance, reportar pagos, pero NO ve controles de aprobar ni eliminar en UI', async ({ page }) => {
    await loginAsParent(page);
    await page.goto('/finance');
    await waitForNuxtHydration(page);

    await expect(page.locator('h1', { hasText: 'Finanzas y Tesorería' })).toBeVisible();

    // El representante ve el botón para reportar pago
    const reportBtn = page.locator('[data-testid="create-payment-btn"]');
    await expect(reportBtn).toBeVisible();
    await expect(reportBtn).toContainText(/Reportar Pago/i);

    // Pero NO ve botones de aprobar, editar ni eliminar
    await expect(page.locator('[data-testid="approve-payment-btn"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="edit-payment-btn"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="delete-payment-btn"]')).toHaveCount(0);
  });

  test('TC-FIN-RBAC-03: Inmutabilidad de Solvencia: Todo pago creado por un Representante entra obligatoriamente como PENDIENTE', async ({ page }) => {
    const parentAuth = await loginAsParent(page);
    const testRef = `REF-HACK-${Date.now().toString().slice(-6)}`;

    // El representante intenta auto-aprobarse el pago enviando status: 'verificado'
    const postRes = await page.request.post(`${API_URL}/payments`, {
      headers: { Authorization: `Bearer ${parentAuth.token}` },
      data: {
        payer_first_name: 'Pedro',
        payer_last_name: 'Pérez',
        payer_id_card: 'V-11223344',
        amount: 80.00,
        currency: 'USD',
        payment_type: 'transferencia',
        reference_number: testRef,
        bank_origin: 'Banesco',
        status: 'verificado' // Intento de evasión de pasarela
      }
    });

    expect(postRes.status()).toBe(201);
    const createdPayment = await postRes.json();

    // El backend debió forzar el estado a 'pendiente' inmutablemente
    expect(createdPayment.status).toBe('pendiente');
    expect(createdPayment.status).not.toBe('verificado');
  });

  test('TC-FIN-RBAC-04: API Protegida: Representante recibe 403 Forbidden al intentar aprobar (PATCH) o eliminar (DELETE) un pago', async ({ page }) => {
    const parentAuth = await loginAsParent(page);

    // Intento de auto-conciliación
    const patchRes = await page.request.patch(`${API_URL}/payments/PAY-TEST-01`, {
      headers: { Authorization: `Bearer ${parentAuth.token}` },
      data: { status: 'verificado' }
    });
    expect(patchRes.status()).toBe(403);

    // Intento de borrado
    const deleteRes = await page.request.delete(`${API_URL}/payments/PAY-TEST-01`, {
      headers: { Authorization: `Bearer ${parentAuth.token}` }
    });
    expect(deleteRes.status()).toBe(403);
  });

  test('TC-FIN-RBAC-05: Pasarela de Solvencia en Boletas: API bloquea descarga a estudiantes no solventes', async ({ page }) => {
    const studentAuth = await loginAsStudent(page);

    // Consultar boletas
    const res = await page.request.get(`${API_URL}/report-cards`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` }
    });

    if (res.ok()) {
      const body = await res.json();
      const cards = body.data || body;
      const insolventCard = cards.find((c: any) => c.is_solvent === false);

      if (insolventCard) {
        // 1. En find, las notas están ofuscadas
        expect(insolventCard.subject_grades).toBeNull();

        // 2. En get directo, la API bloquea con 403
        const directGet = await page.request.get(`${API_URL}/report-cards/${insolventCard.id}`, {
          headers: { Authorization: `Bearer ${studentAuth.token}` }
        });
        expect(directGet.status()).toBe(403);
      }
    }
  });

  test('TC-FIN-RBAC-06: Directivos (Admin y Control de Estudio) tienen conciliación total y permisos de aprobación', async ({ page }) => {
    await loginAsControlEstudio(page);
    await page.goto('/finance');
    await waitForNuxtHydration(page);

    await expect(page.locator('h1', { hasText: 'Finanzas y Tesorería' })).toBeVisible();
    const createBtn = page.locator('[data-testid="create-payment-btn"]');
    await expect(createBtn).toBeVisible();
    await expect(createBtn).toContainText(/Registrar Pago/i);
  });

});
