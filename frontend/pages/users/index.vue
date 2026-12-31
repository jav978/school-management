<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold font-display text-slate-900 dark:text-slate-50 tracking-tight">
          {{ t('usersTitle') }}
        </h1>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">
          {{ t('usersSubtitle') }}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          data-testid="open-family-activation-btn"
          @click="openFamilyModal"
          class="btn-secondary min-h-[40px] text-xs sm:text-sm"
        >
          <ui-icon name="userCheck" size="sm" />
          <span>{{ t('activateFamilyAccess') }}</span>
        </button>
        <button
          type="button"
          @click="showPolicies = !showPolicies"
          class="btn-secondary min-h-[40px] text-xs sm:text-sm"
        >
          <ui-icon name="shield" size="sm" />
          <span>Políticas por rol</span>
        </button>
        <button
          type="button"
          @click="openCreateModal"
          class="btn-primary min-h-[40px] text-xs sm:text-sm"
        >
          <ui-icon name="plus" size="sm" />
          <span>Nuevo usuario</span>
        </button>
      </div>
    </div>

    <!-- Compact Summary Metrics -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
      <div class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total cuentas</p>
        <p class="text-2xl font-semibold font-display tabular-nums text-slate-900 dark:text-slate-50 mt-1">
          {{ users.length }}
        </p>
      </div>

      <div class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Habilitadas</p>
        <p class="text-2xl font-semibold font-display tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
          {{ stats.active }}
        </p>
      </div>

      <div class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Con 2FA activo</p>
        <p class="text-2xl font-semibold font-display tabular-nums text-blue-900 dark:text-blue-400 mt-1">
          {{ stats.with2FA }}
        </p>
      </div>

      <div class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Clave temporal pendiente</p>
        <p class="text-2xl font-semibold font-display tabular-nums text-amber-700 dark:text-amber-400 mt-1">
          {{ stats.pendingPasswordChange }}
        </p>
      </div>
    </div>

    <!-- Role Security Policies Panel -->
    <section
      v-if="showPolicies"
      aria-label="Políticas de seguridad por rol"
      class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
    >
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 class="text-base font-semibold text-slate-900 dark:text-slate-50">
            Políticas de obligatoriedad 2FA por rol
          </h2>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Los usuarios de roles con 2FA obligatorio serán guiados a vincular Telegram en su próximo inicio de sesión
          </p>
        </div>
        <span
          class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium self-start sm:self-auto"
          :class="integrations.telegram_configured
            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60'
            : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/60'"
        >
          <ui-icon name="telegram" size="xs" />
          <span v-if="integrations.telegram_configured">Bot activo: @{{ integrations.telegram_bot_username }}</span>
          <span v-else>Bot Telegram pendiente de token en servidor</span>
        </span>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div
          v-for="policy in rolePolicies"
          :key="policy.role"
          class="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
        >
          <div>
            <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {{ formatRole(policy.role) }}
            </p>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              OTP: {{ Math.round((policy.otp_ttl_seconds || 300) / 60) }} min
            </p>
          </div>

          <label class="inline-flex items-center justify-between gap-2 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
            <span>2FA obligatorio</span>
            <input
              type="checkbox"
              :checked="policy.two_factor_required"
              :disabled="updatingPolicyRole === policy.role"
              @change="toggleRolePolicy(policy)"
              class="w-4 h-4 rounded border-slate-300 text-blue-900 focus:ring-blue-900 cursor-pointer"
            />
          </label>
        </div>
      </div>
    </section>

    <!-- Search & Filter Bar -->
    <div class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
      <div class="flex-1 relative">
        <label for="users-search" class="sr-only">Buscar usuario por nombre o correo</label>
        <ui-icon name="search" size="sm" class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        <input
          id="users-search"
          v-model.trim="searchQuery"
          type="search"
          placeholder="Buscar por nombre o correo electrónico"
          class="input-field pl-10 min-h-[40px]"
        />
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <div>
          <label for="users-role-filter" class="sr-only">Filtrar por rol</label>
          <select
            id="users-role-filter"
            v-model="selectedRole"
            class="input-field min-h-[40px] text-xs sm:text-sm py-2"
          >
            <option value="">Todos los roles</option>
            <option value="admin">Administrador (Superusuario)</option>
            <option value="control_estudio">Control de Estudios</option>
            <option value="coordinator">Coordinador Académico</option>
            <option value="teacher">Docente</option>
            <option value="staff">Personal Administrativo</option>
            <option value="parent">Representante</option>
            <option value="student">Estudiante</option>
          </select>
        </div>

        <div>
          <label for="users-status-filter" class="sr-only">Filtrar por estado</label>
          <select
            id="users-status-filter"
            v-model="selectedStatus"
            class="input-field min-h-[40px] text-xs sm:text-sm py-2"
          >
            <option value="">Todos los estados</option>
            <option value="active">Activos</option>
            <option value="inactive">Inactivos</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Users Table -->
    <div v-if="loading" class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl py-12 flex flex-col items-center gap-2.5 text-slate-500 dark:text-slate-400 text-sm">
      <ui-icon name="loader" size="lg" class="animate-spin text-slate-500 dark:text-slate-400" />
      <span>Cargando cuentas registradas...</span>
    </div>

    <div v-else class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
      <table class="w-full text-left text-sm border-collapse">
        <thead class="bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 text-xs font-semibold border-b border-slate-200 dark:border-slate-800">
          <tr>
            <th class="py-3 px-4">Usuario y correo</th>
            <th class="py-3 px-4">Rol y acceso</th>
            <th class="py-3 px-4">Seguridad 2FA</th>
            <th class="py-3 px-4 text-center">Estado</th>
            <th class="py-3 px-4 text-right">Acciones</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
          <tr v-if="filteredUsers.length === 0">
            <td colspan="5" class="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No hay cuentas que coincidan con los filtros seleccionados
            </td>
          </tr>

          <tr
            v-for="user in filteredUsers"
            :key="user.id"
            class="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
          >
            <td class="py-3.5 px-4">
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <p class="font-medium text-slate-900 dark:text-slate-100 leading-snug">
                    {{ user.full_name || user.email.split('@')[0] }}
                  </p>
                  <span
                    v-if="user.must_change_password"
                    class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/60"
                  >
                    Clave temporal
                  </span>
                </div>
                <p class="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                  {{ user.email }}
                </p>
              </div>
            </td>

            <td class="py-3.5 px-4">
              <div class="flex flex-col gap-1 items-start">
                <span
                  :class="getRoleBadge(user.role)"
                  class="px-2 py-0.5 rounded-md text-xs font-medium"
                >
                  {{ formatRole(user.user_type || user.role) }}
                </span>
                <span class="text-xs text-slate-500 dark:text-slate-400">
                  {{ formatProvider(user.auth_provider) }}
                </span>
              </div>
            </td>

            <td class="py-3.5 px-4">
              <div class="flex flex-col gap-1 items-start">
                <span
                  v-if="user.two_factor_enabled && user.two_factor_method === 'telegram'"
                  class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60"
                >
                  <ui-icon name="telegram" size="xs" />
                  <span>Telegram {{ user.telegram_username || 'vinculado' }}</span>
                </span>
                <span
                  v-else-if="user.two_factor_enabled"
                  class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-900/60"
                >
                  <ui-icon name="smartphone" size="xs" />
                  <span>App TOTP activa</span>
                </span>
                <span
                  v-else-if="user.two_factor_required || isRole2FARequired(user.role)"
                  class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/60"
                >
                  <ui-icon name="shield" size="xs" />
                  <span>Obligatorio pendiente</span>
                </span>
                <span v-else class="text-xs text-slate-500 dark:text-slate-400">
                  Opcional sin activar
                </span>
              </div>
            </td>

            <td class="py-3.5 px-4 text-center">
              <span
                class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                :class="user.is_active && user.status === 'active'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'"
              >
                {{ user.is_active && user.status === 'active' ? 'Activo' : 'Inactivo' }}
              </span>
            </td>

            <td class="py-3.5 px-4 text-right">
              <div class="inline-flex items-center justify-end gap-1">
                <button
                  type="button"
                  @click="openResetPasswordModal(user)"
                  class="p-2 rounded-lg text-slate-500 hover:text-blue-900 dark:hover:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Asignar o restablecer clave temporal"
                  :aria-label="`Asignar clave temporal a ${user.email}`"
                >
                  <ui-icon name="key" size="sm" />
                </button>

                <button
                  v-if="user.two_factor_enabled || user.telegram_linked"
                  type="button"
                  @click="openReset2FAModal(user)"
                  class="p-2 rounded-lg text-slate-500 hover:text-amber-700 dark:hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Reiniciar 2FA / Desvincular Telegram"
                  :aria-label="`Reiniciar 2FA de ${user.email}`"
                >
                  <ui-icon name="rotateCcw" size="sm" />
                </button>

                <button
                  type="button"
                  @click="revokeUserSessions(user)"
                  class="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Cerrar sesiones activas en otros dispositivos"
                  :aria-label="`Cerrar sesiones activas de ${user.email}`"
                >
                  <ui-icon name="logOut" size="sm" />
                </button>

                <button
                  type="button"
                  @click="openEditModal(user)"
                  class="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Editar usuario y permisos"
                  :aria-label="`Editar usuario ${user.email}`"
                >
                  <ui-icon name="edit" size="sm" />
                </button>

                <button
                  type="button"
                  @click="toggleUserStatus(user)"
                  class="p-2 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  :title="user.status === 'active' ? 'Desactivar cuenta' : 'Reactivar cuenta'"
                  :aria-label="user.status === 'active' ? `Desactivar ${user.email}` : `Reactivar ${user.email}`"
                >
                  <ui-icon :name="user.status === 'active' ? 'lock' : 'unlock'" size="sm" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Modal 1: Create / Edit User -->
    <Teleport to="body">
      <div
        v-if="isUserModalOpen"
        role="dialog"
        aria-modal="true"
        :aria-label="isEditing ? 'Editar usuario' : 'Nuevo usuario'"
        class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70"
      >
        <div class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
          <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 class="text-base font-semibold text-slate-900 dark:text-slate-50">
                {{ isEditing ? 'Editar cuenta de usuario' : 'Registrar nuevo usuario' }}
              </h2>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Acceso administrado por la Dirección del plantel
              </p>
            </div>
            <button
              type="button"
              @click="isUserModalOpen = false"
              aria-label="Cerrar ventana"
              class="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ui-icon name="close" size="sm" />
            </button>
          </div>

          <form @submit.prevent="saveUser" class="flex-1 flex flex-col min-h-0">
            <div class="flex-1 overflow-y-auto p-6 space-y-4">
              <div class="space-y-1.5">
                <label for="user-fullname" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Nombre completo
                </label>
                <input
                  id="user-fullname"
                  v-model.trim="userForm.full_name"
                  type="text"
                  required
                  placeholder="Ej. Carmen Rivas"
                  class="input-field min-h-[42px]"
                />
              </div>

              <div class="space-y-1.5">
                <label for="user-email" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Correo electrónico de ingreso
                </label>
                <input
                  id="user-email"
                  v-model.trim="userForm.email"
                  type="email"
                  required
                  placeholder="nombre@santaluisa.edu.ve"
                  class="input-field min-h-[42px]"
                />
              </div>

              <div v-if="!isEditing" class="space-y-1.5">
                <div class="flex items-center justify-between">
                  <label for="user-password" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
                    Contraseña inicial temporal
                  </label>
                  <button
                    type="button"
                    @click="userForm.password = generateStrongPassword()"
                    class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Generar segura
                  </button>
                </div>
                <input
                  id="user-password"
                  v-model="userForm.password"
                  type="text"
                  required
                  minlength="8"
                  class="input-field min-h-[42px] font-mono text-sm"
                />
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div class="space-y-1.5">
                  <label for="user-role" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
                    Rol institucional
                  </label>
                  <select id="user-role" v-model="userForm.user_type" class="input-field min-h-[42px]">
                    <option value="admin">Administrador (Superusuario)</option>
                    <option value="control_estudio">Control de Estudios</option>
                    <option value="coordinator">Coordinador Académico</option>
                    <option value="teacher">Docente</option>
                    <option value="staff">Personal Administrativo</option>
                    <option value="parent">Representante</option>
                    <option value="student">Estudiante</option>
                  </select>
                </div>

                <div class="space-y-1.5">
                  <label for="user-status" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
                    Estado de cuenta
                  </label>
                  <select id="user-status" v-model="userForm.status" class="input-field min-h-[42px]">
                    <option value="active">Activo</option>
                    <option value="inactive">Inactivo</option>
                  </select>
                </div>
              </div>

              <div class="space-y-1.5">
                <label for="user-provider" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Método de autenticación autorizado
                </label>
                <select id="user-provider" v-model="userForm.auth_provider" class="input-field min-h-[42px]">
                  <option value="local">Solo correo y contraseña (Fase 1)</option>
                  <option value="both">Correo + Google OAuth (preparado Fase 2)</option>
                  <option value="google">Solo Google OAuth (Fase 2)</option>
                </select>
              </div>

              <div class="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label class="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    v-model="userForm.two_factor_required"
                    type="checkbox"
                    class="w-4 h-4 rounded border-slate-300 text-blue-900 focus:ring-blue-900 cursor-pointer"
                  />
                  <span>Exigir verificación en dos pasos (2FA con Telegram)</span>
                </label>

                <label v-if="!isEditing" class="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    v-model="userForm.must_change_password"
                    type="checkbox"
                    class="w-4 h-4 rounded border-slate-300 text-blue-900 focus:ring-blue-900 cursor-pointer"
                  />
                  <span>Obligar a cambiar la contraseña en el primer inicio</span>
                </label>
              </div>
            </div>

            <div class="px-6 py-4 bg-slate-50 dark:bg-slate-900/70 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
              <button type="button" @click="isUserModalOpen = false" class="btn-secondary min-h-[40px] text-sm">
                Cancelar
              </button>
              <button type="submit" :disabled="savingUser" class="btn-primary min-h-[40px] text-sm">
                <ui-icon v-if="savingUser" name="loader" size="sm" class="animate-spin" />
                <span>{{ isEditing ? 'Guardar cambios' : 'Crear usuario' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- Modal 2: Admin Reset / Assign Temporary Password -->
    <Teleport to="body">
      <div
        v-if="isResetPwdModalOpen"
        role="dialog"
        aria-modal="true"
        aria-label="Asignar contraseña temporal"
        class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70"
      >
        <div class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md overflow-hidden">
          <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 class="text-base font-semibold text-slate-900 dark:text-slate-50">
                Asignar contraseña temporal
              </h2>
              <p class="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                {{ targetUser?.email }}
              </p>
            </div>
            <button
              type="button"
              @click="closeResetPasswordModal"
              aria-label="Cerrar ventana"
              class="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <ui-icon name="close" size="sm" />
            </button>
          </div>

          <!-- Success Result with Copyable Credentials -->
          <div v-if="resetResult" class="p-6 space-y-4">
            <div class="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-xs">
              Contraseña asignada y sesiones previas cerradas correctamente. Comparte estas credenciales con el usuario:
            </div>

            <div class="p-4 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
              <div class="flex justify-between gap-2">
                <span class="text-slate-500">Correo:</span>
                <span class="font-mono font-semibold text-slate-900 dark:text-slate-100">{{ resetResult.email }}</span>
              </div>
              <div class="flex justify-between gap-2">
                <span class="text-slate-500">Clave temporal:</span>
                <span class="font-mono font-semibold text-blue-900 dark:text-blue-300">{{ resetResult.temporary_password }}</span>
              </div>
            </div>

            <div class="flex items-center justify-end gap-2.5 pt-2">
              <button type="button" @click="copyResetCredentials" class="btn-secondary min-h-[40px] text-xs">
                <ui-icon name="copy" size="xs" />
                <span>{{ copiedCreds ? 'Copiadas' : 'Copiar credenciales' }}</span>
              </button>
              <button type="button" @click="closeResetPasswordModal" class="btn-primary min-h-[40px] text-xs">
                Listo
              </button>
            </div>
          </div>

          <!-- Form -->
          <form v-else @submit.prevent="submitResetPassword" class="p-6 space-y-4">
            <div class="space-y-1.5">
              <div class="flex items-center justify-between">
                <label for="reset-temp-password" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Nueva clave temporal
                </label>
                <button
                  type="button"
                  @click="resetPwdForm.password = generateStrongPassword()"
                  class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Regenerar
                </button>
              </div>
              <input
                id="reset-temp-password"
                v-model.trim="resetPwdForm.password"
                type="text"
                required
                minlength="8"
                class="input-field min-h-[42px] font-mono text-sm"
              />
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Mínimo 8 caracteres, incluyendo mayúscula, minúscula y número
              </p>
            </div>

            <label class="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                v-model="resetPwdForm.must_change_password"
                type="checkbox"
                class="w-4 h-4 rounded border-slate-300 text-blue-900 focus:ring-blue-900 cursor-pointer"
              />
              <span>Exigir cambio de clave al iniciar sesión</span>
            </label>

            <div class="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" @click="closeResetPasswordModal" class="btn-secondary min-h-[40px] text-sm">
                Cancelar
              </button>
              <button type="submit" :disabled="resettingPwd" class="btn-primary min-h-[40px] text-sm">
                <ui-icon v-if="resettingPwd" name="loader" size="sm" class="animate-spin" />
                <span>Guardar clave temporal</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- Modal 3: Admin Reset 2FA Rescue -->
    <Teleport to="body">
      <div
        v-if="isReset2FAModalOpen"
        role="dialog"
        aria-modal="true"
        aria-label="Reiniciar autenticación en dos pasos"
        class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70"
      >
        <div class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-6 space-y-4">
          <div class="space-y-1.5">
            <h2 class="text-base font-semibold text-slate-900 dark:text-slate-50">
              Reiniciar 2FA y desvincular Telegram
            </h2>
            <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Esta acción eliminará la vinculación de Telegram y los códigos TOTP de
              <strong class="font-mono text-slate-900 dark:text-white">{{ targetUser?.email }}</strong>
              y quedará registrada en la bitácora de auditoría.
            </p>
          </div>

          <div class="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button type="button" @click="isReset2FAModalOpen = false" class="btn-secondary min-h-[40px] text-sm">
              Cancelar
            </button>
            <button
              type="button"
              :disabled="resetting2FA"
              @click="confirmReset2FA"
              class="px-4 py-2 min-h-[40px] rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <ui-icon v-if="resetting2FA" name="loader" size="sm" class="animate-spin" />
              <span>Sí, reiniciar 2FA</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal 4: 1-Click Family Portal Access Activation (Parents & Students) -->
    <Teleport to="body">
      <div
        v-if="familyModal.open"
        role="dialog"
        aria-modal="true"
        aria-label="Activar acceso al portal familiar"
        class="fixed inset-0 z-[105] flex items-center justify-center p-4 bg-slate-950/70"
        @click.self="familyModal.open = false"
      >
        <div class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
          <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 class="text-base font-semibold text-slate-900 dark:text-slate-50">
                Activar Acceso al Portal (Representante / Estudiante)
              </h2>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Habilita credenciales desde la nómina real con cambio de clave obligatorio
              </p>
            </div>
            <button type="button" @click="familyModal.open = false" class="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
              <ui-icon name="close" size="sm" />
            </button>
          </div>

          <div v-if="familyModal.result" class="p-6 space-y-4">
            <div class="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-xs">
              Acceso activado y vinculado correctamente a <strong>{{ familyModal.result.linked_name }}</strong>.
            </div>
            <div class="p-4 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
              <div class="flex justify-between gap-2">
                <span class="text-slate-500">Correo de acceso:</span>
                <span class="font-mono font-semibold text-slate-900 dark:text-slate-100">{{ familyModal.result.user?.email }}</span>
              </div>
              <div class="flex justify-between gap-2">
                <span class="text-slate-500">Clave temporal:</span>
                <span class="font-mono font-semibold text-brand-primary">{{ familyModal.result.temporary_password }}</span>
              </div>
              <div class="flex justify-between gap-2">
                <span class="text-slate-500">Rol asignado:</span>
                <span class="font-semibold text-slate-900 dark:text-slate-100">{{ formatRole(familyModal.result.user?.role) }}</span>
              </div>
            </div>
            <div class="flex justify-end gap-2">
              <button type="button" @click="copyFamilyCreds" class="btn-secondary text-xs">
                <ui-icon name="copy" size="xs" />
                <span>Copiar credenciales</span>
              </button>
              <button type="button" @click="familyModal.open = false" class="btn-primary text-xs">
                Listo
              </button>
            </div>
          </div>

          <form v-else @submit.prevent="submitFamilyActivation" class="p-6 space-y-4 overflow-y-auto text-xs">
            <div class="grid grid-cols-2 gap-2">
              <button
                type="button"
                @click="switchFamilyTargetType('parent')"
                class="py-2 px-3 rounded-lg border font-semibold cursor-pointer transition-all"
                :class="familyModal.target_type === 'parent'
                  ? 'bg-brand-primary text-white border-brand-primary'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'"
              >
                Representante ({{ familyParents.length }})
              </button>
              <button
                type="button"
                @click="switchFamilyTargetType('student')"
                class="py-2 px-3 rounded-lg border font-semibold cursor-pointer transition-all"
                :class="familyModal.target_type === 'student'
                  ? 'bg-brand-primary text-white border-brand-primary'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'"
              >
                Estudiante ({{ familyStudents.length }})
              </button>
            </div>

            <div>
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Buscar en nómina</label>
              <input
                v-model.trim="familyModal.search"
                type="search"
                placeholder="Filtrar por nombre, apellido o cédula..."
                class="input-field text-xs min-h-[38px]"
              />
            </div>

            <div>
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Seleccionar {{ familyModal.target_type === 'parent' ? 'Representante' : 'Estudiante' }} *
              </label>
              <select
                v-model="familyModal.target_id"
                @change="onFamilyRecordSelect"
                required
                data-testid="family-target-select"
                class="input-field text-xs min-h-[38px]"
              >
                <option value="" disabled>Seleccione una persona...</option>
                <option v-for="item in filteredFamilyOptions" :key="item.id" :value="item.id">
                  {{ item.last_name }} {{ item.first_name }} ({{ item.national_id || item.student_id || `#${item.id}` }}){{ item.user_id ? ' · Ya tiene cuenta' : '' }}
                </option>
              </select>
            </div>

            <div>
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Correo electrónico de acceso *</label>
              <input
                v-model.trim="familyModal.email"
                type="email"
                required
                data-testid="family-email-input"
                placeholder="correo@ejemplo.com"
                class="input-field text-xs min-h-[38px]"
              />
            </div>

            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="font-semibold text-slate-700 dark:text-slate-300">Contraseña temporal *</label>
                <button type="button" @click="familyModal.temporary_password = generateStrongPassword()" class="text-brand-primary hover:underline font-medium cursor-pointer">
                  Generar segura
                </button>
              </div>
              <input
                v-model.trim="familyModal.temporary_password"
                type="text"
                required
                minlength="8"
                data-testid="family-password-input"
                class="input-field text-xs font-mono min-h-[38px]"
              />
            </div>

            <div class="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" @click="familyModal.open = false" class="btn-secondary text-xs">Cancelar</button>
              <button type="submit" :disabled="familyModal.saving" data-testid="family-activate-submit-btn" class="btn-primary text-xs">
                <ui-icon v-if="familyModal.saving" name="loader" size="xs" class="animate-spin" />
                <span>{{ familyModal.saving ? 'Activando...' : 'Activar Acceso' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'
import { useAuthStore } from '~/stores/auth'

import { useLanguage } from '~/composables/useLanguage'

const { t } = useLanguage()
const api = useApi()
const toast = useToast()
const authStore = useAuthStore()

const users = ref<any[]>([])
const rolePolicies = ref<any[]>([])
const integrations = ref({ telegram_configured: false, telegram_bot_username: '', google_oauth_configured: false })
const loading = ref(true)
const showPolicies = ref(false)
const updatingPolicyRole = ref<string | null>(null)

const searchQuery = ref('')
const selectedRole = ref('')
const selectedStatus = ref('')

// Create/Edit Modal
const isUserModalOpen = ref(false)
const isEditing = ref(false)
const savingUser = ref(false)
const currentUserId = ref<number | null>(null)
const userForm = ref({
  full_name: '',
  email: '',
  password: '',
  user_type: 'teacher',
  status: 'active',
  auth_provider: 'local',
  two_factor_required: true,
  must_change_password: true
})

// Reset Password Modal
const isResetPwdModalOpen = ref(false)
const resettingPwd = ref(false)
const targetUser = ref<any>(null)
const resetPwdForm = ref({ password: '', must_change_password: true })
const resetResult = ref<any>(null)
const copiedCreds = ref(false)

// Reset 2FA Modal
const isReset2FAModalOpen = ref(false)
const resetting2FA = ref(false)

// 1-Click Family Portal Activation Modal
const familyParents = ref<any[]>([])
const familyStudents = ref<any[]>([])
const familyModal = ref({
  open: false,
  target_type: 'parent' as 'parent' | 'student',
  target_id: '' as any,
  search: '',
  email: '',
  temporary_password: 'SantaLuisa2026*',
  saving: false,
  result: null as any
})

const filteredFamilyOptions = computed(() => {
  const list = familyModal.value.target_type === 'parent' ? familyParents.value : familyStudents.value
  const q = familyModal.value.search.toLowerCase()
  const filtered = !q
    ? list
    : list.filter(it =>
        `${it.last_name || ''} ${it.first_name || ''} ${it.national_id || ''} ${it.student_id || ''}`
          .toLowerCase()
          .includes(q)
      )
  return filtered.slice(0, 120)
})

const openFamilyModal = async () => {
  familyModal.value.result = null
  familyModal.value.search = ''
  familyModal.value.target_id = ''
  familyModal.value.email = ''
  familyModal.value.temporary_password = 'SantaLuisa2026*'
  familyModal.value.open = true
  if (familyParents.value.length === 0 || familyStudents.value.length === 0) {
    try {
      const [pRes, sRes]: any = await Promise.all([
        api.get('parents?$limit=500').catch(() => ({ data: [] })),
        api.get('students?$limit=500').catch(() => ({ data: [] }))
      ])
      familyParents.value = pRes?.data || pRes || []
      familyStudents.value = sRes?.data || sRes || []
    } catch (_) {}
  }
}

const switchFamilyTargetType = (type: 'parent' | 'student') => {
  familyModal.value.target_type = type
  familyModal.value.target_id = ''
  familyModal.value.email = ''
}

const onFamilyRecordSelect = () => {
  const list = familyModal.value.target_type === 'parent' ? familyParents.value : familyStudents.value
  const found = list.find(it => Number(it.id) === Number(familyModal.value.target_id))
  if (found) {
    familyModal.value.email = found.email_primary || found.email_personal || found.email || ''
  }
}

const submitFamilyActivation = async () => {
  familyModal.value.saving = true
  try {
    const res: any = await api.post('users/family/activate', {
      target_type: familyModal.value.target_type,
      target_id: Number(familyModal.value.target_id),
      email: familyModal.value.email,
      temporary_password: familyModal.value.temporary_password
    })
    familyModal.value.result = res
    toast.success(`Acceso activado para ${res.linked_name}`)
    await fetchData()
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'Error activando acceso familiar')
  } finally {
    familyModal.value.saving = false
  }
}

const copyFamilyCreds = async () => {
  const r = familyModal.value.result
  if (!r) return
  const txt = `Acceso U.E. Colegio "Santa Luisa"\nUsuario: ${r.linked_name}\nCorreo: ${r.user?.email}\nClave temporal: ${r.temporary_password}`
  try {
    await navigator.clipboard.writeText(txt)
    toast.success('Credenciales copiadas al portapapeles')
  } catch (_) {}
}

const generateStrongPassword = () => {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const lower = 'abcdefghijkmnopqrstuvwxyz'
  const digits = '23456789'
  const symbols = '!@#$%'
  const pick = (s: string) => s[Math.floor(Math.random() * s.length)]
  const raw = [pick(upper), pick(upper), pick(lower), pick(lower), pick(lower), pick(digits), pick(digits), pick(symbols), pick(upper), pick(lower), pick(digits), pick(lower)]
  return raw.sort(() => Math.random() - 0.5).join('')
}

const fetchData = async () => {
  loading.value = true
  try {
    const [usersRes, policiesRes]: any = await Promise.all([
      api.get('users?$limit=200'),
      api.get('security-policies').catch(() => null)
    ])
    users.value = usersRes?.data || usersRes || []
    if (policiesRes) {
      rolePolicies.value = policiesRes.policies || []
      integrations.value = policiesRes.integrations || integrations.value
    }
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'Error al cargar usuarios')
  } finally {
    loading.value = false
  }
}

const stats = computed(() => {
  const active = users.value.filter(u => u.is_active && u.status === 'active').length
  const with2FA = users.value.filter(u => u.two_factor_enabled).length
  const pendingPasswordChange = users.value.filter(u => u.must_change_password).length
  return { active, with2FA, pendingPasswordChange }
})

const isRole2FARequired = (role: string) => {
  const p = rolePolicies.value.find(item => item.role === role)
  return Boolean(p && p.two_factor_required)
}

const filteredUsers = computed(() => {
  const term = searchQuery.value.toLowerCase()
  return users.value.filter(u => {
    const matchesSearch = !term ||
      String(u.full_name || '').toLowerCase().includes(term) ||
      String(u.email || '').toLowerCase().includes(term)
    const matchesRole = !selectedRole.value || u.role === selectedRole.value
    const matchesStatus = !selectedStatus.value || (selectedStatus.value === 'active' ? (u.is_active && u.status === 'active') : (!u.is_active || u.status !== 'active'))
    return matchesSearch && matchesRole && matchesStatus
  })
})

const formatRole = (role: string) => {
  switch (role) {
    case 'admin': return 'Administrador (Superusuario)'
    case 'control_estudio': return 'Control de Estudios'
    case 'academic_control': return 'Control de Estudios'
    case 'coordinator': return 'Coordinador Académico'
    case 'teacher': return 'Docente'
    case 'student': return 'Estudiante'
    case 'parent': return 'Representante'
    case 'staff': return 'Personal Administrativo'
    case 'administrative': return 'Administrativo'
    default: return role || 'Usuario'
  }
}

const formatProvider = (provider: string) => {
  if (provider === 'google') return 'Solo Google (Fase 2)'
  if (provider === 'both') return 'Correo + Google'
  return 'Correo y contraseña'
}

const getRoleBadge = (role: string) => {
  switch (role) {
    case 'admin': return 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
    case 'teacher': return 'bg-blue-50 text-blue-900 dark:bg-blue-950/50 dark:text-blue-300'
    case 'parent': return 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
    case 'student': return 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
    default: return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
  }
}

const toggleRolePolicy = async (policy: any) => {
  updatingPolicyRole.value = policy.role
  try {
    const updated: any = await api.patch(`security-policies/${policy.role}`, {
      two_factor_required: !policy.two_factor_required
    })
    policy.two_factor_required = updated.two_factor_required
    toast.success(`Política 2FA actualizada para ${formatRole(policy.role)}`)
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'Error actualizando política')
  } finally {
    updatingPolicyRole.value = null
  }
}

const openCreateModal = () => {
  isEditing.value = false
  currentUserId.value = null
  userForm.value = {
    full_name: '',
    email: '',
    password: generateStrongPassword(),
    user_type: 'teacher',
    status: 'active',
    auth_provider: 'local',
    two_factor_required: true,
    must_change_password: true
  }
  isUserModalOpen.value = true
}

const openEditModal = (user: any) => {
  isEditing.value = true
  currentUserId.value = user.id
  userForm.value = {
    full_name: user.full_name || '',
    email: user.email || '',
    password: '',
    user_type: user.user_type || user.role || 'teacher',
    status: user.status || 'active',
    auth_provider: user.auth_provider || 'local',
    two_factor_required: Boolean(user.two_factor_required),
    must_change_password: Boolean(user.must_change_password)
  }
  isUserModalOpen.value = true
}

const saveUser = async () => {
  savingUser.value = true
  try {
    if (isEditing.value && currentUserId.value) {
      await api.patch(`users/${currentUserId.value}`, {
        full_name: userForm.value.full_name,
        email: userForm.value.email,
        user_type: userForm.value.user_type,
        role: userForm.value.user_type,
        status: userForm.value.status,
        auth_provider: userForm.value.auth_provider,
        two_factor_required: userForm.value.two_factor_required
      })
      toast.success('Cuenta actualizada correctamente')
    } else {
      await api.post('users', {
        ...userForm.value,
        role: userForm.value.user_type
      })
      toast.success('Usuario creado y autorizado para ingresar por correo')
    }
    isUserModalOpen.value = false
    await fetchData()
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'Error al guardar usuario')
  } finally {
    savingUser.value = false
  }
}

