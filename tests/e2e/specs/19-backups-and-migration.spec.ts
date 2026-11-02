import { test, expect } from '@playwright/test';
import { loginAsAdmin, loginAsStudent, assertRbacForbidden, waitForNuxtHydration } from '../fixtures/auth';

test.describe('Módulo de Respaldos y Migración de Datos Históricos (M21)', () => {

  test('TC-BAK-01: Control de Acceso RBAC - Estudiante no debe acceder a /backups', async ({ page }) => {
    await loginAsStudent(page);
    await assertRbacForbidden(page, 'http://localhost:3001/backups');
  });

  test('TC-BAK-02: Carga de vista institucional de Respaldos con KPIs y Controles de Gestión', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/backups');
    await waitForNuxtHydration(page);

    // Título institucional
    const heading = page.getByRole('heading', { name: /Respaldos y Migración de Datos/i });
    await expect(heading).toBeVisible();

    // KPIs principales (usando selectores específicos para evitar ambigüedad en strict mode)
    await expect(page.getByText('Último Respaldo').first()).toBeVisible();
    await expect(page.getByText('Snapshots de Emergencia').first()).toBeVisible();
    await expect(page.getByText('Espacio en Disco').first()).toBeVisible();

    // Botones de acción principales
    const btnCreate = page.getByRole('button', { name: /Crear Respaldo Ahora|Generando Copia/i });
    await expect(btnCreate).toBeVisible();

    // Pestañas de navegación
    const tabBackups = page.getByRole('button', { name: /Copias de Seguridad/i });
    const tabMigration = page.getByRole('button', { name: /Migración Histórica/i });
    await expect(tabBackups).toBeVisible();
    await expect(tabMigration).toBeVisible();
  });

  test('TC-BAK-03: Modal / Panel de Configuración de Programación Diaria', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/backups');
    await waitForNuxtHydration(page);

    // Abrir configuración
    const configBtn = page.getByRole('button', { name: 'Programación Diaria' });
    await expect(configBtn).toBeVisible();
    await configBtn.click();

    // Verificar panel de configuración de respaldo nocturno automático
    const configPanel = page.locator('.glass-card.rounded-2xl.p-6');
    await expect(configPanel).toBeVisible({ timeout: 8000 });
    await expect(configPanel.getByText('Programación de Respaldo Nocturno Automático')).toBeVisible();
  });

  test('TC-BAK-04: Navegación al Asistente de Migración Histórica y Stepper de 4 Pasos', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto('/backups');
    await waitForNuxtHydration(page);

    // Cambiar a pestaña de migración
    const tabMigration = page.getByRole('button', { name: /Migración Histórica/i });
    await tabMigration.click();

    // Verificar que el contenedor de migración histórica se muestre
    const stepOne = page.getByText(/1\. Seleccione la Entidad a Migrar/i);
    await expect(stepOne).toBeVisible({ timeout: 8000 });

    // Verificar tarjetas de entidades a migrar
    await expect(page.getByText(/Estudiantes \(Matrícula\)|Calificaciones|Docentes/i).first()).toBeVisible();
  });

});
