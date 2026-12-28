/**
 * Configurable Inactivity Auto-Logout Watchdog (Client + Backend Heartbeat Sync)
 * Default: 30 minutes (desktop & mobile) to protect data integrity without interrupting mobile use.
 * Users can choose 5, 15, 30, or 60 minutes from /configuracion.
 * - Shows a clear countdown warning modal before closing.
 * - Pings /authentication every 2 minutes ONLY when the user has been genuinely active.
 * - Syncs activity and timeout preference across tabs via localStorage.
 */
import { useAuthStore } from '~/stores/auth'

const ALLOWED_TIMEOUT_MINUTES = [5, 15, 30, 60]
const DEFAULT_TIMEOUT_MINUTES = 30
const DEFAULT_WARNING_WINDOW_MS = 60 * 1000
const ACTIVITY_STORAGE_KEY = 'sl_last_activity_at'
const TIMEOUT_PREF_STORAGE_KEY = 'sl_idle_timeout_minutes'
const HEARTBEAT_INTERVAL_MS = 2 * 60 * 1000

function readStoredTimeoutMinutes(): number {
  try {
    const raw = Number(localStorage.getItem(TIMEOUT_PREF_STORAGE_KEY))
    if (ALLOWED_TIMEOUT_MINUTES.includes(raw)) return raw
  } catch (_) {}
  return DEFAULT_TIMEOUT_MINUTES
}

export default defineNuxtPlugin(() => {
  const authStore = useAuthStore()
  const config = useRuntimeConfig()
  const router = useRouter()

  const initialMins = readStoredTimeoutMinutes()
  const idleState = useState('idle_timeout_state', () => ({
    warningOpen: false,
    remainingSeconds: 60,
    timeoutMinutes: initialMins
  }))
  idleState.value.timeoutMinutes = initialMins

  let lastActivityMs = Date.now()
  let lastMoveRecordMs = 0
  let lastHeartbeatMs = Date.now()
  let loggingOut = false

  const getTimeoutMs = () => {
    const custom = (window as any).__SL_IDLE_TIMEOUT_MS
    if (typeof custom === 'number' && custom >= 1500) return custom
    return readStoredTimeoutMinutes() * 60 * 1000
  }

  const getWarningMs = (timeoutMs: number) => {
    if (timeoutMs < 5 * 60 * 1000) {
      return Math.max(1000, Math.floor(timeoutMs * 0.45))
    }
    return timeoutMs <= 5 * 60 * 1000 ? 45 * 1000 : DEFAULT_WARNING_WINDOW_MS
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

  // Expose interactive handlers for the warning modal & /configuracion selector
  ;(window as any).__slIdleKeepAlive = () => recordActivity(true)
  ;(window as any).__slIdleLogoutNow = () => performIdleLogout()
  ;(window as any).__slSetIdleTimeoutMinutes = (mins: number) => {
    const valid = ALLOWED_TIMEOUT_MINUTES.includes(Number(mins)) ? Number(mins) : DEFAULT_TIMEOUT_MINUTES
    try {
      localStorage.setItem(TIMEOUT_PREF_STORAGE_KEY, String(valid))
    } catch (_) {}
    idleState.value.timeoutMinutes = valid
    recordActivity(true)
    return valid
  }

  const onPointerMove = () => {
    const now = Date.now()
    if (now - lastMoveRecordMs < 1500) return
    lastMoveRecordMs = now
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
    } else if (e.key === TIMEOUT_PREF_STORAGE_KEY && e.newValue) {
      const mins = Number(e.newValue)
      if (ALLOWED_TIMEOUT_MINUTES.includes(mins)) {
        idleState.value.timeoutMinutes = mins
      }
    }
  })

  watch(
    () => authStore.isAuthenticated,
    (loggedIn) => {
      if (loggedIn) {
        lastActivityMs = Date.now()
        lastHeartbeatMs = Date.now()
        idleState.value.warningOpen = false
        idleState.value.timeoutMinutes = readStoredTimeoutMinutes()
        try { localStorage.setItem(ACTIVITY_STORAGE_KEY, String(lastActivityMs)) } catch (_) {}
      } else {
        idleState.value.warningOpen = false
      }
    },
    { immediate: true }
  )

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
