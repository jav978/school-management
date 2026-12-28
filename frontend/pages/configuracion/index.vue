<template>
  <div class="space-y-6">
    <ui-page-header
      title="Configuración"
      subtitle="Personaliza la apariencia, la verificación en dos pasos con Telegram y la seguridad de tu contraseña"
    />

    <!-- Feedback Alerts -->
    <div
      v-if="successMessage"
      role="status"
      class="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-medium flex items-center justify-between gap-3"
    >
      <span class="inline-flex items-center gap-2">
        <ui-icon name="check" size="sm" />
        <span>{{ successMessage }}</span>
      </span>
      <button type="button" @click="successMessage = ''" aria-label="Cerrar aviso" class="p-1 cursor-pointer">
        <ui-icon name="close" size="xs" />
      </button>
    </div>

    <div
      v-if="errorMessage"
      role="alert"
      class="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-medium flex items-center justify-between gap-3"
    >
      <span class="inline-flex items-center gap-2">
        <ui-icon name="alertCircle" size="sm" />
        <span>{{ errorMessage }}</span>
      </span>
      <button type="button" @click="errorMessage = ''" aria-label="Cerrar error" class="p-1 cursor-pointer">
        <ui-icon name="close" size="xs" />
      </button>
    </div>

    <div class="w-full space-y-6">
      <!-- 1. Apariencia, Paleta y Fondo (Full Width) -->
      <ui-theme-switcher variant="panel" />

      <!-- 2 & 3. Seguridad de Cuenta (2-Column Balanced Grid on Desktop) -->
      <div class="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
      <!-- 2. Verificación en dos pasos con Bot de Telegram + Tiempo de inactividad -->
      <section class="surface-card rounded-xl p-5 sm:p-6 space-y-5">
        <div class="pb-4 border-b border-[var(--border-color)] space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-semibold font-display text-[var(--text-heading)]">
                Cierre automático por inactividad
              </h2>
              <p class="text-xs text-[var(--text-muted)] mt-0.5">
                Elige cuánto tiempo permanece abierta tu sesión en este dispositivo sin actividad (recomendado: 30 min para móvil)
              </p>
            </div>
            <span class="px-2.5 py-1 rounded-md text-xs font-semibold font-mono bg-[var(--primary-soft)] text-[var(--primary)]">
              {{ idleTimeoutMinutes }} min
            </span>
          </div>
          <div class="grid grid-cols-4 gap-2">
            <button
              v-for="mins in [5, 15, 30, 60]"
              :key="mins"
              type="button"
              :data-testid="`idle-pref-${mins}`"
              @click="selectIdleTimeout(mins)"
              :class="idleTimeoutMinutes === mins ? 'btn-primary' : 'btn-secondary'"
              class="px-3 py-2 rounded-lg text-xs font-semibold justify-center"
            >
              {{ mins }} min
            </button>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 class="text-base font-semibold font-display text-[var(--text-heading)]">
              Verificación en dos pasos con Bot de Telegram
            </h2>
            <p class="text-xs text-[var(--text-muted)] mt-0.5">
              Recibe un código de 6 dígitos en tu chat privado de Telegram cada vez que inicies sesión
            </p>
          </div>
          <span
            v-if="twoFactor.effective_two_factor_required"
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30 self-start sm:self-auto"
          >
            <ui-icon name="shield" size="xs" />
            <span>Obligatorio por política</span>
          </span>
        </div>

        <!-- Linked Telegram View -->
        <div
          v-if="twoFactor.telegram_linked"
          class="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div class="flex items-center gap-3">
            <ui-icon name="telegram" size="md" class="text-emerald-700 dark:text-emerald-400" />
            <div>
              <p class="text-sm font-medium text-emerald-900 dark:text-emerald-200">
                Telegram vinculado {{ twoFactor.telegram_username ? `(${twoFactor.telegram_username})` : '' }}
              </p>
              <p class="text-xs text-emerald-700 dark:text-emerald-400">
                Los códigos de acceso se enviarán a tu bot institucional
              </p>
            </div>
          </div>

          <button
            v-if="!twoFactor.effective_two_factor_required"
            type="button"
            @click="showUnlinkBox = !showUnlinkBox"
            class="btn-secondary text-xs min-h-[38px]"
          >
            Desvincular Telegram
          </button>
        </div>

        <!-- Unlink Confirmation Form -->
        <form
          v-if="showUnlinkBox"
          @submit.prevent="handleUnlinkTelegram"
          class="p-4 rounded-xl bg-[var(--bg-alt)] border border-[var(--border-color)] space-y-3"
        >
          <label for="unlink-pwd" class="block text-xs font-medium text-[var(--text-main)]">
            Confirma tu contraseña actual para desvincular Telegram
          </label>
          <div class="flex flex-col sm:flex-row gap-2.5">
            <input
              id="unlink-pwd"
              v-model="unlinkPassword"
              type="password"
              required
              placeholder="Contraseña actual"
              class="input-field min-h-[40px] flex-1"
            />
            <button
              type="submit"
              :disabled="tgLoading || !unlinkPassword"
              class="btn-danger px-4 py-2 text-xs"
            >
              Confirmar desvinculación
            </button>
          </div>
        </form>

        <!-- Pairing Flow (Not Linked) -->
        <div v-if="!twoFactor.telegram_linked" class="space-y-4">
          <div
            v-if="!pairingData"
            class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-xl bg-[var(--bg-alt)] border border-[var(--border-color)]"
          >
            <p class="text-xs text-[var(--text-muted)]">
              Vincula tu cuenta en 2 pasos sin configurar códigos manuales.
            </p>
            <button type="button" :disabled="tgLoading" @click="startTelegramLink" class="btn-primary text-xs min-h-[40px]">
              <ui-icon v-if="tgLoading" name="loader" size="xs" class="animate-spin" />
              <ui-icon v-else name="telegram" size="xs" />
              <span>Vincular Bot de Telegram</span>
            </button>
          </div>

          <div v-else class="space-y-4 p-4 rounded-xl bg-[var(--bg-alt)] border border-[var(--border-color)]">
            <div class="flex flex-col sm:flex-row items-center gap-5">
              <div v-if="pairingData.qr_code" class="bg-white p-2 rounded-lg border border-slate-200 flex-shrink-0">
                <img :src="pairingData.qr_code" alt="QR vinculación Telegram" class="w-32 h-32 object-contain" />
              </div>
              <div class="space-y-2.5 text-center sm:text-left flex-1 min-w-0">
                <p class="text-sm font-semibold text-[var(--text-heading)]">
                  Vincula tu chat con @{{ pairingData.bot_username }}
                </p>
                <p class="text-xs text-[var(--text-muted)] leading-relaxed">
                  Pulsa <strong>Abrir en Telegram</strong> y presiona <strong>Iniciar</strong>. Si Telegram de escritorio no toma el enlace automáticamente, copia y pega el comando de abajo directamente en el chat del bot.
                </p>
                <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <a
                    :href="pairingData.deep_link"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="btn-primary text-xs py-2"
                  >
                    <ui-icon name="telegram" size="xs" />
                    <span>Abrir en Telegram</span>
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
                  <button type="button" @click="cancelPairing" class="text-xs text-[var(--text-muted)] hover:text-[var(--text-heading)] px-2 py-2 cursor-pointer">
                    Cancelar
                  </button>
                </div>
              </div>
            </div>

            <div v-if="pairingData.start_command" class="pt-3 border-t border-[var(--border-color)] space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-medium text-[var(--text-main)]">
                  Comando directo para enviar a @{{ pairingData.bot_username }}:
                </span>
                <button
                  type="button"
                  @click="copyStartCommand"
                  class="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                >
                  <ui-icon name="copy" size="xs" />
                  <span>{{ copiedStartCmd ? 'Copiado' : 'Copiar comando' }}</span>
                </button>
              </div>
              <div class="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-color)] font-mono text-xs text-[var(--text-main)] break-all select-all">
                {{ pairingData.start_command }}
              </div>
            </div>
          </div>
        </div>

        <!-- One-time Backup Codes Box -->
        <div v-if="freshBackupCodes.length" class="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <p class="text-xs font-semibold text-amber-800 dark:text-amber-200">
              Guarda tus 8 códigos de respaldo (solo se muestran una vez)
            </p>
            <button type="button" @click="copyFreshBackups" class="text-xs font-medium text-[var(--primary)] hover:underline cursor-pointer">
              Copiar
            </button>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs tabular-nums">
            <div v-for="code in freshBackupCodes" :key="code" class="py-1 px-2 rounded bg-[var(--bg-surface)] border border-[var(--border-color)] text-center text-[var(--text-main)]">
              {{ code }}
            </div>
          </div>
        </div>
      </section>

      <!-- 3. Cambiar contraseña -->
      <section class="surface-card rounded-xl p-5 sm:p-6 space-y-4">
        <div>
          <h2 class="text-base font-semibold font-display text-[var(--text-heading)]">
            Cambiar contraseña
          </h2>
          <p class="text-xs text-[var(--text-muted)] mt-0.5">
            Actualiza tu clave de acceso periodicamente para mantener la cuenta protegida
          </p>
        </div>

        <form @submit.prevent="submitPasswordChange" class="space-y-4">
          <ui-form-input v-model="passwordForm.current" label="Contraseña actual" type="password" />
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ui-form-input v-model="passwordForm.new" label="Nueva contraseña" type="password" />
            <ui-form-input v-model="passwordForm.confirm" label="Confirmar nueva contraseña" type="password" />
          </div>
          <div class="flex justify-end">
            <button
              type="submit"
              :disabled="changingPwd || !passwordForm.current || !passwordForm.new || !passwordForm.confirm"
              class="btn-primary text-xs min-h-[40px]"
            >
              <ui-icon v-if="changingPwd" name="loader" size="xs" class="animate-spin" />
              <span>Actualizar contraseña</span>
            </button>
          </div>
        </form>
      </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/composables/useApi'

