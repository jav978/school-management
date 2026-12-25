import { ref } from 'vue'
import { useAuthStore } from '~/stores/auth'

export function useVectorPdf() {
  const downloadingKey = ref<string | null>(null)
  const pdfError = ref<string | null>(null)

  async function downloadVectorPdf(
    endpointPath: string,
    params: Record<string, string | number | undefined | null> = {},
    fallbackFilename = 'reporte_santa_luisa.pdf',
    key = 'default'
  ) {
    pdfError.value = null
    downloadingKey.value = key
    try {
      const config = useRuntimeConfig()
      const authStore = useAuthStore()
      const token = authStore.token || (import.meta.client ? sessionStorage.getItem('token') : null)
      if (!token) {
        throw new Error('Sesión expirada. Inicie sesión nuevamente.')
      }

      const qs = new URLSearchParams()
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && String(v).trim() !== '') {
          qs.set(k, String(v))
        }
      }
      const queryStr = qs.toString()
      const base = String(config.public.apiBase || '/api').replace(/\/+$/, '')
      const cleanPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`
      const url = `${base}${cleanPath}${queryStr ? `?${queryStr}` : ''}`

      const res = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`
        }
      })

      if (!res.ok) {
        let msg = `No se pudo generar el PDF (HTTP ${res.status})`
        try {
          const errJson = await res.json()
          if (errJson?.error || errJson?.message) msg = errJson.error || errJson.message
        } catch (_) {}
        throw new Error(msg)
      }

      const contentType = res.headers.get('content-type') || ''
      if (!contentType.includes('application/pdf')) {
        throw new Error('La respuesta del servidor no corresponde a un documento PDF válido.')
      }

      const disp = res.headers.get('content-disposition') || ''
      const fnMatch = disp.match(/filename="?([^";]+)"?/i)
      const filename = fnMatch ? fnMatch[1] : fallbackFilename

      const blob = await res.blob()
      const blobUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      setTimeout(() => URL.revokeObjectURL(blobUrl), 15000)
      return true
    } catch (err: any) {
      pdfError.value = err?.message || 'Error al descargar el documento PDF.'
      return false
    } finally {
      downloadingKey.value = null
    }
  }

  return {
    downloadingKey,
    pdfError,
    downloadVectorPdf
  }
}
