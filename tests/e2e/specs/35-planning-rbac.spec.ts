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

test.describe('Módulo 9: Planificación Curricular (/planning) - Matriz RBAC, Regla del 100% y Autoría Docente', () => {

  test('TC-PLN-RBAC-01: Estudiante y Representante reciben 403 Forbidden en API /academic-plannings y no acceden a la vista', async ({ page }) => {
    // 1. Estudiante intentando consultar API
    const studentAuth = await loginAsStudent(page);
    const studentApiRes = await page.request.get(`${API_URL}/academic-plannings`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` }
    });
    expect(studentApiRes.status()).toBe(403);

    // 2. Representante intentando consultar API
    const parentAuth = await loginAsParent(page);
    const parentApiRes = await page.request.get(`${API_URL}/academic-plannings`, {
      headers: { Authorization: `Bearer ${parentAuth.token}` }
    });
    expect(parentApiRes.status()).toBe(403);

    // 3. Intento de navegación por UI es bloqueado por middleware
    await page.goto('/planning');
    await waitForNuxtHydration(page);
    expect(page.url()).not.toContain('/planning');
  });

  test('TC-PLN-RBAC-02: Docente crea planificación en estado borrador y no puede auto-aprobarse (403)', async ({ page }) => {
    const teacherAuth = await loginAsTeacher(page);

    // 1. Intento del docente de crear directamente como 'aprobada'
    const tryApproveRes = await page.request.post(`${API_URL}/academic-plannings`, {
      headers: { Authorization: `Bearer ${teacherAuth.token}` },
      data: {
        subject_id: 1,
        academic_year: '2025-2026',
        period: '1er lapso',
        grade: '4to Año',
        section: 'A',
        indispensable_theme: 'SEGURIDAD INFORMÁTICA Y REDES',
        status: 'aprobada',
        evaluation_plan: [
          { evaluation: 'Examen 1', weight: 100, points: 20 }
        ]
      }
    });

    // El backend debe forzarlo a 'borrador' o rechazar si intenta saltarse el flujo
    if (tryApproveRes.status() === 201) {
      const created = await tryApproveRes.json();
      expect(created.status).toBe('borrador'); // Forzado a borrador
    } else {
      expect(tryApproveRes.status()).toBe(403);
    }

    // 2. Docente intentando hacer PATCH a su planificación para auto-aprobarse
    // Creamos borrador legítimo
    const draftRes = await page.request.post(`${API_URL}/academic-plannings`, {
      headers: { Authorization: `Bearer ${teacherAuth.token}` },
      data: {
        subject_id: 1,
        academic_year: '2025-2026',
        period: '1er lapso',
        grade: '4to Año',
        section: 'B',
        indispensable_theme: 'CIENCIA Y TECNOLOGÍA EN VENEZUELA',
        status: 'borrador',
        evaluation_plan: [
          { evaluation: 'Taller', weight: 50, points: 10 },
          { evaluation: 'Proyecto', weight: 50, points: 10 }
        ]
      }
    });
    expect(draftRes.status()).toBe(201);
    const draft = await draftRes.json();

    const patchApproveRes = await page.request.patch(`${API_URL}/academic-plannings/${draft.id}`, {
      headers: { Authorization: `Bearer ${teacherAuth.token}` },
      data: { status: 'aprobada' }
    });
    expect(patchApproveRes.status()).toBe(403);

    // Limpieza
    await page.request.delete(`${API_URL}/academic-plannings/${draft.id}`, {
      headers: { Authorization: `Bearer ${teacherAuth.token}` }
    });
  });

  test('TC-PLN-RBAC-03: Regla del 100% de Evaluación en Backend (Rechazo con 400)', async ({ page }) => {
    const adminAuth = await loginAsAdmin(page);

    // 1. Intento de crear o aprobar con ponderación acumulada menor al 100% (ej. 70%)
    const invalidSumRes = await page.request.post(`${API_URL}/academic-plannings`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` },
      data: {
        teacher_id: 1,
        subject_id: 1,
        academic_year: '2025-2026',
        period: '1er lapso',
        grade: '3er Año',
        section: 'A',
        indispensable_theme: 'IDENTIDAD Y SOBERANÍA',
        status: 'aprobada',
        evaluation_plan: [
          { evaluation: 'Evaluación 1', weight: 40, points: 8 },
          { evaluation: 'Evaluación 2', weight: 30, points: 6 } // Suma 70%
        ]
      }
    });
    expect(invalidSumRes.status()).toBe(400);
    const invalidErr = await invalidSumRes.json();
    expect(invalidErr.message).toContain('100%');

    // 2. Intento con ponderación superior al 100% (ej. 120%)
    const overSumRes = await page.request.post(`${API_URL}/academic-plannings`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` },
      data: {
        teacher_id: 1,
        subject_id: 1,
        academic_year: '2025-2026',
        period: '1er lapso',
        grade: '3er Año',
        section: 'A',
        indispensable_theme: 'IDENTIDAD Y SOBERANÍA',
        status: 'borrador',
        evaluation_plan: [
          { evaluation: 'Evaluación 1', weight: 70, points: 14 },
          { evaluation: 'Evaluación 2', weight: 50, points: 10 } // Suma 120%
        ]
      }
    });
    expect(overSumRes.status()).toBe(400);

    // 3. Plan con 100% exacto aprobado por Coordinación
    const coordAuth = await loginAsCoordinator(page);
    const validPlanRes = await page.request.post(`${API_URL}/academic-plannings`, {
      headers: { Authorization: `Bearer ${coordAuth.token}` },
      data: {
        teacher_id: 1,
        subject_id: 1,
        academic_year: '2025-2026',
        period: '1er lapso',
        grade: '3er Año',
        section: 'A',
        indispensable_theme: 'IDENTIDAD Y SOBERANÍA NACIONAL',
        status: 'aprobada',
        evaluation_plan: [
          { evaluation: 'Prueba Teórica', weight: 30, points: 6 },
          { evaluation: 'Defensa de Proyecto', weight: 40, points: 8 },
          { evaluation: 'Laboratorio Práctico', weight: 30, points: 6 } // Suma 100%
        ]
      }
    });
    expect(validPlanRes.status()).toBe(201);
    const validPlan = await validPlanRes.json();
    expect(validPlan.status).toBe('aprobada');

    // Limpieza
    await page.request.delete(`${API_URL}/academic-plannings/${validPlan.id}`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` }
    });
  });

  test('TC-PLN-RBAC-04: Aislamiento Contextual Docente: no puede alterar ni eliminar planificaciones de otros', async ({ page }) => {
    const adminAuth = await loginAsAdmin(page);
    const teacherAuth = await loginAsTeacher(page);

    // 1. Admin crea una planificación asignada a otro profesor (ej. teacher_id: 999 o 2)
    const adminCreatedRes = await page.request.post(`${API_URL}/academic-plannings`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` },
      data: {
        teacher_id: 9999, // Otro docente
        subject_id: 2,
        academic_year: '2025-2026',
        period: '1er lapso',
        grade: '2do Año',
        section: 'A',
        indispensable_theme: 'QUÍMICA APLICADA A LA INDUSTRIA',
        status: 'borrador',
        evaluation_plan: [
          { evaluation: 'Informe', weight: 50, points: 10 },
          { evaluation: 'Laboratorio', weight: 50, points: 10 }
        ]
      }
    });
    expect(adminCreatedRes.status()).toBe(201);
    const otherPlan = await adminCreatedRes.json();

    // 2. Docente intenta modificar la planificación del otro colega (PATCH)
    const illegalPatchRes = await page.request.patch(`${API_URL}/academic-plannings/${otherPlan.id}`, {
      headers: { Authorization: `Bearer ${teacherAuth.token}` },
      data: { indispensable_theme: 'HACKEADO POR OTRO DOCENTE' }
    });
    expect(illegalPatchRes.status()).toBe(403);

    // 3. Docente intenta eliminar la planificación del otro colega (DELETE)
    const illegalDeleteRes = await page.request.delete(`${API_URL}/academic-plannings/${otherPlan.id}`, {
      headers: { Authorization: `Bearer ${teacherAuth.token}` }
    });
    expect(illegalDeleteRes.status()).toBe(403);

    // Limpieza
    await page.request.delete(`${API_URL}/academic-plannings/${otherPlan.id}`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` }
    });
  });

  test('TC-PLN-RBAC-05: Interfaz UI en /planning refleja permisos según rol', async ({ page }) => {
    // 1. Coordinador Pedagógico ve botón de Nueva Planificación y puede aprobar
    await loginAsCoordinator(page);
    await page.goto('/planning');
    await waitForNuxtHydration(page);

    await expect(page.locator('h1', { hasText: 'Planificación Académica' })).toBeVisible();
    await expect(page.locator('[data-testid="create-planning-btn"]')).toBeVisible();

    // 2. Abrir modal y verificar que ve opciones de aprobación
    await page.locator('[data-testid="create-planning-btn"]').click();
    await expect(page.locator('[data-testid="planning-modal"]')).toBeVisible();

    // El coordinador puede seleccionar Estado Aprobada
    const statusSelect = page.locator('select', { hasText: 'En Borrador' });
    await expect(statusSelect).toBeVisible();
    await expect(statusSelect.locator('option[value="aprobada"]')).toBeAttached();
  });

});
