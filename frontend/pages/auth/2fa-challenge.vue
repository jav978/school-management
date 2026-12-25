<template>
  <div class="min-h-[100dvh] w-full bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6 font-sans">
    <main class="w-full max-w-md bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8">
      <!-- Header -->
      <div class="flex flex-col items-center text-center mb-6">
        <img
          src="/logocolegio.png"
          alt="Logo U.E. Colegio Santa Luisa"
          class="w-12 h-12 object-contain mb-3"
        />
        <h1 class="text-xl font-semibold font-display text-slate-900 dark:text-slate-50 tracking-tight">
          {{ isUsingBackupCode ? 'Código de respaldo' : 'Verificación en dos pasos' }}
        </h1>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
          <template v-if="isUsingBackupCode">
            Ingresa uno de tus códigos de recuperación de un solo uso (formato XXXX-XXXX)
          </template>
          <template v-else-if="isTelegramMethod">
            Enviamos un código de 6 dígitos a tu chat de Telegram
            <span v-if="telegramHandle" class="font-medium text-slate-700 dark:text-slate-200">{{ telegramHandle }}</span>
          </template>
          <template v-else>
            Abre tu aplicación autenticadora e ingresa el código de 6 dígitos
          </template>
        </p>
      </div>

      <!-- Account Context & Timer Strip -->
      <div
        v-if="!isUsingBackupCode"
        class="flex items-center justify-between gap-3 py-2.5 px-3.5 mb-5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs"
      >
        <span class="inline-flex items-center gap-2 text-slate-700 dark:text-slate-200 font-medium truncate">
          <ui-icon :name="isTelegramMethod ? 'telegram' : 'smartphone'" size="xs" class="text-slate-500 dark:text-slate-400" />
          <span class="truncate">{{ userEmail || 'Cuenta institucional' }}</span>
        </span>
        <span
          v-if="isTelegramMethod"
          class="font-mono tabular-nums font-medium flex-shrink-0"
          :class="remainingSeconds <= 30 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300'"
        >
          {{ formattedTimer }}
        </span>
      </div>

      <!-- Warning if Telegram delivery failed -->
      <div
        v-if="!isUsingBackupCode && isTelegramMethod && deliveryNote"
        role="status"
        class="mb-4 px-3.5 py-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2"
      >
        <ui-icon name="alert" size="sm" class="mt-0.5 flex-shrink-0" />
        <span>{{ deliveryNote }}</span>
      </div>

      <form @submit.prevent="handleVerify" class="space-y-5" novalidate>
        <!-- 6 Individual OTP Digit Cells -->
        <div v-if="!isUsingBackupCode" class="space-y-2">
          <label for="otp-digit-0" class="block text-sm font-medium text-slate-700 dark:text-slate-200 text-center">
            Código de 6 dígitos
          </label>
          <div class="grid grid-cols-6 gap-2 sm:gap-2.5" @paste.prevent="handlePaste">
            <input
              v-for="idx in 6"
              :key="idx"
              :id="`otp-digit-${idx - 1}`"
              :ref="(el) => { if (el) digitRefs[idx - 1] = el as HTMLInputElement }"
              v-model="digits[idx - 1]"
              type="text"
              inputmode="numeric"
              pattern="[0-9]*"
              maxlength="1"
              autocomplete="one-time-code"
              :aria-label="`Dígito ${idx} de 6`"
              :disabled="loading"
              @input="onDigitInput(idx - 1, $event)"
              @keydown="onDigitKeydown(idx - 1, $event)"
              class="h-12 sm:h-13 w-full text-center font-mono tabular-nums text-lg sm:text-xl font-semibold rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-50 focus:outline-none focus:border-blue-900 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-900/20 dark:focus:ring-blue-400/20 transition-colors"
            />
          </div>
        </div>

        <!-- Backup Code Input -->
        <div v-else class="space-y-1.5">
          <label for="backup-code-input" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
            Código de recuperación
          </label>
          <input
            id="backup-code-input"
            ref="backupInputRef"
            v-model.trim="backupCode"
            type="text"
            maxlength="12"
            autocomplete="off"
            placeholder="ABCD-1234"
            :disabled="loading"
            class="input-field min-h-[46px] text-center font-mono tabular-nums text-base"
          />
        </div>

        <!-- Error Message -->
        <div
          v-if="errorMessage"
          role="alert"
          class="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 px-3.5 py-2.5 rounded-lg text-xs font-medium flex items-start gap-2"
        >
          <ui-icon name="alertCircle" size="sm" class="mt-0.5 flex-shrink-0" />
          <span>{{ errorMessage }}</span>
        </div>

        <!-- Success Resend Notice -->
        <div
          v-if="infoMessage"
          role="status"
          class="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300 px-3.5 py-2.5 rounded-lg text-xs font-medium flex items-start gap-2"
        >
          <ui-icon name="check" size="sm" class="mt-0.5 flex-shrink-0" />
          <span>{{ infoMessage }}</span>
        </div>

        <!-- Primary Submit -->
        <button
          type="submit"
          :disabled="loading || !canSubmit"
          class="w-full btn-primary min-h-[46px] text-sm font-semibold"
        >
          <ui-icon v-if="loading" name="loader" size="sm" class="animate-spin" />
          <span>{{ loading ? 'Verificando código...' : 'Verificar y entrar' }}</span>
          <ui-icon v-if="!loading" name="arrowRight" size="sm" />
        </button>
      </form>

      <!-- Secondary Actions -->
      <div class="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 flex flex-col items-center gap-2.5 text-center">
        <button
          v-if="isTelegramMethod && !isUsingBackupCode"
          type="button"
          :disabled="resending || resendCooldown > 0"
          @click="handleResendOtp"
          class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer inline-flex items-center gap-1.5 min-h-[36px]"
        >
          <ui-icon name="refresh" size="xs" :class="{ 'animate-spin': resending }" />
          <span v-if="resendCooldown > 0" class="tabular-nums">Reenviar código por Telegram ({{ resendCooldown }} s)</span>
          <span v-else>{{ resending ? 'Reenviando...' : 'Reenviar código por Telegram' }}</span>
        </button>

        <button
          type="button"
          @click="toggleBackupMode"
          class="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer min-h-[36px]"
        >
          {{ isUsingBackupCode ? 'Volver al código de 6 dígitos' : 'Usar un código de respaldo' }}
        </button>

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
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { useAuthStore } from '~/stores/auth'

