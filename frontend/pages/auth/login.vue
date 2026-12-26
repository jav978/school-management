<template>
  <div class="min-h-[100dvh] w-full max-w-full bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex flex-col font-sans relative overflow-x-clip">
    <!-- Top Progress Loader Bar (Visible while authenticating or navigating) -->
    <div
      v-if="loading"
      class="fixed top-0 inset-x-0 z-50 h-1 bg-slate-200 dark:bg-slate-800 overflow-hidden"
      role="progressbar"
      aria-label="Iniciando sesión"
      aria-busy="true"
    >
      <div
        class="h-full w-1/2 animate-login-bar rounded-r-full"
        :style="{ backgroundColor: brandPrimary }"
      />
    </div>

    <!-- Main Split Responsive Container -->
    <div class="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-[100dvh] w-full max-w-full">
      <!-- Left Institutional Identity Column (Desktop — 100% White-Label Dynamic) -->
      <aside
        class="hidden lg:flex lg:col-span-6 xl:col-span-7 text-slate-100 relative overflow-hidden flex-col justify-between p-10 xl:p-14 border-r border-slate-800"
        :style="{ backgroundColor: brandSecondary }"
      >
        <!-- Subtle Architectural Grid Lines -->
        <div
          class="absolute inset-0 opacity-[0.07] pointer-events-none"
          style="background-image: linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px); background-size: 48px 48px;"
          aria-hidden="true"
        />
        <!-- Dynamic Brand Accent Hairline -->
        <div
          class="absolute top-0 inset-x-0 h-1"
          :style="{ backgroundColor: brandAccent }"
          aria-hidden="true"
        />

        <!-- Top Institutional Brand -->
        <div class="relative z-10 flex items-center gap-3.5 min-w-0">
          <div class="w-12 h-12 rounded-xl bg-white p-1.5 flex items-center justify-center border border-white/20 flex-shrink-0">
            <img :src="brandLogo" :alt="`Logo ${brandName}`" class="w-full h-full object-contain" />
          </div>
          <div class="min-w-0">
            <p class="font-display font-semibold text-base text-white leading-tight truncate">
              {{ brandName }}
            </p>
            <p class="text-xs text-slate-300 mt-0.5 truncate">
              {{ brandCity }} · {{ institution.system_subtitle || 'Gestión Escolar' }}
            </p>
          </div>
        </div>

        <!-- Core Value Statement -->
        <div class="relative z-10 max-w-xl space-y-6 my-auto py-8">
          <p class="text-xs font-medium" :style="{ color: brandAccent }">
            {{ institution.hero_badge || 'Plataforma Académica y Administrativa' }}
          </p>

          <h2 class="text-3xl xl:text-4xl font-semibold font-display text-white leading-tight tracking-tight">
            {{ institution.hero_title || 'Gestión escolar ágil, trazable y en tiempo real para toda la comunidad educativa' }}
          </h2>

          <p class="text-sm xl:text-base text-slate-300 leading-relaxed">
            {{ institution.hero_description || 'Centraliza matrícula, planificación, calificaciones, asistencia diaria, control de solvencia y emisión oficial de boletas con verificación QR.' }}
          </p>

          <!-- Clean Feature Pillars -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
            <div
              v-for="(pillar, idx) in heroHighlights"
              :key="idx"
              class="p-4 rounded-xl bg-white/[0.06] border border-white/10 space-y-1.5"
            >
              <ui-icon :name="pillar.icon || 'grades'" size="md" class="text-slate-300" />
              <p class="text-sm font-semibold text-white">{{ pillar.title }}</p>
              <p class="text-xs text-slate-300 leading-relaxed">{{ pillar.description }}</p>
            </div>
          </div>
        </div>

        <!-- Bottom Institutional Attribution -->
        <div class="relative z-10 flex items-center justify-between gap-4 text-xs text-slate-400 border-t border-white/10 pt-5">
          <span class="truncate">{{ footerText }}</span>
          <NuxtLink to="/verificar-boleta" class="text-slate-200 hover:text-white transition-colors inline-flex items-center gap-1.5 flex-shrink-0">
            <ui-icon name="shield" size="xs" />
            <span>Verificación pública de documentos</span>
          </NuxtLink>
        </div>
      </aside>

      <!-- Right Focused Sign-In Column (Mobile-First Zero-Overflow) -->
      <div class="lg:col-span-6 xl:col-span-5 flex flex-col justify-between p-4 sm:p-8 lg:p-10 bg-slate-50 dark:bg-[#0B1120] min-w-0 w-full">
        <!-- Top Bar (Mobile Brand + Theme Toggle) -->
        <header class="w-full max-w-md mx-auto flex items-center justify-between gap-2.5 min-w-0">
          <div class="flex items-center gap-2.5 lg:invisible min-w-0 flex-1">
            <div class="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-white dark:bg-slate-800 p-1.5 border border-slate-200 dark:border-slate-700 flex items-center justify-center flex-shrink-0">
              <img :src="brandLogo" :alt="`Logo ${brandName}`" class="w-full h-full object-contain" />
            </div>
            <div class="min-w-0 flex-1">
              <span class="block font-display font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                {{ brandName }}
              </span>
              <span class="block text-xs text-slate-500 dark:text-slate-400 truncate">
                {{ institution.system_subtitle || 'Gestión Escolar' }}
              </span>
            </div>
          </div>

          <button
            type="button"
            @click="toggleTheme"
            data-testid="login-theme-toggle"
            class="flex-shrink-0 min-w-[44px] min-h-[44px] px-2.5 sm:px-3 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-2 cursor-pointer bg-white dark:bg-[#111827] transition-colors text-xs font-medium"
            :title="themeToggleLabel"
            :aria-label="themeToggleLabel"
          >
            <ui-icon :name="isDarkActive ? 'sun' : 'moon'" size="sm" />
            <span class="hidden sm:inline">{{ isDarkActive ? 'Claro' : 'Oscuro' }}</span>
          </button>
        </header>

        <!-- Sign-In Card with Integrated Institutional Loader Overlay -->
        <main class="w-full max-w-md mx-auto my-auto py-4 sm:py-8 min-w-0">
          <div class="relative bg-white dark:bg-[#111827] rounded-xl p-5 sm:p-8 border border-slate-200 dark:border-slate-800 overflow-hidden w-full">
            <!-- Smooth Institutional Loader Overlay during Sign-In -->
            <Transition
              enter-active-class="transition-opacity duration-200 ease-out"
              enter-from-class="opacity-0"
              enter-to-class="opacity-100"
              leave-active-class="transition-opacity duration-150 ease-in"
              leave-from-class="opacity-100"
              leave-to-class="opacity-0"
            >
              <div
                v-if="loading"
                role="status"
                aria-live="polite"
                data-testid="login-loader-overlay"
                class="absolute inset-0 z-20 bg-white/95 dark:bg-[#111827]/95 flex flex-col items-center justify-center p-6 text-center"
              >
                <div class="relative w-16 h-16 flex items-center justify-center mb-4">
                  <span class="absolute inset-0 rounded-full border-2 border-slate-200 dark:border-slate-700" aria-hidden="true" />
                  <span
                    class="absolute inset-0 rounded-full border-2 border-t-transparent animate-spin"
                    :style="{ borderColor: brandPrimary, borderTopColor: 'transparent' }"
                    aria-hidden="true"
                  />
                  <img :src="brandLogo" alt="" aria-hidden="true" class="w-9 h-9 object-contain" />
                </div>
                <p class="text-sm font-semibold font-display text-slate-900 dark:text-slate-50">
                  {{ loadingMessage }}
                </p>
                <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {{ loadingSubmessage }}
                </p>
                <div class="w-44 max-w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden mt-4">
                  <div
                    class="h-full w-full rounded-full origin-left transition-transform duration-300 ease-out"
                    :style="{ transform: `scaleX(${loadingProgress / 100})`, backgroundColor: brandPrimary }"
                  />
                </div>
              </div>
            </Transition>

            <!-- Card Header -->
            <div class="flex flex-col items-center text-center mb-5 sm:mb-6">
              <img :src="brandLogo" :alt="`Logo ${brandName}`" class="w-11 h-11 sm:w-12 sm:h-12 object-contain mb-3" />
              <h1 class="text-xl sm:text-2xl font-semibold font-display text-slate-900 dark:text-slate-50 tracking-tight">
                Iniciar sesión
              </h1>
              <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                Ingresa con el correo electrónico autorizado por la Dirección
              </p>
            </div>

            <!-- Sign-In Form -->
            <form @submit.prevent="handleLogin" class="space-y-4" novalidate>
              <div class="space-y-1.5">
                <label for="login-email" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Correo electrónico
                </label>
                <input
                  id="login-email"
                  v-model.trim="email"
                  type="email"
                  required
                  autocomplete="email"
                  :disabled="loading"
                  class="input-field min-h-[44px]"
                  :placeholder="emailPlaceholder"
                />
              </div>

              <div class="space-y-1.5">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <label for="login-password" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
                    Contraseña
                  </label>
                  <NuxtLink
                    to="/auth/forgot-password"
                    class="inline-flex items-center min-h-[36px] px-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline"
                  >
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
                    :disabled="loading"
                    class="input-field min-h-[44px] pr-12"
                    placeholder="Ingresa tu contraseña"
                  />
                  <button
                    type="button"
                    @click="showPassword = !showPassword"
                    :disabled="loading"
                    class="absolute inset-y-0 right-0 w-11 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer rounded-r-lg"
                    :aria-label="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                  >
                    <ui-icon :name="showPassword ? 'eyeOff' : 'eye'" size="sm" />
                  </button>
                </div>
              </div>

              <!-- Accessible Error Alert (including Double-Session 409 & Clock Tamper 423) -->
              <div
                v-if="error"
                role="alert"
                class="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 px-3.5 py-2.5 rounded-lg text-xs font-medium flex items-start gap-2 leading-relaxed"
              >
                <ui-icon name="alertCircle" size="sm" class="mt-0.5 flex-shrink-0" />
                <span class="min-w-0 break-words">{{ error }}</span>
              </div>

              <!-- Primary Submit CTA -->
              <button
                type="submit"
                :disabled="loading || !email || !password"
                data-testid="login-submit-btn"
                class="w-full btn-primary py-2.5 min-h-[46px] text-sm font-semibold"
              >
                <ui-icon v-if="loading" name="loader" size="sm" class="animate-spin" />
                <span>{{ loading ? 'Verificando acceso...' : 'Entrar al sistema' }}</span>
                <ui-icon v-if="!loading" name="arrowRight" size="sm" />
              </button>
            </form>

            <!-- Security Note (Zero-Overflow Mobile Wrapping) -->
            <div class="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
              <span class="inline-flex items-center gap-1.5 min-w-0">
                <ui-icon name="shieldCheck" size="xs" class="flex-shrink-0 text-slate-400" />
                <span class="truncate">Sesión única protegida</span>
              </span>
              <span class="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium tabular-nums whitespace-nowrap flex-shrink-0">
                {{ institution.academic_year_label || '2026–2027' }}
              </span>
            </div>
          </div>

          <!-- Public Verification Link for Mobile -->
          <div class="mt-4 flex justify-center lg:hidden">
            <NuxtLink
              to="/verificar-boleta"
              class="inline-flex items-center gap-1.5 min-h-[40px] px-3 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <ui-icon name="shield" size="xs" />
              <span>Verificación pública de documentos</span>
            </NuxtLink>
          </div>
        </main>

        <!-- Compact White-Label Footer -->
        <footer class="w-full max-w-md mx-auto text-center py-2 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 break-words px-2">
          <p>{{ footerText }}</p>
        </footer>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useInstitution } from '~/composables/useInstitution'
