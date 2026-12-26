import { clearApiCache, extractApiErrorMessage } from '~/composables/useApi'

export default defineNuxtPlugin((nuxtApp) => {
  const config = useRuntimeConfig()
  const authStore = useAuthStore()

  const getHeaders = (customHeaders: Record<string, string> = {}) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Client-Time': String(Date.now()),
      ...customHeaders
    }

    const sessionCookie = useCookie('session_token')
    let token = authStore.token || sessionCookie.value || null
    if (!token && import.meta.client) {
      token =
        sessionStorage.getItem('token') ||
        sessionStorage.getItem('feathers-jwt') ||
        sessionStorage.getItem('school_jwt')
    }
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    return headers
  }

  const safeRequest = async (url: string, serviceName: string, options: any) => {
    const method = String(options.method || 'GET').toUpperCase()
    try {
      const res = await $fetch(url, { timeout: 15000, ...options })
      if (method !== 'GET') clearApiCache(serviceName)
      return res
    } catch (error: any) {
      const friendly = extractApiErrorMessage(error)
      error.userMessage = friendly
      if (!error.data || typeof error.data !== 'object') {
        error.data = { message: friendly }
      } else if (!error.data.message) {
        error.data.message = friendly
      }
      const status = Number(error?.statusCode || error?.status || 0)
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
      throw error
    }
  }

  const apiService = (serviceName: string) => ({
    find: async (params: any = {}) => {
      const query = params?.query || {}
      return await safeRequest(`${config.public.apiBase}/${serviceName}`, serviceName, {
        method: 'GET',
        headers: getHeaders(params?.headers),
        params: query
      })
    },
    get: async (id: string | number, params: any = {}) => {
      const query = params?.query || {}
      return await safeRequest(`${config.public.apiBase}/${serviceName}/${id}`, serviceName, {
        method: 'GET',
        headers: getHeaders(params?.headers),
        params: query
      })
    },
    create: async (data: any, params: any = {}) => {
      return await safeRequest(`${config.public.apiBase}/${serviceName}`, serviceName, {
        method: 'POST',
        headers: getHeaders(params?.headers),
        body: data
      })
    },
    patch: async (id: string | number, data: any, params: any = {}) => {
      return await safeRequest(`${config.public.apiBase}/${serviceName}/${id}`, serviceName, {
        method: 'PATCH',
        headers: getHeaders(params?.headers),
        body: data
      })
    },
    update: async (id: string | number, data: any, params: any = {}) => {
      return await safeRequest(`${config.public.apiBase}/${serviceName}/${id}`, serviceName, {
        method: 'PUT',
        headers: getHeaders(params?.headers),
        body: data
      })
    },
    remove: async (id: string | number, params: any = {}) => {
      return await safeRequest(`${config.public.apiBase}/${serviceName}/${id}`, serviceName, {
        method: 'DELETE',
        headers: getHeaders(params?.headers)
      })
    }
  })

  return {
    provide: {
      api: {
        service: apiService,
        clearCache: clearApiCache
      }
    }
  }
})
