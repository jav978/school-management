<template>
  <header class="bg-[var(--bg-surface)]/92 backdrop-blur-sm sticky top-0 z-30 border-b border-[var(--border-color)]">
    <div class="max-w-[1600px] mx-auto w-full h-16 flex items-center justify-between px-4 sm:px-6 lg:px-8 gap-3">
      <!-- Left: Mobile menu toggle & logo -->
      <div class="flex items-center gap-2.5 lg:hidden">
        <button
          type="button"
          aria-label="Abrir menú"
          @click="$emit('toggle-sidebar')"
          class="w-9 h-9 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"
        >
          <ui-icon name="menu" size="md" />
        </button>
        <div class="w-8 h-8 rounded-lg bg-slate-50 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700 flex items-center justify-center flex-shrink-0">
          <img :src="resolvePhotoUrl(institution.logo_url) || '/logocolegio.png'" :alt="institution.name || 'U.E. Santa Luisa'" class="w-full h-full object-contain" />
        </div>
      </div>

      <!-- Center-Left: Omnisearch (Desktop / Tablet — Full Keyboard & A11y) -->
      <div class="hidden sm:block flex-1 max-w-lg mr-auto relative" ref="searchContainerRef">
        <label for="header-omnisearch" class="sr-only">Buscar en el sistema</label>
        <div class="relative w-full">
          <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <ui-icon :name="searchLoading ? 'loader' : 'search'" size="sm" :class="searchLoading ? 'animate-spin' : ''" />
          </div>
          <input
            id="header-omnisearch"
            ref="desktopSearchInputRef"
            v-model="searchQuery"
            @focus="onDesktopSearchFocus"
            @keydown="handleSearchKeydown"
            type="search"
            name="global_omnisearch"
            autocomplete="new-password"
            data-lpignore="true"
            data-form-type="other"
            spellcheck="false"
            role="combobox"
            aria-autocomplete="list"
            :aria-expanded="isDesktopSearchFocused"
            aria-controls="header-omnisearch-listbox"
            :aria-activedescendant="activeResultId"
            data-testid="header-omnisearch-input"
            :placeholder="t('searchPlaceholder', 'Buscar por cédula, nombre, apellido, grado o materia...')"
            class="w-full pl-9 pr-20 py-2 text-sm bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--primary-soft)] focus:border-[var(--primary)] text-[var(--text-main)] placeholder-[var(--text-muted)] transition-colors"
          />
          <div class="absolute inset-y-0 right-0 pr-2 flex items-center gap-1">
            <button
              v-if="searchQuery.length > 0"
              type="button"
              aria-label="Limpiar búsqueda"
              @mousedown.prevent="clearSearch"
              class="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <ui-icon name="x" size="xs" />
            </button>
            <button
              type="button"
              tabindex="-1"
              @mousedown.prevent="focusOmnisearch"
              title="Atajo rápido: Ctrl + K"
              class="hidden md:inline-flex items-center font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:border-[var(--primary)] cursor-pointer"
            >
              Ctrl K
            </button>
          </div>
        </div>

        <!-- Omnisearch Results Popover (Keyboard-Navigable Listbox) -->
        <div
          v-if="isDesktopSearchFocused"
          id="header-omnisearch-listbox"
          role="listbox"
          data-testid="header-omnisearch-results"
          class="absolute top-full left-0 mt-1.5 w-full min-w-[360px] max-w-xl bg-white dark:bg-[#111827] rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-2 z-50 overflow-hidden"
        >
          <div class="px-3.5 pb-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span class="font-medium">{{ searchQuery.trim() ? 'Resultados globales' : 'Accesos rápidos' }}</span>
            <span class="tabular-nums font-medium">{{ searchResults.total }} resultado{{ searchResults.total !== 1 ? 's' : '' }}</span>
          </div>

          <div ref="searchListboxRef" class="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 p-1.5">
            <!-- Estudiantes -->
            <div v-if="searchResults.students.length > 0" class="py-1">
              <p class="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Estudiantes ({{ searchResults.students.length }})
              </p>
              <button
                v-for="item in searchResults.students"
                :key="item.id"
                :id="`omnisearch-opt-${item.id}`"
                role="option"
                :aria-selected="isFlatActive(item.id)"
                data-testid="omnisearch-student-item"
                type="button"
                @mouseenter="setActiveById(item.id)"
                @mousedown.prevent="handleSelectSearchResult(item)"
                class="w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer"
                :class="isFlatActive(item.id)
                  ? 'bg-[var(--primary-soft)] text-slate-900 dark:text-white ring-1 ring-[var(--primary)]/40'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'"
              >
                <div class="flex items-center gap-2.5 min-w-0">
                  <ui-icon name="students" size="sm" class="text-slate-400 flex-shrink-0" />
                  <div class="min-w-0">
                    <p class="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{{ item.title }}</p>
                    <p class="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">{{ item.subtitle }}</p>
                  </div>
                </div>
                <span class="text-xs font-semibold text-[var(--primary)] flex-shrink-0">Ver</span>
              </button>
            </div>

            <!-- Docentes -->
            <div v-if="searchResults.teachers.length > 0" class="py-1">
              <p class="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Docentes ({{ searchResults.teachers.length }})
              </p>
              <button
                v-for="item in searchResults.teachers"
                :key="item.id"
                :id="`omnisearch-opt-${item.id}`"
                role="option"
                :aria-selected="isFlatActive(item.id)"
                data-testid="omnisearch-teacher-item"
                type="button"
                @mouseenter="setActiveById(item.id)"
                @mousedown.prevent="handleSelectSearchResult(item)"
                class="w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer"
                :class="isFlatActive(item.id)
                  ? 'bg-[var(--primary-soft)] text-slate-900 dark:text-white ring-1 ring-[var(--primary)]/40'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'"
              >
                <div class="flex items-center gap-2.5 min-w-0">
                  <ui-icon name="teachers" size="sm" class="text-slate-400 flex-shrink-0" />
                  <div class="min-w-0">
                    <p class="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{{ item.title }}</p>
                    <p class="text-xs text-slate-500 dark:text-slate-400 truncate">{{ item.subtitle }}</p>
                  </div>
                </div>
                <span class="text-xs font-semibold text-[var(--primary)] flex-shrink-0">Ver</span>
              </button>
            </div>

            <!-- Materias -->
            <div v-if="searchResults.subjects.length > 0" class="py-1">
              <p class="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Materias ({{ searchResults.subjects.length }})
              </p>
              <button
                v-for="item in searchResults.subjects"
                :key="item.id"
                :id="`omnisearch-opt-${item.id}`"
                role="option"
                :aria-selected="isFlatActive(item.id)"
                type="button"
                @mouseenter="setActiveById(item.id)"
                @mousedown.prevent="handleSelectSearchResult(item)"
                class="w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer"
                :class="isFlatActive(item.id)
                  ? 'bg-[var(--primary-soft)] text-slate-900 dark:text-white ring-1 ring-[var(--primary)]/40'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'"
              >
                <div class="flex items-center gap-2.5 min-w-0">
                  <ui-icon name="subjects" size="sm" class="text-slate-400 flex-shrink-0" />
                  <div class="min-w-0">
                    <p class="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{{ item.title }}</p>
                    <p class="text-xs text-slate-500 dark:text-slate-400 truncate">{{ item.subtitle }}</p>
                  </div>
                </div>
                <ui-icon name="arrowRight" size="sm" class="text-slate-400 flex-shrink-0" />
              </button>
            </div>

            <!-- Módulos -->
            <div v-if="searchResults.modules.length > 0" class="py-1">
              <p class="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Módulos</p>
              <button
                v-for="item in searchResults.modules"
                :key="item.id"
                :id="`omnisearch-opt-${item.id}`"
                role="option"
                :aria-selected="isFlatActive(item.id)"
                type="button"
                @mouseenter="setActiveById(item.id)"
                @mousedown.prevent="handleSelectSearchResult(item)"
                class="w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer"
                :class="isFlatActive(item.id)
                  ? 'bg-[var(--primary-soft)] text-slate-900 dark:text-white ring-1 ring-[var(--primary)]/40'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'"
              >
                <div class="flex items-center gap-2.5 min-w-0">
                  <ui-icon :name="item.icon || 'dashboard'" size="sm" class="text-slate-400 flex-shrink-0" />
                  <div class="min-w-0">
                    <p class="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{{ item.title }}</p>
                    <p class="text-xs text-slate-500 dark:text-slate-400 truncate">{{ item.subtitle }}</p>
                  </div>
                </div>
                <ui-icon name="arrowRight" size="sm" class="text-slate-400 flex-shrink-0" />
              </button>
            </div>

            <div v-if="searchResults.total === 0" class="p-5 text-center text-xs text-slate-500 dark:text-slate-400">
              <p class="font-semibold text-slate-700 dark:text-slate-200">Sin coincidencias para "{{ searchQuery }}"</p>
              <p class="mt-0.5">Prueba buscando por nombre, apellido, grado (ej. 3er Año), cédula o materia.</p>
            </div>
          </div>

          <!-- Keyboard Shortcuts Legend -->
          <div class="px-3.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
            <div class="flex items-center gap-3">
              <span><kbd class="px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-mono text-[10px]">↑↓</kbd> Navegar</span>
              <span><kbd class="px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-mono text-[10px]">↵</kbd> Abrir</span>
              <span><kbd class="px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-mono text-[10px]">Esc</kbd> Cerrar</span>
            </div>
            <span class="hidden sm:inline font-mono text-[10px]">Sin acentos · Multipalabra</span>
          </div>
        </div>
      </div>

      <!-- Right Controls -->
      <div class="flex items-center gap-2">
        <!-- Mobile Search Toggle -->
        <button
          type="button"
          aria-label="Buscar"
          @click="isSearchMobileOpen = !isSearchMobileOpen"
          class="sm:hidden w-9 h-9 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"
        >
          <ui-icon name="search" size="sm" />
        </button>

        <!-- Language Switcher (ONLY visible when Admin enables multilingual_enabled) -->
        <div v-if="isMultilingualEnabled" class="hidden md:block relative" ref="langDropdownRef">
          <button
            type="button"
            @click="toggleLangDropdown"
            class="h-9 px-2.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer text-xs font-medium"
            title="Cambiar idioma"
          >
            <span aria-hidden="true">{{ currentLang === 'en' ? '🇺🇸' : '🇻🇪' }}</span>
            <span>{{ (currentLang || 'es').toUpperCase() }}</span>
          </button>

          <div
            v-if="isLangOpen"
            class="absolute right-0 mt-1.5 w-36 bg-white dark:bg-[#111827] rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 py-1 z-50 text-xs"
          >
            <button
              type="button"
              @click="changeLang('es')"
              class="w-full text-left px-3 py-2 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              :class="currentLang === 'es' ? 'text-blue-900 dark:text-blue-400 font-semibold' : 'text-slate-600 dark:text-slate-300'"
            >
              <span>🇻🇪 Español</span>
              <ui-icon v-if="currentLang === 'es'" name="check" size="xs" />
            </button>
            <button
              type="button"
              @click="changeLang('en')"
              class="w-full text-left px-3 py-2 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              :class="currentLang === 'en' ? 'text-blue-900 dark:text-blue-400 font-semibold' : 'text-slate-600 dark:text-slate-300'"
            >
              <span>🇺🇸 English</span>
              <ui-icon v-if="currentLang === 'en'" name="check" size="xs" />
            </button>
          </div>
        </div>

        <!-- Quick 1-Click Dark / Light Mode Toggle (Full Theme & Background Studio lives in /profile) -->
        <ui-theme-switcher />

        <!-- System Feedback -->
        <button
          type="button"
          @click="openFeedback('general')"
          class="hidden md:inline-flex h-9 px-3 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 items-center gap-1.5 cursor-pointer text-xs font-medium"
          title="Enviar sugerencia o calificación"
        >
          <ui-icon name="feedback" size="sm" />
          <span>Feedback</span>
        </button>

        <!-- Real-Time Birthdays Cake Popover -->
        <layout-header-birthdays />

        <!-- Real Messages Dropdown -->
        <div class="hidden sm:block relative" ref="messagesDropdownRef">
          <button
            type="button"
            @click="toggleMessagesDropdown"
            class="w-9 h-9 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 relative border border-slate-200 dark:border-slate-700 cursor-pointer flex items-center justify-center"
            title="Mensajes escolares"
            aria-label="Mensajes escolares"
          >
            <ui-icon name="mail" size="sm" />
            <span
              v-if="unreadMessagesCount > 0"
              data-testid="header-mail-badge"
              class="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-[var(--primary)] text-white font-bold text-[10px] leading-none rounded-full flex items-center justify-center tabular-nums ring-2 ring-[var(--bg-surface)] pointer-events-none"
            >
              {{ unreadMessagesCount > 99 ? '99+' : unreadMessagesCount }}
            </span>
          </button>

          <div
            v-if="isMessagesOpen"
            class="fixed left-3 right-3 top-[68px] sm:left-auto sm:top-auto sm:absolute sm:right-0 sm:mt-1.5 sm:w-96 bg-white dark:bg-[#111827] rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 py-2 z-50"
          >
            <div class="flex items-center justify-between px-4 pb-2 border-b border-slate-100 dark:border-slate-800">
              <span class="font-semibold text-slate-900 dark:text-white text-xs">{{ t('recentMessages', 'Mensajes recientes') }}</span>
              <NuxtLink to="/communication" @click="isMessagesOpen = false" class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline">
                {{ t('viewAll', 'Ver todos') }}
              </NuxtLink>
            </div>

            <div class="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              <div v-if="messagesList.length === 0" class="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No tienes mensajes recientes.
              </div>
              <NuxtLink
                v-for="msg in messagesList"
                :key="msg.id"
                to="/communication"
                @click="isMessagesOpen = false"
                class="block px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
              >
                <div class="flex items-center justify-between gap-2">
                  <p class="text-xs font-semibold text-slate-900 dark:text-white truncate">{{ msg.sender_username || msg.sender_email || 'Dirección' }}</p>
                  <span class="text-[11px] text-slate-400 tabular-nums flex-shrink-0">{{ formatShortDate(msg.created_at) }}</span>
                </div>
                <p class="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mt-0.5">{{ msg.body }}</p>
              </NuxtLink>
            </div>
          </div>
        </div>

        <!-- Real Notifications Dropdown -->
        <div class="relative" ref="notificationsDropdownRef">
          <button
            type="button"
            @click="toggleNotificationsDropdown"
            class="w-9 h-9 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 relative border border-slate-200 dark:border-slate-700 cursor-pointer flex items-center justify-center"
            title="Notificaciones"
            aria-label="Notificaciones"
          >
            <ui-icon name="bell" size="sm" />
            <span
              v-if="bellBadgeCount > 0"
              data-testid="header-bell-badge"
              class="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-rose-600 text-white font-bold text-[10px] leading-none rounded-full flex items-center justify-center tabular-nums ring-2 ring-[var(--bg-surface)] pointer-events-none"
            >
              {{ bellBadgeCount > 99 ? '99+' : bellBadgeCount }}
            </span>
          </button>

          <div
            v-if="isNotificationsOpen"
            class="fixed left-3 right-3 top-[68px] sm:left-auto sm:top-auto sm:absolute sm:right-0 sm:mt-1.5 sm:w-96 bg-white dark:bg-[#111827] rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 py-2 z-50"
          >
            <div class="flex items-center justify-between px-4 pb-2 border-b border-slate-100 dark:border-slate-800">
              <span class="font-semibold text-slate-900 dark:text-white text-xs">{{ t('institutionalAlerts', 'Notificaciones') }}</span>
              <button
                v-if="unreadNotificationsCount > 0"
                type="button"
                @click="markAllNotificationsRead"
                class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {{ t('markAsRead', 'Marcar leídas') }}
              </button>
            </div>

            <!-- Efemérides y fechas clave del día (MPPE) -->
            <div v-if="todayEvents.length > 0 || upcomingEvents.length > 0" class="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-amber-50/40 dark:bg-amber-950/15 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  {{ todayEvents.length > 0 ? 'Efemérides y fechas de hoy' : 'Próximas fechas MPPE' }}
                </span>
                <NuxtLink
                  to="/calendar"
                  @click="isNotificationsOpen = false"
                  class="text-[11px] font-medium text-[var(--primary)] hover:underline"
                >
                  Ver calendario
                </NuxtLink>
              </div>
              <div class="space-y-1.5">
                <NuxtLink
                  v-for="ev in (todayEvents.length > 0 ? todayEvents : upcomingEvents)"
                  :key="`bell-ev-${ev.id}`"
                  to="/calendar"
                  @click="isNotificationsOpen = false"
                  class="flex items-start gap-2 p-1.5 -mx-1.5 rounded-lg hover:bg-amber-100/60 dark:hover:bg-amber-900/25 transition-colors"
                >
                  <span
                    class="w-2 h-2 rounded-full mt-1.5 flex-shrink-0"
                    :style="{ backgroundColor: bellEventColor(ev.event_type) }"
                  />
                  <div class="min-w-0 flex-1">
                    <p class="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">{{ ev.title }}</p>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {{ bellEventDateLabel(ev.start_datetime) }} · {{ bellEventTypeLabel(ev.event_type) }}
                    </p>
                  </div>
                </NuxtLink>
              </div>
            </div>

            <div class="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              <div v-if="notificationsList.length === 0" class="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                Estás al día. No hay alertas pendientes.
              </div>
              <button
                v-for="notif in notificationsList"
                :key="notif.id"
                type="button"
                @click="openNotification(notif)"
                class="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                :class="!notif.is_read ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''"
              >
                <div class="flex items-center justify-between gap-2">
                  <p class="text-xs font-semibold text-slate-900 dark:text-white truncate">{{ notif.title }}</p>
                  <span class="text-[11px] text-slate-400 tabular-nums flex-shrink-0">{{ formatShortDate(notif.created_at) }}</span>
                </div>
                <p class="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-0.5">{{ notif.body }}</p>
                <p v-if="notif.action_url" class="text-[11px] font-medium text-[var(--primary)] mt-1">Ver detalle →</p>
              </button>
            </div>
          </div>
        </div>

        <!-- Parent Student Selector -->
        <div v-if="currentRole === 'parent' && representedStudents.length > 0" class="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
          <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Representado:</span>
          <button
            v-for="student in representedStudents"
            :key="student.id"
            type="button"
            @click="setActiveStudent(student.key)"
            class="px-2 py-0.5 rounded-md text-xs font-medium transition-colors cursor-pointer"
            :class="activeStudentKey === student.key
              ? 'bg-[var(--primary)] text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'"
          >
            {{ student.first_name }}
          </button>
        </div>

        <!-- User Profile Menu -->
        <div class="relative" ref="profileDropdownRef">
          <button
            type="button"
            @click.stop="toggleProfileDropdown"
            data-testid="header-user-menu-btn"
            class="flex items-center gap-2.5 p-1 sm:px-2 sm:py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Menú de usuario"
          >
            <div class="w-8 h-8 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 bg-[var(--primary)] flex items-center justify-center text-white font-semibold text-xs select-none flex-shrink-0">
              <img
                v-if="userAvatarUrl && !avatarError"
                :src="userAvatarUrl"
                :alt="userDisplayName"
                class="w-full h-full object-cover"
                @error="avatarError = true"
              />
              <span v-else>{{ userInitials }}</span>
            </div>

            <div class="hidden sm:block text-left">
              <p class="text-xs font-semibold text-slate-900 dark:text-white leading-tight flex items-center gap-1">
                <span class="max-w-[140px] truncate">{{ userDisplayName }}</span>
                <ui-icon name="chevronDown" size="xs" class="text-slate-400" />
              </p>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">{{ userRoleName }}</p>
            </div>
          </button>

          <div
            v-if="isProfileOpen"
            class="absolute right-0 mt-1.5 w-60 bg-white dark:bg-[#111827] rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 py-1.5 z-50 text-xs"
          >
            <div class="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
              <p class="font-semibold text-slate-900 dark:text-white text-sm truncate">{{ userDisplayName }}</p>
              <p class="text-xs text-slate-500 dark:text-slate-400 truncate">{{ userEmail }}</p>
              <span class="inline-block mt-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {{ userRoleName }}
              </span>
            </div>

            <div class="py-1">
              <NuxtLink to="/profile" data-testid="user-menu-profile" @click="isProfileOpen = false" class="flex items-center gap-2.5 px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium">
                <ui-icon name="user" size="sm" class="text-slate-400" />
                <span>Perfil</span>
              </NuxtLink>
              <NuxtLink to="/configuracion" data-testid="user-menu-configuracion" @click="isProfileOpen = false" class="flex items-center gap-2.5 px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium">
                <ui-icon name="settings" size="sm" class="text-slate-400" />
                <span>Configuración</span>
              </NuxtLink>
              <NuxtLink v-if="['admin', 'coordinator'].includes(currentRole)" to="/settings" @click="isProfileOpen = false" class="flex items-center gap-2.5 px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium">
                <ui-icon name="shield" size="sm" class="text-slate-400" />
                <span>Configuración CRM</span>
              </NuxtLink>
              <NuxtLink to="/documentation" @click="isProfileOpen = false" class="flex items-center gap-2.5 px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium">
                <ui-icon name="documentation" size="sm" class="text-slate-400" />
                <span>{{ t('documentation', 'Documentación') }}</span>
              </NuxtLink>
            </div>

            <div class="sm:hidden py-1 border-t border-slate-100 dark:border-slate-800">
              <button type="button" @click="toggleTheme" class="w-full flex items-center justify-between px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                <span class="flex items-center gap-2.5">
                  <ui-icon :name="colorMode.value === 'dark' ? 'sun' : 'moon'" size="sm" class="text-slate-400" />
                  <span>{{ colorMode.value === 'dark' ? 'Modo claro' : 'Modo oscuro' }}</span>
                </span>
              </button>
              <button type="button" @click="changeLang(currentLang === 'es' ? 'en' : 'es')" class="w-full flex items-center justify-between px-4 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                <span class="flex items-center gap-2.5">
                  <ui-icon name="globe" size="sm" class="text-slate-400" />
                  <span>Idioma</span>
                </span>
                <span class="font-semibold">{{ (currentLang || 'es').toUpperCase() }}</span>
              </button>
            </div>

            <div class="py-1 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                data-testid="header-logout-btn"
                @click="handleLogout"
                class="w-full flex items-center gap-2.5 px-4 py-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 font-medium cursor-pointer"
              >
                <ui-icon name="logout" size="sm" />
                <span>{{ t('logout', 'Cerrar sesión') }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Mobile Search Expandable Row + Mobile Results -->
    <div v-if="isSearchMobileOpen" class="sm:hidden px-4 pb-3 pt-1 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-2">
      <label for="header-mobile-omnisearch" class="sr-only">Buscar en el sistema</label>
      <div class="relative">
        <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
          <ui-icon name="search" size="sm" />
        </div>
        <input
          id="header-mobile-omnisearch"
          v-model="searchQuery"
          type="search"
          name="mobile_global_omnisearch"
          autocomplete="off"
          spellcheck="false"
          data-testid="header-mobile-omnisearch-input"
          :placeholder="t('searchPlaceholder', 'Buscar estudiantes, materias, cédulas...')"
          class="w-full pl-9 pr-10 py-2.5 text-sm bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg text-[var(--text-main)] placeholder-[var(--text-muted)]"
        />
        <button type="button" aria-label="Cerrar búsqueda" @click="isSearchMobileOpen = false" class="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 cursor-pointer">
          <ui-icon name="x" size="sm" />
        </button>
      </div>

      <!-- Mobile Live Results List -->
      <div
        v-if="searchQuery.trim().length >= 1"
        class="bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 max-h-64 overflow-y-auto divide-y divide-slate-200/70 dark:divide-slate-800 p-1.5"
      >
        <div v-if="searchResults.modules.length > 0" class="py-1">
          <p class="px-2.5 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">Módulos</p>
          <button
            v-for="item in searchResults.modules"
            :key="item.id"
            type="button"
            @click="handleSelectSearchResult(item)"
            class="w-full text-left px-2.5 py-2.5 rounded-lg flex items-center justify-between hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
          >
            <span class="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{{ item.title }}</span>
            <ui-icon name="arrowRight" size="sm" class="text-slate-400 flex-shrink-0" />
          </button>
        </div>
        <div v-if="searchResults.students.length > 0" class="py-1">
          <p class="px-2.5 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">Estudiantes</p>
          <button
            v-for="item in searchResults.students"
            :key="item.id"
            type="button"
            @click="handleSelectSearchResult(item)"
            class="w-full text-left px-2.5 py-2.5 rounded-lg flex items-center justify-between hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
          >
            <div class="min-w-0">
              <p class="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{{ item.title }}</p>
              <p class="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">{{ item.subtitle }}</p>
            </div>
            <span class="text-xs font-medium text-blue-900 dark:text-blue-400">Ver</span>
          </button>
        </div>
        <div v-if="searchResults.total === 0" class="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
          Sin coincidencias para "{{ searchQuery }}"
        </div>
      </div>
    </div>

    <!-- Mobile Parent Student Switcher -->
    <div
      v-if="currentRole === 'parent' && representedStudents.length > 0"
      class="sm:hidden px-4 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/60 flex items-center gap-2 overflow-x-auto"
    >
      <span class="text-xs font-medium text-slate-500 dark:text-slate-400 flex-shrink-0">Representado:</span>
      <button
        v-for="student in representedStudents"
        :key="student.id"
        type="button"
        @click="setActiveStudent(student.key)"
        class="px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer flex-shrink-0"
        :class="activeStudentKey === student.key
          ? 'bg-[var(--primary)] text-white'
          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'"
      >
        {{ student.first_name }}
      </button>
    </div>
  </header>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useLanguage } from '~/composables/useLanguage'
