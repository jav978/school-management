<template>
  <div v-if="helpVideosEnabled" class="inline-flex">
    <button
      type="button"
      @click="openHelp"
      class="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
      title="Ver video guía de este módulo"
    >
      <ui-icon name="video" size="xs" />
      <span>{{ label }}</span>
    </button>

    <Teleport to="body">
      <div
        v-if="open"
        class="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs overflow-y-auto"
        @click.self="open = false"
      >
        <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
          <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <ui-icon name="video" size="md" class="text-slate-700 dark:text-slate-300" />
              <div>
                <h2 class="text-base font-bold text-slate-900 dark:text-white">Video Guía del Módulo</h2>
                <p class="text-xs text-slate-500 dark:text-slate-400">Tutorial y pasos rápidos de uso</p>
              </div>
            </div>
            <button type="button" @click="open = false" class="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
              <ui-icon name="close" size="sm" />
            </button>
          </div>

          <div class="flex-1 overflow-y-auto p-6 space-y-5">
            <div v-if="loading" class="py-10 text-center text-xs text-slate-500">Cargando video guía...</div>
            <div v-else-if="videos.length === 0" class="py-10 text-center text-xs text-slate-500">
              No hay videos configurados todavía para este módulo. Un administrador puede añadir el enlace en el Centro de Ayuda.
            </div>
            <div v-else v-for="v in videos" :key="v.id" class="space-y-4">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <h3 class="text-sm font-bold text-slate-900 dark:text-white">{{ v.title }}</h3>
                  <p v-if="v.description" class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{{ v.description }}</p>
                </div>
                <span class="text-[11px] font-mono text-slate-500 shrink-0">{{ v.duration_label || '3 min' }}</span>
              </div>

              <!-- Embedded Video Player if URL configured -->
              <div v-if="v.video_url" class="aspect-video w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950">
                <iframe
                  v-if="toEmbedUrl(v.video_url)"
                  :src="toEmbedUrl(v.video_url)"
                  class="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowfullscreen
                ></iframe>
                <video v-else :src="v.video_url" controls class="w-full h-full"></video>
              </div>
              <div v-else class="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <ui-icon name="video" size="sm" />
                <span>Video pendiente de grabación/enlace por administración. Mientras tanto, sigue esta guía paso a paso:</span>
              </div>

              <!-- Step-by-step checklist -->
              <div v-if="parseSteps(v.steps_summary).length > 0" class="space-y-2">
                <p class="text-xs font-bold text-slate-800 dark:text-slate-200">Pasos clave:</p>
                <ol class="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-decimal list-inside">
                  <li v-for="(step, idx) in parseSteps(v.steps_summary)" :key="idx">{{ step }}</li>
                </ol>
              </div>
            </div>
          </div>

          <div class="px-6 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <NuxtLink to="/help" @click="open = false" class="text-xs font-semibold text-brand-primary dark:text-slate-200 hover:underline inline-flex items-center gap-1">
              <span>Ir al Centro de Ayuda completo</span>
              <ui-icon name="arrowRight" size="xs" />
            </NuxtLink>
            <button type="button" @click="open = false" class="px-4 py-1.5 text-xs font-semibold bg-brand-primary text-white rounded-lg cursor-pointer">
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useApi } from '~/composables/useApi'
import { useInstitution } from '~/composables/useInstitution'

const props = withDefaults(defineProps<{
  moduleKey: string
  label?: string
}>(), {
  label: 'Video guía'
})

const api = useApi()
const { institution } = useInstitution()
const helpVideosEnabled = computed(() => Boolean(institution.value?.settings?.help_videos_enabled === true))
const open = ref(false)
const loading = ref(false)
const videos = ref<any[]>([])

const openHelp = async () => {
  open.value = true
  loading.value = true
  try {
    const res: any = await api.get(`help-videos?module_key=${encodeURIComponent(props.moduleKey)}&active_only=true`)
    videos.value = res?.data || res || []
  } catch {
    videos.value = []
  } finally {
    loading.value = false
  }
}

const parseSteps = (val: any): string[] => {
  if (!val) return []
  if (Array.isArray(val)) return val
  try { return JSON.parse(val) } catch { return [] }
}

const toEmbedUrl = (url: string): string => {
  if (!url) return ''
  const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/)
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/)
  if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`
  const loomMatch = url.match(/loom\.com\/share\/([a-zA-Z0-9]+)/)
  if (loomMatch) return `https://www.loom.com/embed/${loomMatch[1]}`
  if (url.includes('drive.google.com/file/d/')) {
    const id = url.split('/file/d/')[1]?.split('/')[0]
    if (id) return `https://drive.google.com/file/d/${id}/preview`
  }
  return ''
}
</script>
