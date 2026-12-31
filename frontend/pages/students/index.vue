<template>
  <div class="space-y-6 animate-fade-in">
    <!-- Header Section -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div class="min-w-0">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 flex-shrink-0">
            <ui-icon name="students" size="sm" />
          </div>
          <h1 class="text-xl sm:text-2xl font-semibold font-display text-slate-900 dark:text-white tracking-tight truncate">
            {{ isTeacher ? t('studentsTitleTeacher') : t('studentsTitleAdmin') }}
          </h1>
        </div>
        <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          {{ institution.name || 'Institución Educativa' }} ·
          {{ isTeacher
            ? `${filterGradeOptions.length} ${filterGradeOptions.length === 1 ? 'grado asignado' : 'grados asignados'} · Consulta académica de solo lectura`
            : `Matrícula oficial ${institution.academic_year_label || '2026–2027'}, expedientes y control escolar` }}
        </p>
      </div>

      <!-- Admin & Control de Estudios Actions ONLY -->
      <div v-if="canManageStudents" class="flex items-center gap-2.5 w-full sm:w-auto">
        <button
          @click="navigateTo('/students/enrollment-form')"
          type="button"
          class="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium py-2.5 px-4 rounded-xl text-xs sm:text-sm border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
        >
          <ui-icon name="fileText" size="sm" />
          <span>{{ t('enrollmentFormBtn') }}</span>
        </button>

        <button
          @click="openCreateDrawer"
          type="button"
          class="btn-primary flex-1 sm:flex-none inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-medium cursor-pointer"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          <span>Inscribir Estudiante</span>
        </button>
      </div>
    </div>

    <!-- Teacher Read-Only Notice (Theme-Coherent) -->
    <div
      v-if="isTeacher"
      class="surface-card rounded-xl px-4 py-3 border-l-2 border-l-[var(--primary)] flex items-start gap-3 text-xs text-[var(--text-muted)]"
    >
      <ui-icon name="info" size="sm" class="text-[var(--primary)] flex-shrink-0 mt-0.5" />
      <p class="leading-relaxed">
        <strong class="font-semibold text-[var(--text-heading)]">Vista académica de solo lectura:</strong>
        Solo visualiza a los estudiantes de los grados y secciones donde imparte clases o ejerce jefatura. Para modificar datos personales, fichas o contactos, el representante debe acudir a <strong class="text-[var(--text-heading)]">Control de Estudios</strong> o <strong class="text-[var(--text-heading)]">Administración</strong>.
      </p>
    </div>

    <!-- 4 KPI Summary Cards -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="surface-card p-5 flex items-center justify-between min-h-[96px]">
        <div class="flex flex-col justify-center min-w-0">
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Total estudiantes</p>
          <p class="text-2xl sm:text-3xl font-semibold font-display text-slate-900 dark:text-white mt-1 tabular-nums">
            {{ totalStudents }}
          </p>
        </div>
        <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-300 flex-shrink-0">
          <ui-icon name="students" size="md" />
        </div>
      </div>

      <div class="surface-card p-5 flex items-center justify-between min-h-[96px]">
        <div class="flex flex-col justify-center min-w-0">
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Estudiantes activos</p>
          <div class="flex items-center gap-2 mt-1">
            <span class="text-2xl sm:text-3xl font-semibold font-display text-emerald-700 dark:text-emerald-400 tabular-nums">
              {{ activeStudentsCount }}
            </span>
            <span class="hidden sm:inline-block px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800/60">
              Matriculados
            </span>
          </div>
        </div>
        <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-300 flex-shrink-0">
          <ui-icon name="checkCircle" size="md" />
        </div>
      </div>

      <div class="surface-card p-5 flex items-center justify-between min-h-[96px]">
        <div class="flex flex-col justify-center min-w-0">
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">En reserva / inactivos</p>
          <div class="flex items-center gap-2 mt-1">
            <span class="text-2xl sm:text-3xl font-semibold font-display text-slate-800 dark:text-slate-200 tabular-nums">
              {{ inactiveStudentsCount }}
            </span>
            <span class="hidden sm:inline-block px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              Reserva
            </span>
          </div>
        </div>
        <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-300 flex-shrink-0">
          <ui-icon name="clock" size="md" />
        </div>
      </div>

      <div class="surface-card p-5 flex items-center justify-between min-h-[96px]">
        <div class="flex flex-col justify-center min-w-0">
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
            {{ isTeacher ? 'Grados asignados' : 'Grados registrados' }}
          </p>
          <p class="text-2xl sm:text-3xl font-semibold font-display text-slate-900 dark:text-white mt-1 tabular-nums">
            {{ uniqueGradesCount }}
          </p>
        </div>
        <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-300 flex-shrink-0">
          <ui-icon name="building" size="md" />
        </div>
      </div>
    </div>

    <!-- Search and Filters Bar -->
    <div class="surface-card p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
      <div class="relative w-full sm:w-80">
        <svg class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          v-model="search"
          type="text"
          autocomplete="off"
          placeholder="Buscar por nombre, cédula o matrícula..."
          class="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900/15 focus:border-slate-400 dark:focus:border-slate-500 transition-colors"
        />
      </div>

      <div class="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-2.5 w-full sm:w-auto">
        <!-- Grade Filter (strictly scoped to teacher's assigned grades) -->
        <select
          v-model="filterGrade"
          class="w-full sm:w-auto px-3 py-2 bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-900/15 cursor-pointer"
        >
          <option value="">{{ isTeacher ? 'Mis grados asignados' : 'Todos los grados' }}</option>
          <option v-for="g in filterGradeOptions" :key="g" :value="g">{{ g }}</option>
        </select>

        <!-- Status Filter -->
        <select
          v-model="filterStatus"
          class="w-full sm:w-auto px-3 py-2 bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-900/15 cursor-pointer"
        >
          <option value="">Todos los estados</option>
          <option value="active">Activos</option>
          <option value="inactive">Inactivos</option>
        </select>

        <!-- View Switcher -->
        <div class="col-span-2 sm:col-span-1 flex items-center justify-center sm:justify-start bg-slate-100 dark:bg-[#0F172A] p-1 rounded-xl border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            @click="viewMode = 'grid'"
            :class="[
              viewMode === 'grid'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs font-medium'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200',
              'p-1.5 rounded-lg transition-colors cursor-pointer flex-1 sm:flex-none flex items-center justify-center'
            ]"
            title="Vista en tarjetas"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
            </svg>
          </button>
          <button
            type="button"
            @click="viewMode = 'table'"
            :class="[
              viewMode === 'table'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs font-medium'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200',
              'p-1.5 rounded-lg transition-colors cursor-pointer flex-1 sm:flex-none flex items-center justify-center'
            ]"
            title="Vista en tabla"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
            </svg>
          </button>
        </div>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="isLoading" class="surface-card p-16 text-center">
      <div class="w-9 h-9 border-2 border-slate-300 dark:border-slate-700 border-t-slate-800 dark:border-t-white rounded-full animate-spin mx-auto mb-3"></div>
      <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Consultando matrícula escolar...</p>
    </div>

    <!-- Empty State -->
    <div v-else-if="filteredStudents.length === 0" class="surface-card p-12 sm:p-16 text-center max-w-2xl mx-auto border-dashed">
      <div class="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto mb-4 text-slate-600 dark:text-slate-300">
        <ui-icon name="students" size="md" />
      </div>
      <h3 class="text-base sm:text-lg font-semibold text-slate-900 dark:text-white font-display">
        {{ students.length === 0 ? 'Sin estudiantes asignados' : 'No se encontraron coincidencias' }}
      </h3>
      <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto leading-relaxed">
        {{ students.length === 0
          ? (isTeacher
              ? 'Actualmente no tiene grados o secciones con estudiantes activos asignados. Contacte a Control de Estudios si requiere actualizar su carga académica.'
              : 'No hay estudiantes registrados en la base de datos. Inicie la inscripción del primer alumno.')
          : 'Ningún estudiante coincide con la búsqueda o los filtros aplicados.'
        }}
      </p>
      <div class="mt-6 flex items-center justify-center gap-3">
        <button
          v-if="students.length > 0"
          @click="search = ''; filterGrade = ''; filterStatus = ''"
          type="button"
          class="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
        >
          Limpiar filtros
        </button>
        <button
          v-if="canManageStudents"
          @click="openCreateDrawer"
          type="button"
          class="btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          <span>Inscribir estudiante</span>
        </button>
      </div>
    </div>

    <!-- GRID VIEW -->
    <div v-else-if="viewMode === 'grid'" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      <div
        v-for="student in filteredStudents"
        :key="student.id"
        class="surface-card p-5 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
      >
        <div>
          <!-- Card Header -->
          <div class="flex items-start justify-between gap-2 min-h-[48px]">
            <div class="flex items-center gap-3 min-w-0 flex-1">
              <div class="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 font-semibold text-xs flex-shrink-0 overflow-hidden">
                <img
                  v-if="student.photo_url"
                  :src="resolvePhotoUrl(student.photo_url)"
                  :alt="student.full_name"
                  class="w-full h-full object-cover"
                  @error="student.photo_url = null"
                />
                <span v-else>{{ student.initials }}</span>
              </div>
              <div class="min-w-0 flex-1">
                <h3 class="font-semibold text-sm text-slate-900 dark:text-white leading-snug truncate font-display">
                  {{ formatPersonName(student.full_name) }}
                </h3>
                <div class="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span class="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    ID: {{ student.student_id }}
                  </span>
                  <span
                    v-if="student.status !== 'active'"
                    class="px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                  >
                    Inactivo
                  </span>
                </div>
              </div>
            </div>

            <!-- Action buttons: STRICTLY ONLY Admin & Control de Estudios -->
            <div v-if="canManageStudents" class="flex items-center gap-1 flex-shrink-0">
              <button
                type="button"
                @click="navigateTo(`/students/enrollment-form?student_id=${student.id}`)"
                class="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                title="Ficha Oficial de Inscripción"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </button>

              <button
                type="button"
                @click="openEditDrawer(student)"
                class="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                title="Editar Expediente"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
              </button>

              <button
                v-if="student.status === 'active'"
                type="button"
                @click="confirmDisableStudent(student)"
                class="w-8 h-8 rounded-lg text-slate-500 hover:text-amber-700 dark:text-slate-400 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 flex items-center justify-center transition-colors cursor-pointer"
                title="Deshabilitar estudiante"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                </svg>
              </button>
              <button
                v-else
                type="button"
                @click="reactivateStudent(student)"
                class="w-8 h-8 rounded-lg text-slate-500 hover:text-emerald-700 dark:text-slate-400 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center justify-center transition-colors cursor-pointer"
                title="Reactivar estudiante"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </button>
            </div>
          </div>

          <!-- Card Body: Clean Monochrome Icons -->
          <div class="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
            <div class="flex items-center gap-2.5 h-5">
              <svg class="w-4 h-4 text-slate-400 dark:text-slate-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
              </svg>
              <span class="font-medium truncate">{{ student.grade || 'Grado no asignado' }} · Sección {{ student.section || 'U' }}</span>
            </div>

            <div class="flex items-center gap-2.5 h-5">
              <svg class="w-4 h-4 text-slate-400 dark:text-slate-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
              </svg>
              <span class="truncate tabular-nums">{{ student.phone_mobile || 'Sin teléfono' }}</span>
            </div>

            <div class="flex items-center gap-2.5 h-5">
              <svg class="w-4 h-4 text-slate-400 dark:text-slate-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span class="truncate tabular-nums">Inscrito: {{ student.formatted_admission_date }}</span>
            </div>

            <div class="flex items-center gap-2.5 h-5">
              <svg class="w-4 h-4 text-slate-400 dark:text-slate-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span class="truncate">{{ student.address_line1 || 'Sin dirección registrada' }}</span>
            </div>
          </div>
        </div>

        <!-- Card Footer -->
        <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <span
            :class="[
              student.status === 'active'
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800/50'
                : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/50',
              'px-2.5 py-0.5 rounded-md text-[11px] font-medium'
            ]"
          >
            {{ student.status === 'active' ? 'Activo' : 'Deshabilitado' }}
          </span>

          <span class="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {{ student.age !== null ? `${student.age} años` : '—' }}
          </span>
        </div>
      </div>
    </div>

    <!-- TABLE VIEW -->
    <div v-else class="surface-card overflow-hidden">
      <!-- Mobile Cards Fallback (Zero horizontal scroll on < md even in Table View) -->
      <div class="md:hidden divide-y divide-slate-100 dark:divide-slate-800" data-testid="students-mobile-table-cards">
        <div
          v-for="student in filteredStudents"
          :key="`sm-${student.id}`"
          class="p-3.5 space-y-2.5 bg-white dark:bg-slate-900"
        >
          <div class="flex items-start justify-between gap-2.5">
            <div class="flex items-center gap-2.5 min-w-0 flex-1">
              <div class="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-semibold text-xs text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex-shrink-0 overflow-hidden">
                <img
                  v-if="student.photo_url"
                  :src="resolvePhotoUrl(student.photo_url)"
                  :alt="student.full_name"
                  class="w-full h-full object-cover"
                  @error="student.photo_url = null"
                />
                <span v-else>{{ student.initials }}</span>
              </div>
              <div class="min-w-0 flex-1">
                <p class="text-xs font-semibold text-slate-900 dark:text-white truncate">{{ formatPersonName(student.full_name) }}</p>
                <p class="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
                  {{ student.student_id }} · C.I.: {{ student.national_id || 'S/R' }}
                </p>
              </div>
            </div>
            <span
              :class="[
                student.status === 'active'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800',
                'px-2 py-0.5 rounded-md text-[10px] font-medium flex-shrink-0'
              ]"
            >
              {{ student.status === 'active' ? 'Activo' : 'Inactivo' }}
            </span>
          </div>

          <div class="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
            <span class="truncate">{{ student.grade || 'Sin grado' }} · {{ student.section || 'U' }}</span>
            <span class="tabular-nums flex-shrink-0">{{ student.age !== null ? `${student.age} años` : '—' }}</span>
          </div>

          <div v-if="canManageStudents" class="flex items-center justify-end gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              @click="navigateTo(`/students/enrollment-form?student_id=${student.id}`)"
              class="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Ficha
            </button>
            <button
              type="button"
              @click="openEditDrawer(student)"
              class="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Editar
            </button>
            <button
              v-if="student.status === 'active'"
              type="button"
              @click="confirmDisableStudent(student)"
              class="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 cursor-pointer"
            >
              Deshabilitar
            </button>
            <button
              v-else
              type="button"
              @click="reactivateStudent(student)"
              class="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 cursor-pointer"
            >
              Reactivar
            </button>
          </div>
        </div>
      </div>

      <div class="hidden md:block w-full overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-slate-500 dark:text-slate-400 text-xs font-medium">
              <th class="py-3 pl-5 pr-3">Estudiante</th>
              <th class="py-3 px-3">Matrícula ID</th>
              <th class="py-3 px-3">Grado y sección</th>
              <th class="py-3 px-3">Edad</th>
              <th class="py-3 px-3">Teléfono</th>
              <th class="py-3 px-3">Inscripción</th>
              <th class="py-3 px-3">Estado</th>
              <th v-if="canManageStudents" class="py-3 pl-3 pr-5 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs sm:text-sm">
            <tr v-for="student in filteredStudents" :key="student.id" class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
              <td class="py-3 pl-5 pr-3">
                <div class="flex items-center gap-3">
                  <div class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-semibold text-xs text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex-shrink-0">
                    {{ student.initials }}
                  </div>
                  <div class="min-w-0">
                    <p class="font-medium text-slate-900 dark:text-white leading-tight truncate">{{ formatPersonName(student.full_name) }}</p>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      C.I./C.E.: {{ student.national_id || 'Sin registrar' }}
                    </p>
                  </div>
                </div>
              </td>
              <td class="py-3 px-3 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">{{ student.student_id }}</td>
              <td class="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">{{ student.grade || 'Sin grado' }} · {{ student.section || 'U' }}</td>
              <td class="py-3 px-3 text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">{{ student.age !== null ? `${student.age} años` : '—' }}</td>
              <td class="py-3 px-3 text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">{{ student.phone_mobile || '—' }}</td>
              <td class="py-3 px-3 text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">{{ student.formatted_admission_date }}</td>
              <td class="py-3 px-3 whitespace-nowrap">
                <span
                  :class="[
                    student.status === 'active'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                      : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800',
                    'px-2.5 py-0.5 rounded-md text-[11px] font-medium'
                  ]"
                >
                  {{ student.status === 'active' ? 'Activo' : 'Deshabilitado' }}
                </span>
              </td>
              <td v-if="canManageStudents" class="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                <div class="flex items-center justify-end gap-1">
                  <button
                    type="button"
                    @click="navigateTo(`/students/enrollment-form?student_id=${student.id}`)"
                    class="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title="Ficha Oficial de Inscripción"
                  >
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    @click="openEditDrawer(student)"
                    class="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title="Editar expediente"
                  >
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                    </svg>
                  </button>
                  <button
                    v-if="student.status === 'active'"
                    type="button"
                    @click="confirmDisableStudent(student)"
                    class="p-1.5 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                    title="Deshabilitar estudiante"
                  >
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                    </svg>
                  </button>
                  <button
                    v-else
                    type="button"
                    @click="reactivateStudent(student)"
                    class="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                    title="Reactivar estudiante"
                  >
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- EDITORIAL REDESIGNED MODAL: Create / Edit Student Dossier (Admin & Control de Estudios Only) -->
    <Teleport to="body">
      <div
        v-if="showDrawer && canManageStudents"
        class="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-slate-950/65 backdrop-blur-[2px] overflow-y-auto"
        @click.self="closeDrawer"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-modal-title"
          class="relative w-full max-w-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl flex flex-col max-h-[90vh] my-auto overflow-hidden"
        >
          <!-- Subtle top institutional accent hairline -->
          <div class="h-1 w-full flex-shrink-0" :style="{ backgroundColor: 'var(--brand-primary, #1E3A8A)' }" />

          <!-- Refined Editorial Modal Header (High Contrast, Monochrome Crisp Icon, Clear Student Identity) -->
          <div class="px-6 py-4 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 flex-shrink-0">
            <div class="flex items-center gap-3.5 min-w-0">
              <div class="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-800 dark:text-slate-100 flex-shrink-0">
                <ui-icon name="students" size="md" />
              </div>
              <div class="min-w-0">
                <p class="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-none">
                  {{ editingStudent ? 'Expediente del Estudiante' : 'Nuevo Registro de Matrícula' }}
                </p>
                <h3
                  id="student-modal-title"
                  class="font-display font-semibold text-base sm:text-lg text-slate-900 dark:text-white tracking-tight truncate mt-1"
                >
                  {{ editingStudent ? (editingStudent.full_name || 'Estudiante') : 'Inscripción de Estudiante' }}
                </h3>
                <div class="flex flex-wrap items-center gap-2 mt-1.5">
                  <span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 tabular-nums">
                    ID: {{ form.student_id || 'Por asignar' }}
                  </span>
                  <span
                    :class="[
                      form.status === 'active'
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-800/60'
                        : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60',
                      'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border'
                    ]"
                  >
                    <span :class="['w-1.5 h-1.5 rounded-full', form.status === 'active' ? 'bg-emerald-500' : 'bg-amber-500']" />
                    {{ form.status === 'active' ? 'Matrícula Activa' : 'En Reserva' }}
                  </span>
                  <span
                    v-if="form.grade"
                    class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/70"
                  >
                    {{ form.grade }} · Sec. {{ form.section || 'U' }}
                  </span>
                </div>
              </div>
            </div>

            <button
              @click="closeDrawer"
              type="button"
              aria-label="Cerrar ventana"
              class="w-9 h-9 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer flex-shrink-0"
            >
              <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <!-- Navigation Tabs with Live Error Indicators -->
          <div class="px-6 py-2.5 bg-slate-50/90 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto flex-shrink-0">
            <button
              v-for="tab in drawerTabs"
              :key="tab.id"
              @click="activeTab = tab.id"
              type="button"
              :class="[
                activeTab === tab.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-xs border border-slate-200 dark:border-slate-700'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/50 border border-transparent',
                'px-3.5 py-2 rounded-lg text-xs flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap'
              ]"
            >
              <ui-icon :name="tab.icon" size="xs" />
              <span>{{ tab.label }}</span>
              <span
                v-if="tabErrorCounts[tab.id] > 0"
                class="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold bg-rose-600 text-white tabular-nums"
              >
                {{ tabErrorCounts[tab.id] }}
              </span>
            </button>
          </div>

          <!-- Form Body -->
          <form @submit.prevent="saveStudent" novalidate class="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div class="flex-1 overflow-y-auto p-6 space-y-5 text-xs sm:text-sm">

              <!-- Validation Summary Alert if Submit Failed -->
              <div
                v-if="totalErrorsCount > 0"
                class="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/70 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2.5"
              >
                <ui-icon name="alertTriangle" size="sm" class="flex-shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                <div>
                  <p class="font-semibold">Hay {{ totalErrorsCount }} {{ totalErrorsCount === 1 ? 'campo por corregir' : 'campos por corregir' }} antes de guardar</p>
                  <p class="text-rose-700/90 dark:text-rose-300/90 mt-0.5">Revise las pestañas señaladas en rojo y complete los datos requeridos con el formato correcto.</p>
                </div>
              </div>

              <!-- TAB 1: ACADÉMICO -->
              <div v-show="activeTab === 'academic'" class="space-y-4">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <!-- Student ID -->
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Matrícula ID / Cédula Escolar <span class="text-rose-600">*</span>
                    </label>
                    <input
                      v-model="form.student_id"
                      @input="sanitizeStudentIdInput"
                      type="text"
                      maxlength="32"
                      placeholder="Ej: SL-2627-097"
                      :class="fieldClass('student_id', 'font-mono uppercase tabular-nums')"
                    />
                    <p v-if="errors.student_id" class="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{{ errors.student_id }}</p>
                    <p v-else class="text-[11px] text-slate-400 mt-1">Solo letras, números y guiones.</p>
                  </div>

                  <!-- Admission Date -->
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Fecha de Inscripción <span class="text-rose-600">*</span>
                    </label>
                    <input
                      v-model="form.admission_date"
                      @change="clearFieldError('admission_date')"
                      type="date"
                      min="2000-01-01"
                      :max="maxAdmissionDate"
                      :class="fieldClass('admission_date', 'cursor-pointer tabular-nums')"
                    />
                    <p v-if="errors.admission_date" class="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{{ errors.admission_date }}</p>
                  </div>

                  <!-- Grade -->
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Grado / Año Escolar <span class="text-rose-600">*</span>
                    </label>
                    <select
                      v-model="form.grade"
                      @change="clearFieldError('grade')"
                      :class="fieldClass('grade', 'cursor-pointer')"
                    >
                      <option value="" disabled>Seleccione grado o año...</option>
                      <option v-for="g in canonicalGrades" :key="g" :value="g">{{ g }}</option>
                    </select>
                    <p v-if="errors.grade" class="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{{ errors.grade }}</p>
                  </div>

                  <!-- Section -->
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Sección Asignada <span class="text-rose-600">*</span>
                    </label>
                    <select
                      v-model="form.section"
                      @change="clearFieldError('section')"
                      :class="fieldClass('section', 'cursor-pointer')"
                    >
                      <option value="U">Única</option>
                      <option value="A">Sección A</option>
                      <option value="B">Sección B</option>
                      <option value="C">Sección C</option>
                    </select>
                    <p v-if="errors.section" class="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{{ errors.section }}</p>
                  </div>

                  <!-- Status -->
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Estado en Matrícula <span class="text-rose-600">*</span>
                    </label>
                    <select
                      v-model="form.status"
                      :class="fieldClass('status', 'cursor-pointer')"
                    >
                      <option value="active">Activo (Cursante)</option>
                      <option value="inactive">Inactivo / En Reserva</option>
                    </select>
                  </div>

                  <!-- Scholarship -->
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Beca o Exoneración
                    </label>
                    <select
                      v-model="form.scholarship"
                      :class="fieldClass('scholarship', 'cursor-pointer')"
                    >
                      <option :value="false">Sin beca (Regular)</option>
                      <option :value="true">Becado</option>
                    </select>
                  </div>
                </div>

                <!-- Notes -->
                <div>
                  <div class="flex items-center justify-between mb-1.5">
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Notas u Observaciones Académicas
                    </label>
                    <span class="text-[11px] text-slate-400 tabular-nums">{{ (form.notes || '').length }}/500</span>
                  </div>
                  <textarea
                    v-model="form.notes"
                    rows="2"
                    maxlength="500"
                    placeholder="Detalles sobre historial previo, plantel de procedencia u observaciones..."
                    :class="fieldClass('notes')"
                  />
                </div>
              </div>

              <!-- TAB 2: DATOS PERSONALES -->
              <div v-show="activeTab === 'personal'" class="space-y-4">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <!-- First Name -->
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Primer Nombre <span class="text-rose-600">*</span>
                    </label>
                    <input
                      v-model="form.first_name"
                      @input="sanitizeNameField('first_name')"
                      type="text"
                      maxlength="80"
                      placeholder="Ej: Alejandro"
                      :class="fieldClass('first_name')"
                    />
                    <p v-if="errors.first_name" class="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{{ errors.first_name }}</p>
                  </div>

                  <!-- Middle Name -->
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Segundo Nombre
                    </label>
                    <input
                      v-model="form.middle_name"
                      @input="sanitizeNameField('middle_name')"
                      type="text"
                      maxlength="80"
                      placeholder="Ej: José (opcional)"
                      :class="fieldClass('middle_name')"
                    />
                    <p v-if="errors.middle_name" class="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{{ errors.middle_name }}</p>
                  </div>

                  <!-- Last Name -->
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Apellidos <span class="text-rose-600">*</span>
                    </label>
                    <input
                      v-model="form.last_name"
                      @input="sanitizeNameField('last_name')"
                      type="text"
                      maxlength="100"
                      placeholder="Ej: Paredes Mendoza"
                      :class="fieldClass('last_name')"
                    />
                    <p v-if="errors.last_name" class="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{{ errors.last_name }}</p>
                  </div>

                  <!-- National ID / Cédula -->
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Cédula de Identidad / Cédula Escolar
                    </label>
                    <input
                      v-model="form.national_id"
                      @input="sanitizeNationalIdInput"
                      type="text"
                      inputmode="numeric"
                      maxlength="17"
                      placeholder="Solo dígitos (Ej: 11816204308 o V-32456789)"
                      :class="fieldClass('national_id', 'font-mono tabular-nums')"
                    />
                    <p v-if="errors.national_id" class="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{{ errors.national_id }}</p>
                    <p v-else class="text-[11px] text-slate-400 mt-1">Admite dígitos numéricos o prefijo V-, E-, P-.</p>
                  </div>

                  <!-- Date of Birth (REQUIRED) -->
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Fecha de Nacimiento <span class="text-rose-600">*</span>
                    </label>
                    <input
                      v-model="form.date_of_birth"
                      @change="clearFieldError('date_of_birth')"
                      type="date"
                      min="1995-01-01"
                      :max="todayIso"
                      :class="fieldClass('date_of_birth', 'cursor-pointer tabular-nums')"
                    />
                    <p v-if="errors.date_of_birth" class="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{{ errors.date_of_birth }}</p>
                  </div>

                  <!-- Calculated Age (READ-ONLY VIEW FIELD) -->
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Edad del Estudiante <span class="text-[11px] font-normal text-slate-400">(solo vista)</span>
                    </label>
                    <div
                      class="w-full px-3.5 py-2.5 bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 flex items-center justify-between select-none"
                      aria-readonly="true"
                      title="Calculada automáticamente según la fecha de nacimiento"
                    >
                      <span class="font-semibold tabular-nums">
                        {{ calculatedAgeDisplay }}
                      </span>
                      <span class="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                        Automática
                      </span>
                    </div>
                  </div>

                  <!-- Sexo / Género (REQUIRED) -->
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Sexo <span class="text-rose-600">*</span>
                    </label>
                    <select
                      v-model="form.gender"
                      @change="clearFieldError('gender')"
                      :class="fieldClass('gender', 'cursor-pointer')"
                    >
                      <option value="" disabled>Seleccione sexo...</option>
                      <option value="female">Femenino</option>
                      <option value="male">Masculino</option>
                    </select>
                    <p v-if="errors.gender" class="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{{ errors.gender }}</p>
                  </div>

                  <!-- Mobile Phone (NUMERIC ONLY) -->
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Teléfono Móvil
                    </label>
                    <input
                      v-model="form.phone_mobile"
                      @input="sanitizePhoneField('phone_mobile')"
                      type="tel"
                      inputmode="numeric"
                      maxlength="15"
                      placeholder="Solo números (Ej: 04141234567)"
                      :class="fieldClass('phone_mobile', 'font-mono tabular-nums')"
                    />
                    <p v-if="errors.phone_mobile" class="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{{ errors.phone_mobile }}</p>
                    <p v-else class="text-[11px] text-slate-400 mt-1">Solo dígitos numéricos (10 a 15 dígitos).</p>
                  </div>

                  <!-- Email -->
                  <div class="sm:col-span-2">
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Correo Electrónico Personal
                    </label>
                    <input
                      v-model="form.email_personal"
                      @input="clearFieldError('email_personal')"
                      type="email"
                      maxlength="120"
                      placeholder="alumno@ejemplo.com (opcional)"
                      :class="fieldClass('email_personal')"
                    />
                    <p v-if="errors.email_personal" class="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{{ errors.email_personal }}</p>
                  </div>
                </div>

                <!-- Address -->
                <div>
                  <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Dirección de Habitación
                  </label>
                  <input
                    v-model="form.address_line1"
                    type="text"
                    maxlength="250"
                    placeholder="Calle, avenida, edificio o urbanización"
                    :class="fieldClass('address_line1')"
                  />
                </div>
              </div>

              <!-- TAB 3: SALUD & MÉDICO -->
              <div v-show="activeTab === 'health'" class="space-y-4">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <!-- Blood Type -->
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Grupo Sanguíneo y Factor Rh
                    </label>
                    <select
                      v-model="form.blood_type"
                      :class="fieldClass('blood_type', 'cursor-pointer font-mono text-xs')"
                    >
                      <option value="unknown">Desconocido / Por evaluar</option>
                      <option value="O+">O Positivo (O+)</option>
                      <option value="O-">O Negativo (O-)</option>
                      <option value="A+">A Positivo (A+)</option>
                      <option value="A-">A Negativo (A-)</option>
                      <option value="B+">B Positivo (B+)</option>
                      <option value="B-">B Negativo (B-)</option>
                      <option value="AB+">AB Positivo (AB+)</option>
                      <option value="AB-">AB Negativo (AB-)</option>
                    </select>
                  </div>

                  <!-- Doctor Phone (NUMERIC ONLY) -->
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Teléfono del Médico Tratante
                    </label>
                    <input
                      v-model="form.doctor_phone"
                      @input="sanitizePhoneField('doctor_phone')"
                      type="tel"
                      inputmode="numeric"
                      maxlength="15"
                      placeholder="Solo números (Ej: 04125551234)"
                      :class="fieldClass('doctor_phone', 'font-mono tabular-nums')"
                    />
                    <p v-if="errors.doctor_phone" class="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{{ errors.doctor_phone }}</p>
                  </div>
                </div>

                <!-- Allergies -->
                <div>
                  <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Alergias Conocidas (Alimentos, Medicamentos)
                  </label>
                  <input
                    v-model="form.allergies"
                    type="text"
                    maxlength="250"
                    placeholder="Ej: Penicilina, mariscos, polen (o 'Ninguna')"
                    :class="fieldClass('allergies')"
                  />
                </div>

                <!-- Medical conditions -->
                <div>
                  <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Condiciones Médicas o Diagnósticos
                  </label>
                  <textarea
                    v-model="form.medical_conditions"
                    rows="2"
                    maxlength="400"
                    placeholder="Ej: Asma bronquial, rinitis alérgica, etc."
                    :class="fieldClass('medical_conditions')"
                  />
                </div>

                <!-- Medications -->
                <div>
                  <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Medicamentos Recetados
                  </label>
                  <input
                    v-model="form.medications"
                    type="text"
                    maxlength="250"
                    placeholder="Ej: Salbutamol inhalador si presenta crisis"
                    :class="fieldClass('medications')"
                  />
                </div>
              </div>

              <!-- TAB 4: EMERGENCIA / REPRESENTANTE (REQUIRED) -->
              <div v-show="activeTab === 'emergency'" class="space-y-4">
                <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                  Los datos del contacto de emergencia (Padre, Madre o Representante Legal) y su teléfono numérico son obligatorios para resguardo del estudiante.
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <!-- Emergency Contact Name (REQUIRED) -->
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Nombre del Contacto de Emergencia <span class="text-rose-600">*</span>
                    </label>
                    <input
                      v-model="form.emergency_contact_name"
                      @input="sanitizeNameField('emergency_contact_name')"
                      type="text"
                      maxlength="120"
                      placeholder="Ej: María Mendoza"
                      :class="fieldClass('emergency_contact_name')"
                    />
                    <p v-if="errors.emergency_contact_name" class="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{{ errors.emergency_contact_name }}</p>
                  </div>

                  <!-- Relationship (REQUIRED) -->
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Parentesco / Relación <span class="text-rose-600">*</span>
                    </label>
                    <select
                      v-model="form.emergency_contact_rel"
                      @change="clearFieldError('emergency_contact_rel')"
                      :class="fieldClass('emergency_contact_rel', 'cursor-pointer')"
                    >
                      <option value="" disabled>Seleccione parentesco...</option>
                      <option value="Madre">Madre</option>
                      <option value="Padre">Padre</option>
                      <option value="Representante">Representante</option>
                      <option value="Abuelo/a">Abuelo/a</option>
                      <option value="Tío/a">Tío/a</option>
                      <option value="Tutor Legal">Tutor Legal</option>
                      <option value="Otro">Otro</option>
                    </select>
                    <p v-if="errors.emergency_contact_rel" class="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{{ errors.emergency_contact_rel }}</p>
                  </div>

                  <!-- Emergency Phone (REQUIRED & NUMERIC ONLY) -->
                  <div class="sm:col-span-2">
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Teléfono de Contacto Inmediato <span class="text-rose-600">*</span>
                    </label>
                    <input
                      v-model="form.emergency_contact_phone"
                      @input="sanitizePhoneField('emergency_contact_phone')"
                      type="tel"
                      inputmode="numeric"
                      maxlength="15"
                      placeholder="Solo números (Ej: 04249876543)"
                      :class="fieldClass('emergency_contact_phone', 'font-mono tabular-nums')"
                    />
                    <p v-if="errors.emergency_contact_phone" class="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{{ errors.emergency_contact_phone }}</p>
                    <p v-else class="text-[11px] text-slate-400 mt-1">Obligatorio · Solo dígitos numéricos (10 a 15 dígitos).</p>
                  </div>
                </div>
              </div>
            </div>

            <!-- Modal Footer -->
            <div class="flex-shrink-0 px-6 py-4 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div class="text-xs text-slate-500 dark:text-slate-400">
                <span>Sección: </span>
                <strong class="font-medium text-slate-700 dark:text-slate-200">{{ drawerTabs.find(t => t.id === activeTab)?.label }}</strong>
                <span class="hidden sm:inline text-slate-400"> · <span class="text-rose-600">*</span> obligatorios</span>
              </div>

              <div class="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  @click="closeDrawer"
                  class="px-4 py-2 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  :disabled="isSubmitting"
                  class="btn-primary inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-medium rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <div v-if="isSubmitting" class="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <ui-icon v-else name="check" size="sm" />
                  <span>{{ isSubmitting ? 'Guardando...' : (editingStudent ? 'Actualizar Expediente' : 'Guardar en Matrícula') }}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- SOFT DISABLE CONFIRMATION MODAL (Admin & Control de Estudios Only) -->
    <Teleport to="body">
      <div
        v-if="studentToDisable && canManageStudents"
        class="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-[2px]"
        @click.self="studentToDisable = null"
      >
        <div class="relative w-full max-w-md bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl p-6 text-center">
          <div class="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex items-center justify-center mx-auto mb-4 text-amber-700 dark:text-amber-400">
            <ui-icon name="alertTriangle" size="md" />
          </div>

          <h3 class="font-display font-semibold text-lg text-slate-900 dark:text-white">
            ¿Deshabilitar estudiante?
          </h3>

          <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
            ¿Desea pasar a estado inactivo a <strong class="text-slate-900 dark:text-white">{{ studentToDisable.full_name }}</strong>
            (<span class="font-mono">{{ studentToDisable.student_id }}</span>)?
          </p>

          <div class="mt-4 p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-600 dark:text-slate-300 text-left leading-relaxed">
            <strong class="text-slate-800 dark:text-slate-100">Conservación de datos:</strong> El expediente no se elimina físicamente. Sus calificaciones, asistencias e historial permanecerán intactos para auditoría.
          </div>

          <div class="mt-6 flex items-center justify-center gap-3">
            <button
              @click="studentToDisable = null"
              type="button"
              class="px-4 py-2 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              @click="executeDisableStudent"
              type="button"
              class="px-5 py-2 text-xs sm:text-sm font-medium bg-amber-600 hover:bg-amber-700 text-white rounded-xl transition-colors cursor-pointer"
            >
              Sí, deshabilitar
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, reactive, watch, onMounted, onUnmounted } from 'vue'
import { useToast } from '~/composables/useToast'
import { useAuthStore } from '~/stores/auth'
import { useInstitution } from '~/composables/useInstitution'
import { resolvePhotoUrl } from '~/composables/usePhotoUrl'
import { useTextFormat } from '~/composables/useTextFormat'
import { useSearchFilter } from '~/composables/useSearchFilter'

