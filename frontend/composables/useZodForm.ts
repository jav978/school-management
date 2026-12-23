import { reactive, ref } from 'vue'
import type { ZodType } from 'zod'

/**
 * Reusable Zod-backed reactive form composable.
 * Handles client-side schema validation, server-side 400 fieldErrors hydration,
 * and double-submit prevention.
 */
export function useZodForm<T extends Record<string, any>>(schema: ZodType<T>, initialValues: T) {
  const values = reactive<Record<string, any>>({ ...initialValues }) as T
  const errors = reactive<Record<string, string>>({})
  const isSubmitting = ref(false)
  const formError = ref('')

  const clearErrors = () => {
    for (const key of Object.keys(errors)) delete errors[key]
    formError.value = ''
  }

  const validate = (): T | null => {
    clearErrors()
    const result = schema.safeParse(values)
    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path.join('.') || '_form'
        if (!errors[field]) errors[field] = issue.message
      }
      return null
    }
    return result.data
  }

  const applyServerErrors = (err: any) => {
    const fieldErrors = err?.data?.data?.fieldErrors || err?.data?.fieldErrors
    if (fieldErrors && typeof fieldErrors === 'object') {
      for (const [k, msg] of Object.entries(fieldErrors)) {
        errors[k] = String(msg)
      }
    }
    formError.value = err?.data?.message || err?.message || 'No se pudo procesar la solicitud.'
  }

  const reset = (nextValues?: Partial<T>) => {
    clearErrors()
    Object.assign(values, { ...initialValues, ...(nextValues || {}) })
  }

  const handleSubmit = async (onValid: (parsed: T) => Promise<void>) => {
    if (isSubmitting.value) return false
    const parsed = validate()
    if (!parsed) return false

    isSubmitting.value = true
    try {
      await onValid(parsed)
      return true
    } catch (err) {
      applyServerErrors(err)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  return {
    values,
    errors,
    formError,
    isSubmitting,
    validate,
    clearErrors,
    applyServerErrors,
    reset,
    handleSubmit
  }
}