import { resolvePhotoUrl } from '~/composables/usePhotoUrl'

definePageMeta({
  layout: false
})

const authStore = useAuthStore()
const { institution, fetchInstitution } = useInstitution()
const colorMode = useColorMode()
const route = useRoute()

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const error = ref('')
const loading = ref(false)
const loadingMessage = ref('Verificando credenciales')
const loadingSubmessage = ref('Conectando con el servidor institucional')
const loadingProgress = ref(28)
const isDarkActive = ref(false)

const brandName = computed(() => institution.value?.name || 'Plataforma de Gestión Escolar')
const brandCity = computed(() => institution.value?.city_label || 'Caracas, Venezuela')
const brandLogo = computed(() => resolvePhotoUrl(institution.value?.logo_url) || '/logocolegio.png')
const brandPrimary = computed(() => institution.value?.primary_color || '#1E3A8A')
const brandSecondary = computed(() => institution.value?.secondary_color || '#0F1E46')
const brandAccent = computed(() => institution.value?.accent_color || '#D97706')
const footerText = computed(() => institution.value?.footer_text || `© ${new Date().getFullYear()} ${brandName.value} — ${brandCity.value}`)
const heroHighlights = computed(() => institution.value?.hero_highlights || [])
const emailPlaceholder = computed(() => institution.value?.email || 'usuario@institucion.edu.ve')

