<template>
  <div class="h-screen w-screen overflow-hidden print:h-auto print:w-auto print:overflow-visible print:bg-white bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex font-sans">
    <!-- Sidebar: Fixed on desktop, slide-over drawer on mobile -->
    <div
      :class="[
        isSidebarOpen ? 'translate-x-0' : '-translate-x-full',
        'fixed inset-y-0 left-0 z-50 w-[264px] max-w-[85vw] lg:static lg:translate-x-0 transition-transform duration-200 ease-out h-full flex-shrink-0 print:hidden'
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
    <div class="flex-1 flex flex-col min-w-0 h-full overflow-hidden print:h-auto print:min-h-0 print:overflow-visible print:block">
      <layout-header class="print:hidden" @toggle-sidebar="isSidebarOpen = !isSidebarOpen" />

      <main class="flex-1 overflow-y-auto w-full px-4 py-5 sm:px-6 lg:px-8 pb-24 lg:pb-8 print:p-0 print:m-0 print:h-auto print:min-h-0 print:overflow-visible print:block flex flex-col justify-between">
        <div class="max-w-[1600px] mx-auto w-full flex-1 print:max-w-none print:p-0 print:block">
          <slot />
        </div>

        <!-- Global Institutional Footer -->
        <footer class="mt-10 pt-5 pb-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 print:hidden flex-shrink-0">
          <div class="max-w-[1600px] mx-auto w-full flex flex-col sm:flex-row items-center justify-between gap-2">
            <p>
              © 2026 <span class="font-medium text-slate-700 dark:text-slate-200">U.E. Colegio Santa Luisa</span> — Licencia MIT
            </p>
            <p>
              Desarrollado por <span class="font-medium text-slate-700 dark:text-slate-200">José Vásquez</span>
              (<a href="mailto:jvasquez978@gmail.com" class="hover:underline text-slate-600 dark:text-slate-300">jvasquez978@gmail.com</a>)
            </p>
          </div>
        </footer>
      </main>
    </div>

    <!-- Mobile Bottom Navigation -->
    <layout-bottom-nav @open-menu="isSidebarOpen = true" />

    <!-- Global Toast & Feedback -->
    <ui-toast />
    <feedback-system-feedback-modal />
  </div>
</template>

<script setup>
const isSidebarOpen = ref(false)
const route = useRoute()

watch(() => route.path, () => {
  isSidebarOpen.value = false
})
</script>