import { useInstitution } from '~/composables/useInstitution'
import { useActiveStudent } from '~/composables/useActiveStudent'
import { useOmnisearch } from '~/composables/useOmnisearch'
import { useFeedback } from '~/composables/useFeedback'
import { useApi } from '~/composables/useApi'
import { resolvePhotoUrl } from '~/composables/usePhotoUrl'

defineEmits(['toggle-sidebar'])

const authStore = useAuthStore()
const colorMode = useColorMode()
const api = useApi()
const { t, currentLang, setLanguage } = useLanguage()
const isMultilingualEnabled = computed(() => Boolean(institution.value?.multilingual_enabled ?? institution.value?.settings?.multilingual_enabled))
const { institution } = useInstitution()
const { representedStudents, activeStudentKey, setActiveStudent } = useActiveStudent()
const { searchQuery, searchResults, isLoading: searchLoading, preloadIndex, selectResult } = useOmnisearch()
const { openFeedback } = useFeedback()

const isDesktopSearchFocused = ref(false)
const isSearchMobileOpen = ref(false)
const activeSearchIndex = ref(0)
const searchListboxRef = ref<HTMLElement | null>(null)
const isLangOpen = ref(false)
const isMessagesOpen = ref(false)
const isNotificationsOpen = ref(false)
const isProfileOpen = ref(false)
const avatarError = ref(false)