const authStore = useAuthStore()
const api = useApi()

const changingPwd = ref(false)
const successMessage = ref('')
const errorMessage = ref('')
const passwordForm = ref({ current: '', new: '', confirm: '' })
const idleTimeoutMinutes = ref(30)

const selectIdleTimeout = (mins: number) => {
  idleTimeoutMinutes.value = mins
  if (import.meta.client) {
    if (typeof (window as any).__slSetIdleTimeoutMinutes === 'function') {
      ;(window as any).__slSetIdleTimeoutMinutes(mins)
    } else {
      try { localStorage.setItem('sl_idle_timeout_minutes', String(mins)) } catch (_) {}
    }
  }
  successMessage.value = `Cierre automático por inactividad actualizado a ${mins} minutos en este dispositivo.`
}

// Telegram 2FA state
const twoFactor = ref({
  two_factor_enabled: false,
  two_factor_method: 'none',
  effective_two_factor_required: false,
  telegram_linked: false,
  telegram_username: null as string | null,
  bot_configured: false,
  bot_username: null as string | null
})
const tgLoading = ref(false)
const checkingLink = ref(false)
const copiedStartCmd = ref(false)
const pairingData = ref<any>(null)
const freshBackupCodes = ref<string[]>([])
const showUnlinkBox = ref(false)
const unlinkPassword = ref('')
let pollTimer: ReturnType<typeof setInterval> | null = null
let pollInFlight = false

