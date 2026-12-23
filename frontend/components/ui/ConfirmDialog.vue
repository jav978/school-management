<template>
  <ui-modal :show="show" :title="title" size="sm" @close="$emit('cancel')">
    <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{{ message }}</p>

    <template #footer>
      <button type="button" @click="$emit('cancel')" class="btn-secondary">
        {{ cancelText }}
      </button>
      <button type="button" @click="$emit('confirm')" :class="confirmClass">
        {{ confirmText }}
      </button>
    </template>
  </ui-modal>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  show: boolean
  title?: string
  message: string
  confirmText?: string
  cancelText?: string
  confirmClass?: string
}>(), {
  title: 'Confirmar acción',
  confirmText: 'Confirmar',
  cancelText: 'Cancelar',
  confirmClass: 'btn-primary'
})

defineEmits(['confirm', 'cancel'])
</script>
