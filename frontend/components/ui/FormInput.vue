<template>
  <div class="space-y-1.5">
    <label
      v-if="label"
      :for="inputId"
      class="block text-sm font-medium text-slate-700 dark:text-slate-200"
    >
      {{ label }}
      <span v-if="required" class="text-rose-600 dark:text-rose-400" aria-hidden="true">*</span>
    </label>

    <input
      :id="inputId"
      :value="modelValue"
      @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
      @blur="$emit('blur')"
      :type="type"
      :placeholder="placeholder"
      :required="required"
      :disabled="disabled"
      :min="min"
      :max="max"
      :step="step"
      :autocomplete="autocomplete"
      :aria-invalid="Boolean(error)"
      :aria-describedby="error ? errorId : (hint ? hintId : undefined)"
      :class="[
        'w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
        error
          ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20'
          : 'border-slate-300 dark:border-slate-700 focus:border-blue-900 dark:focus:border-blue-500 focus:ring-blue-900/20 dark:focus:ring-blue-500/25'
      ]"
    />

    <p v-if="error" :id="errorId" role="alert" class="text-xs text-rose-600 dark:text-rose-400">
      {{ error }}
    </p>
    <p v-else-if="hint" :id="hintId" class="text-xs text-slate-500 dark:text-slate-400">
      {{ hint }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { useId } from 'vue'

withDefaults(defineProps<{
  modelValue?: string | number | null
  label?: string
  type?: string
  placeholder?: string
  required?: boolean
  disabled?: boolean
  error?: string
  hint?: string
  min?: string | number
  max?: string | number
  step?: string | number
  autocomplete?: string
}>(), {
  modelValue: '',
  label: '',
  type: 'text',
  placeholder: '',
  required: false,
  disabled: false,
  error: '',
  hint: ''
})

defineEmits(['update:modelValue', 'blur'])

const uid = useId()
const inputId = `field-${uid}`
const errorId = `field-err-${uid}`
const hintId = `field-hint-${uid}`
</script>