const desktopSearchInputRef = ref<HTMLInputElement | null>(null)
const searchContainerRef = ref<HTMLElement | null>(null)
const langDropdownRef = ref<HTMLElement | null>(null)
const messagesDropdownRef = ref<HTMLElement | null>(null)
const notificationsDropdownRef = ref<HTMLElement | null>(null)
const profileDropdownRef = ref<HTMLElement | null>(null)

const messagesList = ref<any[]>([])
const notificationsList = ref<any[]>([])
const unreadNotificationsCount = ref(0)
const calendarEventsList = ref<any[]>([])

const unreadMessagesCount = computed(() => messagesList.value.filter(m => !m.is_read).length)

const getLocalIsoDate = (dateObj = new Date()) => {
  const y = dateObj.getFullYear()
  const m = String(dateObj.getMonth() + 1).padStart(2, '0')
  const d = String(dateObj.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const todayIsoForBell = computed(() => getLocalIsoDate())
const nextDaysIsoLimit = computed(() => {
  const d = new Date()
  d.setDate(d.getDate() + 3)
  return getLocalIsoDate(d)
})

const todayEvents = computed(() =>
  calendarEventsList.value
    .filter(ev => String(ev?.start_datetime || '').slice(0, 10) === todayIsoForBell.value)
    .slice(0, 4)
)

const upcomingEvents = computed(() =>
  calendarEventsList.value
    .filter(ev => {
      const iso = String(ev?.start_datetime || '').slice(0, 10)
      return iso > todayIsoForBell.value && iso <= nextDaysIsoLimit.value
    })
    .sort((a, b) => String(a.start_datetime || '').localeCompare(String(b.start_datetime || '')))
    .slice(0, 3)
)

const bellBadgeCount = computed(() => unreadNotificationsCount.value + todayEvents.value.length)

const bellEventColor = (type?: string) => {
  if (type === 'holiday') return '#DC2626'
  if (type === 'academic') return '#2563EB'
  if (type === 'cultural') return '#D97706'
  if (type === 'sports') return '#059669'
  return '#10B981'
}

const bellEventTypeLabel = (type?: string) => {
  const map: Record<string, string> = {
    cultural: 'Efeméride',
    holiday: 'Feriado',
    academic: 'Académico MPPE',
    meeting: 'Reunión',
    workshop: 'Taller',
    sports: 'Deportes'
  }
  return map[type || ''] || 'Evento'
}

const bellEventDateLabel = (iso?: string) => {
  const datePart = String(iso || '').slice(0, 10)
  if (!datePart) return ''
  if (datePart === todayIsoForBell.value) return 'Hoy'
  const [y, m, d] = datePart.split('-').map(Number)
  if (!y || !m || !d) return datePart
  return new Date(y, m - 1, d).toLocaleDateString('es-VE', { day: '2-digit', month: 'short' })
}

const fetchHeaderFeeds = async () => {
  if (!authStore.isLoggedIn) return
  try {
    const [msgRes, notifRes, eventsRes]: any = await Promise.all([
      api.service('messages').find({ $limit: 5 }).catch(() => ({ data: [] })),
      api.service('notifications').find({ $limit: 8 }).catch(() => ({ data: [], unread_count: 0 })),
      api.get('events', { $limit: 500 }).catch(() => ({ data: [] }))
    ])
    messagesList.value = Array.isArray(msgRes) ? msgRes : (msgRes?.data || [])
    notificationsList.value = Array.isArray(notifRes) ? notifRes : (notifRes?.data || [])
    unreadNotificationsCount.value = notifRes?.unread_count ?? notificationsList.value.filter(n => !n.is_read).length
    calendarEventsList.value = Array.isArray(eventsRes) ? eventsRes : (eventsRes?.data || [])
  } catch (_) {}
}

const markAllNotificationsRead = async () => {
  try {
    await api.patch('notifications/mark-all-read', {})
    notificationsList.value = notificationsList.value.map(n => ({ ...n, is_read: true }))
    unreadNotificationsCount.value = 0
  } catch (_) {}
}

const openNotification = async (notif: any) => {
  try {
    if (!notif.is_read) {
      await api.patch(`notifications/${notif.id}`, { is_read: true })
      notif.is_read = true
      unreadNotificationsCount.value = Math.max(0, unreadNotificationsCount.value - 1)
    }
  } catch (_) {}
  isNotificationsOpen.value = false
  if (notif.action_url) {
    navigateTo(notif.action_url)
  }
}

const formatShortDate = (iso?: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  return d.toLocaleDateString('es-VE', { day: '2-digit', month: 'short' })
}

const activeResultItem = computed(() => searchResults.value.flat[activeSearchIndex.value] || null)
const activeResultId = computed(() => (activeResultItem.value ? `omnisearch-opt-${activeResultItem.value.id}` : undefined))

const isFlatActive = (id: string | number) => activeResultItem.value?.id === id

const setActiveById = (id: string | number) => {
  const idx = searchResults.value.flat.findIndex(item => item.id === id)
  if (idx >= 0) activeSearchIndex.value = idx
}

const sanitizeSearchValue = (raw: unknown) => {
  const s = String(raw ?? '').trim().toLowerCase()
  return s === 'null' || s === 'undefined' ? '' : String(raw ?? '')
}

watch(searchQuery, (val) => {
  activeSearchIndex.value = 0
  const cleaned = sanitizeSearchValue(val)
  if (cleaned !== val) {
    searchQuery.value = cleaned
  }
})

// Scrub literal "null"/"undefined" injected by browser autofill or session restore on refresh
const scrubAutofilledNull = () => {
  searchQuery.value = sanitizeSearchValue(searchQuery.value)
  if (desktopSearchInputRef.value) {
    const domVal = desktopSearchInputRef.value.value
    if (sanitizeSearchValue(domVal) !== domVal) {
      desktopSearchInputRef.value.value = ''
      searchQuery.value = ''
    }
  }
}

const scrollActiveOptionIntoView = () => {
  nextTick(() => {
    const id = activeResultId.value
    if (!id) return
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ block: 'nearest' })
  })
}

