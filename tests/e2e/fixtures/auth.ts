import { Page, expect } from '@playwright/test';

export const ADMIN_CREDENTIALS = {
  email: 'admin@colegiosantaluisa.edu',
  password: 'password123',
};

export const TEACHER_CREDENTIALS = {
  email: 'roberto@colegiosantaluisa.edu',
  password: 'password123',
};

export const STUDENT_CREDENTIALS = {
  email: 'juan@estudiante.edu',
  password: 'password123',
};

export const PARENT_CREDENTIALS = {
  email: 'pedro@padre.com',
  password: 'password123',
};

export const CONTROL_ESTUDIO_CREDENTIALS = {
  email: 'planificacion@colegiosantaluisa.edu',
  password: 'password123',
};

export const COORDINATOR_CREDENTIALS = {
  email: 'coordinacion_profesores@colegiosantaluisa.edu',
  password: 'password123',
};

/**
 * Obtiene el token de autenticación contra el backend de FeathersJS (3030 / 3031)
 */
const API_URL = process.env.API_URL || 'http://localhost:3030';

export async function getUserAuth(page: Page, credentials: { email: string; password: string }) {
  const res = await page.request.post(`${API_URL}/authentication`, {
    data: {
      strategy: 'local',
      email: credentials.email,
      password: credentials.password,
    },
  });

  if (!res.ok()) {
    // Si falla con la clave provista, reintentar con admin123 como fallback de compatibilidad
    if (credentials.password === 'password123') {
      const fallbackRes = await page.request.post(`${API_URL}/authentication`, {
        data: {
          strategy: 'local',
          email: credentials.email,
          password: 'admin123',
        },
      });
      if (fallbackRes.ok()) {
        const data = await fallbackRes.json();
        return {
          token: data.accessToken,
          session_id: data.session_id,
          user: data.user,
        };
      }
    }
    throw new Error(`Error obteniendo token para ${credentials.email}: ${res.status()} ${await res.text()}`);
  }

  const data = await res.json();
  return {
    token: data.accessToken,
    session_id: data.session_id,
    user: data.user,
  };
}

export async function getAdminAuth(page: Page) {
  return getUserAuth(page, ADMIN_CREDENTIALS);
}

/**
 * Inyecta la sesión autenticada en cookies y sessionStorage
 * para compatibilidad total con Nuxt 4 (SSR y cliente Pinia).
 */
export async function injectSession(page: Page, auth: { token: string; session_id?: string; user: any }) {
  const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
  await page.context().addCookies([
    { name: 'session_token', value: auth.token, url: BASE_URL },
    { name: 'session_id', value: auth.session_id || '', url: BASE_URL },
    { name: 'token', value: auth.token, url: BASE_URL },
  ]);

  await page.addInitScript(({ token, user, session_id }) => {
    sessionStorage.setItem('token', token);
    if (session_id) sessionStorage.setItem('session_id', session_id);
    sessionStorage.setItem('user', JSON.stringify(user));
    sessionStorage.removeItem('temp_2fa_token');
    sessionStorage.removeItem('temp_2fa_user');
  }, auth);
}

export async function loginAsAdmin(page: Page) {
  const auth = await getUserAuth(page, ADMIN_CREDENTIALS);
  await injectSession(page, auth);
  return auth;
}

export async function loginAsTeacher(page: Page) {
  const auth = await getUserAuth(page, TEACHER_CREDENTIALS);
  await injectSession(page, auth);
  return auth;
}

export async function loginAsStudent(page: Page) {
  const auth = await getUserAuth(page, STUDENT_CREDENTIALS);
  await injectSession(page, auth);
  return auth;
}

export async function loginAsParent(page: Page) {
  const auth = await getUserAuth(page, PARENT_CREDENTIALS);
  await injectSession(page, auth);
  return auth;
}

export async function loginAsControlEstudio(page: Page) {
  const auth = await getUserAuth(page, CONTROL_ESTUDIO_CREDENTIALS);
  await injectSession(page, auth);
  return auth;
}

export async function loginAsCoordinator(page: Page) {
  const auth = await getUserAuth(page, COORDINATOR_CREDENTIALS);
  await injectSession(page, auth);
  return auth;
}

/**
 * Espera a que la hidratación de Nuxt 4 / Vue 3 esté completada
 * para garantizar que los event listeners (@click) estén vinculados.
 */
export async function waitForNuxtHydration(page: Page) {
  await page.waitForLoadState('domcontentloaded');
  await page.waitForFunction(() => Boolean((window as any).__NUXT__));
  await page.waitForTimeout(2000);
}

/**
 * Valida que una ruta esté protegida por RBAC contra accesos no autorizados.
 * Debe redirigir al dashboard o página de login, o mostrar un aviso de acceso denegado.
 */
export async function assertRbacForbidden(page: Page, restrictedUrl: string) {
  await page.goto(restrictedUrl);
  await page.waitForLoadState('domcontentloaded');

  // En Nuxt 4, la navegación restringida redirige al dashboard o login,
  // o bien no permite ver contenido sensible del módulo administrativo.
  const currentUrl = page.url();
  const isRestricted =
    currentUrl.includes('/dashboard') ||
    currentUrl.includes('/auth/login') ||
    !currentUrl.endsWith(restrictedUrl);

  expect(isRestricted).toBeTruthy();
}
