import { test, expect, type Page } from '@playwright/test'
import { execFileSync } from 'child_process'

const APP_BASE = 'http://localhost:3001'
const ADMIN_EMAIL = 'admin@santaluisa.edu.ve'
const ADMIN_PASS = 'admin123'
const COORD_EMAIL = 'coordinacion@santaluisa.edu.ve'
const COORD_PASS = 'SantaLuisa2026*'
const TEACHER_EMAIL = 'jvasquez978@gmail.com'
const TEACHER_PASS = 'SantaLuisa2026!'

function runPsql(sql: string): string {
  return execFileSync(
    'docker',
    ['exec', '-i', 'postgres_db', 'psql', '-U', 'postgres', '-d', 'school_management_db', '-t', '-A'],
    { input: sql, encoding: 'utf8' }
  ).trim()
}

async function uiLogin(page: Page, email: string, password: string) {
  try {
    await page.evaluate(async () => {
      const tok = sessionStorage.getItem('token')
      if (tok) {
        await fetch('/api/authentication', { method: 'DELETE', headers: { Authorization: `Bearer ${tok}` } }).catch(() => {})
      }
      localStorage.clear()
      sessionStorage.clear()
    })
  } catch {}
  runPsql(`UPDATE school.user_sessions SET is_active = false, ended_at = NOW() WHERE is_active = true AND user_id = (SELECT id FROM school.users WHERE LOWER(email) = '${email.toLowerCase()}' LIMIT 1);`)
  await page.context().clearCookies()
  await page.goto(`${APP_BASE}/auth/login`, { waitUntil: 'networkidle' })

  await page.locator('input[type="email"], input[name="email"]').first().fill(email)
  await page.locator('input[type="password"], input[name="password"]').first().fill(password)

  await Promise.all([
    page.waitForURL((url) => !url.pathname.includes('/auth/login'), { timeout: 15000 }),
    page.locator('button[type="submit"]').first().click()
  ])
  await page.waitForLoadState('networkidle')
}

