/**
 * Resilient API Client with:
 * 1. Client-side memory cache (scoped by authenticated user, TTL-bounded, auto-invalidated on writes)
 * 2. In-flight GET request deduplication (prevents duplicate parallel backend calls)
 * 3. Safe transient retry (1 retry for idempotent GETs on 502/503/504/network blip; NEVER retries writes)
 * 4. Uniform Spanish exception extraction & offline detection so the UI never crashes
 */
const CLIENT_CACHE_MAX = 300
const clientCache = new Map()
const inFlightGets = new Map()

const RESOURCE_TTL_MS = {
  'institutions': 180_000,
  'grade-scales': 180_000,
  'academic-years': 120_000,
  'terms': 120_000,
  'help-videos': 120_000,
  'students': 45_000,
  'parents': 45_000,
  'teachers': 60_000,
  'subjects': 60_000,
  'classes': 60_000,
  'class-subjects': 45_000,
  'classrooms': 60_000,
  'schedules': 45_000,
  'supply-lists': 60_000,
  'dashboard-stats': 25_000,
  'announcements': 30_000,
  'events': 30_000,
  'fee-types': 60_000,
  'exchange-rates': 60_000
}

const RELATED_INVALIDATIONS = {
  'students': ['parents', 'classes', 'class-subjects', 'dashboard-stats'],
  'parents': ['students', 'dashboard-stats'],
  'teachers': ['class-subjects', 'schedules', 'subjects', 'dashboard-stats'],
  'subjects': ['class-subjects', 'schedules', 'academic-plannings'],
  'classes': ['students', 'class-subjects', 'schedules', 'dashboard-stats'],
  'class-subjects': ['subjects', 'schedules', 'academic-plannings', 'evaluation-plan-items', 'dashboard-stats'],
  'schedules': ['dashboard-stats'],
  'payments': ['student-fees', 'dashboard-stats'],
  'student-fees': ['payments', 'dashboard-stats'],
  'attendance': ['dashboard-stats'],
  'grades': ['report-cards', 'dashboard-stats'],
  'linear-gradebook': ['specialist-report-cards', 'report-cards', 'dashboard-stats'],
  'supply-lists': ['supply-suggestions'],
  'supply-suggestions': ['supply-lists']
}

function getResourceBase(endpoint) {
  return String(endpoint || '').replace(/^\/+/, '').split('?')[0].split('/')[0]
}

function getTtlForEndpoint(endpoint) {
  const base = getResourceBase(endpoint)
  return RESOURCE_TTL_MS[base] || 20_000
}

function setClientCache(key, value, ttlMs) {
  if (clientCache.has(key)) {
    clientCache.delete(key)
  } else if (clientCache.size >= CLIENT_CACHE_MAX) {
    const oldest = clientCache.keys().next().value
    if (oldest !== undefined) clientCache.delete(oldest)
  }
  clientCache.set(key, {
    value,
    expiresAt: Date.now() + ttlMs
  })
}

function getClientCache(key) {
  const entry = clientCache.get(key)
  if (!entry) return null
  if (entry.expiresAt < Date.now()) {
    clientCache.delete(key)
    return null
  }
  return entry.value
}

export function clearApiCache(resourcePrefix = '') {
  if (!resourcePrefix) {
    clientCache.clear()
    inFlightGets.clear()
    return
  }
  const base = getResourceBase(resourcePrefix)
  const targets = new Set([base, 'dashboard-stats', ...(RELATED_INVALIDATIONS[base] || [])])
  for (const k of Array.from(clientCache.keys())) {
    for (const t of targets) {
      if (k.includes(`|${t}`) || k.endsWith(`|${t}`)) {
        clientCache.delete(k)
        break
      }
    }
  }
}

export function extractApiErrorMessage(error, fallback = 'No se pudo completar la operación. Intente nuevamente.') {
  if (!error) return fallback
  if (import.meta.client && typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'Sin conexión a internet. Verifique su red e intente nuevamente sin recargar la página.'
  }
  const serverMsg =
    error?.data?.message ||
    error?.data?.error ||
    error?.response?._data?.message ||
    error?.response?._data?.error
  if (serverMsg && typeof serverMsg === 'string' && !/ECONNREFUSED|fetch failed|NetworkError/i.test(serverMsg)) {
    return serverMsg
  }
  const status = Number(error?.statusCode || error?.status || error?.response?.status || 0)
  if (status === 400 || status === 422) return 'Revise los campos ingresados; hay datos faltantes o con formato inválido.'
  if (status === 401) return 'Su sesión ha expirado. Por favor inicie sesión nuevamente.'
  if (status === 403) return 'No posee permisos para ejecutar esta acción.'
  if (status === 404) return 'El registro solicitado no existe o fue deshabilitado.'
  if (status === 409) return 'Conflicto de datos: ya existe un registro con ese identificador o código.'
  if (status === 429) return 'Demasiadas solicitudes en pocos segundos. Espere un momento e intente de nuevo.'
  if (status >= 500) return 'El servidor presentó una interrupción temporal. Sus datos del formulario siguen intactos; intente de nuevo.'
  if (/timeout|aborted|network|fetch failed/i.test(String(error?.message || ''))) {
    return 'La conexión con el servidor tardó demasiado. Verifique su red e intente nuevamente.'
  }
  return error?.message || fallback
}

