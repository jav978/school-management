<template>
  <div class="min-h-[100dvh] w-full bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex flex-col justify-between p-4 sm:p-6 font-sans">
    <!-- Top Bar -->
    <header class="w-full max-w-5xl mx-auto flex items-center justify-between py-2">
      <div class="flex items-center gap-2.5">
        <div class="w-9 h-9 rounded-lg bg-white dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
          <img src="/logocolegio.png" alt="Logo U.E. Colegio Santa Luisa" class="w-full h-full object-contain" />
        </div>
        <span class="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
          U.E. Colegio "Santa Luisa"
        </span>
      </div>

      <button
        type="button"
        @click="toggleTheme"
        class="w-9 h-9 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer bg-white dark:bg-[#111827] transition-colors"
        :title="colorMode.value === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
        :aria-label="colorMode.value === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
      >
        <ui-icon :name="colorMode.value === 'dark' ? 'sun' : 'moon'" size="sm" />
      </button>
    </header>

    <!-- Main Sign-In Panel -->
    <main class="w-full max-w-md mx-auto my-auto py-8">
      <div class="bg-white dark:bg-[#111827] rounded-xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div class="flex flex-col items-center text-center mb-6">
          <div class="w-16 h-16 rounded-xl bg-slate-50 dark:bg-slate-800 p-2 flex items-center justify-center border border-slate-200 dark:border-slate-700 mb-3">
            <img src="/logocolegio.png" alt="Logo U.E. Colegio Santa Luisa" class="w-full h-full object-contain" />
          </div>
          <h1 class="text-xl font-semibold font-display text-slate-900 dark:text-slate-50">
            Iniciar sesión
          </h1>
          <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Sistema de gestión académica, control de estudio y cobranzas
          </p>
        </div>

        <form @submit.prevent="handleLogin" class="space-y-4">
          <div class="space-y-1.5">
            <label for="login-email" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Correo institucional
            </label>
            <input
              id="login-email"
              v-model="email"
              type="email"
              required
              autocomplete="username"
              class="input-field"
              placeholder="usuario@santaluisa.edu.ve"
            />
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <label for="login-password" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
                Contraseña
              </label>
              <NuxtLink to="/auth/forgot-password" class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline">
                ¿Olvidaste tu clave?
              </NuxtLink>
            </div>
            <div class="relative">
              <input
                id="login-password"
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                required
                autocomplete="current-password"
                class="input-field pr-10"
                placeholder="Ingresa tu contraseña"
              />
              <button
                type="button"
                @click="showPassword = !showPassword"
                class="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                :aria-label="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'"
              >
                <ui-icon :name="showPassword ? 'lock' : 'eye'" size="sm" />
              </button>
            </div>
          </div>

          <div
            v-if="error"
            role="alert"
            class="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 px-3.5 py-2.5 rounded-lg text-xs font-medium"
          >
            {{ error }}
          </div>

          <button
            type="submit"
            :disabled="loading"
            class="w-full btn-primary py-2.5 min-h-[44px]"
          >
            <span v-if="loading" class="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            <span>{{ loading ? 'Verificando acceso...' : 'Entrar al sistema' }}</span>
          </button>
        </form>
      </div>
    </main>

    <!-- Footer -->
    <footer class="w-full max-w-5xl mx-auto text-center py-3 text-xs text-slate-500 dark:text-slate-400">
      <p>© 2026 U.E. Colegio "Santa Luisa" — Caracas, Venezuela</p>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useAuthStore } from '~/stores/auth'

definePageMeta({
  layout: false
})

const authStore = useAuthStore()
const colorMode = useColorMode()
const route = useRoute()

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const error = ref('')
const loading = ref(false)

const toggleTheme = () => {
  const next = colorMode.value === 'dark' ? 'light' : 'dark'
  colorMode.preference = next
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', next === 'dark')
    document.documentElement.classList.toggle('light', next !== 'dark')
  }
}

const handleLogin = async () => {
  if (loading.value) return
  loading.value = true
  error.value = ''

  try {
    const res = await authStore.login(email.value, password.value)
    if (res && res.two_factor_required) {
      await navigateTo('/auth/2fa-challenge')
      return
    }
    const user = authStore.user || res?.user
    if (user && user.status === 'pending') {
      error.value = 'Su cuenta está pendiente de verificación por la Dirección del plantel.'
      return
    }
    const rawRedirect = route.query.redirect ? String(route.query.redirect) : '/dashboard'
    const redirectPath = rawRedirect.startsWith('/') ? decodeURIComponent(rawRedirect) : '/dashboard'
    await navigateTo(redirectPath)
  } catch (err: any) {
    if (err?.statusCode === 429 || err?.status === 429) {
      error.value = 'Demasiados intentos fallidos. Intente nuevamente en unos minutos.'
    } else if (err?.message?.includes('fetch') || err?.name === 'FetchError') {
      error.value = 'No se pudo conectar con el servidor local. Verifique que el backend esté activo.'
    } else {
      error.value = err?.data?.message || err?.message || 'Credenciales inválidas. Verifique correo y contraseña.'
    }
  } finally {
    loading.value = false
  }
}
</script>
