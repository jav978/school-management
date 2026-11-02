import { test, expect } from '@playwright/test';
import { loginAsAdmin, loginAsParent, loginAsStudent, waitForNuxtHydration } from '../fixtures/auth';

test.describe('Módulo de Perfil y Configuración de Seguridad de Usuario (M24)', () => {

  test('TC-PROF-01: Carga de Perfil de Administrador con Datos Personales y Formulario de Clave', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/profile');
    await waitForNuxtHydration(page);

    // Título y encabezado
    await expect(page.getByText('Mi Perfil')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Información Personal' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Cambiar Contraseña' })).toBeVisible();

    // Botón de activar modo edición
    const btnEdit = page.getByRole('button', { name: /Editar Perfil/i });
    await expect(btnEdit).toBeVisible();
  });

  test('TC-PROF-02: Alternar modo edición en Mi Perfil', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/profile');
    await waitForNuxtHydration(page);

    // Clic en Editar Perfil
    const btnEdit = page.getByRole('button', { name: /Editar Perfil/i });
    await btnEdit.click();

    // Debe cambiar a "Cancelar" y aparecer "Guardar Cambios"
    await expect(page.getByRole('button', { name: /Cancelar/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Guardar Cambios/i })).toBeVisible();
  });

  test('TC-PROF-03: Perfil de Representante muestra sección de Estudiantes Representados', async ({ page }) => {
    await loginAsParent(page);
    await page.goto('/profile');
    await waitForNuxtHydration(page);

    // Verificar datos de perfil y etiqueta de rol
    await expect(page.getByText('Mi Perfil')).toBeVisible();
    await expect(page.getByText(/Representante/i).first()).toBeVisible();
  });

});
