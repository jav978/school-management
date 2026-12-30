import { useAuthStore } from '~/stores/auth'
import { useInstitution } from '~/composables/useInstitution'

export default defineNuxtRouteMiddleware(async (to) => {
  const authStore = useAuthStore()

  // Bypass middleware for server API routes, uploads and static Starlight manual
  if (to.path.startsWith('/api') || to.path.startsWith('/uploads') || to.path.startsWith('/manual')) {
    return
  }

  // Ensure state is restored and verified against backend on both SSR and client
  if (!authStore.isLoggedIn || !authStore.user) {
    await authStore.checkAuth()
  }

  const isPublicRoute =
    to.path === '/landing' ||
    to.path === '/auth/login' ||
    to.path === '/auth/forgot-password' ||
    to.path === '/auth/reset-password' ||
    to.path === '/auth/change-password' ||
    to.path === '/auth/2fa-setup' ||
    to.path === '/auth/onboarding' ||
    to.path === '/auth/callback' ||
    to.path === '/auth/2fa-challenge' ||
    to.path === '/404' ||
    to.path.startsWith('/verificar-boleta')

  // Root redirect: show public SaaS landing page to visitors, dashboard to logged-in users
  if (to.path === '/') {
    return navigateTo(authStore.isLoggedIn ? '/dashboard' : '/landing')
  }

  // 1a. Lock pending mandatory password change to change-password screen
  if (authStore.isPasswordChangePending) {
    if (to.path !== '/auth/change-password') {
      return navigateTo('/auth/change-password')
    }
    return
  }

  // 1b. Lock pending mandatory 2FA enrollment to 2fa-setup screen
  if (authStore.is2FAEnrollmentPending) {
    if (to.path !== '/auth/2fa-setup') {
      return navigateTo('/auth/2fa-setup')
    }
    return
  }

  // 1c. Lock pending 2FA users exclusively to challenge screen
  if (authStore.is2FAPending) {
    if (to.path !== '/auth/2fa-challenge') {
      return navigateTo('/auth/2fa-challenge')
    }
    return
  }

  // 2. Redirect unauthenticated users from private routes
  if (!authStore.isLoggedIn) {
    if (!isPublicRoute) {
      return navigateTo(`/auth/login?redirect=${encodeURIComponent(to.fullPath)}`)
    }
    return
  }

  // 3. Redirect authenticated users away from auth pages (preserving safe ?redirect= target on F5 reload)
  if (
    to.path === '/auth/login' ||
    to.path === '/auth/2fa-challenge' ||
    to.path === '/auth/change-password' ||
    to.path === '/auth/2fa-setup'
  ) {
    const rawRedirect = typeof to.query.redirect === 'string' ? to.query.redirect : ''
    const safeRedirect = rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') && !rawRedirect.startsWith('/auth/')
      ? rawRedirect
      : '/dashboard'
    return navigateTo(safeRedirect)
  }

  // 4. Feature Flag Gate: Optional Videoexámenes CRM module (disabled by default for ALL roles)
  if (to.path.startsWith('/video-exams')) {
    const { fetchInstitution, videoExamsEnabled } = useInstitution()
    await fetchInstitution()
    if (!videoExamsEnabled.value) {
      return navigateTo('/dashboard')
    }
  }

  // 5. Synchronized RBAC Matrix (matches Sidebar.vue & backend service hooks)
  const userRole = authStore.userRole || 'student'
  if (userRole === 'admin') return

  const restrictedRoutes: Record<string, string[]> = {
    '/students/enrollment-form': ['admin', 'control_estudio'],
    '/students': ['admin', 'control_estudio', 'coordinator', 'teacher', 'staff'],
    '/teachers': ['admin', 'control_estudio', 'coordinator'],
    '/staff': ['admin'],
    '/parents': ['admin', 'control_estudio', 'coordinator', 'staff'],
    '/classrooms': ['admin', 'control_estudio'],
    '/academic-years': ['admin', 'control_estudio'],
    '/planning': ['admin', 'coordinator', 'teacher'],
    '/instruments': ['admin', 'control_estudio', 'coordinator', 'teacher'],
    '/exams': ['admin', 'coordinator', 'teacher'],
    '/certificates': ['admin', 'control_estudio'],
    '/idcards': ['admin', 'control_estudio'],
    '/reports': ['admin', 'control_estudio', 'coordinator'],
    '/finance': ['admin', 'staff', 'parent'],
    '/feedback': ['admin', 'coordinator'],
    '/documentation': ['admin', 'control_estudio', 'coordinator'],
    '/audit-logs': ['admin'],
    '/settings': ['admin'],
    '/users': ['admin'],
    '/backups': ['admin']
  }

  for (const [routePrefix, allowedRoles] of Object.entries(restrictedRoutes)) {
    if (to.path.startsWith(routePrefix) && !allowedRoles.includes(userRole)) {
      return navigateTo('/dashboard')
    }
  }

  // 5. Granular Teacher Capability Route Guards
  if (userRole === 'teacher') {
    const caps = authStore.user?.capabilities || {}
    if (to.path.startsWith('/supplies') && !caps.can_access_supplies) {
      return navigateTo('/dashboard')
    }
    if (to.path.startsWith('/behavior') && !caps.can_access_behavior) {
      return navigateTo('/dashboard')
    }
    if (to.path.startsWith('/specialist-boletas') && !caps.can_access_specialist_boletas) {
      return navigateTo('/dashboard')
    }
    if (to.path.startsWith('/boletas') && !(caps.is_homeroom_teacher || caps.is_classroom_teacher)) {
      return navigateTo('/dashboard')
    }
  }
})
