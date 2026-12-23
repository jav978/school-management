<template>
  <div class="mb-6">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div class="min-w-0">
        <h1 class="text-2xl font-semibold font-display text-slate-900 dark:text-slate-50 tracking-tight">
          {{ displayTitle }}
        </h1>
        <p v-if="displaySubtitle" class="text-sm text-slate-500 dark:text-slate-400 mt-1">
          {{ displaySubtitle }}
        </p>
      </div>
      <div v-if="$slots.actions" class="flex flex-wrap items-center gap-2.5 flex-shrink-0">
        <slot name="actions" />
      </div>
    </div>
    <div v-if="$slots.default" class="mt-4">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLanguage } from '~/composables/useLanguage'

const props = withDefaults(defineProps<{
  title: string
  subtitle?: string
}>(), {
  subtitle: ''
})

const { t } = useLanguage()

const displayTitle = computed(() => t(props.title, props.title))
const displaySubtitle = computed(() => (props.subtitle ? t(props.subtitle, props.subtitle) : ''))
</script>