const focusOmnisearch = () => {
  isDesktopSearchFocused.value = true
  preloadIndex()
  // Focus synchronously inside user gesture, with nextTick fallback
  if (desktopSearchInputRef.value) {
    desktopSearchInputRef.value.focus()
    desktopSearchInputRef.value.select()
  }
  nextTick(() => {
    desktopSearchInputRef.value?.focus()
  })
}

const onDesktopSearchFocus = () => {
  isDesktopSearchFocused.value = true
  activeSearchIndex.value = 0
  preloadIndex()
}

const clearSearch = () => {
  searchQuery.value = ''
  activeSearchIndex.value = 0
  desktopSearchInputRef.value?.focus()
}

const handleSearchKeydown = (e: KeyboardEvent) => {
  const list = searchResults.value.flat || []
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    isDesktopSearchFocused.value = true
    if (list.length > 0) {
      activeSearchIndex.value = (activeSearchIndex.value + 1) % list.length
      scrollActiveOptionIntoView()
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    isDesktopSearchFocused.value = true
    if (list.length > 0) {
      activeSearchIndex.value = (activeSearchIndex.value - 1 + list.length) % list.length
      scrollActiveOptionIntoView()
    }
  } else if (e.key === 'Enter') {
    if (isDesktopSearchFocused.value && list.length > 0) {
      e.preventDefault()
      const chosen = list[activeSearchIndex.value] || list[0]
      if (chosen) handleSelectSearchResult(chosen)
    }
  } else if (e.key === 'Escape') {
    e.preventDefault()
    isDesktopSearchFocused.value = false
    desktopSearchInputRef.value?.blur()
  }
}

