<template>
  <div class="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex items-center justify-center p-6 font-sans">
    <div class="w-full max-w-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5">
      <div class="flex items-center gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <img :src="resolvePhotoUrl(institution.logo_url) || '/logocolegio.png'" :alt="institution.name || 'Institución'" class="w-10 h-10 object-contain" />
        <div class="min-w-0">
          <p class="text-sm font-semibold font-display text-slate-900 dark:text-slate-50 truncate">{{ institution.name || 'Plataforma Escolar' }}</p>
          <p class="text-xs text-slate-500 dark:text-slate-400">Recuperación segura de sesión</p>
        </div>
      </div>

      <div class="space-y-2">
        <p class="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Código {{ error?.statusCode || 500 }}
        </p>
        <h1 class="text-xl font-semibold font-display text-slate-900 dark:text-slate-50">
          {{ isNotFound ? 'Página no encontrada' : 'Se produjo una interrupción controlada' }}
        </h1>
        <p class="text-sm text-slate-600 dark:text-slate-300">
          {{ isNotFound
            ? 'La ruta solicitada no existe o fue movida. Puede regresar al panel principal sin perder su sesión.'
            : 'El sistema capturó la excepción de forma segura. Sus datos registrados en la base de datos permanecen íntegros.' }}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5 pt-2">
        <button type="button" @click="goHome" class="btn-primary text-sm">
          <ui-icon name="dashboard" size="sm" />
          <span>Volver al Panel Principal</span>
        </button>
        <button type="button" @click="retryCurrent" class="btn-secondary text-sm">
          <ui-icon name="refresh" size="sm" />
          <span>Reintentar</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useInstitution } from '~/composables/useInstitution'
import { resolvePhotoUrl } from '~/composables/usePhotoUrl'

const props = defineProps<{ error: any }>()
const { institution } = useInstitution()
const isNotFound = computed(() => Number(props.error?.statusCode) === 404)

const goHome = () => clearError({ redirect: '/dashboard' })
const retryCurrent = () => clearError()
</script>
