<template>
  <nav
    class="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--bg-surface)]/95 backdrop-blur-sm border-t border-[var(--border-color)] px-2 py-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom,0px))] print:hidden"
    aria-label="Navegación inferior móvil"
  >
    <div class="max-w-md mx-auto grid grid-cols-5 items-center gap-1">
      <NuxtLink
        v-for="item in dockItems"
        :key="item.to"
        :to="item.to"
        class="flex flex-col items-center justify-center py-1.5 min-h-[44px] rounded-lg text-[var(--text-muted)] hover:text-[var(--info)] transition-colors"
        active-class="!text-[var(--info)] font-semibold"
      >
        <ui-icon :name="item.icon" size="md" />
        <span class="text-[11px] mt-0.5 truncate">{{ item.label }}</span>
      </NuxtLink>

      <button
        type="button"
        @click="$emit('open-menu')"
        class="flex flex-col items-center justify-center py-1.5 min-h-[44px] rounded-lg text-[var(--text-muted)] hover:text-[var(--info)] transition-colors cursor-pointer"
      >
        <ui-icon name="menu" size="md" />
        <span class="text-[11px] mt-0.5">Menú</span>
      </button>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useAuthStore } from '~/stores/auth'

defineEmits(['open-menu'])

const authStore = useAuthStore()
const role = computed(() => authStore.userRole || authStore.user?.role || '')

const dockItems = computed(() => {
  if (role.value === 'parent') {
    return [
      { to: '/dashboard', icon: 'dashboard', label: 'Inicio' },
      { to: '/boletas', icon: 'boletas', label: 'Boletas' },
      { to: '/finance', icon: 'finance', label: 'Pagos' },
      { to: '/schedules', icon: 'schedules', label: 'Horarios' }
    ]
  }
  if (role.value === 'student') {
    return [
      { to: '/dashboard', icon: 'dashboard', label: 'Inicio' },
      { to: '/schedules', icon: 'schedules', label: 'Horarios' },
      { to: '/grades', icon: 'grades', label: 'Notas' },
      { to: '/assignments', icon: 'assignments', label: 'Tareas' }
    ]
  }
  if (role.value === 'teacher') {
    return [
      { to: '/dashboard', icon: 'dashboard', label: 'Inicio' },
      { to: '/students', icon: 'students', label: 'Alumnos' },
      { to: '/grades', icon: 'grades', label: 'Notas' },
      { to: '/schedules', icon: 'schedules', label: 'Horario' }
    ]
  }
  return [
    { to: '/dashboard', icon: 'dashboard', label: 'Inicio' },
    { to: '/students', icon: 'students', label: 'Alumnos' },
    { to: '/schedules', icon: 'schedules', label: 'Horarios' },
    { to: '/reports', icon: 'reports', label: 'Reportes' }
  ]
})
</script>