const handleSelectSearchResult = (item: any) => {
  isDesktopSearchFocused.value = false
  isSearchMobileOpen.value = false
  activeSearchIndex.value = 0
  if (typeof selectResult === 'function') {
    selectResult(item)
  } else if (item?.path) {
    navigateTo(item.path)
  }
}

const handleGlobalKeydown = (e: KeyboardEvent) => {
  const keyLower = (e.key || '').toLowerCase()
  const isCtrlK = (e.metaKey || e.ctrlKey) && (keyLower === 'k' || e.code === 'KeyK')
  const tag = (document.activeElement?.tagName || '').toUpperCase()
  const isTypingField = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || (document.activeElement as HTMLElement)?.isContentEditable
  const isSlashShortcut = !e.metaKey && !e.ctrlKey && !e.altKey && e.key === '/' && !isTypingField

  if (isCtrlK || isSlashShortcut) {
    e.preventDefault()
    e.stopPropagation()
    if (window.innerWidth >= 640) {
      focusOmnisearch()
    } else {
      isSearchMobileOpen.value = true
      preloadIndex()
    }
  } else if (e.key === 'Escape') {
    isDesktopSearchFocused.value = false
    isSearchMobileOpen.value = false
    isLangOpen.value = false
    isMessagesOpen.value = false
    isNotificationsOpen.value = false
    isProfileOpen.value = false
  }
}

