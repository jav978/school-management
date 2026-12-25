<template>
  <div class="min-h-[100dvh] w-full bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6 font-sans">
    <main class="w-full max-w-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8">
      <!-- Header -->
      <div class="flex flex-col items-center text-center mb-6">
        <img
          src="/logocolegio.png"
          alt="Logo U.E. Colegio Santa Luisa"
          class="w-12 h-12 object-contain mb-3"
        />
        <h1 class="text-xl font-semibold font-display text-slate-900 dark:text-slate-50 tracking-tight">
          Configurar verificación en dos pasos (2FA)
        </h1>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
          La Dirección requiere activar 2FA para la cuenta
          <span v-if="userEmail" class="font-medium text-slate-700 dark:text-slate-200">{{ userEmail }}</span>
          antes de ingresar al panel.
        </p>
      </div>

      <!-- Completed State: Show One-Time Backup Codes -->
      <div v-if="linkedSuccess" class="space-y-5">
        <div class="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-sm flex items-start gap-2.5">
          <ui-icon name="shieldCheck" size="md" class="mt-0.5 flex-shrink-0" />
          <div>
            <p class="font-semibold">Telegram vinculado correctamente</p>
            <p class="text-xs mt-0.5">
              Cuenta conectada: <span class="font-mono">{{ linkedUsername || 'Chat verificado' }}</span>
            </p>
          </div>
        </div>

        <div v-if="backupCodes.length" class="space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Guarda tus 8 códigos de respaldo
            </h2>
            <button
              type="button"
              @click="copyBackupCodes"
              class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <ui-icon name="copy" size="xs" />
              <span>{{ copiedBackups ? 'Copiados' : 'Copiar códigos' }}</span>
            </button>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Cada código sirve una sola vez si pierdes acceso a Telegram. Solo se muestran ahora.
          </p>
          <div class="grid grid-cols-2 gap-2 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs tabular-nums text-slate-800 dark:text-slate-200">
            <div v-for="code in backupCodes" :key="code" class="py-1 px-2 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center">
              {{ code }}
            </div>
          </div>
        </div>

        <button
          type="button"
          :disabled="completing"
          @click="finishEnrollment"
          class="w-full btn-primary min-h-[46px] text-sm font-semibold"
        >
          <ui-icon v-if="completing" name="loader" size="sm" class="animate-spin" />
          <span>{{ completing ? 'Ingresando al panel...' : 'Entrar al sistema' }}</span>
          <ui-icon v-if="!completing" name="arrowRight" size="sm" />
        </button>
      </div>

      <!-- Enrollment Setup Steps -->
      <div v-else class="space-y-5">
        <div v-if="initializing" class="py-10 flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400 text-sm">
          <ui-icon name="loader" size="lg" class="animate-spin text-slate-500 dark:text-slate-400" />
          <span>Generando enlace seguro de vinculación...</span>
        </div>

        <template v-else>
          <div
            v-if="!botConfigured"
            role="status"
            class="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2"
          >
            <ui-icon name="alert" size="sm" class="mt-0.5 flex-shrink-0" />
            <span>El Bot de Telegram aún no tiene token activo en el servidor. Contacta al Administrador o usa una app autenticadora desde tu perfil.</span>
          </div>

          <!-- QR + Direct Deep Link + Copiable Command -->
          <div class="space-y-4 p-4 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
            <div class="flex flex-col sm:flex-row items-center gap-5">
              <div v-if="qrCode" class="bg-white p-2 rounded-lg border border-slate-200 flex-shrink-0">
                <img :src="qrCode" alt="Código QR de vinculación Telegram" class="w-36 h-36 object-contain" />
              </div>
              <div class="space-y-3 text-center sm:text-left">
                <h2 class="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Vincula tu cuenta en 2 pasos
                </h2>
                <ol class="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-decimal list-inside">
                  <li>Escanea el QR o pulsa el botón para abrir <strong>@{{ botUsername }}</strong>.</li>
                  <li>Si Telegram de escritorio no abre con el token, copia y pega el comando de abajo en el chat del bot.</li>
                </ol>
                <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <a
                    v-if="deepLink"
                    :href="deepLink"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold transition-colors"
                  >
                    <ui-icon name="telegram" size="sm" />
                    <span>Abrir bot en Telegram</span>
                  </a>
                  <button
                    type="button"
                    :disabled="checkingLink"
                    @click="verifyLinkOnce(true)"
                    class="btn-secondary text-xs py-2"
                  >
                    <ui-icon :name="checkingLink ? 'loader' : 'refresh'" size="xs" :class="{ 'animate-spin': checkingLink }" />
                    <span>{{ checkingLink ? 'Verificando...' : 'Verificar ahora' }}</span>
                  </button>
                </div>
              </div>
            </div>

            <div v-if="startCommand" class="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Comando directo para @{{ botUsername }}:
                </span>
                <button
                  type="button"
                  @click="copyStartCommand"
                  class="inline-flex items-center gap-1 text-xs font-semibold text-blue-900 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <ui-icon name="copy" size="xs" />
                  <span>{{ copiedCmd ? 'Copiado' : 'Copiar comando' }}</span>
                </button>
              </div>
              <div class="p-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs text-slate-800 dark:text-slate-200 break-all select-all">
                {{ startCommand }}
              </div>
            </div>
          </div>

          <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span class="inline-flex items-center gap-2">
              <ui-icon name="loader" size="xs" class="animate-spin text-slate-500 dark:text-slate-400" />
              <span>Esperando confirmación desde Telegram...</span>
            </span>
            <button
              type="button"
              @click="initPairing"
              class="font-medium text-blue-900 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Regenerar enlace
            </button>
          </div>
        </template>

        <div
          v-if="errorMessage"
          role="alert"
          class="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 px-3.5 py-2.5 rounded-lg text-xs font-medium flex items-start gap-2"
        >
          <ui-icon name="alertCircle" size="sm" class="mt-0.5 flex-shrink-0" />
          <span>{{ errorMessage }}</span>
        </div>

        <div class="pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
          <button
            type="button"
            @click="handleCancel"
            class="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer min-h-[36px]"
          >
            Cancelar y volver al inicio de sesión
          </button>
        </div>
      </div>
    </main>

    <footer class="mt-6 text-xs text-slate-500 dark:text-slate-400 text-center">
      © 2026 U.E. Colegio "Santa Luisa" · Caracas, Venezuela
    </footer>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useAuthStore } from '~/stores/auth'

