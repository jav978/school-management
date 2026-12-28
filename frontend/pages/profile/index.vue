<template>
  <div class="space-y-6">
    <ui-page-header title="Mi perfil y seguridad" subtitle="Administra tus datos personales, apariencia, contraseña y verificación en dos pasos con Telegram">
      <template #actions>
        <button type="button" @click="toggleEdit" class="btn-secondary cursor-pointer">
          {{ editMode ? 'Cancelar' : 'Editar perfil' }}
        </button>
        <button v-if="editMode" type="button" @click="saveProfile" :disabled="saving" class="btn-primary cursor-pointer flex items-center gap-2">
          <ui-icon v-if="saving" name="loader" size="sm" class="animate-spin" />
          <span>{{ saving ? 'Guardando...' : 'Guardar cambios' }}</span>
        </button>
      </template>
    </ui-page-header>

    <!-- Feedback Alerts -->
    <div v-if="successMessage" role="status" class="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-sm font-medium flex items-center justify-between gap-3">
      <span class="inline-flex items-center gap-2">
        <ui-icon name="check" size="sm" />
        <span>{{ successMessage }}</span>
      </span>
      <button type="button" @click="successMessage = ''" aria-label="Cerrar aviso" class="p-1 text-emerald-700 dark:text-emerald-300 cursor-pointer">
        <ui-icon name="close" size="xs" />
      </button>
    </div>

    <div v-if="errorMessage" role="alert" class="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-sm font-medium flex items-center justify-between gap-3">
      <span class="inline-flex items-center gap-2">
        <ui-icon name="alertCircle" size="sm" />
        <span>{{ errorMessage }}</span>
      </span>
      <button type="button" @click="errorMessage = ''" aria-label="Cerrar error" class="p-1 text-rose-700 dark:text-rose-300 cursor-pointer">
        <ui-icon name="close" size="xs" />
      </button>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <!-- Left Column: Identity Summary -->
      <div class="lg:col-span-1 space-y-6">
        <ui-card>
          <div class="text-center">
            <div class="flex justify-center mb-4">
              <img
                v-if="form.avatar_url"
                :src="form.avatar_url"
                alt="Fotografía de perfil"
                class="w-24 h-24 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
              />
              <ui-avatar v-else :initials="userInitials" size="xl" />
            </div>
            <h2 class="text-lg font-semibold text-slate-900 dark:text-white font-display">{{ form.name || 'Usuario' }}</h2>
            <p class="text-xs font-medium text-blue-900 dark:text-blue-400 mt-1">{{ form.roleLabel }}</p>
          </div>

          <ui-divider />

          <div class="space-y-3 text-sm">
            <div class="flex items-center justify-between gap-2">
              <span class="text-slate-500 dark:text-slate-400">Correo</span>
              <span class="text-slate-800 dark:text-slate-200 font-mono text-xs truncate">{{ form.email }}</span>
            </div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-slate-500 dark:text-slate-400">Teléfono</span>
              <span class="text-slate-800 dark:text-slate-200 font-medium">{{ form.phone || 'No registrado' }}</span>
            </div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-slate-500 dark:text-slate-400">2FA</span>
              <span
                class="px-2 py-0.5 rounded text-xs font-medium"
                :class="twoFactor.two_factor_enabled
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'"
              >
                {{ twoFactor.two_factor_enabled ? (twoFactor.two_factor_method === 'telegram' ? 'Telegram activo' : 'TOTP activo') : 'Desactivado' }}
              </span>
            </div>
          </div>
        </ui-card>

        <ui-card v-if="authStore.user?.children?.length" title="Estudiantes representados">
          <div class="space-y-2.5">
            <div
              v-for="child in authStore.user.children"
              :key="child.id"
              class="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800"
            >
              <ui-icon name="students" size="md" class="text-slate-500 dark:text-slate-400" />
              <div class="flex-1 min-w-0">
                <p class="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{{ child.first_name }} {{ child.last_name }}</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">{{ child.student_code || 'Estudiante regular' }}</p>
              </div>
            </div>
          </div>
        </ui-card>
      </div>

      <!-- Right Column: Personal Data + Security & Telegram 2FA -->
      <div class="lg:col-span-2 space-y-6">
        <ui-card title="Información personal">
          <div class="space-y-4">
            <div v-if="editMode" class="mb-4">
              <ui-avatar-upload v-model="form.avatar_url" label="Actualizar fotografía de perfil" />
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ui-form-input v-model="form.name" label="Nombre completo" :disabled="!editMode" />
              <ui-form-input v-model="form.email" label="Correo electrónico" type="email" disabled />
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ui-form-input v-model="form.phone" label="Teléfono móvil" :disabled="!editMode" />
              <ui-form-input v-model="form.address" label="Dirección de habitación" :disabled="!editMode" />
            </div>
          </div>
        </ui-card>

        <!-- Appearance, Theme Palette & Background Studio -->
        <ui-theme-switcher variant="panel" />

        <!-- Telegram 2FA Card -->
        <section class="surface-card rounded-xl p-6 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 class="text-base font-semibold text-slate-900 dark:text-slate-50">
                Verificación en dos pasos con Bot de Telegram
              </h2>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Recibe un código de 6 dígitos en tu chat privado de Telegram cada vez que inicies sesión
              </p>
            </div>
            <span
              v-if="twoFactor.effective_two_factor_required"
              class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/60 self-start sm:self-auto"
            >
              <ui-icon name="shield" size="xs" />
              <span>Obligatorio por política</span>
            </span>
          </div>

          <!-- Linked Telegram View -->
          <div v-if="twoFactor.telegram_linked" class="p-4 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div class="flex items-center gap-3">
              <ui-icon name="telegram" size="md" class="text-slate-500 dark:text-slate-400" />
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
          <form v-if="showUnlinkBox" @submit.prevent="handleUnlinkTelegram" class="p-4 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <label for="unlink-pwd" class="block text-xs font-medium text-slate-700 dark:text-slate-300">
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
              <button type="submit" :disabled="tgLoading || !unlinkPassword" class="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
                Confirmar desvinculación
              </button>
            </div>
          </form>

          <!-- Pairing Flow (Not Linked) -->
          <div v-if="!twoFactor.telegram_linked" class="space-y-4">
            <div v-if="!pairingData" class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
              <p class="text-xs text-slate-600 dark:text-slate-300">
                Vincula tu cuenta en 2 pasos sin configurar códigos manuales.
              </p>
              <button type="button" :disabled="tgLoading" @click="startTelegramLink" class="btn-primary text-xs min-h-[40px]">
                <ui-icon v-if="tgLoading" name="loader" size="xs" class="animate-spin" />
                <ui-icon v-else name="telegram" size="xs" />
                <span>Vincular Bot de Telegram</span>
              </button>
            </div>

            <div v-else class="space-y-4 p-4 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
              <div class="flex flex-col sm:flex-row items-center gap-5">
                <div v-if="pairingData.qr_code" class="bg-white p-2 rounded-lg border border-slate-200 flex-shrink-0">
                  <img :src="pairingData.qr_code" alt="QR vinculación Telegram" class="w-32 h-32 object-contain" />
                </div>
                <div class="space-y-2.5 text-center sm:text-left flex-1 min-w-0">
                  <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Vincula tu chat con @{{ pairingData.bot_username }}
                  </p>
                  <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Pulsa <strong>Abrir en Telegram</strong> y presiona <strong>Iniciar</strong>. Si Telegram de escritorio no toma el enlace automáticamente, copia y pega el comando de abajo directamente en el chat del bot.
                  </p>
                  <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <a
                      :href="pairingData.deep_link"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold"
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
                    <button type="button" @click="cancelPairing" class="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 px-2 py-2 cursor-pointer">
                      Cancelar
                    </button>
                  </div>
                </div>
              </div>

              <!-- Copiable /start <token> command for Linux/Flatpak Desktop Telegram fallback -->
              <div v-if="pairingData.start_command" class="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Comando directo para enviar a @{{ pairingData.bot_username }}:
                  </span>
                  <button
                    type="button"
                    @click="copyStartCommand"
                    class="inline-flex items-center gap-1 text-xs font-semibold text-blue-900 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    <ui-icon name="copy" size="xs" />
                    <span>{{ copiedStartCmd ? 'Copiado' : 'Copiar comando' }}</span>
                  </button>
                </div>
                <div class="p-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs text-slate-800 dark:text-slate-200 break-all select-all">
                  {{ pairingData.start_command }}
                </div>
              </div>
            </div>
          </div>

          <!-- One-time Backup Codes Box (shown immediately after linking) -->
          <div v-if="freshBackupCodes.length" class="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <p class="text-xs font-semibold text-amber-900 dark:text-amber-200">
                Guarda tus 8 códigos de respaldo (solo se muestran una vez)
              </p>
              <button type="button" @click="copyFreshBackups" class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline cursor-pointer">
                Copiar
              </button>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs tabular-nums">
              <div v-for="code in freshBackupCodes" :key="code" class="py-1 px-2 rounded bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/50 text-center text-slate-800 dark:text-slate-200">
                {{ code }}
              </div>
            </div>
          </div>
        </section>

        <!-- Password Change Card -->
        <ui-card title="Cambiar contraseña">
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
        </ui-card>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/composables/useApi'