const { formatPersonName } = useTextFormat()
const { matchesSearchTokens } = useSearchFilter()

const toast = useToast()
import { useLanguage } from '~/composables/useLanguage'

const { t } = useLanguage()
const authStore = useAuthStore()
const route = useRoute()
const { institution } = useInstitution()
const config = useRuntimeConfig()
const apiBase = config.public.apiBase || 'http://localhost:3031'

const viewMode = ref('grid')
const search = ref('')
const filterGrade = ref('')
const filterStatus = ref('')
const showDrawer = ref(false)
const editingStudent = ref(null)
const studentToDisable = ref(null)
const isLoading = ref(false)
const isSubmitting = ref(false)
const activeTab = ref('academic')

const drawerTabs = [
  { id: 'academic', label: 'Académico', icon: 'students' },
  { id: 'personal', label: 'Personal', icon: 'user' },
  { id: 'health', label: 'Salud', icon: 'shieldCheck' },
  { id: 'emergency', label: 'Emergencia', icon: 'phone' }
]

const canonicalGrades = [
  'Educación Inicial',
  '1er Grado', '2do Grado', '3er Grado',
  '4to Grado', '5to Grado', '6to Grado',
  '1er Año', '2do Año', '3er Año', '4to Año', '5to Año'
]

const NAME_REGEX = /^[A-Za-zÁÉÍÓÚáéíóúÜüÑñ\s'.-]+$/
const STUDENT_ID_REGEX = /^[A-Z0-9-]{3,32}$/
const NATIONAL_ID_REGEX = /^([VEP]-?)?[0-9]{5,15}$/i
const PHONE_DIGITS_REGEX = /^[0-9]{10,15}$/
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const todayIso = computed(() => new Date().toISOString().slice(0, 10))
const maxAdmissionDate = computed(() => {
  const d = new Date()
  d.setFullYear(d.getFullYear() + 1)
  return d.toISOString().slice(0, 10)
})

const normalizeIsoDate = (val) => {
  if (!val) return ''
  const str = String(val).trim()
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/)
  if (match) return match[1]
  const parsed = new Date(str)
  if (isNaN(parsed.getTime())) return ''
  return parsed.toISOString().slice(0, 10)
}