const fetchTwoFactorStatus = async () => {
  try {
    const res: any = await api.get('two-factor')
    if (res) twoFactor.value = { ...twoFactor.value, ...res }
  } catch (_) {}
}

const stopPolling = () => {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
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
    const st: any = await authStore.checkTelegramLinkStatus(false)
    if (st && st.linked) {
      stopPolling()
      pairingData.value = null
      if (Array.isArray(st.backup_codes)) freshBackupCodes.value = st.backup_codes
      successMessage.value = 'Bot de Telegram vinculado correctamente para 2FA.'
      await fetchTwoFactorStatus()
    } else if (manual) {
      errorMessage.value = 'Aún no recibimos el comando en @' + (pairingData.value?.bot_username || 'SantaLuisaAuthBot') + '. Copia el comando /start completo y envíalo al chat del bot.'
    }
  } catch (err: any) {
    if (manual) {
      errorMessage.value = err?.data?.message || err?.message || 'Error verificando estado de vinculación.'
    }
  } finally {
    pollInFlight = false
    if (manual) checkingLink.value = false
  }
}

const copyStartCommand = async () => {
  if (!pairingData.value?.start_command) return
  try {
    await navigator.clipboard.writeText(pairingData.value.start_command)
    copiedStartCmd.value = true
    setTimeout(() => { copiedStartCmd.value = false }, 2500)
  } catch (_) {}
}

