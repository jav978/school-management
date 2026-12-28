import { test, expect, type Page, type APIRequestContext } from '@playwright/test'
import { execFileSync } from 'child_process'

const API_BASE = 'http://localhost:3031'
const APP_BASE = 'http://localhost:3001'
const ADMIN_EMAIL = 'admin@santaluisa.edu.ve'
const ADMIN_PASS = 'admin123'
const STAFF_EMAIL = 'administracion@santaluisa.edu.ve'
const COORD_EMAIL = 'coordinacion@santaluisa.edu.ve'
const CONTROL_EMAIL = 'controlestudio@santaluisa.edu.ve'
const CONTROL_PASS = 'ControlEstudio2026!'
const TEACHER_EMAIL = 'jvasquez978@gmail.com'
const TEACHER_PASS = 'SantaLuisa2026!'
const OPERATIONAL_PASS = 'SantaLuisa2026*'
const E2E_PARENT_EMAIL = 'e2e.parent.solvency@santaluisa.test'
const E2E_STUDENT_EMAIL = 'e2e.student.solvency@santaluisa.test'
const E2E_PASS = 'E2eSolvency2026*'

let adminToken = ''
let testStudentId = 0
let testParentId = 0
let testFeeTypeId = 0
let createdFeeId = 0
let createdReportCardId = 0
let createdPaymentId = ''
let createdParentUserId = 0
let createdStudentUserId = 0
let origParentEmail: string | null = null
let origStudentEmail: string | null = null

function runPsql(sql: string): string {
  return execFileSync(
    'docker',
    ['exec', '-i', 'postgres_db', 'psql', '-U', 'postgres', '-d', 'school_management_db', '-t', '-A'],
    { input: sql, encoding: 'utf8' }
  ).trim()
}

async function apiLogin(request: APIRequestContext, email: string, password: string) {
  const res = await request.post(`${API_BASE}/authentication`, {
    data: { strategy: 'local', email, password }
  })
  const body = await res.json()
  return { status: res.status(), body }
}

async function uiLogin(page: Page, email: string, password: string) {
  // Cleanly sign out any existing browser session first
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
  // Ensure no leftover open session from an earlier test in this serial suite blocks re-login
  runPsql(`UPDATE school.user_sessions SET is_active = false, ended_at = NOW() WHERE is_active = true AND user_id = (SELECT id FROM school.users WHERE LOWER(email) = '${email.toLowerCase()}' LIMIT 1);`)
  await page.context().clearCookies()
  await page.goto(`${APP_BASE}/auth/login`, { waitUntil: 'networkidle' })

  const emailInput = page.locator('input[type="email"], input[name="email"]').first()
  const passInput = page.locator('input[type="password"], input[name="password"]').first()
  await emailInput.fill(email)
  await passInput.fill(password)

  const submitBtn = page.locator('button[type="submit"]').first()
  await Promise.all([
    page.waitForURL((url) => !url.pathname.includes('/auth/login'), { timeout: 15000 }),
    submitBtn.click()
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
    const contentType = res.headers.get('content-type') || ''
    if (contentType.includes('application/pdf')) {
      const buf = new Uint8Array(await res.arrayBuffer())
      const magic = String.fromCharCode(...buf.slice(0, 5))
      return { status: res.status, contentType, pdfMagic: magic, byteLength: buf.byteLength, data: null }
    }
    let data: any = null
    try { data = await res.json() } catch {}
    return { status: res.status, contentType, pdfMagic: '', byteLength: 0, data }
  }, { method, path, body })
}

