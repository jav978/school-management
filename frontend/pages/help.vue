<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div class="flex items-center gap-2.5">
        <ui-icon name="video" size="lg" class="text-slate-700 dark:text-slate-300" />
        <div>
          <h1 class="text-2xl font-bold font-display text-slate-900 dark:text-white tracking-tight">
            Centro de Ayuda y Videotutoriales
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Videos explicativos y guías paso a paso para cada módulo de U.E. Colegio Santa Luisa.
          </p>
        </div>
      </div>

      <button
        v-if="isAdmin"
        type="button"
        data-testid="create-help-video-btn"
        @click="openModal()"
        class="px-4 py-2 text-xs font-semibold rounded-lg bg-brand-primary hover:bg-brand-primary/90 text-white inline-flex items-center gap-1.5 cursor-pointer"
      >
        <ui-icon name="plus" size="xs" />
        <span>Agregar Video Guía</span>
      </button>
    </div>

    <!-- Search -->
    <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center gap-3">
      <div class="relative flex-1 min-w-[240px]">
        <span class="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
          <ui-icon name="search" size="xs" />
        </span>
        <input
          v-model="search"
          type="text"
          placeholder="Buscar videotutorial por módulo o tema..."
          class="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
        />
      </div>
    </div>

    <!-- Video Guides Grid -->
    <div v-if="loading" class="p-10 text-center text-xs text-slate-500">Cargando biblioteca de ayuda...</div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div
        v-for="v in filteredVideos"
        :key="v.id"
        class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
      >
        <div class="space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2">
              <ui-icon name="video" size="md" class="text-slate-600 dark:text-slate-300" />
              <span class="text-[10px] font-mono font-semibold uppercase px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                {{ v.module_key }}
              </span>
            </div>
            <span class="text-[11px] font-mono text-slate-500">{{ v.duration_label || '3 min' }}</span>
          </div>

          <div>
            <h2 class="text-base font-bold text-slate-900 dark:text-white">{{ v.title }}</h2>
            <p v-if="v.description" class="text-xs text-slate-500 dark:text-slate-400 mt-1">{{ v.description }}</p>
          </div>

          <!-- Video Preview if URL present -->
          <div v-if="v.video_url" class="aspect-video rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950">
            <iframe v-if="toEmbedUrl(v.video_url)" :src="toEmbedUrl(v.video_url)" class="w-full h-full" allowfullscreen></iframe>
            <video v-else :src="v.video_url" controls class="w-full h-full"></video>
          </div>

          <!-- Steps Checklist -->
          <ol v-if="parseSteps(v.steps_summary).length > 0" class="text-xs text-slate-600 dark:text-slate-300 space-y-1 list-decimal list-inside pt-1">
            <li v-for="(s, i) in parseSteps(v.steps_summary)" :key="i">{{ s }}</li>
          </ol>
        </div>

        <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <span class="text-[11px] text-slate-400">
            {{ v.video_url ? 'Video disponible' : 'Guía paso a paso (enlace de video editable por admin)' }}
          </span>
          <div v-if="isAdmin" class="flex items-center gap-1">
            <button type="button" @click="openModal(v)" class="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded cursor-pointer" title="Editar video">
              <ui-icon name="edit" size="sm" />
            </button>
            <button type="button" @click="deleteVideo(v)" class="p-1.5 text-slate-500 hover:text-rose-600 rounded cursor-pointer" title="Eliminar video">
              <ui-icon name="trash" size="sm" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Admin Modal: Create / Edit Help Video -->
    <Teleport to="body">
      <div v-if="showModal" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto" @click.self="showModal = false">
        <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-lg overflow-hidden">
          <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 class="text-base font-bold text-slate-900 dark:text-white">{{ editing ? 'Editar Video Guía' : 'Nuevo Video Guía' }}</h2>
            <button type="button" @click="showModal = false" class="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
              <ui-icon name="close" size="sm" />
            </button>
          </div>
          <form @submit.prevent="saveVideo" class="p-6 space-y-4">
            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Módulo *</label>
                <select v-model="form.module_key" class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100">
                  <option value="grades-linear">Registro de Calificaciones Lineal</option>
                  <option value="eval-plan">Plan de Evaluación</option>
                  <option value="specialist-boletas">Boletas de Especialistas</option>
                  <option v-if="videoExamsEnabled" value="video-exams">Videoexamen</option>
                  <option value="distinctions">Estudiantes Sobresalientes</option>
                  <option value="incidents">Incidencias y Convivencia</option>
                  <option value="communication">Comunicación</option>
                  <option value="general">General</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Duración</label>
                <input v-model="form.duration_label" type="text" placeholder="Ej: 4 min" class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
              </div>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Título *</label>
              <input v-model="form.title" required type="text" class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">URL del Video (YouTube, Vimeo, Loom o MP4)</label>
              <input v-model="form.video_url" type="url" placeholder="https://www.youtube.com/watch?v=..." class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Descripción</label>
              <textarea v-model="form.description" rows="2" class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 resize-none"></textarea>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Pasos rápidos (uno por línea)</label>
              <textarea v-model="form.stepsText" rows="4" placeholder="Paso 1&#10;Paso 2&#10;Paso 3" class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 resize-none"></textarea>
            </div>
            <div class="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button type="button" @click="showModal = false" class="px-4 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 cursor-pointer">Cancelar</button>
              <button type="submit" :disabled="saving" class="px-4 py-2 text-xs font-semibold bg-brand-primary text-white rounded-lg cursor-pointer">
                {{ saving ? 'Guardando...' : 'Guardar Video' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'
import { useInstitution } from '~/composables/useInstitution'

const api = useApi()
const authStore = useAuthStore()
const toast = useToast()
const { videoExamsEnabled } = useInstitution()

const isAdmin = computed(() => ['admin', 'coordinator'].includes(authStore.userRole || ''))
const videos = ref<any[]>([])
const loading = ref(true)
const saving = ref(false)
const search = ref('')
const showModal = ref(false)
const editing = ref<any>(null)

const form = ref({
  module_key: 'grades-linear',
  title: '',
  description: '',
  video_url: '',
  duration_label: '3 min',
  stepsText: ''
})

const filteredVideos = computed(() => {
  const base = videoExamsEnabled.value
    ? videos.value
    : videos.value.filter(v => v.module_key !== 'video-exams')
  const q = search.value.trim().toLowerCase()
  if (!q) return base
  return base.filter(v =>
    v.title?.toLowerCase().includes(q) ||
    v.description?.toLowerCase().includes(q) ||
    v.module_key?.toLowerCase().includes(q)
  )
})

const parseSteps = (val: any): string[] => {
  if (!val) return []
  if (Array.isArray(val)) return val
  try { return JSON.parse(val) } catch { return [] }
}

const toEmbedUrl = (url: string) => {
  if (!url) return ''
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/)
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`
  const vm = url.match(/vimeo\.com\/(\d+)/)
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`
  const loom = url.match(/loom\.com\/share\/([a-zA-Z0-9]+)/)
  if (loom) return `https://www.loom.com/embed/${loom[1]}`
  return ''
}

const fetchVideos = async () => {
  loading.value = true
  try {
    const res: any = await api.get('help-videos')
    videos.value = res?.data || res || []
  } finally {
    loading.value = false
  }
}

const openModal = (v: any = null) => {
  editing.value = v
  if (v) {
    form.value = {
      module_key: v.module_key,
      title: v.title,
      description: v.description || '',
      video_url: v.video_url || '',
      duration_label: v.duration_label || '3 min',
      stepsText: parseSteps(v.steps_summary).join('\n')
    }
  } else {
    form.value = { module_key: 'grades-linear', title: '', description: '', video_url: '', duration_label: '3 min', stepsText: '' }
  }
  showModal.value = true
}

const saveVideo = async () => {
  saving.value = true
  try {
    const payload = {
      module_key: form.value.module_key,
      title: form.value.title,
      description: form.value.description,
      video_url: form.value.video_url,
      duration_label: form.value.duration_label,
      steps_summary: form.value.stepsText.split('\n').map(s => s.trim()).filter(Boolean)
    }
    if (editing.value) {
      await api.patch(`help-videos/${editing.value.id}`, payload)
      toast.success('Video guía actualizado.')
    } else {
      await api.post('help-videos', payload)
      toast.success('Video guía creado.')
    }
    showModal.value = false
    await fetchVideos()
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error al guardar video guía.')
  } finally {
    saving.value = false
  }
}

const deleteVideo = async (v: any) => {
  await api.remove(`help-videos/${v.id}`)
  toast.warning('Video guía eliminado.')
  await fetchVideos()
}

onMounted(fetchVideos)
</script>
