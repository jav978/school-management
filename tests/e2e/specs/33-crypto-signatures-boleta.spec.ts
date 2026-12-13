import { test, expect } from '@playwright/test';
import {
  loginAsAdmin,
  waitForNuxtHydration
} from '../fixtures/auth';

test.describe('Firma Criptográfica en Servidor para Boletas y Códigos QR (HMAC-SHA256)', () => {

  const TEST_STUDENT_ID = 1;
  const TEST_OBSERVATIONS = 'Boleta con firma criptográfica verificada en suite E2E 2026';

  // Limpieza: la suite emite boletas reales. Sin limpieza, una segunda
  // ejecución choca con el código de verificación (índice único) y con el
  // localizador de tarjetas del verificador público.
  // Solo se borran las boletas creadas por la propia suite (observations E2E).
  const cleanupE2eBoletas = async () => {
    try {
      const db = require('../../../backend/src/database');
      await db('school.report_cards')
        .where({ student_id: TEST_STUDENT_ID })
        .where('teacher_observations', 'like', '%E2E%')
        .del();
    } catch (_) {}
  };

  test.beforeAll(async () => {
    await cleanupE2eBoletas();
  });

  test.afterAll(async () => {
    await cleanupE2eBoletas();
  });

  test('TC-CRYPTO-01: Backend genera firma HMAC-SHA256 única y código de verificación oficial al emitir boleta', async ({ page }) => {
    const adminAuth = await loginAsAdmin(page);

    // 1. Emitir boleta vía API backend
    const createRes = await page.request.post('http://localhost:3031/report-cards', {
      headers: { Authorization: `Bearer ${adminAuth.token}` },
      data: {
        student_id: TEST_STUDENT_ID,
        academic_year: '2026-2027',
        period: '1er Lapso',
        final_average: 19.25,
        final_letter: 'A',
        teacher_observations: TEST_OBSERVATIONS,
        is_solvent: true
      }
    });

    // 201 = emisión nueva; 200 = re-emisión idempotente de la boleta vigente.
    expect([200, 201]).toContain(createRes.status());
    const reportCard = await createRes.json();

    // 2. Verificar código generado por el servidor con firma HMAC
    expect(reportCard.verification_code).toBeDefined();
    expect(reportCard.verification_code).toMatch(/^SL-BOL-2026-[A-F0-9]{10}$/);

    // 3. Verificar metadatos criptográficos retornados
    expect(reportCard.signature_algorithm).toBe('HMAC-SHA256');
    expect(reportCard.signature_fingerprint).toBeDefined();
    expect(reportCard.signature_fingerprint.length).toBe(16);
    expect(reportCard.is_authentic).toBe(true);
  });

  test('TC-CRYPTO-02: Portal público /verificar-boleta/[code] valida exitosamente el documento sellado', async ({ page }) => {
    const adminAuth = await loginAsAdmin(page);

    // Obtener la boleta emitida
    const getRes = await page.request.get('http://localhost:3031/report-cards', {
      headers: { Authorization: `Bearer ${adminAuth.token}` },
      params: { student_id: TEST_STUDENT_ID }
    });
    const body = await getRes.json();
    const cards = body.data || body;
    const card = cards.find((c: any) => c.teacher_observations === TEST_OBSERVATIONS);

    expect(card).toBeDefined();
    const verificationCode = card.verification_code;

    // Navegar al portal público de verificación (sin autenticación requerida)
    await page.goto(`/verificar-boleta/${verificationCode}`);
    await page.waitForLoadState('networkidle');

    // Verificar banner de documento verificado
    await expect(page.locator('h2', { hasText: 'Documento Auténtico y Verificado' })).toBeVisible();
    await expect(page.locator('text=HMAC-SHA256').first()).toBeVisible();
    await expect(page.locator('text=SL-BOL-2026').first()).toBeVisible();
    await expect(page.locator('text=19.25 pts')).toBeVisible();
  });

  test('TC-CRYPTO-03: Pasarela de Solvencia en Verificador Público: Boleta insolvente muestra advertencia', async ({ page }) => {
    const adminAuth = await loginAsAdmin(page);

    // Emitir boleta insolvente
    const createRes = await page.request.post('http://localhost:3031/report-cards', {
      headers: { Authorization: `Bearer ${adminAuth.token}` },
      data: {
        student_id: TEST_STUDENT_ID,
        academic_year: '2026-2027',
        period: '2do Lapso',
        final_average: 17.50,
        final_letter: 'A',
        is_solvent: false,
        teacher_observations: 'Insolvente E2E 2026'
      }
    });

    const insolventCard = await createRes.json();
    const code = insolventCard.verification_code;

    // Consultar verificador público
    await page.goto(`/verificar-boleta/${code}`);
    await page.waitForLoadState('networkidle');

    // Debe mostrar banner de advertencia por insolvencia
    await expect(page.locator('h2', { hasText: 'Documento Restringido por Insolvencia' })).toBeVisible();
  });

});