async function pageApi(page: Page, method: string, path: string, body?: any) {
  return page.evaluate(async ({ method, path, body }) => {
    const token = sessionStorage.getItem('token') || ''
    const res = await fetch(`/api${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {})
      },
      body: body !== undefined ? JSON.stringify(body) : undefined
    })
    let data: any = null
    try { data = await res.json() } catch {}
    return { status: res.status, data }
  }, { method, path, body })
}

test.describe.serial('Útiles Escolares RBAC, Videoexámenes Flag y Coherencia de 3 Temas', () => {
  let createdSupplyListId: number | null = null

  test.beforeAll(() => {
    // Ensure clean default state: video_exams_enabled = false and operational accounts can log in
    runPsql(`
      UPDATE school.institutions
      SET settings = COALESCE(settings, '{}'::jsonb) || '{"video_exams_enabled": false}'::jsonb
      WHERE id = 1;
      UPDATE school.users SET must_change_password = false, two_factor_required = false WHERE LOWER(email) IN ('${ADMIN_EMAIL}', '${COORD_EMAIL}', '${TEACHER_EMAIL}');
      UPDATE school.role_security_policies SET two_factor_required = false WHERE role IN ('admin', 'coordinator', 'teacher');
    `)
    execFileSync('docker', ['exec', 'redis_cache', 'redis-cli', 'FLUSHDB'])
  })

  test.afterAll(() => {
    if (createdSupplyListId) {
      runPsql(`DELETE FROM school.supply_items WHERE list_id = ${createdSupplyListId}; DELETE FROM school.supply_lists WHERE id = ${createdSupplyListId};`)
    }
    // Always leave video_exams_enabled = false as clean default
    runPsql(`
      UPDATE school.institutions
      SET settings = COALESCE(settings, '{}'::jsonb) || '{"video_exams_enabled": false}'::jsonb
      WHERE id = 1;
      UPDATE school.role_security_policies SET two_factor_required = true WHERE role IN ('admin', 'coordinator', 'teacher');
    `)
    execFileSync('docker', ['exec', 'redis_cache', 'redis-cli', 'FLUSHDB'])
  })

  test('1. Docente Guía en /supplies: sin botones de edición/clonación/creación, sin fondo morado y POST bloqueado (403)', async ({ page }) => {
    await uiLogin(page, TEACHER_EMAIL, TEACHER_PASS)

    // Videoexámenes must be hidden in Sidebar & Dashboard for Teacher
    await expect(page.locator('aside a[href="/video-exams"]')).toHaveCount(0)
    await expect(page.locator('main a[href="/video-exams"]')).toHaveCount(0)

    await page.goto(`${APP_BASE}/supplies`, { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { name: /Listas Oficiales de Útiles Escolares/i })).toBeVisible()

    // Teacher MUST see Print and PDF buttons
    await expect(page.getByTestId('supplies-print-btn')).toBeVisible()
    await expect(page.getByTestId('supplies-pdf-btn')).toBeVisible()

    // Teacher MUST NOT see Coordinator-only management buttons
    await expect(page.getByTestId('supplies-create-btn')).toHaveCount(0)
    await expect(page.getByTestId('supplies-edit-btn')).toHaveCount(0)
    await expect(page.getByTestId('supplies-clone-btn')).toHaveCount(0)
    await expect(page.getByTestId('supplies-toggle-suggestions-btn')).toHaveCount(0)

    // Verify ZERO legacy purple background on /supplies wrapper & active card
    const bgColors = await page.evaluate(() => {
      const rootDiv = document.querySelector('main > div') as HTMLElement | null
      const card = document.getElementById('printable-supply-list') as HTMLElement | null
      return {
        rootBg: rootDiv ? getComputedStyle(rootDiv).backgroundColor : '',
        cardBg: card ? getComputedStyle(card).backgroundColor : ''
      }
    })
    const forbiddenPurples = ['rgb(12, 7, 30)', 'rgb(20, 14, 43)', 'rgb(20, 12, 43)', 'rgb(21, 13, 48)']
    expect(forbiddenPurples).not.toContain(bgColors.rootBg)
    expect(forbiddenPurples).not.toContain(bgColors.cardBg)

    // Backend RBAC: Teacher attempting POST /supply-lists receives 403
    const createRes = await pageApi(page, 'POST', '/supply-lists', {
      grade_level: 'e2e_forbidden',
      grade_name: 'Prueba Docente',
      education_level: 'media_general',
      academic_year_name: '2026-2027',
      title: 'Intento no autorizado',
      items: []
    })
    expect(createRes.status).toBe(403)
  })

  test('2. Coordinador en /supplies: sí puede crear, editar y clonar listas (UI + API 201)', async ({ page }) => {
    await uiLogin(page, COORD_EMAIL, COORD_PASS)
    await page.goto(`${APP_BASE}/supplies`, { waitUntil: 'networkidle' })

    await expect(page.getByTestId('supplies-create-btn')).toBeVisible()
    await expect(page.getByTestId('supplies-print-btn')).toBeVisible()
    await expect(page.getByTestId('supplies-pdf-btn')).toBeVisible()

    // Coordinator CAN create a supply list via API (cleaned up in afterAll)
    const createRes = await pageApi(page, 'POST', '/supply-lists', {
      grade_level: 'e2e_coord_test',
      grade_name: 'Prueba Coordinación E2E',
      education_level: 'media_general',
      academic_year_name: '2026-2027',
      title: 'LISTA PRUEBA COORDINACION E2E',
      allow_suggestions: true,
      items: [{ category: 'notebook', quantity: '1', item_name: 'Cuaderno E2E', specification: 'Una línea' }]
    })
    expect([200, 201]).toContain(createRes.status)
    createdSupplyListId = Number(createRes.data?.id || 0) || null
    expect(createdSupplyListId).toBeTruthy()
  })

  test('3. Videoexámenes deshabilitado por defecto (403 + redirect) y controlable por Admin en /settings', async ({ page }) => {
    await uiLogin(page, ADMIN_EMAIL, ADMIN_PASS)

    // Default OFF: not in sidebar, direct route redirects to /dashboard, API returns 403
    await expect(page.locator('aside a[href="/video-exams"]')).toHaveCount(0)
    const disabledApi = await pageApi(page, 'GET', '/video-exams')
    expect(disabledApi.status).toBe(403)

    await page.goto(`${APP_BASE}/video-exams`, { waitUntil: 'networkidle' })
    expect(page.url()).toContain('/dashboard')

    // Admin enables Videoexámenes in /settings
    await page.goto(`${APP_BASE}/settings`, { waitUntil: 'networkidle' })
    const switchBtn = page.getByTestId('toggle-video-exams-switch')
    await expect(switchBtn).toBeVisible()
    await expect(switchBtn).toHaveAttribute('aria-checked', 'false')
    await switchBtn.click()
    await expect(switchBtn).toHaveAttribute('aria-checked', 'true')

    await Promise.all([
      page.waitForResponse(r => r.url().includes('/institutions/1') && r.request().method() === 'PATCH' && r.status() === 200),
      page.getByTestId('settings-save-button').click()
    ])

    // Sidebar now shows Videoexámenes & API returns 200
    await expect(page.locator('aside a[href="/video-exams"]')).toBeVisible()
    const enabledApi = await pageApi(page, 'GET', '/video-exams')
    expect(enabledApi.status).toBe(200)

    // Admin disables Videoexámenes again (restores default OFF)
    await switchBtn.click()
    await expect(switchBtn).toHaveAttribute('aria-checked', 'false')
    await Promise.all([
      page.waitForResponse(r => r.url().includes('/institutions/1') && r.request().method() === 'PATCH' && r.status() === 200),
      page.getByTestId('settings-save-button').click()
    ])

    await expect(page.locator('aside a[href="/video-exams"]')).toHaveCount(0)
    const reDisabledApi = await pageApi(page, 'GET', '/video-exams')
    expect(reDisabledApi.status).toBe(403)
  })

  test('4. Coherencia total de los 3 temas (Dark y Light) en /instruments y sin "null" en buscadores', async ({ page }) => {
    await uiLogin(page, TEACHER_EMAIL, TEACHER_PASS)
    await page.goto(`${APP_BASE}/instruments`, { waitUntil: 'networkidle' })

    // Verify search inputs NEVER contain "null" as value or placeholder
    const headerInput = page.getByTestId('header-omnisearch-input')
    const instrumentsInput = page.getByTestId('instruments-search-input')
    await expect(headerInput).toHaveValue('')
    await expect(instrumentsInput).toHaveValue('')
    const headerPh = await headerInput.getAttribute('placeholder')
    const instPh = await instrumentsInput.getAttribute('placeholder')
    expect(headerPh).toBeTruthy()
    expect(headerPh?.toLowerCase()).not.toContain('null')
    expect(instPh).toBeTruthy()
    expect(instPh?.toLowerCase()).not.toContain('null')

    // Wait for first instrument PDF button to be visible
    const pdfBtn = page.getByTestId('instrument-pdf-sheet-btn').first()
    await expect(pdfBtn).toBeVisible()

    const expectedThemes: Array<{ preset: 'ember' | 'academic' | 'obsidian'; mode: 'dark' | 'light'; expectedRgb: string }> = [
      { preset: 'ember', mode: 'dark', expectedRgb: 'rgb(255, 69, 0)' },
      { preset: 'ember', mode: 'light', expectedRgb: 'rgb(255, 69, 0)' },
      { preset: 'academic', mode: 'dark', expectedRgb: 'rgb(59, 130, 246)' },
      { preset: 'academic', mode: 'light', expectedRgb: 'rgb(30, 58, 138)' },
      { preset: 'obsidian', mode: 'dark', expectedRgb: 'rgb(16, 185, 129)' },
      { preset: 'obsidian', mode: 'light', expectedRgb: 'rgb(4, 120, 87)' }
    ]

    for (const t of expectedThemes) {
      await page.getByTestId('theme-switcher-trigger').click()
      await page.getByTestId(`theme-mode-${t.mode}`).click()
      await page.getByTestId(`theme-preset-${t.preset}`).click()
      // Close popover
      await page.getByTestId('theme-switcher-trigger').click()

      await expect.poll(async () => {
        return pdfBtn.evaluate((el) => getComputedStyle(el).backgroundColor)
      }, { timeout: 5000 }).toBe(t.expectedRgb)

      // In Ember & Obsidian dark modes, input background must NOT be navy slate #0F172A (rgb(15, 23, 42))
      if (t.mode === 'dark' && (t.preset === 'ember' || t.preset === 'obsidian')) {
        const inputBg = await instrumentsInput.evaluate((el) => getComputedStyle(el).backgroundColor)
        expect(inputBg).not.toBe('rgb(15, 23, 42)')
      }
    }
  })
})
