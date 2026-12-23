<template>
  <div class="text-center py-12 px-4">
    <div class="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 mx-auto mb-3 flex items-center justify-center">
      <ui-icon :name="iconName" size="lg" />
    </div>
    <h3 class="text-base font-semibold text-slate-900 dark:text-slate-100">{{ title }}</h3>
    <p class="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">{{ message }}</p>
    <div v-if="$slots.default" class="mt-4">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  icon?: string
  title?: string
  message?: string
}>(), {
  icon: 'search',
  title: 'Sin registros',
  message: 'No se encontraron elementos para mostrar con los filtros actuales.'
})

// If a legacy caller passes an emoji, map it safely to a Lucide icon
const iconName = computed(() => (/^[a-zA-Z0-9-]+$/.test(props.icon) ? props.icon : 'search'))
</script>
