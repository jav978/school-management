<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-2 sm:p-4"
      @click.self="closeModal"
    >
      <div class="w-full max-w-7xl h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <!-- Studio Top Bar -->
        <div class="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-950/70 shrink-0">
          <div class="flex items-center gap-2.5 min-w-0">
            <ui-icon name="document" size="md" class="text-slate-700 dark:text-slate-300 shrink-0" />
            <div class="min-w-0">
              <h2 class="text-sm sm:text-base font-bold font-display text-slate-900 dark:text-white truncate">
                Estudio PDF Oficial · {{ modalTitle }}
              </h2>
              <p class="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Membrete U.E. Colegio "Santa Luisa" · Logos Oficiales + Código QR Verificable
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              @click="showEditor = !showEditor"
              class="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ui-icon name="edit" size="xs" />
              <span>{{ showEditor ? 'Ocultar Editor' : 'Editar Documento' }}</span>
            </button>

            <button
              type="button"
              :disabled="loading || !blobUrl"
              @click="handlePrint"
              data-testid="pdf-studio-print-btn"
              class="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ui-icon name="print" size="xs" />
              <span>Imprimir</span>
            </button>

            <button
              type="button"
              :disabled="loading || !blobUrl"
              @click="handleOpenTab"
              class="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer hidden sm:inline-flex"
            >
              <ui-icon name="eye" size="xs" />
              <span>Nueva Pestaña</span>
            </button>

            <button
              type="button"
              :disabled="loading || !blobUrl"
              @click="handleDownload"
              data-testid="pdf-studio-download-btn"
              class="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-brand-primary hover:bg-brand-primary/90 text-white disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ui-icon name="download" size="xs" />
              <span>Descargar PDF</span>
            </button>

            <button
              type="button"
              @click="closeModal"
              aria-label="Cerrar estudio PDF"
              class="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ui-icon name="close" size="sm" />
            </button>
          </div>
        </div>

        <!-- Split Pane Body -->
        <div class="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          <!-- Left Editor Panel -->
          <aside
            v-if="showEditor"
            class="w-full lg:w-80 xl:w-96 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 overflow-y-auto shrink-0 space-y-3.5"
          >
            <div class="flex items-center justify-between">
              <h3 class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Personalizar antes de imprimir
              </h3>
              <span class="text-[11px] font-medium text-slate-400">PDF Vectorial</span>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Título del Documento</label>
              <input
                v-model="draft.title"
                type="text"
                class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Subtítulo / Período</label>
              <input
                v-model="draft.subtitle"
                type="text"
                class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
            </div>

            <div v-if="allowOrientation">
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Orientación de Hoja</label>
              <div class="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  @click="draft.orientation = 'portrait'"
                  :class="draft.orientation === 'portrait'
                    ? 'bg-brand-primary text-white border-brand-primary'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'"
                  class="px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer"
                >
                  Vertical (Carta)
                </button>
                <button
                  type="button"
                  @click="draft.orientation = 'landscape'"
                  :class="draft.orientation === 'landscape'
                    ? 'bg-brand-primary text-white border-brand-primary'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'"
                  class="px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer"
                >
                  Horizontal (Carta)
                </button>
              </div>
            </div>

            <div v-if="modelOptions.length > 0">
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Diseño / Plantilla</label>
              <select
                v-model="draft.model"
                class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white cursor-pointer"
              >
                <option v-for="opt in modelOptions" :key="opt.value" :value="opt.value">
                  {{ opt.label }}
                </option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {{ observationsLabel }}
              </label>
              <textarea
                v-model="draft.observations"
                rows="3"
                placeholder="Agrega observaciones, apreciación pedagógica o notas al pie..."
                class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white resize-y"
              />
            </div>

            <div v-if="showSigners" class="grid grid-cols-1 gap-2.5">
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Firmante Izquierdo (Control de Estudios)</label>
                <input
                  v-model="draft.coordinator_signer"
                  type="text"
                  class="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Firmante Derecho (Dirección General)</label>
                <input
                  v-model="draft.principal_signer"
                  type="text"
                  class="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <!-- Institutional Toggles -->
            <div class="pt-1 space-y-2 border-t border-slate-100 dark:border-slate-800">
              <label class="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <span>Incluir Código QR Verificable</span>
                <input v-model="draft.include_qr" type="checkbox" class="rounded border-slate-300 cursor-pointer" />
              </label>
              <label class="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <span>Incluir Logotipo MPPE en Membrete</span>
                <input v-model="draft.include_mppe_logo" type="checkbox" class="rounded border-slate-300 cursor-pointer" />
              </label>
            </div>

            <button
              type="button"
              :disabled="loading"
              @click="refreshPreview"
              data-testid="pdf-studio-refresh-btn"
              class="w-full py-2 px-4 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200 text-white disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ui-icon :name="loading ? 'loader' : 'refresh'" size="xs" :class="loading ? 'animate-spin' : ''" />
              <span>{{ loading ? 'Generando vista previa...' : 'Aplicar y Actualizar Vista Previa' }}</span>
            </button>
          </aside>

          <!-- Right Live Vector PDF Preview Canvas -->
          <div class="flex-1 bg-slate-200 dark:bg-slate-950 relative flex flex-col min-h-0">
            <div
              v-if="loading"
              class="absolute inset-0 z-10 bg-slate-900/35 backdrop-blur-[1px] flex flex-col items-center justify-center gap-2 text-white"
            >
              <ui-icon name="loader" size="lg" class="animate-spin" />
              <p class="text-xs font-semibold">Renderizando documento PDF vectorial...</p>
            </div>

            <div
              v-if="errorMessage"
              class="m-6 p-4 rounded-xl border border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 text-xs space-y-2"
            >
              <p class="font-bold">No se pudo generar la vista previa PDF:</p>
              <p>{{ errorMessage }}</p>
              <button type="button" @click="refreshPreview" class="underline font-semibold cursor-pointer">Reintentar</button>
            </div>

            <iframe
              v-else-if="blobUrl"
              ref="previewIframe"
              :src="`${blobUrl}#toolbar=1&navpanes=0&view=FitH`"
              title="Vista previa oficial del documento PDF"
              class="w-full h-full border-0 bg-white"
            />
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import { useVectorPdf } from '~/composables/useVectorPdf'

