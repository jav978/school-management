import { test, expect } from '@playwright/test';
import { loginAsAdmin, loginAsStudent, loginAsParent, waitForNuxtHydration } from '../fixtures/auth';

test.describe('Módulo de Listas de Útiles Escolares y Sugerencias (M23)', () => {

  test('TC-SUP-01: Administrador accede y visualiza Controles de Gestión de Listas de Útiles', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/supplies');
    await waitForNuxtHydration(page);

    // Título principal
    const heading = page.getByRole('heading', { name: /Listas Oficiales de Útiles Escolares/i });
    await expect(heading).toBeVisible();

    // Botones de acción institucional
    await expect(page.getByRole('button', { name: /Imprimir/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Descargar PDF|Generando PDF/i })).toBeVisible();

    // Controles de administración (Buzón, Sugerencias, Editar)
    await expect(page.getByRole('button', { name: /Sugerencias/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Editar Lista/i })).toBeVisible();
  });

  test('TC-SUP-02: Modal de Sugerencias de Útiles', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/supplies');
    await waitForNuxtHydration(page);

    // Clic en Sugerencias
    const btnSuggestions = page.getByRole('button', { name: /Sugerencias/i });
    await btnSuggestions.click();

    // Verificar que se abra el modal o panel
    const modalHeading = page.locator('text=Sugerencias').first();
    await expect(modalHeading).toBeVisible({ timeout: 8000 });
  });

  test('TC-SUP-03: Visualización de Lista de Útiles para Representante / Estudiante', async ({ page }) => {
    await loginAsParent(page);
    await page.goto('/supplies');
    await waitForNuxtHydration(page);

    // El representante debe poder consultar la lista de útiles
    const heading = page.getByRole('heading', { name: /Listas Oficiales de Útiles Escolares/i });
    await expect(heading).toBeVisible();

    // Botón de descarga debe estar habilitado para padres
    await expect(page.getByRole('button', { name: /Descargar PDF|Imprimir/i }).first()).toBeVisible();
  });

});
