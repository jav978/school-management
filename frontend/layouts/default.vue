<template>
  <div class="app-canvas h-screen w-screen overflow-hidden print:h-auto print:w-auto print:overflow-visible print:bg-white bg-[var(--bg-main)] text-[var(--text-main)] flex font-sans">
    <!-- Decorative Geometric Background Layer (3 selectable modes, Dark & Light adaptive) -->
    <ui-app-canvas-bg />

    <!-- Sidebar: Fixed on desktop, slide-over drawer on mobile -->
    <div
      :class="[
        isSidebarOpen ? 'translate-x-0' : '-translate-x-full',
        'fixed inset-y-0 left-0 z-50 w-[264px] max-w-[85vw] lg:static lg:z-10 lg:translate-x-0 transition-transform duration-200 ease-out h-full flex-shrink-0 print:hidden'
      ]"
    >
      <layout-sidebar @close="isSidebarOpen = false" />
    </div>

    <!-- Mobile drawer backdrop -->
    <button
      v-if="isSidebarOpen"
      type="button"
      aria-label="Cerrar menú lateral"
      @click="isSidebarOpen = false"
      class="fixed inset-0 z-40 bg-slate-950/50 lg:hidden print:hidden cursor-default"
    />

    <!-- Main Content Area -->
    <div class="app-content flex-1 flex flex-col min-w-0 h-full overflow-hidden print:h-auto print:min-h-0 print:overflow-visible print:block">
      <layout-header class="print:hidden" @toggle-sidebar="isSidebarOpen = !isSidebarOpen" />

      <!-- Offline / Connection Resilience Banner (non-blocking) -->
      <div
        v-if="!isOnline"
        role="status"
        class="print:hidden px-4 py-2 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200 text-xs flex items-center justify-between gap-3"
      >
        <div class="flex items-center gap-2 min-w-0">
          <ui-icon name="alertTriangle" size="xs" class="flex-shrink-0" />
          <span class="truncate">{{ t('offlineBanner') }}</span>
        </div>
        <button
          type="button"
          @click="reloadSafely"
          class="px-2.5 py-1 rounded-md border border-amber-300 dark:border-amber-700 font-semibold hover:bg-amber-100 dark:hover:bg-amber-900/50 flex-shrink-0 cursor-pointer"
        >
          {{ t('retry') }}
        </button>
      </div>

      <main ref="mainScrollRef" @scroll.passive="onMainScroll" class="flex-1 overflow-y-auto overflow-x-clip w-full max-w-full min-w-0 px-3.5 py-4 sm:px-6 sm:py-5 lg:px-8 pb-6 lg:pb-8 print:p-0 print:m-0 print:h-auto print:min-h-0 print:overflow-visible print:block flex flex-col justify-between">
        <div class="max-w-[1600px] mx-auto w-full min-w-0 flex-1 print:max-w-none print:p-0 print:block">
          <!-- Resilient View Error Boundary: isolates runtime exceptions without collapsing navigation -->
          <NuxtErrorBoundary @error="handleBoundaryError">
            <slot />

            <template #error="{ error, clearError }">
              <div class="surface-card max-w-xl mx-auto my-12 p-6 sm:p-8 space-y-4">
                <div class="flex items-start gap-3">
                  <ui-icon name="alertTriangle" size="lg" class="text-slate-600 dark:text-slate-300 flex-shrink-0 mt-0.5" />
                  <div class="space-y-1 min-w-0">
                    <h2 class="text-lg font-semibold font-display text-slate-900 dark:text-slate-50">
                      Esta vista encontró una incidencia temporal
                    </h2>
                    <p class="text-sm text-slate-600 dark:text-slate-300">
                      La plataforma continúa operativa y su sesión está protegida. Puede reintentar la carga de esta sección o navegar a otro módulo desde el menú lateral.
                    </p>
                    <p v-if="error?.message" class="text-xs font-mono text-slate-500 dark:text-slate-400 pt-1 break-words">
                      Detalle técnico: {{ error.message }}
                    </p>
                  </div>
                </div>
                <div class="flex flex-wrap items-center gap-2.5 pt-2">
                  <button type="button" @click="clearError()" class="btn-primary text-sm">
                    <ui-icon name="refresh" size="sm" />
                    <span>Reintentar vista</span>
                  </button>
                  <button type="button" @click="recoverToDashboard(clearError)" class="btn-secondary text-sm">
                    <ui-icon name="dashboard" size="sm" />
                    <span>Ir al Panel Principal</span>
                  </button>
                </div>
              </div>
            </template>
          </NuxtErrorBoundary>
        </div>

        <!-- Global White-Label Platform Footer -->
        <footer class="mt-10 pt-5 pb-2 border-t border-[var(--border-color)] text-xs text-[var(--text-muted)] print:hidden flex-shrink-0">
          <div class="max-w-[1600px] mx-auto w-full flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
            <p class="leading-relaxed max-w-full break-words">
              © {{ new Date().getFullYear() }} <strong class="font-semibold text-slate-700 dark:text-slate-200">NexusAcademix</strong>
              <span class="hidden sm:inline"> · </span><br class="sm:hidden" />{{ t('developedBy') }}
              <a href="https://josevasquez-dev.vercel.app/" target="_blank" rel="noopener noreferrer" class="font-medium text-slate-600 dark:text-slate-300 hover:text-[var(--primary)] hover:underline whitespace-nowrap">José Vásquez</a>
            </p>
            <div class="flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-400 dark:text-slate-500">
              <a href="https://www.linkedin.com/in/jose-vasquez978" target="_blank" rel="noopener noreferrer" class="hover:text-[var(--primary)] transition-colors">LinkedIn</a>
              <a href="https://github.com/jav978" target="_blank" rel="noopener noreferrer" class="hover:text-[var(--primary)] transition-colors">GitHub</a>
              <a href="https://www.instagram.com/jav_978/" target="_blank" rel="noopener noreferrer" class="hover:text-[var(--primary)] transition-colors">Instagram</a>
              <a href="https://x.com/JoseAntonio978" target="_blank" rel="noopener noreferrer" class="hover:text-[var(--primary)] transition-colors">X</a>
              <span class="hidden sm:inline opacity-50">|</span>
              <span class="tabular-nums">{{ institution.academic_year_label || '2026–2027' }} · v2.2 · Open Source (MIT)</span>
            </div>
          </div>
        </footer>
      </main>
    </div>

    <!-- Floating Scroll-to-Top Button -->
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 translate-y-2 scale-95"
      enter-to-class="opacity-100 translate-y-0 scale-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100 translate-y-0 scale-100"
      leave-to-class="opacity-0 translate-y-2 scale-95"
    >
      <button
        v-if="showScrollTop"
        type="button"
        :aria-label="t('backToTop')"
        :title="t('backToTop')"
        @click="scrollToTop"
        class="fixed bottom-5 right-5 z-30 w-10 h-10 rounded-full bg-slate-800/35 dark:bg-slate-200/20 hover:bg-brand-primary dark:hover:bg-brand-primary text-white/80 hover:text-white backdrop-blur-xs opacity-40 hover:opacity-100 focus:opacity-100 shadow-sm hover:shadow-lg ring-1 ring-slate-900/10 dark:ring-white/15 flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer print:hidden"
      >
        <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="m18 15-6-6-6 6" />
        </svg>
      </button>
    </Transition>

    <!-- Global Toast, Feedback & 5-Min Inactivity Guard -->
    <ui-toast />
    <ui-idle-timeout-modal />
    <feedback-system-feedback-modal />
  </div>