definePageMeta({
  layout: false
})

const authStore = useAuthStore()

const digits = ref<string[]>(['', '', '', '', '', ''])
const digitRefs = ref<HTMLInputElement[]>([])
const backupCode = ref('')
const backupInputRef = ref<HTMLInputElement | null>(null)
const isUsingBackupCode = ref(false)
const loading = ref(false)
const resending = ref(false)
const errorMessage = ref('')
const infoMessage = ref('')
const remainingSeconds = ref(300)
const resendCooldown = ref(0)

let countdownTimer: ReturnType<typeof setInterval> | null = null

const meta = computed(() => {
  if (authStore.twoFactorMeta) return authStore.twoFactorMeta
  if (import.meta.client) {
    try {
      const saved = sessionStorage.getItem('temp_2fa_meta')
      if (saved) return JSON.parse(saved)
    } catch (_) {}
  }
  return { two_factor_method: 'totp', otp_ttl_seconds: 300 }
})

const userEmail = computed(() => authStore.tempUser?.email || '')
const isTelegramMethod = computed(() => meta.value?.two_factor_method === 'telegram')
const telegramHandle = computed(() => meta.value?.telegram_username || '')
const deliveryNote = computed(() => (meta.value?.otp_sent === false ? meta.value?.otp_delivery_note : ''))

const fullOtp = computed(() => digits.value.join(''))
const canSubmit = computed(() =>
  isUsingBackupCode.value ? backupCode.value.length >= 6 : fullOtp.value.length === 6
)