function serializeParams(params = {}) {
  if (!params || typeof params !== 'object') return ''
  const entries = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .sort(([a], [b]) => a.localeCompare(b))
  return entries.map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : String(v)}`).join('&')
}

export const useApi = () => {
  const config = useRuntimeConfig()
  const authStore = useAuthStore()

  const resolveToken = () => {
    let token = authStore.token
    if (!token) {
      try {
        const sessionCookie = useCookie('session_token')
        token = sessionCookie.value || null
      } catch (_) {}
    }
    if (!token && import.meta.client) {
      token = sessionStorage.getItem('token')
    }
    return token
  }

  const apiFetch = async (endpoint, options = {}) => {
    const method = String(options.method || 'GET').toUpperCase()
    const cleanEndpoint = String(endpoint || '').replace(/^\/+/, '')
    const bypassCache = Boolean(options.bypassCache || options.params?._nocache || options.params?.fresh)
    const userScope = authStore.user?.id || 'anon'
    const querySig = serializeParams(options.params)
    const cacheKey = `${userScope}|${cleanEndpoint}|${querySig}`

    // Offline pre-check on client
    if (import.meta.client && typeof navigator !== 'undefined' && navigator.onLine === false) {
      if (method === 'GET') {
        const cached = getClientCache(cacheKey)
        if (cached !== null) return cached
      }
      const offlineErr = new Error('Sin conexión a internet. Verifique su red e intente nuevamente.')
      offlineErr.statusCode = 0
      offlineErr.userMessage = offlineErr.message
      throw offlineErr
    }

    // Client-side cache hit + in-flight deduplication for GET
    if (method === 'GET' && !bypassCache) {
      const cached = getClientCache(cacheKey)
      if (cached !== null) {
        return typeof structuredClone === 'function' ? structuredClone(cached) : JSON.parse(JSON.stringify(cached))
      }
      if (inFlightGets.has(cacheKey)) {
        return inFlightGets.get(cacheKey)
      }
    }

    const headers = {
      'Content-Type': 'application/json',
      'X-Client-Time': String(Date.now()),
      ...options.headers
    }
    const token = resolveToken()
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    const fetchOpts = { ...options, method, headers, timeout: options.timeout || 15000 }
    delete fetchOpts.bypassCache

    const execFetch = async (attempt = 0) => {
      try {
        const response = await $fetch(`${config.public.apiBase}/${cleanEndpoint}`, fetchOpts)
        if (method === 'GET') {
          setClientCache(cacheKey, response, getTtlForEndpoint(cleanEndpoint))
        } else {
          // Any mutation immediately invalidates client cache for this resource & related views
          clearApiCache(cleanEndpoint)
        }
        return response
      } catch (error) {
        const status = Number(error?.statusCode || error?.status || error?.response?.status || 0)
        // Safe single retry ONLY for idempotent GETs on transient 502/503/504/network hiccup
        const isTransient = status === 0 || status === 502 || status === 503 || status === 504
        if (method === 'GET' && isTransient && attempt === 0) {
          await new Promise(r => setTimeout(r, 350))
          return execFetch(1)
        }

        if (status === 423) {
          const clockState = useState('clock_tamper_state', () => ({ locked: false, driftSeconds: 0, serverTimeMs: 0, clientTimeMs: 0 }))
          clockState.value = {
            locked: true,
            driftSeconds: Number(error?.data?.drift_seconds || 180),
            serverTimeMs: Number(error?.data?.server_time_ms || Date.now()),
            clientTimeMs: Date.now()
          }
        }

        if (status === 401) {
          clearApiCache()
          authStore.logout()
          navigateTo('/auth/login')
        }

        // Attach clean Spanish userMessage so any form/modal displays an intelligible alert
        const friendly = extractApiErrorMessage(error)
        error.userMessage = friendly
        if (!error.data || typeof error.data !== 'object') {
          error.data = { message: friendly }
        } else if (!error.data.message) {
          error.data.message = friendly
        }
        throw error
      }
    }

    if (method === 'GET') {
      const promise = execFetch().finally(() => {
        inFlightGets.delete(cacheKey)
      })
      inFlightGets.set(cacheKey, promise)
      return promise
    }

    return execFetch()
  }

  const get = (endpoint, params = {}, extra = {}) => {
    return apiFetch(endpoint, { method: 'GET', params, ...extra })
  }

  const post = (endpoint, body = {}, extra = {}) => {
    return apiFetch(endpoint, { method: 'POST', body, ...extra })
  }

  const patch = (endpoint, body = {}, extra = {}) => {
    return apiFetch(endpoint, { method: 'PATCH', body, ...extra })
  }

  const remove = (endpoint, extra = {}) => {
    return apiFetch(endpoint, { method: 'DELETE', ...extra })
  }

  const service = (name) => ({
    find: (params = {}) => get(name, params?.query || params),
    get: (id, params = {}) => get(`${name}/${id}`, params?.query || params),
    create: (data = {}) => post(name, data),
    patch: (id, data = {}) => patch(`${name}/${id}`, data),
    remove: (id) => remove(`${name}/${id}`)
  })

  return {
    get,
    post,
    patch,
    remove,
    service,
    clearCache: clearApiCache,
    extractError: extractApiErrorMessage
  }
}
