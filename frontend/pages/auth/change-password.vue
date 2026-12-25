<template>
  <div class="min-h-[100dvh] w-full bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6 font-sans">
    <main class="w-full max-w-md bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8">
      <div class="flex flex-col items-center text-center mb-6">
        <img
          src="/logocolegio.png"
          alt="Logo U.E. Colegio Santa Luisa"
          class="w-12 h-12 object-contain mb-3"
        />
        <h1 class="text-xl font-semibold font-display text-slate-900 dark:text-slate-50 tracking-tight">
          Define tu nueva contraseña
        </h1>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
          Ingresaste con una clave temporal asignada por la Dirección. Crea una contraseña personal para proteger tu cuenta
          <span v-if="userEmail" class="font-medium text-slate-700 dark:text-slate-200">{{ userEmail }}</span>
        </p>
      </div>

      <form @submit.prevent="handleSubmit" class="space-y-4" novalidate>
        <div class="space-y-1.5">
          <label for="new-password" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
            Nueva contraseña
          </label>
          <div class="relative">
            <input
              id="new-password"
              v-model="newPassword"
              :type="showPassword ? 'text' : 'password'"
              required
              autocomplete="new-password"
              :disabled="loading"
              class="input-field min-h-[44px] pr-12"
              placeholder="Mínimo 8 caracteres"
            />
            <button
              type="button"
              @click="showPassword = !showPassword"
              class="absolute inset-y-0 right-0 w-11 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              :aria-label="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'"
            >
              <ui-icon :name="showPassword ? 'eyeOff' : 'eye'" size="sm" />
            </button>
          </div>
        </div>

        <div class="space-y-1.5">
          <label for="confirm-password" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
            Confirmar nueva contraseña
          </label>
          <input
            id="confirm-password"
            v-model="confirmPassword"
            :type="showPassword ? 'text' : 'password'"
            required
            autocomplete="new-password"
            :disabled="loading"
            class="input-field min-h-[44px]"
            placeholder="Repite tu nueva contraseña"
          />
        </div>

        <!-- Password Rules Checklist -->
        <ul class="space-y-1.5 py-3 px-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
          <li
            v-for="rule in rules"
            :key="rule.label"
            class="flex items-center gap-2"
            :class="rule.valid ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'"
          >
            <ui-icon :name="rule.valid ? 'check' : 'alertCircle'" size="xs" />
            <span>{{ rule.label }}</span>
          </li>
        </ul>

        <div
          v-if="errorMessage"
          role="alert"
          class="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 px-3.5 py-2.5 rounded-lg text-xs font-medium flex items-start gap-2"
        >
          <ui-icon name="alertCircle" size="sm" class="mt-0.5 flex-shrink-0" />
          <span>{{ errorMessage }}</span>
        </div>

        <button
          type="submit"
          :disabled="loading || !allValid"
          class="w-full btn-primary min-h-[46px] text-sm font-semibold"
        >
          <ui-icon v-if="loading" name="loader" size="sm" class="animate-spin" />
          <span>{{ loading ? 'Guardando contraseña...' : 'Guardar y continuar' }}</span>
          <ui-icon v-if="!loading" name="arrowRight" size="sm" />
        </button>
      </form>

      <div class="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
        <button
          type="button"
          @click="handleCancel"
          class="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer min-h-[36px]"
        >
          Cancelar y volver al inicio de sesión
        </button>
      </div>
    </main>

    <footer class="mt-6 text-xs text-slate-500 dark:text-slate-400 text-center">
      © 2026 U.E. Colegio "Santa Luisa" · Caracas, Venezuela
    </footer>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useAuthStore } from '~/stores/auth'

definePageMeta({
  layout: false
})

const authStore = useAuthStore()
const newPassword = ref('')
const confirmPassword = ref('')
const showPassword = ref(false)
const loading = ref(false)
const errorMessage = ref('')

const userEmail = computed(() => authStore.tempUser?.email || '')

const rules = computed(() => [
  { label: 'Al menos 8 caracteres', valid: newPassword.value.length >= 8 },
  { label: 'Una letra mayúscula (A–Z)', valid: /[A-Z]/.test(newPassword.value) },
  { label: 'Una letra minúscula (a–z)', valid: /[a-z]/.test(newPassword.value) },
  { label: 'Al menos un número (0–9)', valid: /\d/.test(newPassword.value) },
  { label: 'Ambas contraseñas coinciden', valid: Boolean(newPassword.value) && newPassword.value === confirmPassword.value }
])

const allValid = computed(() => rules.value.every(r => r.valid))

const handleSubmit = async () => {
  if (!allValid.value || loading.value) return
  loading.value = true
  errorMessage.value = ''

  try {
    const res: any = await authStore.changeTemporaryPassword(newPassword.value)
    if (res?.two_factor_enrollment_required) {
      await navigateTo('/auth/2fa-setup')
      return
    }
    if (res?.two_factor_required) {
      await navigateTo('/auth/2fa-challenge')
      return
    }
    await navigateTo('/dashboard')
  } catch (err: any) {
    errorMessage.value = err?.data?.message || err?.message || 'No se pudo actualizar la contraseña.'
  } finally {
    loading.value = false
  }
}

const handleCancel = () => {
  authStore.cancelPendingAuth()
  navigateTo('/auth/login')
}
</script>