</template>

<script setup>
import { useInstitution } from '~/composables/useInstitution'
import { useLanguage } from '~/composables/useLanguage'

const { t } = useLanguage()

const isSidebarOpen = ref(false)
const isOnline = ref(true)
const mainScrollRef = ref(null)
const showScrollTop = ref(false)
const route = useRoute()
const { institution } = useInstitution()

const onMainScroll = () => {
  const el = mainScrollRef.value
  showScrollTop.value = Boolean(el && el.scrollTop > 320)
}

const scrollToTop = () => {
  const el = mainScrollRef.value
  if (el) el.scrollTo({ top: 0, behavior: 'smooth' })
}

const updateOnlineStatus = () => {
  if (typeof navigator !== 'undefined') {
    isOnline.value = navigator.onLine
  }
}

const reloadSafely = () => {
  if (typeof window !== 'undefined') {
    window.location.reload()
  }
}

onMounted(() => {
  updateOnlineStatus()
  window.addEventListener('online', updateOnlineStatus)
  window.addEventListener('offline', updateOnlineStatus)
})

onUnmounted(() => {
  window.removeEventListener('online', updateOnlineStatus)
  window.removeEventListener('offline', updateOnlineStatus)
})

const handleBoundaryError = (err) => {
  console.warn('[SantaLuisa Boundary] Isolated view error:', err)
}

const recoverToDashboard = (clearError) => {
  clearError()
  navigateTo('/dashboard')
}

watch(() => route.path, () => {
  isSidebarOpen.value = false
  showScrollTop.value = false
})
</script>