const authStore = useAuthStore()
const api = useApi()

const editMode = ref(false)
const saving = ref(false)
const changingPwd = ref(false)
const successMessage = ref('')
const errorMessage = ref('')

const form = ref({
  name: '',
  email: '',
  phone: '',
  address: 'Caracas, Venezuela',
  avatar_url: '',
  roleLabel: 'Usuario'
})

const passwordForm = ref({ current: '', new: '', confirm: '' })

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

const syncUserToForm = () => {
  const u: any = authStore.user
  if (!u) return
  form.value.name = u.full_name || (u.first_name && u.last_name ? `${u.first_name} ${u.last_name}` : '') || u.name || u.email || ''
  form.value.email = u.email || ''
  form.value.phone = u.phone || u.phone_mobile || ''
  form.value.address = u.address || u.address_line1 || 'Caracas, Venezuela'
  form.value.avatar_url = u.avatar_url || u.photo_url || ''
  form.value.roleLabel = u.role === 'parent'
    ? 'Representante legal'
    : u.role === 'teacher'
      ? 'Docente titular'
      : u.role === 'student'
        ? 'Estudiante'
        : u.role === 'staff'
          ? 'Personal administrativo'
          : 'Administrador'
}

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

const toggleEdit = () => {
  if (editMode.value) syncUserToForm()
  editMode.value = !editMode.value
  errorMessage.value = ''
}

