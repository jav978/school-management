<template>
  <div class="space-y-1.5">
    <label
      v-if="label"
      :for="fieldId"
      class="block text-sm font-medium text-slate-700 dark:text-slate-200"
    >
      {{ label }}
      <span v-if="required" class="text-rose-600 dark:text-rose-400" aria-hidden="true">*</span>
    </label>

    <textarea
      :id="fieldId"
      :value="modelValue || ''"
      @input="$emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
      :rows="rows"
      :placeholder="placeholder"
      :required="required"
      :disabled="disabled"
      :aria-invalid="Boolean(error)"
      :aria-describedby="error ? errorId : undefined"
      :class="[
        'w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 transition-colors disabled:opacity-50 resize-y',
        error
          ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20'
          : 'border-slate-300 dark:border-slate-700 focus:border-blue-900 dark:focus:border-blue-500 focus:ring-blue-900/20 dark:focus:ring-blue-500/25'
      ]"
    />

    <p v-if="error" :id="errorId" role="alert" class="text-xs text-rose-600 dark:text-rose-400">
      {{ error }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { useId } from 'vue'

withDefaults(defineProps<{
  modelValue?: string | null
  label?: string
  placeholder?: string
  rows?: number
  required?: boolean
  disabled?: boolean
  error?: string
}>(), {
  modelValue: '',
  label: '',
  placeholder: '',
  rows: 3,
  required: false,
  disabled: false,
  error: ''
})

defineEmits(['update:modelValue'])

const uid = useId()
const fieldId = `textarea-${uid}`
const errorId = `textarea-err-${uid}`
</script>
