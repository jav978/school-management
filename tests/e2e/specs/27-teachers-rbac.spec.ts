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

test.describe('Módulo 4: Profesores (/teachers) - Matriz RBAC, Privacidad Salarial y Directorio Académico', () => {

  test('TC-TEA-RBAC-01: Estudiante y Representante son redirigidos de /teachers al intentar acceso directo por ruta', async ({ page }) => {
    await loginAsStudent(page);
    await assertRbacForbidden(page, `${BASE_URL}/teachers`);

    await loginAsParent(page);
    await assertRbacForbidden(page, `${BASE_URL}/teachers`);
  });

  test('TC-TEA-RBAC-02: Protección de Salarios: Admin y Control de Estudios ven salarios, Coordinador y Docente NO', async ({ page }) => {
    // 1. Admin consulta /teachers y tiene acceso a datos salariales
    const adminAuth = await loginAsAdmin(page);
    const adminRes = await page.request.get(`${API_URL}/teachers?$limit=5`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` }
    });
    expect(adminRes.ok()).toBeTruthy();
    const adminData = await adminRes.json();
    const adminTeachers = adminData.data || adminData;
    expect(adminTeachers.length).toBeGreaterThan(0);
    // Verificamos que los campos de salario están disponibles para directivos si existen en el registro
    const sampleTeacherId = adminTeachers[0].id;

    // Actualizamos con salario para prueba
    await page.request.patch(`${API_URL}/teachers/${sampleTeacherId}`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` },
      data: {
        salary: 850.50,
        salary_currency: 'USD'
      }
    });

    // 2. Coordinador consulta /teachers: NO debe recibir salary ni salary_currency
    const coordAuth = await loginAsCoordinator(page);
    const coordRes = await page.request.get(`${API_URL}/teachers/${sampleTeacherId}`, {
      headers: { Authorization: `Bearer ${coordAuth.token}` }
    });
    expect(coordRes.ok()).toBeTruthy();
    const coordTeacher = await coordRes.json();
    expect(coordTeacher.salary).toBeUndefined();
    expect(coordTeacher.salary_currency).toBeUndefined();
    expect(coordTeacher.contract_type).toBeUndefined();

    // 3. Control de Estudios sí debe ver salary y salary_currency
    const ceAuth = await loginAsControlEstudio(page);
    const ceRes = await page.request.get(`${API_URL}/teachers/${sampleTeacherId}`, {
      headers: { Authorization: `Bearer ${ceAuth.token}` }
    });
    expect(ceRes.ok()).toBeTruthy();
    const ceTeacher = await ceRes.json();
    expect(ceTeacher.salary).toBeDefined();
    expect(Number(ceTeacher.salary)).toBe(850.50);
  });

  test('TC-TEA-RBAC-03: Directorio Académico Seguro: Estudiante y Representante reciben solo perfil curricular público', async ({ page }) => {
    const adminAuth = await loginAsAdmin(page);
    const listRes = await page.request.get(`${API_URL}/teachers?$limit=1`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` }
    });
    const listData = await listRes.json();
    const teacherId = (listData.data || listData)[0].id;

    // Consulta por parte de un Estudiante
    const studentAuth = await loginAsStudent(page);
    const studentRes = await page.request.get(`${API_URL}/teachers/${teacherId}`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` }
    });
    expect(studentRes.ok()).toBeTruthy();
    const publicProfile = await studentRes.json();

    // Campos públicos presentes
    expect(publicProfile.first_name).toBeDefined();
    expect(publicProfile.last_name).toBeDefined();
    expect(publicProfile.full_name).toBeDefined();

    // Campos sensibles y privados ESTRICTAMENTE AUSENTES
    expect(publicProfile.salary).toBeUndefined();
    expect(publicProfile.salary_currency).toBeUndefined();
    expect(publicProfile.national_id).toBeUndefined();
    expect(publicProfile.date_of_birth).toBeUndefined();
    expect(publicProfile.address_line1).toBeUndefined();
    expect(publicProfile.emergency_contact_phone).toBeUndefined();
    expect(publicProfile.emergency_contact_name).toBeUndefined();
    expect(publicProfile.phone_home).toBeUndefined();
    expect(publicProfile.blood_type).toBeUndefined();
  });

  test('TC-TEA-RBAC-04: En UI, Coordinador solo tiene permisos de lectura; Control de Estudio tiene gestión', async ({ page }) => {
    // 1. Coordinador puede navegar a /teachers pero NO tiene botones de acción administrativa
    await loginAsCoordinator(page);
    await page.goto('/teachers');
    await waitForNuxtHydration(page);

    await expect(page.getByRole('heading', { name: /Cuerpo Docente/i })).toBeVisible();
    await expect(page.locator('[data-testid="create-teacher-btn"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="edit-teacher-btn"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="delete-teacher-btn"]')).toHaveCount(0);

    // 2. Control de Estudio sí ve el botón de crear y acciones
    await loginAsControlEstudio(page);
    await page.goto('/teachers');
    await waitForNuxtHydration(page);

    await expect(page.locator('[data-testid="create-teacher-btn"]')).toBeVisible();
    await expect(page.locator('[data-testid="edit-teacher-btn"]').first()).toBeVisible();
  });

  test('TC-TEA-RBAC-05: Modificación y Reseteo administrativo de clave bloqueados en API para Coordinador', async ({ page }) => {
    const coordAuth = await loginAsCoordinator(page);

    // Intento de POST /teachers
    const createRes = await page.request.post(`${API_URL}/teachers`, {
      headers: { Authorization: `Bearer ${coordAuth.token}` },
      data: {
        first_name: 'Docente Hack',
        last_name: 'Coordinator Forbidden',
        employee_id: 'DOC-HACK-01'
      }
    });
    expect(createRes.status()).toBe(403);

    // Intento de resetear contraseña administrativa
    const resetRes = await page.request.post(`${API_URL}/password-reset`, {
      headers: { Authorization: `Bearer ${coordAuth.token}` },
      data: {
        action: 'admin_reset_to_id',
        email: 'docente@colegiosanmartin.edu'
      }
    });
    expect(resetRes.status()).toBe(400); // Bad Request: No tiene permisos
  });

});

