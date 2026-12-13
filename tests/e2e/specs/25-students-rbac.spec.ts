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

test.describe('Módulo 2: Estudiantes y Matrícula (/students) - Matriz RBAC y Seguridad', () => {

  test('TC-STU-RBAC-01: Estudiante y Representante son redirigidos de /students al intentar acceso directo', async ({ page }) => {
    await loginAsStudent(page);
    await assertRbacForbidden(page, `${BASE_URL}/students`);

    await loginAsParent(page);
    await assertRbacForbidden(page, `${BASE_URL}/students`);
  });

  test('TC-STU-RBAC-02: Aislamiento en API: Estudiante solo puede consultar su propio registro', async ({ page }) => {
    const studentAuth = await loginAsStudent(page);
    const myUserId = studentAuth.user.id;

    // 1. GET /students (find) debe devolver únicamente el registro del estudiante autenticado
    const findRes = await page.request.get(`${API_URL}/students`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` }
    });
    expect(findRes.ok()).toBeTruthy();
    const findData = await findRes.json();
    const students = findData.data || findData;
    
    // Todos los registros devueltos deben pertenecer al user_id del estudiante
    for (const s of students) {
      expect(s.user_id).toBe(myUserId);
    }

    // 2. Intentar consultar por ID directo a otro estudiante debe responder 403 Forbidden
    const otherStudentRes = await page.request.get(`${API_URL}/students/99999`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` }
    });
    expect(otherStudentRes.status()).toBe(403);
  });

  test('TC-STU-RBAC-03: Aislamiento en API: Representante solo puede consultar a sus representados', async ({ page }) => {
    const parentAuth = await loginAsParent(page);

    const findRes = await page.request.get(`${API_URL}/students`, {
      headers: { Authorization: `Bearer ${parentAuth.token}` }
    });
    expect(findRes.ok()).toBeTruthy();
    const findData = await findRes.json();
    const students = findData.data || findData;

    // El representante Pedro Pérez solo tiene a su representado Juan Pérez vinculado en student_parents (no ve los otros 443 estudiantes)
    expect(students.length).toBe(1);
    expect(students[0].first_name).toBe('Juan');
    expect(students[0].last_name).toBe('Pérez');
  });

  test('TC-STU-RBAC-04: Admin y Control de Estudios ven el botón Inscribir Alumno; Docente NO puede inscribir', async ({ page }) => {
    // 1. Docente puede ver estudiantes pero NO el botón de inscribir
    await loginAsTeacher(page);
    await page.goto('/students');
    await waitForNuxtHydration(page);

    await expect(page.getByRole('heading', { name: /Gestión de Estudiantes/i })).toBeVisible();
    await expect(page.locator('button:has-text("Inscribir Estudiante")')).toHaveCount(0);

    // 2. Control de Estudios sí puede ver el botón de inscribir
    await loginAsControlEstudio(page);
    await page.goto('/students');
    await waitForNuxtHydration(page);

    await expect(page.locator('button:has-text("Inscribir Estudiante")')).toBeVisible();
  });

  test('TC-STU-RBAC-05: Creación protegida en API: Docente recibe 403 al intentar POST /students', async ({ page }) => {
    const teacherAuth = await loginAsTeacher(page);

    const createRes = await page.request.post(`${API_URL}/students`, {
      headers: { Authorization: `Bearer ${teacherAuth.token}` },
      data: {
        first_name: 'QA Hacking',
        last_name: 'Forbidden',
        grade: '1er grado',
        section: 'A'
      }
    });

    expect(createRes.status()).toBe(403);
  });

});