const applyThemeToDom = (theme: string) => {
  if (typeof document === 'undefined') return
  const isDark = theme === 'dark'
  document.documentElement.classList.toggle('dark', isDark)
  document.documentElement.classList.toggle('light', !isDark)
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light')
  document.documentElement.style.colorScheme = isDark ? 'dark' : 'light'
}

const toggleTheme = () => {
  const next = colorMode.value === 'dark' ? 'light' : 'dark'
  colorMode.preference = next
  applyThemeToDom(next)
}

const userDisplayName = computed(() => {
  const u = authStore.user
  if (u?.full_name) return u.full_name
  if (u?.first_name || u?.last_name) return `${u.first_name || ''} ${u.last_name || ''}`.trim()
  if (u?.name) return u.name
  if (u?.username) return u.username
  return 'Usuario'
})

const userEmail = computed(() => authStore.user?.email || '')
const currentRole = computed(() => authStore.userRole || authStore.user?.role || '')

const userRoleName = computed(() => {
  const map: Record<string, string> = {
    admin: 'Administrador',
    staff: 'Administración y Cobranzas',
    teacher: 'Docente',
    coordinator: 'Coordinación',
    control_estudio: 'Control de Estudios',
    parent: 'Representante',
    student: 'Estudiante'
  }
  return map[currentRole.value] || 'Usuario'
})

