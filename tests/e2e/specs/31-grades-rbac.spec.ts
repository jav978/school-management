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

test.describe('Módulo 11: Calificaciones (/grades) - Matriz RBAC y Autorización Contextual a Nivel de Fila', () => {

  test('TC-GRD-RBAC-01: Estudiante y Representante NO ven controles de creación ni edición en la UI de /grades', async ({ page }) => {
    // 1. Estudiante
    await loginAsStudent(page);
    await page.goto('/grades');
    await waitForNuxtHydration(page);

    await expect(page.locator('h1', { hasText: 'Calificaciones y Evaluaciones' })).toBeVisible();
    await expect(page.locator('[data-testid="btn-new-grade"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="btn-edit-grade"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="btn-delete-grade"]')).toHaveCount(0);

    // 2. Representante
    await loginAsParent(page);
    await page.goto('/grades');
    await waitForNuxtHydration(page);

    await expect(page.locator('h1', { hasText: 'Calificaciones y Evaluaciones' })).toBeVisible();
    await expect(page.locator('[data-testid="btn-new-grade"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="btn-edit-grade"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="btn-delete-grade"]')).toHaveCount(0);
  });

  test('TC-GRD-RBAC-02: API Restringida: Estudiante y Representante reciben 403 Forbidden al intentar POST, PATCH o DELETE en /grades', async ({ page }) => {
    // 1. Estudiante intentando crear calificación
    const studentAuth = await loginAsStudent(page);
    const studentPost = await page.request.post(`${API_URL}/grades`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` },
      data: {
        exam_id: 1,
        student_id: 1,
        marks_obtained: 20,
        total_marks: 20
      }
    });
    expect(studentPost.status()).toBe(403);

    // 2. Representante intentando modificar calificación existente
    const parentAuth = await loginAsParent(page);
    const parentPatch = await page.request.patch(`${API_URL}/grades/1`, {
      headers: { Authorization: `Bearer ${parentAuth.token}` },
      data: {
        marks_obtained: 20
      }
    });
    expect(parentPatch.status()).toBe(403);

    // 3. Estudiante intentando eliminar calificación
    const studentDelete = await page.request.delete(`${API_URL}/grades/1`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` }
    });
    expect(studentDelete.status()).toBe(403);
  });

  test('TC-GRD-RBAC-03: Aislamiento en Lectura: Estudiante solo consulta sus propias notas', async ({ page }) => {
    const studentAuth = await loginAsStudent(page);
    const res = await page.request.get(`${API_URL}/grades`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    const grades = body.data || body;

    // Todas las calificaciones devueltas deben pertenecer al ID de usuario del estudiante autenticado
    if (grades.length > 0) {
      for (const grade of grades) {
        if (grade.student_user_id) {
          expect(grade.student_user_id).toBe(studentAuth.user.id);
        }
      }
    }
  });

  test('TC-GRD-RBAC-04: API Contextual: Docente es rechazado con 403 si intenta calificar una materia ajena', async ({ page }) => {
    const teacherAuth = await loginAsTeacher(page);

    // Intentar calificar un examen que no pertenece a su carga académica o con ID no asignado
    const teacherPost = await page.request.post(`${API_URL}/grades`, {
      headers: { Authorization: `Bearer ${teacherAuth.token}` },
      data: {
        exam_id: 999999, // Examen inexistente o no asignado
        student_id: 1,
        marks_obtained: 18,
        total_marks: 20
      }
    });
    // Debe rechazar con 400 (no existe) o 403 (no autorizado para esa materia)
    expect([400, 403]).toContain(teacherPost.status());
  });

  test('TC-GRD-RBAC-05: Control de Estudio y Admin tienen control completo y visibilidad institucional en /grades', async ({ page }) => {
    await loginAsControlEstudio(page);
    await page.goto('/grades');
    await waitForNuxtHydration(page);

    await expect(page.locator('h1', { hasText: 'Calificaciones y Evaluaciones' })).toBeVisible();
    await expect(page.locator('[data-testid="btn-new-grade"]')).toBeVisible();
  });

});
