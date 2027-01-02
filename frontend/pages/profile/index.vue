<template>
  <div class="space-y-6">
    <ui-page-header title="Perfil" subtitle="Consulta y actualiza tus datos personales y fotografía de cuenta">
      <template #actions>
        <NuxtLink to="/configuracion" class="btn-secondary text-xs sm:text-sm inline-flex items-center gap-2">
          <ui-icon name="settings" size="sm" />
          <span>Configuración</span>
        </NuxtLink>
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
    <div v-if="successMessage" role="status" class="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-sm font-medium flex items-center justify-between gap-3">
      <span class="inline-flex items-center gap-2">
        <ui-icon name="check" size="sm" />
        <span>{{ successMessage }}</span>
      </span>
      <button type="button" @click="successMessage = ''" aria-label="Cerrar aviso" class="p-1 cursor-pointer">
        <ui-icon name="close" size="xs" />
      </button>
    </div>

    <div v-if="errorMessage" role="alert" class="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-medium flex items-center justify-between gap-3">
      <span class="inline-flex items-center gap-2">
        <ui-icon name="alertCircle" size="sm" />
        <span>{{ errorMessage }}</span>
      </span>
      <button type="button" @click="errorMessage = ''" aria-label="Cerrar error" class="p-1 cursor-pointer">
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
                v-if="resolvedAvatarUrl && !avatarBroken"
                :src="resolvedAvatarUrl"
                alt="Fotografía de perfil"
                class="w-24 h-24 rounded-xl object-cover border border-[var(--border-color)]"
                @error="avatarBroken = true"
              />
              <ui-avatar v-else :initials="userInitials" size="xl" />
            </div>
            <h2 class="text-lg font-semibold text-[var(--text-heading)] font-display">{{ form.name || 'Usuario' }}</h2>
            <p class="text-xs font-medium text-[var(--primary)] mt-1">{{ form.roleLabel }}</p>
          </div>

          <ui-divider />

          <div class="space-y-3 text-sm">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[var(--text-muted)]">Correo</span>
              <span class="text-[var(--text-main)] font-mono text-xs truncate">{{ form.email }}</span>
            </div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-[var(--text-muted)]">Teléfono</span>
              <span class="text-[var(--text-main)] font-medium">{{ form.phone || 'No registrado' }}</span>
            </div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-[var(--text-muted)]">Ubicación</span>
              <span class="text-[var(--text-main)] font-medium truncate">{{ form.address || 'Caracas, Venezuela' }}</span>
            </div>
          </div>
        </ui-card>

        <ui-card v-if="authStore.user?.children?.length" title="Estudiantes representados">
          <div class="space-y-2.5">
            <div
              v-for="child in authStore.user.children"
              :key="child.id"
              class="flex items-center gap-3 p-3 rounded-lg bg-[var(--bg-alt)] border border-[var(--border-color)]"
            >
              <ui-icon name="students" size="md" class="text-[var(--text-muted)]" />
              <div class="flex-1 min-w-0">
                <p class="text-sm font-medium text-[var(--text-heading)] truncate">{{ child.first_name }} {{ child.last_name }}</p>
                <p class="text-xs text-[var(--text-muted)]">{{ child.student_code || 'Estudiante regular' }}</p>
              </div>
            </div>
          </div>
        </ui-card>
      </div>

      <!-- Right Column: Personal Data Only -->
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
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/composables/useApi'
import { resolvePhotoUrl } from '~/composables/usePhotoUrl'

const authStore = useAuthStore()
const api = useApi()
const avatarBroken = ref(false)

const editMode = ref(false)
const saving = ref(false)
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
          : u.role === 'control_estudio'
            ? 'Control de Estudios'
            : u.role === 'coordinator'
              ? 'Coordinación'
              : 'Administrador'
}

const toggleEdit = () => {
  if (editMode.value) syncUserToForm()
  editMode.value = !editMode.value
  errorMessage.value = ''
}

const userInitials = computed(() => {
  const u: any = authStore.user
  const first = String(u?.first_name || '').trim().split(/\s+/).filter(Boolean)[0]
  const last = String(u?.last_name || '').trim().split(/\s+/).filter(Boolean)[0]
  if (first && last) return (first[0] + last[0]).toUpperCase()
  const parts = String(form.value.name || '').trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 3) return (parts[0][0] + parts[2][0]).toUpperCase()
  if (parts.length === 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return String(form.value.name || '').slice(0, 2).toUpperCase() || 'US'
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

const resolvedAvatarUrl = computed(() => (form.value.avatar_url ? resolvePhotoUrl(form.value.avatar_url) : ''))
watch(() => form.value.avatar_url, () => {
  avatarBroken.value = false
})

watch(() => authStore.user, syncUserToForm, { immediate: true })
onMounted(syncUserToForm)
</script>
