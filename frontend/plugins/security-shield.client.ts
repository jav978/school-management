/**
 * Frontend Security Shield:
 * 1. Authoritative Server Clock Sync + Monotonic Wall-Clock Jump Detection
 *    (alerts audit_logs and locks UI if OS time is manipulated beyond 120s).
 * 2. Production Console Deterrence & DevTools Telemetry
 *    (warns users against Self-XSS, deters shortcuts in production, logs telemetry).
 */
export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig()
  const clockState = useState('clock_tamper_state', () => ({
    locked: false,
    driftSeconds: 0,
    serverTimeMs: 0,
    clientTimeMs: 0
  }))

  let lastWallMs = Date.now()
  let lastPerfMs = typeof performance !== 'undefined' ? performance.now() : 0
  let alertSentAt = 0

  const getToken = () => {
    try {
      const c = useCookie('session_token')
      return c.value || sessionStorage.getItem('token') || null
    } catch (_) {
      return null
    }
  }

  const sendSecurityAlert = (type: string, extra: Record<string, any> = {}) => {
    const now = Date.now()
    if (now - alertSentAt < 30_000) return
    alertSentAt = now
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    const token = getToken()
    if (token) headers.Authorization = `Bearer ${token}`
    $fetch(`${config.public.apiBase}/security/alert`, {
      method: 'POST',
      headers,
      body: {
        type,
        path: window.location.pathname,
        client_iso: new Date(now).toISOString(),
        ...extra
      }
    }).catch(() => {})
  }

  const syncWithServerClock = async () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return
    try {
      const before = Date.now()
      const res: any = await $fetch(`${config.public.apiBase}/security/time`, { timeout: 8000 })
      const after = Date.now()
      const midpoint = Math.round((before + after) / 2)
      const serverMs = Number(res?.server_time_ms || 0)
      const maxDrift = Number(res?.max_drift_seconds || 120)
      if (!serverMs) return

      const driftSeconds = Math.round(Math.abs(serverMs - midpoint) / 1000)
      if (driftSeconds > maxDrift) {
        clockState.value = {
          locked: true,
          driftSeconds,
          serverTimeMs: serverMs,
          clientTimeMs: midpoint
        }
        sendSecurityAlert('CLOCK_TAMPER_DETECTED', { drift_seconds: driftSeconds })
      } else if (clockState.value.locked) {
        clockState.value = {
          locked: false,
          driftSeconds: 0,
          serverTimeMs: serverMs,
          clientTimeMs: midpoint
        }
      }
    } catch (_) {
      // Do not falsely lock UI if server is momentarily unreachable
    }
  }

  // Monotonic vs wall-clock jump detector (catches OS clock edits even offline)
  const checkMonotonicJump = () => {
    if (typeof performance === 'undefined') return
    const nowWall = Date.now()
    const nowPerf = performance.now()
    const wallDelta = nowWall - lastWallMs
    const perfDelta = nowPerf - lastPerfMs
    const jumpMs = Math.abs(wallDelta - perfDelta)

    lastWallMs = nowWall
    lastPerfMs = nowPerf

    if (jumpMs > 60_000) {
      syncWithServerClock()
    }
  }

  // Initial sync + periodic watchdog
  syncWithServerClock()
  window.setInterval(() => {
    checkMonotonicJump()
    syncWithServerClock()
  }, 20_000)

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      checkMonotonicJump()
      syncWithServerClock()
    }
  })

  // Production-only console self-XSS notice & DevTools shortcut deterrence
  if (import.meta.env.PROD) {
    try {
      // eslint-disable-next-line no-console
      console.log(
        '%c¡DETENTE! ZONA PROTEGIDA POR AUDITORÍA',
        'color:#b91c1c;font-size:20px;font-weight:bold;'
      )
      // eslint-disable-next-line no-console
      console.log(
        '%cEsta consola es solo para desarrolladores autorizados. Cualquier intento de manipulación queda registrado en auditoría y es rechazado por el servidor.',
        'color:#334155;font-size:13px;'
      )
      const noop = () => {}
      console.debug = noop
      console.info = noop
    } catch (_) {}

    window.addEventListener('keydown', (e: KeyboardEvent) => {
      const key = (e.key || '').toUpperCase()
      const blockedCombo =
        key === 'F12' ||
        (e.ctrlKey && e.shiftKey && ['I', 'J', 'C'].includes(key)) ||
        (e.metaKey && e.altKey && ['I', 'J', 'C'].includes(key)) ||
        (e.ctrlKey && key === 'U')
      if (blockedCombo) {
        e.preventDefault()
        sendSecurityAlert('DEVTOOLS_OPENED', { note: `Shortcut bloqueado: ${key}` })
      }
    })
  }
})