const computeExactAge = (dobStr) => {
  const iso = normalizeIsoDate(dobStr)
  if (!iso) return null
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return null
  const now = new Date()
  const dob = new Date(y, m - 1, d)
  if (dob.getTime() > now.getTime()) return null
  let age = now.getFullYear() - y
  const monthDiff = now.getMonth() - (m - 1)
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < d)) {
    age--
  }
  return age >= 0 && age <= 120 ? age : null
}

const form = ref({
  student_id: '',
  admission_date: new Date().toISOString().slice(0, 10),
  first_name: '',
  middle_name: '',
  last_name: '',
  national_id: '',
  date_of_birth: '',
  gender: '',
  grade: '1er Grado',
  section: 'U',
  phone_mobile: '',
  email_personal: '',
  blood_type: 'unknown',
  doctor_phone: '',
  allergies: '',
  medical_conditions: '',
  medications: '',
  emergency_contact_name: '',
  emergency_contact_rel: 'Representante',
  emergency_contact_phone: '',
  status: 'active',
  scholarship: false,
  notes: '',
  address_line1: ''
})

// Reactive field-level error messages
const errors = reactive({
  student_id: '',
  admission_date: '',
  grade: '',
  section: '',
  first_name: '',
  middle_name: '',
  last_name: '',
  national_id: '',
  date_of_birth: '',
  gender: '',
  phone_mobile: '',
  email_personal: '',
  doctor_phone: '',
  emergency_contact_name: '',
  emergency_contact_rel: '',
  emergency_contact_phone: ''
})