definePageMeta({
  layout: false
})

const authStore = useAuthStore()

const initializing = ref(true)
const completing = ref(false)
const checkingLink = ref(false)
const copiedCmd = ref(false)
const deepLink = ref('')
const startCommand = ref('')
const qrCode = ref('')
const botUsername = ref('SantaLuisaAuthBot')
const botConfigured = ref(false)
const linkedSuccess = ref(false)
const linkedUsername = ref('')
const backupCodes = ref<string[]>([])
const copiedBackups = ref(false)
const errorMessage = ref('')

let pollTimer: ReturnType<typeof setInterval> | null = null
let pollInFlight = false

const userEmail = computed(() => authStore.tempUser?.email || '')

const stopPolling = () => {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

const initPairing = async () => {
  initializing.value = true
  errorMessage.value = ''
  copiedCmd.value = false
  try {
    const res: any = await authStore.initTelegramLink(true)
    deepLink.value = res.deep_link || ''
    startCommand.value = res.start_command || ''
    qrCode.value = res.qr_code || ''
    botUsername.value = res.bot_username || 'SantaLuisaAuthBot'
    botConfigured.value = Boolean(res.bot_configured)
    startPolling()
  } catch (err: any) {
    errorMessage.value = err?.data?.message || err?.message || 'No se pudo iniciar la vinculación con Telegram.'
  } finally {
    initializing.value = false
  }
}

const verifyLinkOnce = async (manual = false) => {
  if (pollInFlight) return
  pollInFlight = true
  if (manual) {
    checkingLink.value = true
    errorMessage.value = ''
  }
  try {
    const st: any = await authStore.checkTelegramLinkStatus(true)
    if (st && st.linked) {
      stopPolling()
      linkedSuccess.value = true
      linkedUsername.value = st.telegram_username || ''
      if (Array.isArray(st.backup_codes)) {
        backupCodes.value = st.backup_codes
      }
    } else if (manual) {
      errorMessage.value = `Aún no recibimos el comando en @${botUsername.value}. Copia el comando /start completo y envíalo al bot.`
    }
  } catch (err: any) {
    if (manual) {
      errorMessage.value = err?.data?.message || err?.message || 'Error verificando vinculación.'
    }
  } finally {
    pollInFlight = false
    if (manual) checkingLink.value = false
  }
}

const copyStartCommand = async () => {
  if (!startCommand.value) return
  try {
    await navigator.clipboard.writeText(startCommand.value)
    copiedCmd.value = true
    setTimeout(() => { copiedCmd.value = false }, 2500)
  } catch (_) {}
}

const startPolling = () => {
  stopPolling()
  pollTimer = setInterval(() => {
    verifyLinkOnce(false)
  }, 4000)
}

const copyBackupCodes = async () => {
  if (!backupCodes.value.length) return
  try {
    await navigator.clipboard.writeText(backupCodes.value.join('\n'))
    copiedBackups.value = true
    setTimeout(() => { copiedBackups.value = false }, 2500)
  } catch (_) {}
}

const finishEnrollment = async () => {
  completing.value = true
  errorMessage.value = ''
  try {
    await authStore.completeTelegramEnrollment()
    await navigateTo('/dashboard')
  } catch (err: any) {
    errorMessage.value = err?.data?.message || err?.message || 'No se pudo completar el acceso.'
  } finally {
    completing.value = false
  }
}

const handleCancel = () => {
  stopPolling()
  authStore.cancelPendingAuth()
  navigateTo('/auth/login')
}

onMounted(() => {
  initPairing()
})

onUnmounted(() => {
  stopPolling()
})
</script>