const formattedTimer = computed(() => {
  const s = Math.max(0, remainingSeconds.value)
  const mins = Math.floor(s / 60)
  const secs = s % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
})

const startTimers = (ttl = 300) => {
  remainingSeconds.value = ttl
  if (countdownTimer) clearInterval(countdownTimer)
  countdownTimer = setInterval(() => {
    if (remainingSeconds.value > 0) remainingSeconds.value--
    if (resendCooldown.value > 0) resendCooldown.value--
  }, 1000)
}

onMounted(() => {
  startTimers(Number(meta.value?.otp_ttl_seconds || 300))
  nextTick(() => {
    digitRefs.value[0]?.focus()
  })
})

onUnmounted(() => {
  if (countdownTimer) clearInterval(countdownTimer)
})

const onDigitInput = (index: number, event: Event) => {
  const input = event.target as HTMLInputElement
  const clean = input.value.replace(/\D/g, '').slice(-1)
  digits.value[index] = clean
  errorMessage.value = ''
  if (clean && index < 5) {
    digitRefs.value[index + 1]?.focus()
  }
  if (fullOtp.value.length === 6 && !loading.value) {
    handleVerify()
  }
}

const onDigitKeydown = (index: number, event: KeyboardEvent) => {
  if (event.key === 'Backspace' && !digits.value[index] && index > 0) {
    digitRefs.value[index - 1]?.focus()
  } else if (event.key === 'ArrowLeft' && index > 0) {
    digitRefs.value[index - 1]?.focus()
  } else if (event.key === 'ArrowRight' && index < 5) {
    digitRefs.value[index + 1]?.focus()
  }
}

const handlePaste = (event: ClipboardEvent) => {
  const pasted = (event.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6)
  if (!pasted) return
  for (let i = 0; i < 6; i++) {
    digits.value[i] = pasted[i] || ''
  }
  const focusIdx = Math.min(pasted.length, 5)
  digitRefs.value[focusIdx]?.focus()
  if (pasted.length === 6 && !loading.value) {
    handleVerify()
  }
}

const toggleBackupMode = () => {
  isUsingBackupCode.value = !isUsingBackupCode.value
  digits.value = ['', '', '', '', '', '']
  backupCode.value = ''
  errorMessage.value = ''
  infoMessage.value = ''
  nextTick(() => {
    if (isUsingBackupCode.value) backupInputRef.value?.focus()
    else digitRefs.value[0]?.focus()
  })
}

const handleResendOtp = async () => {
  if (resending.value || resendCooldown.value > 0) return
  resending.value = true
  errorMessage.value = ''
  infoMessage.value = ''
  try {
    const res: any = await authStore.resendTelegramOtp()
    resendCooldown.value = 60
    remainingSeconds.value = Number(res?.otp_ttl_seconds || 300)
    infoMessage.value = 'Enviamos un nuevo código de 6 dígitos a tu Telegram.'
  } catch (err: any) {
    errorMessage.value = err?.data?.message || err?.message || 'No se pudo reenviar el código.'
  } finally {
    resending.value = false
  }
}

const handleVerify = async () => {
  const code = isUsingBackupCode.value ? backupCode.value.trim() : fullOtp.value
  if (!code || loading.value) return
  loading.value = true
  errorMessage.value = ''
  infoMessage.value = ''

  try {
    await authStore.verifyTwoFactor(code)
    await navigateTo('/dashboard')
  } catch (err: any) {
    if (err?.statusCode === 429 || err?.status === 429) {
      errorMessage.value = 'Demasiados intentos fallidos. Espera unos minutos antes de reintentar.'
    } else {
      errorMessage.value = err?.data?.message || err?.message || 'Código incorrecto o expirado.'
    }
    if (!isUsingBackupCode.value) {
      digits.value = ['', '', '', '', '', '']
      nextTick(() => digitRefs.value[0]?.focus())
    }
  } finally {
    loading.value = false
  }
}

const handleCancel = () => {
  authStore.cancelPendingAuth()
  navigateTo('/auth/login')
}
</script>
