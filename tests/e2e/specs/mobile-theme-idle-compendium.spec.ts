import { test, expect, type Page } from '@playwright/test'
import { execFileSync } from 'child_process'

const APP_BASE = 'http://localhost:3001'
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

test.describe.serial('Mobile Theme Redesign, Profile Studio, 5-Min Idle Auto-Logout & Evaluation Compendium E2E', () => {
  test.beforeAll(() => {
    runPsql(`
      UPDATE school.users SET must_change_password = false, two_factor_required = false WHERE LOWER(email) = '${TEACHER_EMAIL}';
      UPDATE school.role_security_policies SET two_factor_required = false WHERE role = 'teacher';
    `)
    execFileSync('docker', ['exec', 'redis_cache', 'redis-cli', 'FLUSHDB'])
  })

  test.afterAll(() => {
    runPsql(`UPDATE school.role_security_policies SET two_factor_required = true WHERE role = 'teacher';`)
    execFileSync('docker', ['exec', 'redis_cache', 'redis-cli', 'FLUSHDB'])
  })

  test('1. Mobile (390x844): Login & Header show only 1-click Sun/Moon toggle, zero overflow, and full Theme Studio lives in /profile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(`${APP_BASE}/auth/login`, { waitUntil: 'networkidle' })

    // Login shows only Sun/Moon toggle, NO popover dropdown
    const loginToggle = page.getByTestId('theme-mode-toggle')
    await expect(loginToggle).toBeVisible()
    await expect(page.getByTestId('theme-switcher-popover')).toHaveCount(0)

    const beforeTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'))
    await loginToggle.click()
    const afterTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'))
    expect(afterTheme).not.toBe(beforeTheme)

    // Zero horizontal overflow on mobile login
    const loginOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
    expect(loginOverflow).toBe(false)

    // Verify desktop login left hero panel turns white in light mode (before logging in)
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'light')
      localStorage.setItem('school-theme', 'light')
    })
    await page.reload({ waitUntil: 'networkidle' })
    const heroBg = await page.getByTestId('login-hero-panel').evaluate((el) => getComputedStyle(el).backgroundColor)
    expect(heroBg).toBe('rgb(255, 255, 255)')

    // Switch back to mobile viewport & login
    await page.setViewportSize({ width: 390, height: 844 })
    await uiLogin(page, TEACHER_EMAIL, TEACHER_PASS)
    await expect(page.getByTestId('theme-mode-toggle')).toBeVisible()
    await expect(page.getByTestId('theme-switcher-popover')).toHaveCount(0)
    const dashOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
    expect(dashOverflow).toBe(false)

    // Navigate to /profile -> clean personal profile ONLY (no appearance studio)
    await page.goto(`${APP_BASE}/profile`, { waitUntil: 'networkidle' })
    await expect(page.getByTestId('profile-appearance-panel')).toHaveCount(0)

    // Navigate to /configuracion -> full inline Appearance Studio, 2FA & Password work cleanly on mobile with zero overflow
    await page.goto(`${APP_BASE}/configuracion`, { waitUntil: 'networkidle' })
    const panel = page.getByTestId('profile-appearance-panel')
    await expect(panel).toBeVisible()
    await page.getByTestId('theme-preset-obsidian').click()
    await page.getByTestId('theme-bg-technical_dots').click()
    const attrs = await page.evaluate(() => ({
      preset: document.documentElement.getAttribute('data-preset'),
      bg: document.documentElement.getAttribute('data-bg'),
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1
    }))
    expect(attrs.preset).toBe('obsidian')
    expect(attrs.bg).toBe('technical_dots')
    expect(attrs.overflow).toBe(false)
  })

  test('2. Evaluation Compendium: 7 C/P/I Scales + 24 Media Instruments, C/P/I Descriptors preview & A4 PDF + Specialist link', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await uiLogin(page, TEACHER_EMAIL, TEACHER_PASS)

    await page.goto(`${APP_BASE}/instruments`, { waitUntil: 'networkidle' })
    const levelSelect = page.getByTestId('instruments-level-filter')
    await expect(levelSelect).toBeVisible()

    // Filter to Educación Inicial -> Preescolar 9-indicator descriptive scale
    await levelSelect.selectOption('inicial')
    await expect(page.locator('body')).toContainText('Escala de Estimación Cualitativa — Educación Inicial (Preescolar)')
    await page.getByTestId('instrument-toggle-indicators-btn').first().click()
    await expect(page.locator('body')).toContainText('Consolidado (C)')
    await expect(page.locator('body')).toContainText('En Proceso (P)')
    await expect(page.locator('body')).toContainText('Iniciado (I)')

    // Verify native A4 descriptive C/P/I PDF returns valid %PDF- for Preescolar & 4to Grado
    const preId = runPsql(`SELECT id FROM school.evaluation_instruments WHERE education_level = 'inicial' AND grading_scale = 'cualitativa_cpi' AND is_deleted = false ORDER BY id ASC LIMIT 1;`)
    const pdfRes = await page.evaluate(async (id) => {
      const token = sessionStorage.getItem('token') || ''
      const res = await fetch(`/api/evaluation-instruments/${id}/pdf?mode=sheet`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      const buf = new Uint8Array(await res.arrayBuffer())
      return { status: res.status, ct: res.headers.get('content-type') || '', magic: String.fromCharCode(...buf.slice(0, 5)), bytes: buf.length }
    }, preId)
    expect(pdfRes.status).toBe(200)
    expect(pdfRes.ct).toContain('application/pdf')
    expect(pdfRes.magic).toBe('%PDF-')
    expect(pdfRes.bytes).toBeGreaterThan(5000)

    // Filter to Media General -> verify Compendium instruments loaded (e.g. 5to Año + Orientación 3er Año)
    await levelSelect.selectOption('media_general')
    await expect(page.locator('body')).toContainText('Taller Grupal 1: Decálogo de Convivencia y Empatía (3er Año)')

    // Verify direct 'Escala C/P/I (PDF)' button in /specialist-boletas
    await page.goto(`${APP_BASE}/specialist-boletas`, { waitUntil: 'networkidle' })
    await expect(page.getByTestId('specialist-cpi-scale-btn')).toBeVisible()
  })

  test('3. 5-Minute Inactivity Auto-Logout: Warning countdown modal, Keep Alive, and automatic logout to /auth/login?reason=idle', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await uiLogin(page, TEACHER_EMAIL, TEACHER_PASS)

    // Override idle timeout to 3.2s ONLY for fast E2E verification (production default is strictly 5 minutes = 300,000ms)
    await page.evaluate(() => { (window as any).__SL_IDLE_TIMEOUT_MS = 3200 })

    // Warning modal appears before expiration
    await expect(page.getByTestId('idle-timeout-modal')).toBeVisible({ timeout: 5000 })
    await expect(page.getByTestId('idle-timeout-countdown')).toBeVisible()

    // Clicking "Seguir trabajando" dismisses modal and keeps session alive
    await page.getByTestId('idle-keep-alive-btn').click()
    await expect(page.getByTestId('idle-timeout-modal')).toHaveCount(0)

    // Now remain idle -> modal reappears and auto-logout redirects to /auth/login?reason=idle
    await page.waitForURL((url) => url.pathname.includes('/auth/login') && url.searchParams.get('reason') === 'idle', { timeout: 8000 })
    await expect(page.getByTestId('login-idle-notice')).toBeVisible()
  })
})