const startTelegramLink = async () => {
  tgLoading.value = true
  errorMessage.value = ''
  copiedStartCmd.value = false
  try {
    pairingData.value = await authStore.initTelegramLink(false)
    stopPolling()
    pollTimer = setInterval(() => {
      verifyLinkOnce(false)
    }, 4000)
  } catch (err: any) {
    errorMessage.value = err?.data?.message || err?.message || 'No se pudo iniciar la vinculación con Telegram.'
  } finally {
    tgLoading.value = false
  }
}

const cancelPairing = () => {
  stopPolling()
  pairingData.value = null
}

const handleUnlinkTelegram = async () => {
  tgLoading.value = true
  errorMessage.value = ''
  try {
    await api.post('two-factor', { action: 'telegram_unlink', password: unlinkPassword.value })
    showUnlinkBox.value = false
    unlinkPassword.value = ''
    successMessage.value = 'Telegram desvinculado de tu cuenta.'
    await fetchTwoFactorStatus()
  } catch (err: any) {
    errorMessage.value = err?.data?.message || err?.message || 'No se pudo desvincular Telegram.'
  } finally {
    tgLoading.value = false
  }
}

const copyFreshBackups = async () => {
  try {
    await navigator.clipboard.writeText(freshBackupCodes.value.join('\n'))
    successMessage.value = 'Códigos de respaldo copiados al portapapeles.'
  } catch (_) {}
}

const submitPasswordChange = async () => {
  errorMessage.value = ''
  successMessage.value = ''
  if (passwordForm.value.new !== passwordForm.value.confirm) {
    errorMessage.value = 'La nueva contraseña y su confirmación no coinciden.'
    return
  }
  changingPwd.value = true
  try {
    const res: any = await api.post('password-change', {
      current_password: passwordForm.value.current,
      new_password: passwordForm.value.new
    })
    if (res?.accessToken) {
      authStore._commitSession(res)
    }
    passwordForm.value = { current: '', new: '', confirm: '' }
    successMessage.value = 'Contraseña actualizada correctamente.'
  } catch (err: any) {
    errorMessage.value = err?.data?.message || err?.message || 'Error al actualizar la contraseña.'
  } finally {
    changingPwd.value = false
  }
}

onMounted(() => {
  if (import.meta.client) {
    try {
      const saved = Number(localStorage.getItem('sl_idle_timeout_minutes'))
      if ([5, 15, 30, 60].includes(saved)) idleTimeoutMinutes.value = saved
    } catch (_) {}
  }
  fetchTwoFactorStatus()
})
onUnmounted(stopPolling)
</script>