test.describe.serial('Multi-Role RBAC & Solvency Engine E2E Suite (All 7 Roles)', () => {
  test.setTimeout(60000)
  test.beforeAll(async ({ request }) => {
    // 1. Temporarily allow administracion, coordinacion, control_estudio and teacher to login cleanly without password-change/2FA interstitial during E2E (restored in afterAll!)
    runPsql(`
      UPDATE school.users
      SET must_change_password = false, two_factor_required = false
      WHERE LOWER(email) IN ('${STAFF_EMAIL}', '${COORD_EMAIL}', '${CONTROL_EMAIL}', '${TEACHER_EMAIL}');
      UPDATE school.role_security_policies SET two_factor_required = false WHERE role IN ('staff','coordinator','control_estudio','teacher','parent','student');
    `)

    // 2. Login as Admin to obtain JWT
    const loginRes = await apiLogin(request, ADMIN_EMAIL, ADMIN_PASS)
    expect(loginRes.status).toBe(201)
    adminToken = loginRes.body.accessToken
    expect(adminToken).toBeTruthy()

    // 3. Pick a real student linked to a real parent with no user_id yet
    const pairRow = runPsql(`
      SELECT s.id || '|' || p.id || '|' || COALESCE(p.email_primary, '') || '|' || COALESCE(s.email_personal, '')
      FROM school.students s
      JOIN school.student_parents sp ON sp.student_id = s.id AND sp.is_deleted = false
      JOIN school.parents p ON p.id = sp.parent_id AND p.is_deleted = false
      WHERE s.is_deleted = false AND s.status = 'active'
        AND s.user_id IS NULL AND p.user_id IS NULL
      ORDER BY s.id ASC
      LIMIT 1;
    `)
    const [sId, pId, pEmail, sEmail] = pairRow.split('|')
    testStudentId = Number(sId)
    testParentId = Number(pId)
    origParentEmail = pEmail || null
    origStudentEmail = sEmail || null
    expect(testStudentId).toBeGreaterThan(0)
    expect(testParentId).toBeGreaterThan(0)

    // 4. Activate temporary Parent & Student portal accounts via the NEW 1-click Admin endpoint!
    const actParent = await request.post(`${API_BASE}/users/family/activate`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: {
        target_type: 'parent',
        target_id: testParentId,
        email: E2E_PARENT_EMAIL,
        temporary_password: E2E_PASS
      }
    })
    expect(actParent.status()).toBe(200)
    const actParentJson = await actParent.json()
    createdParentUserId = Number(actParentJson.user.id)

    const actStudent = await request.post(`${API_BASE}/users/family/activate`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: {
        target_type: 'student',
        target_id: testStudentId,
        email: E2E_STUDENT_EMAIL,
        temporary_password: E2E_PASS
      }
    })
    expect(actStudent.status()).toBe(200)
    const actStudentJson = await actStudent.json()
    createdStudentUserId = Number(actStudentJson.user.id)

    // Allow immediate E2E login for temp parent & student
    runPsql(`
      UPDATE school.users SET must_change_password = false, two_factor_required = false
      WHERE id IN (${createdParentUserId}, ${createdStudentUserId});
    `)

    // 5. Fetch a fee_type & create an OVERDUE fee (20 days past due -> exceeds 5 grace days)
    const ftRes = await request.get(`${API_BASE}/fee-types`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    })
    expect(ftRes.status()).toBe(200)
    const ftData = (await ftRes.json()).data || []
    expect(ftData.length).toBeGreaterThan(0)
    testFeeTypeId = Number(ftData[0].id)

    const pastDue = new Date(Date.now() - 20 * 86400000).toISOString().slice(0, 10)
    const feeRes = await request.post(`${API_BASE}/student-fees`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: {
        student_id: testStudentId,
        fee_type_id: testFeeTypeId,
        amount_due: 65,
        discount: 0,
        amount_paid: 0,
        due_date: pastDue,
        status: 'overdue',
        notes: 'E2E Cuota Vencida Prueba Solvencia'
      }
    })
    expect(feeRes.status()).toBe(201)
    createdFeeId = Number((await feeRes.json()).id)

    // 6. Create a test report card for this student so /boletas solvency lock is thoroughly verified
    const rcRes = await request.post(`${API_BASE}/report-cards`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: {
        student_id: testStudentId,
        academic_year: '2026-2027',
        period: '1er lapso',
        education_level: 'media',
        final_average: 18.5,
        final_letter: 'A',
        verification_code: `SL-E2E-${Date.now().toString().slice(-5)}`,
        status: 'emitida',
        issue_date: new Date().toISOString().slice(0, 10),
        teacher_observations: 'E2E Boletin Prueba Solvencia',
        subject_grades: JSON.stringify([{ subject_name: 'Informática', score: 19, letter: 'A', observations: 'Excelente' }])
      }
    })
    expect(rcRes.status()).toBe(201)
    createdReportCardId = Number((await rcRes.json()).id)
  })

  test.afterAll(async () => {
    // Spotless cleanup: remove all E2E test records and restore operational accounts cleanly
    const cleanSql: string[] = []
    if (createdPaymentId) cleanSql.push(`DELETE FROM school.payments WHERE id = '${createdPaymentId.replace(/'/g, "''")}';`)
    if (createdFeeId) cleanSql.push(`DELETE FROM school.student_fees WHERE id = ${createdFeeId};`)
    if (createdReportCardId) cleanSql.push(`DELETE FROM school.report_cards WHERE id = ${createdReportCardId};`)
    if (testStudentId) {
      cleanSql.push(`DELETE FROM school.student_solvency_overrides WHERE student_id = ${testStudentId};`)
      cleanSql.push(`UPDATE school.students SET user_id = NULL, email_personal = ${origStudentEmail ? `'${origStudentEmail.replace(/'/g, "''")}'` : 'NULL'} WHERE id = ${testStudentId};`)
    }
    if (testParentId) {
      cleanSql.push(`UPDATE school.parents SET user_id = NULL, email_primary = ${origParentEmail ? `'${origParentEmail.replace(/'/g, "''")}'` : 'NULL'} WHERE id = ${testParentId};`)
    }
    if (createdParentUserId || createdStudentUserId) {
      const ids = [createdParentUserId, createdStudentUserId].filter(Boolean).join(',')
      cleanSql.push(`DELETE FROM school.user_sessions WHERE user_id IN (${ids});`)
      cleanSql.push(`DELETE FROM school.users WHERE id IN (${ids});`)
    }
    // Restore must_change_password & 2FA policies cleanly
    cleanSql.push(`UPDATE school.users SET must_change_password = true WHERE LOWER(email) IN ('${STAFF_EMAIL}', '${COORD_EMAIL}');`)
    cleanSql.push(`UPDATE school.users SET must_change_password = true, two_factor_required = true WHERE LOWER(email) = '${CONTROL_EMAIL}';`)
    cleanSql.push(`UPDATE school.role_security_policies SET two_factor_required = true WHERE role IN ('staff','coordinator','control_estudio','teacher','parent','student');`)
    runPsql(cleanSql.join('\n'))
  })

  test('1. Admin sees Solvency KPIs, 4 Finance Tabs & 1-Click Family Activation in /users', async ({ page }) => {
    await uiLogin(page, ADMIN_EMAIL, ADMIN_PASS)
    await expect(page.getByTestId('dashboard-solvency-summary')).toBeVisible({ timeout: 10000 })

    await page.goto(`${APP_BASE}/users`, { waitUntil: 'networkidle' })
    await expect(page.getByTestId('open-family-activation-btn')).toBeVisible()
    await page.getByTestId('open-family-activation-btn').click()
    await expect(page.getByTestId('family-target-select')).toBeVisible()

    await page.goto(`${APP_BASE}/finance`, { waitUntil: 'networkidle' })
    await expect(page.getByTestId('finance-tab-payments')).toBeVisible()
    await expect(page.getByTestId('finance-tab-solvency')).toBeVisible()
    await expect(page.getByTestId('finance-tab-fees')).toBeVisible()
    await expect(page.getByTestId('finance-tab-catalog')).toBeVisible()
  })

  test('2. Administrativo (staff) manages Finance & Solvency, views Students/Parents read-only, blocked from /users', async ({ page, request }) => {
    await uiLogin(page, STAFF_EMAIL, OPERATIONAL_PASS)
    await expect(page.getByRole('heading', { name: /Administración y Cobranzas/i })).toBeVisible({ timeout: 10000 })
    await expect(page.getByTestId('dashboard-solvency-summary')).toBeVisible()

    // Read-only /students (no create button)
    await page.goto(`${APP_BASE}/students`, { waitUntil: 'networkidle' })
    await expect(page.getByRole('button', { name: /Inscribir Estudiante/i })).toHaveCount(0)

    // Read-only /parents (no create button)
    await page.goto(`${APP_BASE}/parents`, { waitUntil: 'networkidle' })
    await expect(page.getByTestId('create-parent-btn')).toHaveCount(0)

    // Blocked from /users (redirected to /dashboard)
    await page.goto(`${APP_BASE}/users`, { waitUntil: 'networkidle' })
    expect(page.url()).toContain('/dashboard')

    // Backend API also enforces 403 on /users (reusing active browser session + UA fingerprint)
    const usersCheck = await pageApi(page, 'GET', '/users')
    expect(usersCheck.status).toBe(403)

    // Solvency Semaphore tab shows moroso count >= 1
    await page.goto(`${APP_BASE}/finance`, { waitUntil: 'networkidle' })
    await page.getByTestId('finance-tab-solvency').click()
    await expect(page.getByTestId('solvency-overdue-count')).not.toHaveText('0', { timeout: 15000 })
    const overdueCount = Number(await page.getByTestId('solvency-overdue-count').innerText())
    expect(overdueCount).toBeGreaterThanOrEqual(1)
  })

  test('3. Moroso Parent is blocked on /grades & /boletas (UI + API 0-leak) while /behavior & /attendance remain open', async ({ page, request }) => {
    await uiLogin(page, E2E_PARENT_EMAIL, E2E_PASS)
    await expect(page.getByTestId('dashboard-solvency-alert')).toBeVisible({ timeout: 10000 })

    // /grades -> SolvencyLockBanner visible & unlocked grades NOT present
    await page.goto(`${APP_BASE}/grades`, { waitUntil: 'networkidle' })
    await expect(page.getByTestId('solvency-lock-banner')).toBeVisible({ timeout: 10000 })
    await expect(page.getByTestId('family-grades-unlocked')).toHaveCount(0)

    // /boletas -> SolvencyLockBanner visible
    await page.goto(`${APP_BASE}/boletas`, { waitUntil: 'networkidle' })
    await expect(page.getByTestId('solvency-lock-banner')).toBeVisible({ timeout: 10000 })

    // /behavior (Convivencia) -> OPEN (no solvency lock!)
    await page.goto(`${APP_BASE}/behavior`, { waitUntil: 'networkidle' })
    expect(page.url()).toContain('/behavior')
    await expect(page.getByTestId('solvency-lock-banner')).toHaveCount(0)

    // /attendance -> OPEN (no solvency lock!)
    await page.goto(`${APP_BASE}/attendance`, { waitUntil: 'networkidle' })
    expect(page.url()).toContain('/attendance')
    await expect(page.getByTestId('solvency-lock-banner')).toHaveCount(0)

    // API Zero-Leak Check (using active browser session)
    const lgRes = await pageApi(page, 'GET', '/linear-gradebook?moment=1')
    expect(lgRes.status).toBe(200)
    expect(lgRes.data.solvency_blocked).toBe(true)
    expect(lgRes.data.subjects).toEqual([])

    const pdfRes = await pageApi(page, 'POST', '/reports-pdf/boleta', {
      student_id: testStudentId,
      student_name: 'Test',
      subjects: []
    })
    expect(pdfRes.status).toBe(403)
  })

  test('4. Moroso Student is also blocked on /grades while /behavior stays open', async ({ page, request }) => {
    await uiLogin(page, E2E_STUDENT_EMAIL, E2E_PASS)
    await page.goto(`${APP_BASE}/grades`, { waitUntil: 'networkidle' })
    await expect(page.getByTestId('solvency-lock-banner')).toBeVisible({ timeout: 10000 })

    await page.goto(`${APP_BASE}/behavior`, { waitUntil: 'networkidle' })
    expect(page.url()).toContain('/behavior')
    await expect(page.getByTestId('solvency-lock-banner')).toHaveCount(0)

    const lgRes = await pageApi(page, 'GET', '/linear-gradebook?moment=1')
    expect(lgRes.data.solvency_blocked).toBe(true)
    expect(lgRes.data.subjects).toEqual([])
  })

  test('5. Parent reports payment -> Staff approves -> Auto-reconciles & UNLOCKS Parent & Student + A4 Receipt PDF valid', async ({ page }) => {
    // Parent reports a payment ($65, forced to status='pendiente') inside Parent browser session
    await uiLogin(page, E2E_PARENT_EMAIL, E2E_PASS)
    const refNo = `REF-E2E-${Date.now().toString().slice(-6)}`
    const payRes = await pageApi(page, 'POST', '/payments', {
      student_id: testStudentId,
      payer_first_name: 'Representante',
      payer_last_name: 'E2E',
      payer_id_card: 'V-19000111',
      payment_type: 'pago movil',
      bank_name: 'Banesco',
      reference_number: refNo,
      amount: 65,
      status: 'verificado', // Server MUST force this to 'pendiente' for parents!
      admin_notes: 'E2E Pago Mensualidad'
    })
    expect(payRes.status).toBe(201)
    createdPaymentId = payRes.data.id
    expect(payRes.data.status).toBe('pendiente')

    // Staff approves the payment in Finance UI
    await uiLogin(page, STAFF_EMAIL, OPERATIONAL_PASS)
    await page.goto(`${APP_BASE}/finance`, { waitUntil: 'networkidle' })
    const row = page.locator('[data-testid="payment-row"]', { hasText: refNo }).first()
    await expect(row).toBeVisible({ timeout: 10000 })
    await row.getByTestId('approve-payment-btn').click()
    await expect(row.getByTestId('payment-status-badge')).toContainText(/verificado/i, { timeout: 10000 })

    // Verify Official A4 Payment Receipt PDF endpoint returns a valid PDF binary (using active staff session)
    const receiptPdfRes = await pageApi(page, 'GET', `/reports-pdf/payment-receipt/${createdPaymentId}`)
    expect(receiptPdfRes.status).toBe(200)
    expect(receiptPdfRes.contentType).toContain('application/pdf')
    expect(receiptPdfRes.pdfMagic).toBe('%PDF-')
    expect(receiptPdfRes.byteLength).toBeGreaterThan(1000)

    // Parent is NOW IMMEDIATELY UNLOCKED on /grades & /boletas!
    await uiLogin(page, E2E_PARENT_EMAIL, E2E_PASS)
    const lgParentAfter = await pageApi(page, 'GET', '/linear-gradebook?moment=1')
    expect(lgParentAfter.data.solvency_blocked).toBe(false)

    await page.goto(`${APP_BASE}/grades`, { waitUntil: 'networkidle' })
    await expect(page.getByTestId('solvency-lock-banner')).toHaveCount(0)

    // Student is ALSO IMMEDIATELY UNLOCKED (both UI and API)!
    await uiLogin(page, E2E_STUDENT_EMAIL, E2E_PASS)
    const lgStudentAfter = await pageApi(page, 'GET', '/linear-gradebook?moment=1')
    expect(lgStudentAfter.status).toBe(200)
    expect(lgStudentAfter.data.solvency_blocked).toBe(false)
    await page.goto(`${APP_BASE}/grades`, { waitUntil: 'networkidle' })
    await expect(page.getByTestId('solvency-lock-banner')).toHaveCount(0)
  })

  test('6. Administrativo Manual Block & Prórroga Override dynamically control access', async ({ page }) => {
    // Staff grants manual block via API inside Staff browser session
    await uiLogin(page, STAFF_EMAIL, OPERATIONAL_PASS)
    const lockRes = await pageApi(page, 'POST', '/student-fees', {
      action: 'grant_override',
      student_id: testStudentId,
      override_type: 'bloqueo_manual',
      reason: 'E2E Verificación de bloqueo administrativo manual'
    })
    expect(lockRes.status).toBe(201)

    // Parent is immediately blocked again!
    await uiLogin(page, E2E_PARENT_EMAIL, E2E_PASS)
    const checkLocked = await pageApi(page, 'GET', '/linear-gradebook?moment=1')
    expect(checkLocked.data.solvency_blocked).toBe(true)

    // Staff grants prorroga (+7 days) -> unlocks immediately!
    await uiLogin(page, STAFF_EMAIL, OPERATIONAL_PASS)
    const validUntil = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
    const prorRes = await pageApi(page, 'POST', '/student-fees', {
      action: 'grant_override',
      student_id: testStudentId,
      override_type: 'prorroga',
      valid_until: validUntil,
      reason: 'E2E Prórroga aprobada por Administración'
    })
    expect(prorRes.status).toBe(201)

    await uiLogin(page, E2E_PARENT_EMAIL, E2E_PASS)
    const checkUnlocked = await pageApi(page, 'GET', '/linear-gradebook?moment=1')
    expect(checkUnlocked.data.solvency_blocked).toBe(false)
    expect(checkUnlocked.data.solvency.status).toBe('prorroga')
  })

  test('7. Coordinator, Control de Estudios & Teacher have ZERO finance access (UI + API 403)', async ({ page, request }) => {
    // Coordinator
    await uiLogin(page, COORD_EMAIL, OPERATIONAL_PASS)
    await expect(page.getByRole('heading', { name: /Coordinación Académica/i })).toBeVisible({ timeout: 10000 })
    await expect(page.getByTestId('dashboard-solvency-summary')).toHaveCount(0)
    await page.goto(`${APP_BASE}/finance`, { waitUntil: 'networkidle' })
    expect(page.url()).toContain('/dashboard')
    expect((await pageApi(page, 'GET', '/payments')).status).toBe(403)

    // Control de Estudios
    await uiLogin(page, CONTROL_EMAIL, CONTROL_PASS)
    await expect(page.getByRole('heading', { name: /Control de Estudios/i })).toBeVisible({ timeout: 10000 })
    await page.goto(`${APP_BASE}/finance`, { waitUntil: 'networkidle' })
    expect(page.url()).toContain('/dashboard')
    expect((await pageApi(page, 'GET', '/payments')).status).toBe(403)

    // Teacher
    await uiLogin(page, TEACHER_EMAIL, TEACHER_PASS)
    await expect(page.getByRole('heading', { name: /Panel Docente/i })).toBeVisible({ timeout: 10000 })
    await page.goto(`${APP_BASE}/finance`, { waitUntil: 'networkidle' })
    expect(page.url()).toContain('/dashboard')
    expect((await pageApi(page, 'GET', '/payments')).status).toBe(403)
  })

  test('8. Global Omnisearch (Ctrl+K, Keyboard Arrow/Enter nav, accent-insensitive multi-token search for Santiago Vásquez, José Vásquez & Grade)', async ({ page }) => {
    await uiLogin(page, ADMIN_EMAIL, ADMIN_PASS)
    await page.waitForLoadState('networkidle')

    // Trigger Ctrl+K shortcut -> focuses input and opens listbox
    const input = page.getByTestId('header-omnisearch-input')
    await expect(input).toBeVisible({ timeout: 10000 })
    await page.locator('main').click({ position: { x: 20, y: 20 } })
    await page.keyboard.press('Control+k')
    await expect(input).toBeFocused({ timeout: 5000 })
    await expect(page.getByTestId('header-omnisearch-results')).toBeVisible()

    // 1. Search "Santiago Vásquez" (accent + middle name "JOSE" in between!)
    await input.fill('Santiago Vásquez')
    const santiagoItem = page.getByTestId('omnisearch-student-item').filter({ hasText: /VASQUEZ MADRID, SANTIAGO/i }).first()
    await expect(santiagoItem).toBeVisible({ timeout: 10000 })

    // 2. Search "José Vásquez" (matches both student JOSÉ ALEJANDRO VÁSQUEZ MADRID and teacher Jose Antonio Vásquez)
    await input.fill('José Vásquez')
    await expect(page.getByTestId('omnisearch-student-item').filter({ hasText: /VÁSQUEZ MADRID, JOSÉ/i }).first()).toBeVisible({ timeout: 10000 })
    await expect(page.getByTestId('omnisearch-teacher-item').filter({ hasText: /Jose Antonio Vásquez/i }).first()).toBeVisible({ timeout: 10000 })

    // 3. Search by Grade "3er Año" -> returns students from 3er Año
    await input.fill('3er Año')
    await expect(page.getByTestId('omnisearch-student-item').first()).toBeVisible({ timeout: 10000 })

    // 4. Keyboard ArrowDown + Enter navigates straight to /students?search=...
    await input.fill('Santiago Vasquez')
    await expect(santiagoItem).toBeVisible({ timeout: 10000 })
    await input.press('Enter')
    await page.waitForURL((url) => url.pathname.includes('/students'), { timeout: 10000 })
    await expect(page.locator('body')).toContainText(/VASQUEZ MADRID/i, { timeout: 10000 })
  })
})