const userAvatarUrl = computed(() => {
  const u: any = authStore.user
  const raw = u?.avatar_url || u?.photo_url || u?.avatar
  return raw ? resolvePhotoUrl(raw) : ''
})

watch(userAvatarUrl, () => {
  avatarError.value = false
})

const getFirstNameAndSurnameInitials = (u: any, fallbackName: string): string => {
  const first = String(u?.first_name || '').trim().split(/\s+/).filter(Boolean)[0]
  const last = String(u?.last_name || '').trim().split(/\s+/).filter(Boolean)[0]
  if (first && last) {
    return (first[0] + last[0]).toUpperCase()
  }
  const parts = String(fallbackName || '').trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 4) {
    // e.g. "Jose Antonio Vasquez Perez" -> First Name (0) + First Surname (2) = "JV"
    return (parts[0][0] + parts[2][0]).toUpperCase()
  }
  if (parts.length === 3) {
    // e.g. "Jose Antonio Vasquez" -> First Name (0) + First Surname (2) = "JV"
    return (parts[0][0] + parts[2][0]).toUpperCase()
  }
  if (parts.length === 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase()
  }
  return String(fallbackName || '').slice(0, 2).toUpperCase() || 'SL'
}

const userInitials = computed(() => {
  return getFirstNameAndSurnameInitials(authStore.user, userDisplayName.value)
})