const FIELD_TAB_MAP = {
  student_id: 'academic',
  admission_date: 'academic',
  grade: 'academic',
  section: 'academic',
  first_name: 'personal',
  middle_name: 'personal',
  last_name: 'personal',
  national_id: 'personal',
  date_of_birth: 'personal',
  gender: 'personal',
  phone_mobile: 'personal',
  email_personal: 'personal',
  doctor_phone: 'health',
  emergency_contact_name: 'emergency',
  emergency_contact_rel: 'emergency',
  emergency_contact_phone: 'emergency'
}

const clearFieldError = (field) => {
  if (field in errors) errors[field] = ''
}

const resetErrors = () => {
  for (const key of Object.keys(errors)) {
    errors[key] = ''
  }
}

const tabErrorCounts = computed(() => {
  const counts = { academic: 0, personal: 0, health: 0, emergency: 0 }
  for (const [field, msg] of Object.entries(errors)) {
    if (msg && FIELD_TAB_MAP[field]) {
      counts[FIELD_TAB_MAP[field]]++
    }
  }
  return counts
})

const totalErrorsCount = computed(() =>
  Object.values(errors).filter(Boolean).length
)

const calculatedAgeDisplay = computed(() => {
  const age = computeExactAge(form.value.date_of_birth)
  if (age === null) return 'Ingrese fecha de nacimiento'
  return `${age} ${age === 1 ? 'año' : 'años'}`
})