const userInitials = computed(() => {
  if (!form.value.name) return 'US'
  return form.value.name.split(' ').filter(Boolean).map(n => n[0]).join('').toUpperCase().slice(0, 2)
})

const saveProfile = async () => {
  saving.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    const u: any = authStore.user
    if (!u || !u.id) throw new Error('No hay sesión de usuario activa')
    await api.patch(`users/${u.id}`, {
      phone: form.value.phone,
      avatar_url: form.value.avatar_url,
      preferences: {
        ...(u.preferences || {}),
        full_name: form.value.name
      }
    })
    authStore.user = {
      ...u,
      full_name: form.value.name,
      name: form.value.name,
      phone: form.value.phone,
      avatar_url: form.value.avatar_url,
      address: form.value.address
    }
    if (import.meta.client) {
      sessionStorage.setItem('user', JSON.stringify(authStore.user))
    }
    successMessage.value = 'Perfil actualizado correctamente.'
    editMode.value = false
  } catch (err: any) {
    errorMessage.value = err?.data?.message || err?.message || 'Error al guardar los cambios.'
  } finally {
    saving.value = false
  }
}

watch(() => authStore.user, syncUserToForm, { immediate: true })
onMounted(() => {
  syncUserToForm()
  fetchTwoFactorStatus()
})
onUnmounted(stopPolling)
</script>