const closeAllDropdowns = () => {
  isLangOpen.value = false
  isMessagesOpen.value = false
  isNotificationsOpen.value = false
  isProfileOpen.value = false
}

const toggleLangDropdown = () => { const v = !isLangOpen.value; closeAllDropdowns(); isLangOpen.value = v }
const toggleMessagesDropdown = () => { const v = !isMessagesOpen.value; closeAllDropdowns(); isMessagesOpen.value = v }
const toggleNotificationsDropdown = () => { const v = !isNotificationsOpen.value; closeAllDropdowns(); isNotificationsOpen.value = v }
const toggleProfileDropdown = () => { const v = !isProfileOpen.value; closeAllDropdowns(); isProfileOpen.value = v }

const changeLang = (lang: 'es' | 'en') => {
  setLanguage(lang)
  isLangOpen.value = false
}

const handleLogout = () => {
  isProfileOpen.value = false
  authStore.logout()
  navigateTo('/auth/login')
}

const handleGlobalClick = (e: MouseEvent) => {
  const target = e.target as Node
  if (langDropdownRef.value && !langDropdownRef.value.contains(target)) isLangOpen.value = false
  if (messagesDropdownRef.value && !messagesDropdownRef.value.contains(target)) isMessagesOpen.value = false
  if (notificationsDropdownRef.value && !notificationsDropdownRef.value.contains(target)) isNotificationsOpen.value = false
  if (profileDropdownRef.value && !profileDropdownRef.value.contains(target)) isProfileOpen.value = false
  if (searchContainerRef.value && !searchContainerRef.value.contains(target)) isDesktopSearchFocused.value = false
}

onMounted(() => {
  applyThemeToDom(colorMode.value)
  scrubAutofilledNull()
  setTimeout(scrubAutofilledNull, 120)
  setTimeout(scrubAutofilledNull, 450)
  preloadIndex()
  fetchHeaderFeeds()
  window.addEventListener('click', handleGlobalClick)
  document.addEventListener('keydown', handleGlobalKeydown, true)
})

onUnmounted(() => {
  window.removeEventListener('click', handleGlobalClick)
  document.removeEventListener('keydown', handleGlobalKeydown, true)
})
</script>