const fieldClass = (field, extra = '') => [
  'w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 transition-colors',
  errors[field]
    ? 'border-rose-500 ring-1 ring-rose-500/30 focus:ring-rose-500/20 focus:border-rose-500'
    : 'border-slate-200 dark:border-slate-700 focus:ring-blue-900/15 focus:border-slate-400 dark:focus:border-slate-500',
  extra
]

// Live Input Protection Sanitizers
const sanitizeStudentIdInput = () => {
  form.value.student_id = String(form.value.student_id || '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 32)
  clearFieldError('student_id')
}

const sanitizeNameField = (field) => {
  form.value[field] = String(form.value[field] || '')
    .replace(/[^A-Za-zÁÉÍÓÚáéíóúÜüÑñ\s'.-]/g, '')
  clearFieldError(field)
}

const sanitizePhoneField = (field) => {
  form.value[field] = String(form.value[field] || '')
    .replace(/\D/g, '')
    .slice(0, 15)
  clearFieldError(field)
}

const sanitizeNationalIdInput = () => {
  let raw = String(form.value.national_id || '').toUpperCase().replace(/[^VEP0-9-]/g, '')
  const prefixMatch = raw.match(/^([VEP])(-?)(.*)$/)
  if (prefixMatch) {
    const digits = prefixMatch[3].replace(/\D/g, '').slice(0, 15)
    raw = `${prefixMatch[1]}${prefixMatch[2] || '-'}${digits}`
  } else {
    raw = raw.replace(/\D/g, '').slice(0, 15)
  }
  form.value.national_id = raw
  clearFieldError('national_id')
}

// Role & Permissions
const userRole = computed(() => authStore.userRole || authStore.user?.role || '')
const canManageStudents = computed(() => ['admin', 'control_estudio'].includes(userRole.value))
const isTeacher = computed(() => userRole.value === 'teacher')

// Students State
const students = ref([])

// Grade Filter Options: Teachers ONLY see grades present in their scoped student roster
const filterGradeOptions = computed(() => {
  if (canManageStudents.value) {
    return canonicalGrades
  }
  const presentSet = new Set(students.value.map(s => s.grade).filter(Boolean))
  const ordered = canonicalGrades.filter(g => presentSet.has(g))
  for (const g of presentSet) {
    if (!ordered.includes(g)) ordered.push(g)
  }
  return ordered
})

// Metrics
const totalStudents = computed(() => students.value.length)
const activeStudentsCount = computed(() => students.value.filter(s => s.status === 'active').length)
const inactiveStudentsCount = computed(() => students.value.filter(s => s.status !== 'active').length)
const uniqueGradesCount = computed(() => new Set(students.value.map(s => s.grade).filter(Boolean)).size)

const sessionCookie = useCookie('session_token')

const getAuthHeaders = () => {
  const token = sessionCookie.value || (import.meta.client ? sessionStorage.getItem('token') : null)
  const headers = { 'X-Client-Time': new Date().toISOString() }
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

const mapStudent = (s) => {
  const computedName = `${s.first_name || ''} ${s.last_name || ''}`.trim()
  const fullName = s.full_name || computedName || 'Estudiante'
  const initials = fullName.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'ES'

  const age = computeExactAge(s.date_of_birth)

  let formattedDate = '—'
  const admIso = normalizeIsoDate(s.admission_date)
  if (admIso) {
    const [y, m, d] = admIso.split('-').map(Number)
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
    formattedDate = `${d} ${months[m - 1]} ${y}`
  }

  let grade = s.grade
  let section = s.section || 'U'
  if (!grade && s.notes) {
    const match = s.notes.match(/([^|]+(?:grado|año|inicial|preescolar))\s*-\s*Sección\s*([A-Za-z])/i)
    if (match) {
      grade = match[1].trim()
      section = match[2].trim().toUpperCase()
    }
  }

  return {
    ...s,
    full_name: fullName,
    initials,
    age,
    grade: grade || '1er Grado',
    section,
    status: s.status || 'active',
    formatted_admission_date: formattedDate
  }
}

const fetchStudents = async () => {
  isLoading.value = true
  try {
    const headers = getAuthHeaders()
    const res = await $fetch(`${apiBase}/students?$limit=500`, { headers })
    if (res && res.data) {
      students.value = res.data.map(mapStudent)
    } else if (Array.isArray(res)) {
      students.value = res.map(mapStudent)
    } else {
      students.value = []
    }
  } catch (err) {
    console.error('Error al consultar estudiantes:', err)
    toast.error('No se pudo conectar con el servicio de estudiantes.', 'Error de conexión')
    students.value = []
  } finally {
    isLoading.value = false
  }
}

const normalizeLocalSearch = (str) =>
  String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

const filteredStudents = computed(() => {
  return students.value.filter(s => {
    const matchesSearch = matchesSearchTokens(
      [s.full_name, s.first_name, s.middle_name, s.last_name, s.student_id, s.national_id, s.grade, s.class_name],
      search.value
    )
    const matchesGrade = !filterGrade.value || s.grade === filterGrade.value
    const matchesStatus = !filterStatus.value ||
      (filterStatus.value === 'active' ? s.status === 'active' : s.status !== 'active')

    return matchesSearch && matchesGrade && matchesStatus
  })
})

// Modal Actions (Admin & Control de Estudios ONLY)
const openCreateDrawer = () => {
  if (!canManageStudents.value) return
  resetErrors()
  activeTab.value = 'academic'
  editingStudent.value = null
  form.value = {
    student_id: `SL-2627-${Math.floor(500 + Math.random() * 499)}`,
    admission_date: new Date().toISOString().slice(0, 10),
    first_name: '',
    middle_name: '',
    last_name: '',
    national_id: '',
    date_of_birth: '',
    gender: '',
    grade: canonicalGrades[0],
    section: 'U',
    phone_mobile: '',
    email_personal: '',
    blood_type: 'unknown',
    doctor_phone: '',
    allergies: '',
    medical_conditions: '',
    medications: '',
    emergency_contact_name: '',
    emergency_contact_rel: 'Madre',
    emergency_contact_phone: '',
    status: 'active',
    scholarship: false,
    notes: '',
    address_line1: ''
  }
  showDrawer.value = true
}

const openEditDrawer = (student) => {
  if (!canManageStudents.value) return
  resetErrors()
  activeTab.value = 'academic'
  editingStudent.value = student

  const normalizedGender = ['male', 'female'].includes(String(student.gender || '').toLowerCase())
    ? String(student.gender).toLowerCase()
    : ''

  form.value = {
    ...student,
    student_id: student.student_id || '',
    admission_date: normalizeIsoDate(student.admission_date) || new Date().toISOString().slice(0, 10),
    date_of_birth: normalizeIsoDate(student.date_of_birth),
    gender: normalizedGender,
    grade: student.grade || canonicalGrades[0],
    section: student.section || 'U',
    status: student.status === 'active' ? 'active' : 'inactive',
    scholarship: Boolean(student.scholarship),
    blood_type: student.blood_type || 'unknown',
    phone_mobile: String(student.phone_mobile || '').replace(/\D/g, ''),
    doctor_phone: String(student.doctor_phone || '').replace(/\D/g, ''),
    emergency_contact_name: student.emergency_contact_name || '',
    emergency_contact_rel: student.emergency_contact_rel || '',
    emergency_contact_phone: String(student.emergency_contact_phone || '').replace(/\D/g, ''),
    middle_name: student.middle_name || '',
    national_id: student.national_id || '',
    email_personal: student.email_personal || '',
    address_line1: student.address_line1 || '',
    allergies: student.allergies || '',
    medical_conditions: student.medical_conditions || '',
    medications: student.medications || '',
    notes: student.notes || ''
  }
  showDrawer.value = true
}

const closeDrawer = () => {
  showDrawer.value = false
  editingStudent.value = null
  resetErrors()
}

// Strict Multi-Tab Validation
const validateForm = () => {
  resetErrors()
  let firstErrorTab = null
  const setErr = (field, message) => {
    errors[field] = message
    if (!firstErrorTab) firstErrorTab = FIELD_TAB_MAP[field]
  }

  // Tab 1: Académico
  const sid = String(form.value.student_id || '').trim().toUpperCase()
  if (!sid) {
    setErr('student_id', 'La Matrícula ID es obligatoria.')
  } else if (!STUDENT_ID_REGEX.test(sid)) {
    setErr('student_id', 'Solo letras, números y guiones (3 a 32 caracteres).')
  }

  const admIso = normalizeIsoDate(form.value.admission_date)
  if (!admIso) {
    setErr('admission_date', 'La fecha de inscripción es obligatoria.')
  }

  if (!form.value.grade || !canonicalGrades.includes(form.value.grade)) {
    setErr('grade', 'Seleccione un grado o año escolar válido.')
  }

  if (!form.value.section) {
    setErr('section', 'Seleccione una sección.')
  }

  // Tab 2: Personal
  const fn = String(form.value.first_name || '').trim()
  if (!fn || fn.length < 2) {
    setErr('first_name', 'El primer nombre es obligatorio (mínimo 2 caracteres).')
  } else if (!NAME_REGEX.test(fn)) {
    setErr('first_name', 'Solo se permiten letras y espacios (sin números).')
  }

  const mn = String(form.value.middle_name || '').trim()
  if (mn && !NAME_REGEX.test(mn)) {
    setErr('middle_name', 'Solo se permiten letras y espacios.')
  }

  const ln = String(form.value.last_name || '').trim()
  if (!ln || ln.length < 2) {
    setErr('last_name', 'Los apellidos son obligatorios (mínimo 2 caracteres).')
  } else if (!NAME_REGEX.test(ln)) {
    setErr('last_name', 'Solo se permiten letras y espacios (sin números).')
  }

  const cid = String(form.value.national_id || '').trim()
  if (cid && !NATIONAL_ID_REGEX.test(cid)) {
    setErr('national_id', 'Ingrese solo dígitos (5 a 15) o prefijo V-, E-, P- seguido de números.')
  }

  const dobIso = normalizeIsoDate(form.value.date_of_birth)
  if (!dobIso) {
    setErr('date_of_birth', 'La fecha de nacimiento es obligatoria.')
  } else {
    const computedAge = computeExactAge(dobIso)
    if (computedAge === null) {
      setErr('date_of_birth', 'La fecha de nacimiento no puede ser futura.')
    } else if (computedAge < 2 || computedAge > 25) {
      setErr('date_of_birth', 'La edad escolar debe estar comprendida entre 2 y 25 años.')
    }
  }

  if (!['male', 'female'].includes(form.value.gender)) {
    setErr('gender', 'Debe seleccionar el sexo del estudiante.')
  }

  const pm = String(form.value.phone_mobile || '').trim()
  if (pm && !PHONE_DIGITS_REGEX.test(pm)) {
    setErr('phone_mobile', 'Debe contener entre 10 y 15 dígitos numéricos.')
  }

  const em = String(form.value.email_personal || '').trim()
  if (em && !EMAIL_REGEX.test(em)) {
    setErr('email_personal', 'Ingrese un correo electrónico válido.')
  }

  // Tab 3: Salud
  const dp = String(form.value.doctor_phone || '').trim()
  if (dp && !PHONE_DIGITS_REGEX.test(dp)) {
    setErr('doctor_phone', 'Debe contener entre 10 y 15 dígitos numéricos.')
  }

  // Tab 4: Emergencia (Requerido)
  const ecName = String(form.value.emergency_contact_name || '').trim()
  if (!ecName || ecName.length < 3) {
    setErr('emergency_contact_name', 'El nombre del contacto de emergencia es obligatorio.')
  } else if (!NAME_REGEX.test(ecName)) {
    setErr('emergency_contact_name', 'Solo se permiten letras y espacios.')
  }

  if (!form.value.emergency_contact_rel) {
    setErr('emergency_contact_rel', 'Debe seleccionar el parentesco (Madre, Padre, Representante, etc.).')
  }

  const ecPhone = String(form.value.emergency_contact_phone || '').trim()
  if (!ecPhone) {
    setErr('emergency_contact_phone', 'El teléfono de contacto inmediato es obligatorio.')
  } else if (!PHONE_DIGITS_REGEX.test(ecPhone)) {
    setErr('emergency_contact_phone', 'Debe contener entre 10 y 15 dígitos numéricos.')
  }

  if (firstErrorTab) {
    activeTab.value = firstErrorTab
    return false
  }
  return true
}

const saveStudent = async () => {
  if (!canManageStudents.value) return
  if (!validateForm()) {
    toast.error('Revise los campos señalados en rojo antes de guardar.', 'Validación requerida')
    return
  }

  isSubmitting.value = true
  const headers = getAuthHeaders()

  const payload = {
    student_id: form.value.student_id.trim().toUpperCase(),
    admission_date: form.value.admission_date,
    grade: form.value.grade,
    section: form.value.section,
    status: form.value.status,
    scholarship: Boolean(form.value.scholarship),
    notes: form.value.notes,
    first_name: form.value.first_name.trim(),
    middle_name: form.value.middle_name?.trim() || null,
    last_name: form.value.last_name.trim(),
    national_id: form.value.national_id?.trim() || null,
    date_of_birth: form.value.date_of_birth,
    gender: form.value.gender,
    phone_mobile: form.value.phone_mobile?.trim() || null,
    email_personal: form.value.email_personal?.trim() || null,
    address_line1: form.value.address_line1?.trim() || null,
    blood_type: form.value.blood_type || 'unknown',
    doctor_phone: form.value.doctor_phone?.trim() || null,
    allergies: form.value.allergies?.trim() || null,
    medical_conditions: form.value.medical_conditions?.trim() || null,
    medications: form.value.medications?.trim() || null,
    emergency_contact_name: form.value.emergency_contact_name.trim(),
    emergency_contact_rel: form.value.emergency_contact_rel,
    emergency_contact_phone: form.value.emergency_contact_phone.trim()
  }

  try {
    if (editingStudent.value) {
      await $fetch(`${apiBase}/students/${editingStudent.value.id}`, {
        method: 'PATCH',
        headers,
        body: payload
      })

      toast.success(
        `Expediente de ${payload.first_name} ${payload.last_name} actualizado correctamente.`,
        'Expediente actualizado'
      )
    } else {
      const created = await $fetch(`${apiBase}/students`, {
        method: 'POST',
        headers,
        body: payload
      })

      toast.success(
        `Estudiante ${created.first_name || payload.first_name} ${created.last_name || payload.last_name} inscrito correctamente.`,
        'Inscripción registrada'
      )
    }

    await fetchStudents()
    closeDrawer()
  } catch (err) {
    console.error('Error al guardar estudiante:', err)
    const msg = err.data?.message || err.message || 'No se pudo guardar el expediente en el servidor.'
    toast.error(msg, 'Error al guardar')
  } finally {
    isSubmitting.value = false
  }
}

const confirmDisableStudent = (student) => {
  if (!canManageStudents.value) return
  studentToDisable.value = student
}

const executeDisableStudent = async () => {
  if (!studentToDisable.value || !canManageStudents.value) return
  const s = studentToDisable.value

  try {
    const headers = getAuthHeaders()
    await $fetch(`${apiBase}/students/${s.id}`, {
      method: 'PATCH',
      headers,
      body: { status: 'inactive' }
    })

    toast.warning(
      `${s.full_name} pasó a estado inactivo. Su historial permanece resguardado en auditoría.`,
      'Estudiante deshabilitado'
    )
    await fetchStudents()
  } catch (err) {
    console.error('Error al deshabilitar estudiante:', err)
    toast.error(err.data?.message || 'No se pudo deshabilitar el estudiante.', 'Error')
  } finally {
    studentToDisable.value = null
  }
}

const reactivateStudent = async (student) => {
  if (!canManageStudents.value) return
  try {
    const headers = getAuthHeaders()
    await $fetch(`${apiBase}/students/${student.id}`, {
      method: 'PATCH',
      headers,
      body: { status: 'active' }
    })

    toast.success(`${student.full_name} fue reactivado en la matrícula escolar.`, 'Estudiante reactivado')
    await fetchStudents()
  } catch (err) {
    console.error('Error al reactivar estudiante:', err)
    toast.error(err.data?.message || 'No se pudo reactivar el estudiante.', 'Error')
  }
}

const handleKeyDown = (e) => {
  if (e.key === 'Escape') {
    if (studentToDisable.value) studentToDisable.value = null
    else if (showDrawer.value) closeDrawer()
  }
}

watch(() => route.query.search, (nextSearch) => {
  if (nextSearch !== undefined) {
    search.value = String(nextSearch || '')
  }
})

onMounted(() => {
  if (route.query.search) {
    search.value = String(route.query.search)
  }
  if (import.meta.client) {
    window.addEventListener('keydown', handleKeyDown)
  }
  fetchStudents()
})

onUnmounted(() => {
  if (import.meta.client) {
    window.removeEventListener('keydown', handleKeyDown)
  }
})
</script>

<style scoped>
.animate-fade-in {
  animation: fadeIn 0.2s ease-out;
}
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