const themeToggleLabel = computed(() =>
  isDarkActive.value ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
)

const syncDomThemeState = () => {
  if (typeof document === 'undefined') return
  const html = document.documentElement
  const domIsDark =
    html.classList.contains('dark') ||
    html.getAttribute('data-theme') === 'dark' ||
    colorMode.value === 'dark'
  isDarkActive.value = domIsDark
}

const applyThemeToDom = (next: 'light' | 'dark') => {
  if (typeof document === 'undefined') return
  const isDark = next === 'dark'
  document.documentElement.classList.toggle('dark', isDark)
  document.documentElement.classList.toggle('light', !isDark)
  document.documentElement.setAttribute('data-theme', next)
  document.documentElement.style.colorScheme = next
  isDarkActive.value = isDark
}

const toggleTheme = () => {
  const next: 'light' | 'dark' = isDarkActive.value ? 'light' : 'dark'
  colorMode.preference = next
  applyThemeToDom(next)
}

onMounted(() => {
  syncDomThemeState()
  fetchInstitution()
})

const handleLogin = async () => {
  if (loading.value) return
  if (!email.value || !password.value) {
    error.value = 'Ingresa tu correo institucional y contraseña.'
    return
  }

  loading.value = true
  error.value = ''
  loadingMessage.value = 'Verificando credenciales'
  loadingSubmessage.value = 'Validando sesión única institucional...'
  loadingProgress.value = 35

  try {
    const res = await authStore.login(email.value, password.value)
    loadingProgress.value = 78

    if (res && res.password_change_required) {
      loadingMessage.value = 'Actualización de contraseña'
      loadingSubmessage.value = 'Redirigiendo al cambio de clave inicial...'
      loadingProgress.value = 100
      await navigateTo('/auth/change-password')
      return
    }

    if (res && res.two_factor_enrollment_required) {
      loadingMessage.value = 'Configuración de seguridad'
      loadingSubmessage.value = 'Redirigiendo a la vinculación de 2FA...'
      loadingProgress.value = 100
      await navigateTo('/auth/2fa-setup')
      return
    }

    if (res && res.two_factor_required) {
      loadingMessage.value = 'Verificación en dos pasos'
      loadingSubmessage.value = res.two_factor_method === 'telegram'
        ? 'Código enviado a tu chat de Telegram...'
        : 'Redirigiendo al código 2FA...'
      loadingProgress.value = 100
      await navigateTo('/auth/2fa-challenge')
      return
    }

    const user = authStore.user || res?.user
    if (user && user.status === 'pending') {
      loading.value = false
      error.value = 'Su cuenta está pendiente de verificación por la Dirección del plantel.'
      return
    }

    loadingMessage.value = 'Acceso concedido'
    loadingSubmessage.value = 'Cargando panel institucional...'
    loadingProgress.value = 100

    const rawRedirect = route.query.redirect ? String(route.query.redirect) : '/dashboard'
    const redirectPath = rawRedirect.startsWith('/') ? decodeURIComponent(rawRedirect) : '/dashboard'
    await navigateTo(redirectPath)
  } catch (err: any) {
    loading.value = false
    loadingProgress.value = 0
    const status = Number(err?.statusCode || err?.status || err?.response?.status || 0)
    if (status === 409) {
      error.value = err?.data?.message || 'Ya existe una sesión activa en otro dispositivo. Ciérrala antes de iniciar sesión aquí.'
    } else if (status === 423) {
      error.value = err?.data?.message || 'La hora de tu dispositivo está desincronizada. Activa la hora automática del sistema operativo.'
    } else if (status === 429) {
      error.value = 'Demasiados intentos fallidos. Intente nuevamente en unos minutos.'
    } else if (err?.message?.includes('fetch') || err?.name === 'FetchError') {
      error.value = 'No se pudo conectar con el servidor. Verifique su conexión a internet.'
    } else {
      error.value = err?.data?.message || err?.message || 'Credenciales inválidas. Verifique correo y contraseña.'
    }
  }
}
</script>

<style scoped>
@keyframes loginBarSlide {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(250%);
  }
}

.animate-login-bar {
  animation: loginBarSlide 1.1s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}

@media (prefers-reduced-motion: reduce) {
  .animate-login-bar {
    animation: none;
  }
}
</style>
