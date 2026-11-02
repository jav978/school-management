import { test, expect } from '@playwright/test';
import { loginAsAdmin, loginAsStudent, assertRbacForbidden, waitForNuxtHydration } from '../fixtures/auth';

test.describe('Módulo de Reportes Institucionales y Exportación Multi-Formato (M22)', () => {

  test('TC-REP-01: Control de Acceso RBAC - Estudiante no debe acceder a /reports', async ({ page }) => {
    await loginAsStudent(page);
    await assertRbacForbidden(page, 'http://localhost:3001/reports');
  });

  test('TC-REP-02: Carga del Centro de Reportes con Analítica Demográfica y Métricas de Plantel', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/reports');
    await waitForNuxtHydration(page);

    // Título institucional
    const heading = page.getByRole('heading', { name: /Centro de Reportes y Estadísticas/i });
    await expect(heading).toBeVisible();

    // Paneles demográficos
    await expect(page.getByText('Estadísticas Demográficas del Plantel')).toBeVisible();
    await expect(page.getByText(/Estudiantes \(Género\)/i)).toBeVisible();
    await expect(page.getByText(/Personal \(Género\)/i)).toBeVisible();
  });

  test('TC-REP-03: Abrir Previsualizador Oficial y Presencia de Controles de Exportación (PDF, Excel, Word, CSV)', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/reports');
    await waitForNuxtHydration(page);

    // Clic en el primer botón "Generar Reporte" para abrir el previsualizador
    const btnGenerate = page.getByRole('button', { name: /Generar Reporte/i }).first();
    await expect(btnGenerate).toBeVisible();
    await btnGenerate.click();

    // El modal de previsualización oficial debe abrirse
    await expect(page.getByText('Previsualización Oficial de Reporte')).toBeVisible({ timeout: 8000 });

    // Botones de exportación dentro del modal
    await expect(page.getByRole('button', { name: /Descargar PDF|Generando\.\.\./i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Excel/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Word/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /CSV/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Imprimir/i })).toBeVisible();
  });

});
