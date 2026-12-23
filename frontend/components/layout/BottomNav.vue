<template>
  <nav
    class="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-sm border-t border-slate-200 dark:border-slate-800 px-2 py-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom,0px))] print:hidden"
    aria-label="Navegación inferior móvil"
  >
    <div class="max-w-md mx-auto grid grid-cols-5 items-center gap-1">
      <NuxtLink
        to="/dashboard"
        class="flex flex-col items-center justify-center py-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-blue-900 dark:hover:text-blue-400 transition-colors"
        active-class="!text-blue-900 dark:!text-blue-400 font-semibold"
      >
        <ui-icon name="dashboard" size="md" />
        <span class="text-[11px] mt-0.5">Inicio</span>
      </NuxtLink>

      <NuxtLink
        to="/schedules"
        class="flex flex-col items-center justify-center py-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-blue-900 dark:hover:text-blue-400 transition-colors"
        active-class="!text-blue-900 dark:!text-blue-400 font-semibold"
      >
        <ui-icon name="schedules" size="md" />
        <span class="text-[11px] mt-0.5">Horarios</span>
      </NuxtLink>

      <NuxtLink
        to="/students"
        class="flex flex-col items-center justify-center py-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-blue-900 dark:hover:text-blue-400 transition-colors"
        active-class="!text-blue-900 dark:!text-blue-400 font-semibold"
      >
        <ui-icon name="students" size="md" />
        <span class="text-[11px] mt-0.5">Alumnos</span>
      </NuxtLink>

      <NuxtLink
        to="/grades"
        class="flex flex-col items-center justify-center py-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-blue-900 dark:hover:text-blue-400 transition-colors"
        active-class="!text-blue-900 dark:!text-blue-400 font-semibold"
      >
        <ui-icon name="grades" size="md" />
        <span class="text-[11px] mt-0.5">Notas</span>
      </NuxtLink>

      <button
        type="button"
        @click="$emit('open-menu')"
        class="flex flex-col items-center justify-center py-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-blue-900 dark:hover:text-blue-400 transition-colors cursor-pointer"
      >
        <ui-icon name="menu" size="md" />
        <span class="text-[11px] mt-0.5">Menú</span>
      </button>
    </div>
  </nav>
</template>

<script setup lang="ts">
defineEmits(['open-menu'])
</script>
