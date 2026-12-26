import { ref } from 'vue'
import { useAuthStore } from '~/stores/auth'

export interface VectorPdfRequestOptions {
  method?: 'GET' | 'POST'
  params?: Record<string, string | number | boolean | undefined | null>
  body?: Record<string, any>
  fallbackFilename?: string
}

export function useVectorPdf() {
  const downloadingKey = ref<string | null>(null)
  const pdfError = ref<string | null>(null)

  async function fetchVectorPdfBlob(
    endpointPath: string,
    opts: VectorPdfRequestOptions = {}
  ): Promise<{ blob: Blob; blobUrl: string; filename: string } | null> {
    pdfError.value = null
    try {
      const config = useRuntimeConfig()
      const authStore = useAuthStore()
      const token = authStore.token || (import.meta.client ? sessionStorage.getItem('token') : null)
      if (!token) {
        throw new Error('Sesión expirada. Inicie sesión nuevamente.')
      }

      const method = opts.method || (opts.body ? 'POST' : 'GET')
      const qs = new URLSearchParams()
      for (const [k, v] of Object.entries(opts.params || {})) {
        if (v !== undefined && v !== null && String(v).trim() !== '') {
          qs.set(k, String(v))
        }
      }
      const queryStr = qs.toString()
      const base = String(config.public.apiBase || '/api').replace(/\/+$/, '')
      const cleanPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`
      const url = `${base}${cleanPath}${queryStr ? `?${queryStr}` : ''}`

      const headers: Record<string, string> = {
        Authorization: `Bearer ${token}`
      }
      if (method === 'POST') {
        headers['Content-Type'] = 'application/json'
      }

      const res = await fetch(url, {
        method,
        headers,
        body: method === 'POST' ? JSON.stringify(opts.body || {}) : undefined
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
      const filename = fnMatch ? fnMatch[1] : (opts.fallbackFilename || 'documento_santa_luisa.pdf')

      const blob = await res.blob()
      const blobUrl = URL.createObjectURL(blob)
      return { blob, blobUrl, filename }
    } catch (err: any) {
      pdfError.value = err?.message || 'Error al generar el documento PDF.'
      return null
    }
  }

  function triggerBlobDownload(blobUrl: string, filename: string) {
    if (!import.meta.client) return
    const link = document.createElement('a')
    link.href = blobUrl
    link.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  function printBlobUrl(blobUrl: string, iframeEl?: HTMLIFrameElement | null) {
    if (!import.meta.client || !blobUrl) return
    try {
      if (iframeEl?.contentWindow) {
        iframeEl.contentWindow.focus()
        iframeEl.contentWindow.print()
        return
      }
    } catch (_) {}

    const printFrame = document.createElement('iframe')
    printFrame.style.position = 'fixed'
    printFrame.style.right = '0'
    printFrame.style.bottom = '0'
    printFrame.style.width = '0'
    printFrame.style.height = '0'
    printFrame.style.border = '0'
    printFrame.src = blobUrl
    document.body.appendChild(printFrame)
    printFrame.onload = () => {
      try {
        printFrame.contentWindow?.focus()
        printFrame.contentWindow?.print()
      } catch (_) {
        window.open(blobUrl, '_blank')
      }
      setTimeout(() => {
        try { document.body.removeChild(printFrame) } catch (_) {}
      }, 60000)
    }
  }

  async function downloadVectorPdf(
    endpointPath: string,
    params: Record<string, string | number | boolean | undefined | null> = {},
    fallbackFilename = 'reporte_santa_luisa.pdf',
    key = 'default'
  ) {
    downloadingKey.value = key
    try {
      const result = await fetchVectorPdfBlob(endpointPath, { method: 'GET', params, fallbackFilename })
      if (!result) return false
      triggerBlobDownload(result.blobUrl, result.filename)
      setTimeout(() => URL.revokeObjectURL(result.blobUrl), 15000)
      return true
    } finally {
      downloadingKey.value = null
    }
  }

  async function postDownloadVectorPdf(
    endpointPath: string,
    body: Record<string, any>,
    fallbackFilename = 'reporte_santa_luisa.pdf',
    key = 'default'
  ) {
    downloadingKey.value = key
    try {
      const result = await fetchVectorPdfBlob(endpointPath, { method: 'POST', body, fallbackFilename })
      if (!result) return false
      triggerBlobDownload(result.blobUrl, result.filename)
      setTimeout(() => URL.revokeObjectURL(result.blobUrl), 15000)
      return true
    } finally {
      downloadingKey.value = null
    }
  }

  async function postPrintVectorPdf(
    endpointPath: string,
    body: Record<string, any>,
    key = 'print'
  ) {
    downloadingKey.value = key
    try {
      const result = await fetchVectorPdfBlob(endpointPath, { method: 'POST', body })
      if (!result) return false
      printBlobUrl(result.blobUrl)
      return true
    } finally {
      downloadingKey.value = null
    }
  }

  return {
    downloadingKey,
    pdfError,
    fetchVectorPdfBlob,
    triggerBlobDownload,
    printBlobUrl,
    downloadVectorPdf,
    postDownloadVectorPdf,
    postPrintVectorPdf
  }
}
