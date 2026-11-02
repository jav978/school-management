import { test, expect } from '@playwright/test';
import { loginAsAdmin, loginAsTeacher, loginAsStudent, waitForNuxtHydration } from '../fixtures/auth';

test.describe('Módulo de Feedback Institucional y Centro de Ayuda (M25)', () => {

  test('TC-FDB-01: Administrador consulta Métricas de Satisfacción e Índice de Calidad', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/feedback');
    await waitForNuxtHydration(page);

    // Título y métricas directivas
    await expect(page.getByText('Métricas de Satisfacción y Feedback')).toBeVisible();
    await expect(page.getByText('Índice de Satisfacción')).toBeVisible();
    await expect(page.getByText('Total de Evaluaciones')).toBeVisible();

    // Botón de calificar plataforma
    const btnRate = page.getByRole('button', { name: /Calificar la Plataforma/i });
    await expect(btnRate).toBeVisible();
  });

  test('TC-HLP-01: Usuario autenticado accede al Centro de Ayuda, FAQs y Soporte', async ({ page }) => {
    await loginAsTeacher(page);
    await page.goto('/help');
    await waitForNuxtHydration(page);

    // Encabezado de ayuda
    await expect(page.getByText('Preguntas Frecuentes')).toBeVisible();
    await expect(page.getByText('Contactar Soporte')).toBeVisible();

    // Formulario de soporte disponible
    await expect(page.getByRole('button', { name: /Enviar Mensaje/i })).toBeVisible();
  });

});
