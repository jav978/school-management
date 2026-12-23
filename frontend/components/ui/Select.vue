<template>
  <div class="space-y-1.5">
    <label
      v-if="label"
      :for="selectId"
      class="block text-sm font-medium text-slate-700 dark:text-slate-200"
    >
      {{ label }}
      <span v-if="required" class="text-rose-600 dark:text-rose-400" aria-hidden="true">*</span>
    </label>

    <select
      :id="selectId"
      :value="modelValue"
      @change="$emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
      :required="required"
      :disabled="disabled"
      :aria-invalid="Boolean(error)"
      :aria-describedby="error ? errorId : undefined"
      :class="[
        'w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
        error
          ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20'
          : 'border-slate-300 dark:border-slate-700 focus:border-blue-900 dark:focus:border-blue-500 focus:ring-blue-900/20 dark:focus:ring-blue-500/25'
      ]"
    >
      <option v-if="placeholder" value="">{{ placeholder }}</option>
      <option
        v-for="option in options"
        :key="String(option.value)"
        :value="option.value"
      >
        {{ option.label }}
      </option>
    </select>

    <p v-if="error" :id="errorId" role="alert" class="text-xs text-rose-600 dark:text-rose-400">
      {{ error }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { useId } from 'vue'

withDefaults(defineProps<{
  modelValue?: string | number | null
  options: Array<{ value: string | number; label: string }>
  label?: string
  placeholder?: string
  required?: boolean
  disabled?: boolean
  error?: string
}>(), {
  modelValue: '',
  label: '',
  placeholder: '',
  required: false,
  disabled: false,
  error: ''
})

defineEmits(['update:modelValue'])

const uid = useId()
const selectId = `select-${uid}`
const errorId = `select-err-${uid}`
</script>
