import { useToast } from '~/composables/useToast'
import { extractApiErrorMessage } from '~/composables/useApi'

/**
 * Global Client-Side Exception Shield:
 * Captures Vue render/lifecycle errors, unhandled Promise rejections, and runtime window errors
 * so the platform stays responsive without crashing or wiping user form state.
 */
export default defineNuxtPlugin((nuxtApp) => {
  let lastMsg = ''
  let lastAt = 0

  const notifySafe = (err: unknown, contextLabel: string) => {
    const rawText = String((err as any)?.message || err || '')
    // Ignore benign browser ResizeObserver / navigation abort noise
    if (/ResizeObserver loop|Navigation cancelled|Avoided redundant navigation/i.test(rawText)) {
      return
    }

    const message = extractApiErrorMessage(err, 'Se detectó una incidencia técnica; la sesión permanece activa.')
    const now = Date.now()
    if (message === lastMsg && now - lastAt < 3000) return
    lastMsg = message
    lastAt = now

    console.warn(`[SantaLuisa Shield · ${contextLabel}]`, err)

    try {
      const toast = useToast()
      toast.error(message, 'Atención')
    } catch (_) {
      // Fallback safely if toast composable is not yet mounted
    }
  }

  nuxtApp.hook('vue:error', (err, _instance, info) => {
    notifySafe(err, `vue:${info || 'runtime'}`)
  })

  nuxtApp.vueApp.config.errorHandler = (err, _instance, info) => {
    notifySafe(err, `component:${info || 'render'}`)
  }

  if (import.meta.client) {
    window.addEventListener('unhandledrejection', (event) => {
      event.preventDefault()
      notifySafe(event.reason, 'promise')
    })

    window.addEventListener('error', (event) => {
      if (event.error) {
        notifySafe(event.error, 'window')
      }
    })
  }
})