const openResetPasswordModal = (user: any) => {
  targetUser.value = user
  resetResult.value = null
  copiedCreds.value = false
  resetPwdForm.value = {
    password: generateStrongPassword(),
    must_change_password: true
  }
  isResetPwdModalOpen.value = true
}

const closeResetPasswordModal = () => {
  isResetPwdModalOpen.value = false
  resetResult.value = null
  targetUser.value = null
}

const submitResetPassword = async () => {
  if (!targetUser.value) return
  resettingPwd.value = true
  try {
    const res: any = await api.post(`users/${targetUser.value.id}/reset-password`, resetPwdForm.value)
    resetResult.value = res
    toast.success('Contraseña temporal asignada')
    await fetchData()
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'Error al asignar contraseña temporal')
  } finally {
    resettingPwd.value = false
  }
}

const copyResetCredentials = async () => {
  if (!resetResult.value) return
  const text = `Acceso U.E. Colegio "Santa Luisa"\nCorreo: ${resetResult.value.email}\nClave temporal: ${resetResult.value.temporary_password}`
  try {
    await navigator.clipboard.writeText(text)
    copiedCreds.value = true
    setTimeout(() => { copiedCreds.value = false }, 2500)
  } catch (_) {}
}

const revokeUserSessions = async (user: any) => {
  try {
    const res: any = await api.post(`users/${user.id}/revoke-sessions`, {})
    toast.success(res?.message || `Sesiones cerradas para ${user.email}`)
  } catch (err: any) {
    toast.error(err?.userMessage || err?.data?.message || 'No se pudieron cerrar las sesiones activas')
  }
}

const openReset2FAModal = (user: any) => {
  targetUser.value = user
  isReset2FAModalOpen.value = true
}

const confirmReset2FA = async () => {
  if (!targetUser.value) return
  resetting2FA.value = true
  try {
    await api.post(`users/${targetUser.value.id}/reset-2fa`, {})
    toast.success(`2FA y Telegram reiniciados para ${targetUser.value.email}`)
    isReset2FAModalOpen.value = false
    await fetchData()
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'Error reiniciando 2FA')
  } finally {
    resetting2FA.value = false
  }
}

const toggleUserStatus = async (user: any) => {
  if (authStore.user && Number(authStore.user.id) === Number(user.id)) {
    toast.error('No puedes desactivar tu propia cuenta en sesión activa')
    return
  }
  const nextStatus = user.status === 'active' ? 'inactive' : 'active'
  try {
    await api.patch(`users/${user.id}`, { status: nextStatus })
    toast.success(nextStatus === 'active' ? `Cuenta ${user.email} reactivada` : `Cuenta ${user.email} desactivada`)
    await fetchData()
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'Error actualizando estado')
  }
}

onMounted(fetchData)
</script>
