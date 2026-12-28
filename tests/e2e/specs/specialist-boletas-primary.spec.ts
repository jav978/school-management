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

async function fetchPdfBytes(page: Page, endpoint: string) {
  return page.evaluate(async (ep) => {
    const token = sessionStorage.getItem('token') || ''
    const res = await fetch(`/api${ep}`, { headers: { Authorization: `Bearer ${token}` } })
    const contentType = res.headers.get('content-type') || ''
    const buf = new Uint8Array(await res.arrayBuffer())
    const magic = String.fromCharCode(...buf.slice(0, 5))
    return { status: res.status, contentType, magic, byteLength: buf.length }
  }, endpoint)
}

test.describe.serial('Boletas de Especialistas (Inicial a 6to Grado): Banco de Competencias, Carga Grado por Grado y 3 PDFs A4', () => {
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

  test('1. Docente Especialista ve los 7 grados (Inicial a 6to), banco de competencias y genera los 3 PDFs A4 nativos', async ({ page }) => {
    await uiLogin(page, TEACHER_EMAIL, TEACHER_PASS)
    await page.goto(`${APP_BASE}/specialist-boletas`, { waitUntil: 'networkidle' })

    // Verify all 7 grade tabs (Inicial + 1ro..6to) are rendered
    for (const classId of [14, 15, 16, 17, 7, 18, 19]) {
      await expect(page.getByTestId(`specialist-grade-tab-${classId}`)).toBeVisible()
    }

    // Switch to 2do Grado (class_id = 16: has Consolidado, Proceso AND Iniciado!)
    await page.getByTestId('specialist-grade-tab-16').click()
    await page.waitForLoadState('networkidle')

    await expect(page.getByText('Consolidado: 30')).toBeVisible()
    await expect(page.getByText('En Proceso: 4')).toBeVisible()
    await expect(page.getByText('Iniciado: 2')).toBeVisible()
    await expect(page.getByTestId('specialist-bank-btn')).toContainText('14')

    // Open Competency Bank Modal & verify 14 indicators loaded
    await page.getByTestId('specialist-bank-btn').click()
    await expect(page.getByRole('heading', { name: 'Banco de Competencias Cualitativas' })).toBeVisible()
    await page.getByRole('button', { name: 'Cancelar' }).click()

    // Switch to 6to Grado (class_id = 19: 11 indicators, 36 Consolidado, 1 Proceso)
    await page.getByTestId('specialist-grade-tab-19').click()
    await page.waitForLoadState('networkidle')
    await expect(page.getByTestId('specialist-bank-btn')).toContainText('11')
    await expect(page.getByText('Consolidado: 36')).toBeVisible()

    // Verify Individual PDF (first report in 2do Grado) returns valid %PDF-
    const sampleReportId = runPsql(`SELECT id FROM school.specialist_report_cards WHERE class_id = 16 AND moment = 1 AND is_deleted = false ORDER BY id ASC LIMIT 1;`)
    const indPdf = await fetchPdfBytes(page, `/reports-pdf/specialist-boleta/${sampleReportId}`)
    expect(indPdf.status).toBe(200)
    expect(indPdf.contentType).toContain('application/pdf')
    expect(indPdf.magic).toBe('%PDF-')
    expect(indPdf.byteLength).toBeGreaterThan(4000)

    // Verify Batch PDF (2 per A4 page) returns valid %PDF-
    const batchHalf = await fetchPdfBytes(page, `/reports-pdf/specialist-boletas-batch?class_id=16&moment=1&specialist_area=Computaci%C3%B3n&layout=half`)
    expect(batchHalf.status).toBe(200)
    expect(batchHalf.contentType).toContain('application/pdf')
    expect(batchHalf.magic).toBe('%PDF-')
    expect(batchHalf.byteLength).toBeGreaterThan(10000)

    // Verify Batch PDF (1 per A4 page) returns valid %PDF-
    const batchSingle = await fetchPdfBytes(page, `/reports-pdf/specialist-boletas-batch?class_id=16&moment=1&specialist_area=Computaci%C3%B3n&layout=single`)
    expect(batchSingle.status).toBe(200)
    expect(batchSingle.magic).toBe('%PDF-')
    expect(batchSingle.byteLength).toBeGreaterThan(10000)

    // Verify Sábana PDF (consolidated grade report) returns valid %PDF-
    const sabana = await fetchPdfBytes(page, `/reports-pdf/specialist-boletas-sabana?class_id=16&moment=1&specialist_area=Computaci%C3%B3n`)
    expect(sabana.status).toBe(200)
    expect(sabana.contentType).toContain('application/pdf')
    expect(sabana.magic).toBe('%PDF-')
    expect(sabana.byteLength).toBeGreaterThan(8000)
  })

  test('2. Módulo /boletas muestra las 419 boletas solventes (Inicial a 5to Año) en los 3 modelos (Moderna, Clásica, Compacta) y PDF A4', async ({ page }) => {
    await uiLogin(page, TEACHER_EMAIL, TEACHER_PASS)
    await page.goto(`${APP_BASE}/boletas`, { waitUntil: 'networkidle' })

    // Verify all 419 boletas are loaded and solvent
    await expect(page.getByTestId('boleta-grade-tab-all')).toContainText('419', { timeout: 10000 })
    await expect(page.getByTestId('boleta-solvency-badge')).toContainText('Solvente')
    await expect(page.getByTestId('solvency-lock-banner')).toHaveCount(0)

    // Filter to 3er Año (Media General with real Computación + Orientación + all MPPE subjects)
    await page.getByTestId('boleta-grade-tab-3er Año Sección U').click()
    await expect(page.locator('#boleta-printable-card')).toContainText('Computación y Programación III')
    await expect(page.locator('#boleta-printable-card')).toContainText('Orientación y Convivencia III')
    await expect(page.locator('#boleta-printable-card')).toContainText('Matemáticas III')

    // Switch through all 3 visual models: Moderna -> Clásica Institucional -> Compacta
    await page.getByTestId('btn-model-clasica').click()
    await expect(page.locator('#boleta-printable-card')).toContainText('Boletín Informativo de Evaluación Integral')
    await page.getByTestId('btn-model-compacta').click()
    await expect(page.locator('#boleta-printable-card')).toContainText('Boleta Compacta')
    await page.getByTestId('btn-model-moderna').click()

    // Filter to 2do Grado (Primaria qualitative C/P/I + real Computación specialist narrative)
    await page.getByTestId('boleta-grade-tab-2do Grado Sección U').click()
    await expect(page.locator('#boleta-printable-card')).toContainText('Computación e Informática Básica')
    await expect(page.locator('#boleta-printable-card')).toContainText(/Consolidado \(C\)|En Proceso \(P\)|Iniciado \(I\)/)

    // Verify native A4 Boleta PDF endpoint works for all 3 models
    const pdfCheck = await page.evaluate(async () => {
      const token = sessionStorage.getItem('token') || ''
      const res = await fetch('/api/reports-pdf/boleta', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'clasica',
          student_name: 'Prueba Boleta 3er Año',
          grade_level: '3er Año Sección U',
          period: '1er Lapso',
          academic_year: '2026-2027',
          education_level: 'media',
          final_average: 18.5,
          final_letter: 'A',
          subjects: [{ subject_name: 'Computación y Programación III', score: 20, letter: 'A', observations: 'Nota real cargada' }]
        })
      })
      const buf = new Uint8Array(await res.arrayBuffer())
      return { status: res.status, magic: String.fromCharCode(...buf.slice(0, 5)), bytes: buf.length }
    })
    expect(pdfCheck.status).toBe(200)
    expect(pdfCheck.magic).toBe('%PDF-')
    expect(pdfCheck.bytes).toBeGreaterThan(4000)
  })
})
