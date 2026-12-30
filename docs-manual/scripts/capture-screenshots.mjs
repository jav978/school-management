import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = process.env.APP_URL || 'https://preview-aiq6--school-management.amplify.app';
const OUT_DIR = path.resolve('docs-manual/public/screenshots');
fs.mkdirSync(OUT_DIR, { recursive: true });

async function login(page, email, password) {
  await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'networkidle' });
  await page.fill('input[type="email"], input[name="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 20000 }).catch(() => {});
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1800);
}

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--disable-setuid-sandbox']
});

try {
  // 1. Public desktop captures
  const pubCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pubPage = await pubCtx.newPage();
  await pubPage.goto(`${BASE_URL}/landing`, { waitUntil: 'networkidle' });
  await pubPage.waitForTimeout(1200);
  await pubPage.screenshot({ path: path.join(OUT_DIR, 'landing.png') });
  console.log('✓ landing.png');

  await pubPage.goto(`${BASE_URL}/auth/login`, { waitUntil: 'networkidle' });
  await pubPage.waitForTimeout(1200);
  await pubPage.screenshot({ path: path.join(OUT_DIR, 'login.png') });
  console.log('✓ login.png');
  await pubCtx.close();

  // 2. Student captures (José Alejandro — 5to Año)
  const stuCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const stuPage = await stuCtx.newPage();
  await login(stuPage, 'jose.demo@santaluisa.edu.ve', 'Estudiante2026*');
  await stuPage.screenshot({ path: path.join(OUT_DIR, 'student-dashboard.png') });
  console.log('✓ student-dashboard.png');

  await stuPage.goto(`${BASE_URL}/schedules`, { waitUntil: 'networkidle' });
  await stuPage.waitForTimeout(1500);
  await stuPage.screenshot({ path: path.join(OUT_DIR, 'student-schedules.png') });
  console.log('✓ student-schedules.png');

  await stuPage.goto(`${BASE_URL}/assignments`, { waitUntil: 'networkidle' });
  await stuPage.waitForTimeout(1500);
  await stuPage.screenshot({ path: path.join(OUT_DIR, 'student-assignments.png') });
  console.log('✓ student-assignments.png');
  await stuCtx.close();

  // 3. Parent captures (Priscilla)
  const parCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const parPage = await parCtx.newPage();
  await login(parPage, 'priscilla0607@gmail.com', 'Priscilla2026*');
  await parPage.screenshot({ path: path.join(OUT_DIR, 'parent-dashboard.png') });
  console.log('✓ parent-dashboard.png');

  await parPage.goto(`${BASE_URL}/schedules`, { waitUntil: 'networkidle' });
  await parPage.waitForTimeout(1500);
  await parPage.screenshot({ path: path.join(OUT_DIR, 'parent-schedules.png') });
  console.log('✓ parent-schedules.png');
  await parCtx.close();

  // 4. Mobile centered notifications capture (390x844)
  const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mobPage = await mobCtx.newPage();
  await login(mobPage, 'priscilla0607@gmail.com', 'Priscilla2026*');
  const bellBtn = mobPage.locator('button[aria-label="Notificaciones"]').first();
  if (await bellBtn.isVisible().catch(() => false)) {
    await bellBtn.click();
    await mobPage.waitForTimeout(600);
  }
  await mobPage.screenshot({ path: path.join(OUT_DIR, 'mobile-notifications.png') });
  console.log('✓ mobile-notifications.png');
  await mobCtx.close();
} finally {
  await browser.close();
}