export interface PdfStudioConfig {
  endpoint: string
  method: 'GET' | 'POST'
  modalTitle?: string
  fallbackFilename?: string
  allowOrientation?: boolean
  showSigners?: boolean
  observationsLabel?: string
  modelOptions?: { value: string; label: string }[]
  initialDraft?: {
    title?: string
    subtitle?: string
    observations?: string
    orientation?: 'portrait' | 'landscape'
    model?: string
    coordinator_signer?: string
    principal_signer?: string
    include_qr?: boolean
    include_mppe_logo?: boolean
  }
  baseParams?: Record<string, any>
  baseBody?: Record<string, any>
}

const props = defineProps<{
  open: boolean
  config: PdfStudioConfig | null
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const { fetchVectorPdfBlob, triggerBlobDownload, printBlobUrl, pdfError } = useVectorPdf()

const showEditor = ref(true)
const loading = ref(false)
const errorMessage = ref<string | null>(null)
const blobUrl = ref<string | null>(null)
const resolvedFilename = ref('documento_santa_luisa.pdf')
const previewIframe = ref<HTMLIFrameElement | null>(null)

const modalTitle = ref('Documento Oficial')
const allowOrientation = ref(false)
const showSigners = ref(true)
const observationsLabel = ref('Observaciones / Notas')
const modelOptions = ref<{ value: string; label: string }[]>([])

const draft = ref({
  title: '',
  subtitle: '',
  observations: '',
  orientation: 'portrait' as 'portrait' | 'landscape',
  model: 'moderna',
  coordinator_signer: 'Control de Estudios y Evaluación',
  principal_signer: 'Dirección General',
  include_qr: true,
  include_mppe_logo: true
})

function revokeCurrentBlob() {
  if (blobUrl.value) {
    URL.revokeObjectURL(blobUrl.value)
    blobUrl.value = null
  }
}

async function refreshPreview() {
  if (!props.config) return
  loading.value = true
  errorMessage.value = null

  try {
    const cfg = props.config
    const origin = import.meta.client ? window.location.origin : ''
    let result = null

    if (cfg.method === 'POST') {
      const mergedBody: Record<string, any> = {
        ...(cfg.baseBody || {}),
        title: draft.value.title,
        subtitle: draft.value.subtitle,
        orientation: draft.value.orientation,
        observations: draft.value.observations,
        teacher_observations: draft.value.observations,
        reason: draft.value.observations,
        model: draft.value.model,
        template: draft.value.model,
        coordinator_signer: draft.value.coordinator_signer,
        principal_signer: draft.value.principal_signer,
        include_qr: draft.value.include_qr,
        include_mppe_logo: draft.value.include_mppe_logo,
        verify_origin: origin
      }
      result = await fetchVectorPdfBlob(cfg.endpoint, {
        method: 'POST',
        body: mergedBody,
        fallbackFilename: cfg.fallbackFilename
      })
    } else {
      const mergedParams: Record<string, any> = {
        ...(cfg.baseParams || {}),
        title: draft.value.title,
        subtitle: draft.value.subtitle,
        notes: draft.value.observations,
        include_qr: draft.value.include_qr ? 'true' : 'false',
        include_mppe: draft.value.include_mppe_logo ? 'true' : 'false'
      }
      result = await fetchVectorPdfBlob(cfg.endpoint, {
        method: 'GET',
        params: mergedParams,
        fallbackFilename: cfg.fallbackFilename
      })
    }

    if (!result) {
      errorMessage.value = pdfError.value || 'Error generando el archivo PDF.'
      return
    }

    revokeCurrentBlob()
    blobUrl.value = result.blobUrl
    resolvedFilename.value = result.filename
  } finally {
    loading.value = false
  }
}

function handleDownload() {
  if (blobUrl.value) {
    triggerBlobDownload(blobUrl.value, resolvedFilename.value)
  }
}

function handlePrint() {
  if (blobUrl.value) {
    printBlobUrl(blobUrl.value, previewIframe.value)
  }
}

function handleOpenTab() {
  if (blobUrl.value && import.meta.client) {
    window.open(blobUrl.value, '_blank')
  }
}

function closeModal() {
  revokeCurrentBlob()
  emit('close')
}

watch(
  () => [props.open, props.config],
  ([isOpen, cfg]) => {
    if (isOpen && cfg) {
      const c = cfg as PdfStudioConfig
      modalTitle.value = c.modalTitle || 'Documento Oficial'
      allowOrientation.value = Boolean(c.allowOrientation)
      showSigners.value = c.showSigners !== false
      observationsLabel.value = c.observationsLabel || 'Observaciones / Notas'
      modelOptions.value = c.modelOptions || []

      draft.value = {
        title: c.initialDraft?.title || '',
        subtitle: c.initialDraft?.subtitle || '',
        observations: c.initialDraft?.observations || '',
        orientation: c.initialDraft?.orientation || 'portrait',
        model: c.initialDraft?.model || (c.modelOptions?.[0]?.value || 'moderna'),
        coordinator_signer: c.initialDraft?.coordinator_signer || 'Control de Estudios y Evaluación',
        principal_signer: c.initialDraft?.principal_signer || 'Dirección General',
        include_qr: c.initialDraft?.include_qr !== false,
        include_mppe_logo: c.initialDraft?.include_mppe_logo !== false
      }
      refreshPreview()
    } else if (!isOpen) {
      revokeCurrentBlob()
    }
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  revokeCurrentBlob()
})
</script>
