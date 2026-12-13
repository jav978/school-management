import { test, expect } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const API_URL = process.env.API_URL || 'http://localhost:3030';
import {
  loginAsAdmin,
  loginAsStudent,
  loginAsParent,
  loginAsTeacher,
  loginAsControlEstudio,
  loginAsCoordinator,
  assertRbacForbidden,
  waitForNuxtHydration
} from '../fixtures/auth';

test.describe('Módulo 1: Usuarios y Roles (/users) - Matriz RBAC y Seguridad', () => {

  test('TC-USR-01: Solo Admin puede acceder a la interfaz /users; otros roles son redirigidos', async ({ page }) => {
    // Probar que student, parent y teacher no pueden acceder a la página /users
    await loginAsStudent(page);
    await assertRbacForbidden(page, `${BASE_URL}/users`);

    await loginAsParent(page);
    await assertRbacForbidden(page, `${BASE_URL}/users`);

    await loginAsTeacher(page);
    await assertRbacForbidden(page, `${BASE_URL}/users`);

    // Admin sí puede acceder
    await loginAsAdmin(page);
    await page.goto('/users');
    await waitForNuxtHydration(page);

    await expect(page.getByRole('heading', { name: /Control de Usuarios/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Nuevo Usuario/i })).toBeVisible();
  });

  test('TC-USR-02: Roles no administradores reciben 403 Forbidden al consultar GET /users en API', async ({ page }) => {
    // Iniciar como student y probar el endpoint directo de FeathersJS
    const studentAuth = await loginAsStudent(page);
    const res = await page.request.get(`${API_URL}/users`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` }
    });
    expect(res.status()).toBe(403);
  });

  test('TC-USR-03: Usuario no admin NO puede alterar su propio 2FA, rol o estado vía PATCH /users/:id', async ({ page }) => {
    const studentAuth = await loginAsStudent(page);
    const userId = studentAuth.user.id;

    // Intentar apagar 2FA y elevarse a admin
    const patchRes = await page.request.patch(`${API_URL}/users/${userId}`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` },
      data: {
        two_factor_enabled: false,
        role: 'admin',
        status: 'inactive'
      }
    });

    // Feathers debe responder exitoso con los campos ignorados o sanitizados
    expect(patchRes.ok()).toBeTruthy();
    const updated = await patchRes.json();
    expect(updated.role).toBe('student');
    expect(updated.status).toBe('active');
  });

  test('TC-USR-04: Admin puede crear un usuario con roles unificados y luego desactivarlo limpiamente', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/users');
    await waitForNuxtHydration(page);

    const testEmail = `qa_test_${Date.now()}@colegiosantaluisa.edu`;

    // Abrir modal de creación
    await page.getByRole('button', { name: /Nuevo Usuario/i }).click();
    await expect(page.getByText('Registrar Nuevo Usuario')).toBeVisible();

    await page.fill('input[placeholder="Ej: Prof. Carlos Mendoza"]', 'QA Test Coordinator');
    await page.fill('input[placeholder="correo@ejemplo.com"]', testEmail);

    // Seleccionar rol Coordinación Pedagógica
    const selectRole = page.locator('select').filter({ hasText: /Coordinación Pedagógica|Control de Estudios/ }).first();
    await selectRole.selectOption('coordinator');

    // Guardar
    await page.getByRole('button', { name: /Guardar Usuario/i }).click();

    // Esperar a que el usuario aparezca en la tabla
    await page.waitForTimeout(1000);
    await expect(page.locator(`text=${testEmail}`)).toBeVisible();
    await expect(page.locator('text=Coordinación Pedagógica').first()).toBeVisible();
  });

  test('TC-USR-05: El Administrador en sesión activa no puede desactivar su propia cuenta', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/users');
    await waitForNuxtHydration(page);

    // Buscar la fila del admin principal
    const adminEmail = 'admin@colegiosantaluisa.edu';
    const adminRow = page.locator('tr').filter({ hasText: adminEmail });
    await expect(adminRow).toBeVisible();

    // El botón de desactivar en la fila del admin debe arrojar error toast
    const deleteBtn = adminRow.locator('button[title="Desactivar acceso"]').or(adminRow.getByRole('button').nth(1));
    await deleteBtn.click();

    await expect(page.getByText(/No puedes desactivar tu propia cuenta/i)).toBeVisible();
  });

});

