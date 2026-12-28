/**
 * 5-Minute Inactivity Auto-Logout Watchdog (Client + Backend Heartbeat Sync)
 * Automatically closes the active session after 5 minutes of user inactivity
 * to protect institutional data integrity.
 * - Shows a clear 45-second warning modal before closing.
 * - Pings /authentication every 2 minutes ONLY when the user has been genuinely active,
 *   keeping the server-side 5-minute idle window alive while reading or filling long forms.
 * - Syncs activity across tabs via localStorage.
 */
import { useAuthStore } from '~/stores/auth'

const DEFAULT_IDLE_TIMEOUT_MS = 5 * 60 * 1000 // 5 minutes
const DEFAULT_WARNING_WINDOW_MS = 45 * 1000 // 45s countdown warning
const ACTIVITY_STORAGE_KEY = 'sl_last_activity_at'
const HEARTBEAT_INTERVAL_MS = 2 * 60 * 1000

export default defineNuxtPlugin(() => {
  const authStore = useAuthStore()
  const config = useRuntimeConfig()
  const router = useRouter()

  const idleState = useState('idle_timeout_state', () => ({
    warningOpen: false,
    remainingSeconds: 45,
    timeoutMinutes: 5
  }))

  let lastActivityMs = Date.now()
  let lastMoveRecordMs = 0
  let lastHeartbeatMs = Date.now()
  let loggingOut = false

  const getTimeoutMs = () => {
    const custom = (window as any).__SL_IDLE_TIMEOUT_MS
    if (typeof custom === 'number' && custom >= 1500) return custom
    return DEFAULT_IDLE_TIMEOUT_MS
  }

  const getWarningMs = (timeoutMs: number) => {
    if (timeoutMs < DEFAULT_IDLE_TIMEOUT_MS) {
      return Math.max(1000, Math.floor(timeoutMs * 0.45))
    }
    return DEFAULT_WARNING_WINDOW_MS
  }

  const pingBackendKeepAlive = () => {
    const token = authStore.token || sessionStorage.getItem('token')
    if (!token || !authStore.isAuthenticated) return
    lastHeartbeatMs = Date.now()
    $fetch(`${config.public.apiBase}/authentication`, {
      method: 'GET',
      timeout: 8000,
      headers: { Authorization: `Bearer ${token}` }
    }).catch(() => {})
  }

  const recordActivity = (forcePing = false) => {
    if (!authStore.isAuthenticated || loggingOut) return
    const now = Date.now()
    lastActivityMs = now
    try {
      localStorage.setItem(ACTIVITY_STORAGE_KEY, String(now))
    } catch (_) {}

    if (idleState.value.warningOpen) {
      idleState.value.warningOpen = false
    }

    if (forcePing || now - lastHeartbeatMs >= HEARTBEAT_INTERVAL_MS) {
      pingBackendKeepAlive()
    }
  }

  const performIdleLogout = async () => {
    if (loggingOut) return
    loggingOut = true
    idleState.value.warningOpen = false
    try {
      await authStore.logout()
    } catch (_) {}
    try {
      localStorage.removeItem(ACTIVITY_STORAGE_KEY)
    } catch (_) {}
    loggingOut = false
    const currentPath = router.currentRoute.value?.path || ''
    if (!currentPath.startsWith('/auth/')) {
      await navigateTo('/auth/login?reason=idle', { replace: true })
    }
  }

  // Expose interactive handlers for the warning modal
  ;(window as any).__slIdleKeepAlive = () => recordActivity(true)
  ;(window as any).__slIdleLogoutNow = () => performIdleLogout()

  const onPointerMove = () => {
    const now = Date.now()
    if (now - lastMoveRecordMs < 1500) return
    lastMoveRecordMs = now
    // Do not dismiss the warning modal on accidental mouse jitter; require click/keydown/button
    if (!idleState.value.warningOpen) {
      recordActivity(false)
    }
  }

  const onActiveEvent = () => {
    if (!idleState.value.warningOpen) {
      recordActivity(false)
    }
  }

  window.addEventListener('pointerdown', onActiveEvent, { passive: true })
  window.addEventListener('keydown', onActiveEvent, { passive: true })
  window.addEventListener('scroll', onActiveEvent, { passive: true })
  window.addEventListener('touchstart', onActiveEvent, { passive: true })
  window.addEventListener('mousemove', onPointerMove, { passive: true })

  window.addEventListener('storage', (e: StorageEvent) => {
    if (e.key === ACTIVITY_STORAGE_KEY && e.newValue) {
      const ts = Number(e.newValue)
      if (Number.isFinite(ts) && ts > lastActivityMs) {
        lastActivityMs = ts
        if (idleState.value.warningOpen) {
          idleState.value.warningOpen = false
        }
      }
    }
  })

  // Reset activity timestamp cleanly whenever authentication transitions to logged-in
  watch(
    () => authStore.isAuthenticated,
    (loggedIn) => {
      if (loggedIn) {
        lastActivityMs = Date.now()
        lastHeartbeatMs = Date.now()
        idleState.value.warningOpen = false
        try { localStorage.setItem(ACTIVITY_STORAGE_KEY, String(lastActivityMs)) } catch (_) {}
      } else {
        idleState.value.warningOpen = false
      }
    },
    { immediate: true }
  )

  // Check every 1 second for smooth countdown & instant lock on wakeup from sleep
  window.setInterval(() => {
    if (!authStore.isAuthenticated || loggingOut) return
    const currentPath = router.currentRoute.value?.path || ''
    if (currentPath.startsWith('/auth/')) return

    const timeoutMs = getTimeoutMs()
    const warnMs = getWarningMs(timeoutMs)
    const elapsed = Date.now() - lastActivityMs
    const remaining = timeoutMs - elapsed

    if (remaining <= 0) {
      performIdleLogout()
      return
    }

    if (remaining <= warnMs) {
      idleState.value.warningOpen = true
      idleState.value.remainingSeconds = Math.max(1, Math.ceil(remaining / 1000))
      idleState.value.timeoutMinutes = Math.max(1, Math.round(timeoutMs / 60000))
    } else if (idleState.value.warningOpen) {
      idleState.value.warningOpen = false
    }
  }, 500)
})
