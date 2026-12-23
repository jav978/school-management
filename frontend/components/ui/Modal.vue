<template>
  <Teleport to="body">
    <Transition name="modal">
      <div
        v-if="show"
        class="fixed inset-0 z-50 flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="title ? titleId : undefined"
      >
        <!-- Backdrop -->
        <button
          type="button"
          tabindex="-1"
          aria-label="Cerrar ventana"
          class="fixed inset-0 bg-slate-950/55 cursor-default"
          @click="$emit('close')"
        />

        <!-- Dialog Panel -->
        <div
          :class="[
            sizeClasses[size] || sizeClasses.md,
            'modal-panel bg-white dark:bg-[#111827] w-full rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl relative z-10 max-h-[90vh] flex flex-col overflow-hidden'
          ]"
        >
          <!-- Header -->
          <div class="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex-shrink-0">
            <h3 :id="titleId" class="text-base font-semibold font-display text-slate-900 dark:text-slate-50">
              {{ title }}
            </h3>
            <button
              type="button"
              aria-label="Cerrar"
              @click="$emit('close')"
              class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ui-icon name="x" size="sm" />
            </button>
          </div>

          <!-- Scrollable Body -->
          <div class="px-6 py-5 overflow-y-auto text-sm text-slate-600 dark:text-slate-300 space-y-4">
            <slot />
          </div>

          <!-- Footer Actions -->
          <div
            v-if="$slots.footer"
            class="px-6 py-3.5 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 flex-shrink-0"
          >
            <slot name="footer" />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { useId, onMounted, onUnmounted } from 'vue'

const props = withDefaults(defineProps<{
  show: boolean
  title?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
}>(), {
  title: '',
  size: 'md'
})

const emit = defineEmits(['close'])
const titleId = `modal-title-${useId()}`

const sizeClasses: Record<string, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl'
}

const onKeydown = (e: KeyboardEvent) => {
  if (props.show && e.key === 'Escape') {
    emit('close')
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<style scoped>
.modal-enter-active,
.modal-leave-active {
  transition: opacity 150ms ease;
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
.modal-enter-from .modal-panel,
.modal-leave-to .modal-panel {
  transform: scale(0.98) translateY(6px);
}
</style>
