<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div>
        <div class="flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300">
            <ui-icon name="subjects" size="lg" />
          </div>
          <div>
            <h1 class="text-2xl font-bold font-display text-slate-900 dark:text-white tracking-tight">
              {{ isTeacher ? t('mySubjectsTitle') : t('manageSubjectsTitle') }}
            </h1>
            <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {{ isTeacher ? t('subjectsSubtitleTeacher') : t('subjectsSubtitleAdmin') }}
            </p>
          </div>
        </div>
      </div>

      <div class="flex items-center gap-2.5 w-full sm:w-auto">
        <button
          v-if="canManage"
          @click="openCreateModal()"
          type="button"
          data-testid="create-subject-btn"
          class="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 bg-brand-primary hover:bg-brand-primary/90 text-white font-semibold py-2.5 px-4 rounded-xl text-xs sm:text-sm transition-colors cursor-pointer"
        >
          <ui-icon name="plus" size="sm" />
          <span>{{ t('newSubject') }}</span>
        </button>
      </div>
    </div>

    <!-- KPI Summary Row -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
        <div>
          <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            {{ isTeacher ? t('assignedCourses') : t('totalSubjects') }}
          </p>
          <p class="text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">{{ totalSubjects }}</p>
        </div>
        <div class="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400">
          <ui-icon name="subjects" size="md" />
        </div>
      </div>

      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
        <div>
          <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Media General (1–20 pts)</p>
          <p class="text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">{{ quantitativeCount }}</p>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Cátedras con nota numérica</p>
        </div>
        <div class="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400">
          <ui-icon name="grades" size="md" />
        </div>
      </div>

      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
        <div>
          <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Inicial y Primaria (C/P/I)</p>
          <p class="text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">{{ qualitativeCount }}</p>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Cátedras cualitativas</p>
        </div>
        <div class="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400">
          <ui-icon name="listChecks" size="md" />
        </div>
      </div>

      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
        <div>
          <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            {{ isTeacher ? 'Secciones Activas' : 'Oficiales MPPE' }}
          </p>
          <p class="text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">
            {{ isTeacher ? classSubjects.length : mppeSubjectsCount }}
          </p>
        </div>
        <div class="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400">
          <ui-icon name="building" size="md" />
        </div>
      </div>
    </div>

    <!-- Teacher Assigned Sections Highlight -->
    <div v-if="isTeacher && classSubjects.length > 0" class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4">
      <div class="flex items-center justify-between mb-3">
        <div class="flex items-center gap-2">
          <ui-icon name="layers" size="sm" class="text-slate-500 dark:text-slate-400" />
          <h2 class="text-sm font-bold text-slate-900 dark:text-white">Carga Académica por Sección</h2>
        </div>
        <span class="text-xs text-slate-500 dark:text-slate-400">{{ classSubjects.length }} asignaciones activas</span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div
          v-for="cs in classSubjects"
          :key="cs.id"
          class="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col gap-3 min-w-0 overflow-hidden"
        >
          <div class="space-y-1 min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                {{ cs.subject_code || 'MAT' }}
              </span>
              <span class="text-sm font-bold text-slate-900 dark:text-white break-words">{{ cs.subject_name }}</span>
            </div>
            <div class="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400">
              <span>{{ cs.class_name || `${cs.grade_name || ''} ${cs.section || ''}`.trim() }}</span>
              <span>•</span>
              <span class="font-semibold text-slate-700 dark:text-slate-300">
                {{ cs.grading_mode === 'qualitative' ? 'Cualitativa · C / P / I (Primaria)' : 'Cuantitativa · 1–20 (Media General)' }}
              </span>
              <span v-if="cs.students_count !== undefined">• {{ cs.students_count }} estudiantes</span>
            </div>
          </div>
          <div class="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 w-full pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
            <NuxtLink
              to="/planning"
              class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1"
            >
              <ui-icon name="planning" size="xs" />
              <span>{{ t('navPlan') }}</span>
            </NuxtLink>
            <NuxtLink
              to="/assignments"
              class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1"
            >
              <ui-icon name="assignments" size="xs" />
              <span>{{ t('navTasks') }}</span>
            </NuxtLink>
            <NuxtLink
              to="/exams"
              class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1"
            >
              <ui-icon name="exams" size="xs" />
              <span>{{ t('navExams') }}</span>
            </NuxtLink>
            <NuxtLink
              to="/grades"
              class="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-brand-primary text-white hover:bg-brand-primary/90 inline-flex items-center justify-center gap-1"
            >
              <ui-icon name="grades" size="xs" />
              <span>{{ t('navGrades') }}</span>
            </NuxtLink>
          </div>
        </div>
      </div>
    </div>

    <!-- Grade Tabs (Admin / Coordinator / General Catalog) -->
    <div v-if="!isTeacher" class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-2 flex items-center gap-2">
      <button
        @click="prevGradeTab"
        type="button"
        class="flex-shrink-0 w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
        title="Grado anterior"
        aria-label="Grado anterior"
      >
        <ui-icon name="chevronLeft" size="sm" />
      </button>

      <div
        ref="gradeTabsRef"
        class="flex-1 flex items-center gap-1.5 overflow-x-auto py-0.5 px-1 scrollbar-none"
      >
        <button
          v-for="tab in gradeTabs"
          :key="tab.id"
          :ref="el => setTabRef(el, tab.id)"
          @click="selectGradeTab(tab.id)"
          type="button"
          :class="[
            activeGradeTab === tab.id
              ? 'bg-brand-primary text-white font-semibold border-brand-primary'
              : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800',
            'px-3 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer flex-shrink-0'
          ]"
        >
          <ui-icon :name="tab.icon" size="xs" />
          <span>{{ tab.label }}</span>
          <span
            :class="[
              activeGradeTab === tab.id ? 'bg-white/20 text-white' : 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300',
              'px-1.5 py-0.5 rounded-full text-[10px] font-bold'
            ]"
          >
            {{ tab.count }}
          </span>
        </button>
      </div>

      <button
        @click="nextGradeTab"
        type="button"
        class="flex-shrink-0 w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
        title="Siguiente grado"
        aria-label="Siguiente grado"
      >
        <ui-icon name="chevronRight" size="sm" />
      </button>
    </div>

    <!-- Search & Filter Bar -->
    <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5">
      <div class="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div class="relative flex-1 min-w-[240px]">
          <span class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <ui-icon name="search" size="sm" />
          </span>
          <input
            v-model="search"
            data-testid="subject-search-input"
            type="text"
            placeholder="Buscar materia por nombre, código o departamento..."
            class="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-primary/30 focus:border-brand-primary"
          />
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <select
            v-model="filterDepartment"
            data-testid="subject-department-filter"
            class="text-xs px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-primary/30 cursor-pointer"
          >
            <option value="">Todos los departamentos</option>
            <option v-for="dept in departmentsList" :key="dept" :value="dept">{{ dept }}</option>
          </select>

          <select
            v-model="filterMode"
            class="text-xs px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-primary/30 cursor-pointer"
          >
            <option value="">Todas las escalas</option>
            <option value="quantitative">Cuantitativa (1–20)</option>
            <option value="qualitative">Cualitativa (C / P / I)</option>
          </select>

          <div v-if="isStudent" class="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5">
            <ui-icon name="students" size="xs" />
            <span>Plan de Estudios del Estudiante</span>
          </div>
          <select
            v-else
            v-model="filterLevel"
            data-testid="subject-level-filter"
            class="text-xs px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-primary/30 cursor-pointer"
          >
            <option value="">Todos los niveles</option>
            <option value="media">Media General</option>
            <option value="primaria">Primaria</option>
            <option value="inicial">Educación Inicial</option>
          </select>

          <!-- View Toggle -->
          <div class="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
            <button
              @click="switchViewMode('grid')"
              type="button"
              :class="[viewMode === 'grid' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200', 'p-1.5 rounded-md transition-colors cursor-pointer']"
              title="Vista en cuadrícula"
            >
              <ui-icon name="layoutGrid" size="sm" />
            </button>
            <button
              @click="switchViewMode('table')"
              type="button"
              :class="[viewMode === 'table' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200', 'p-1.5 rounded-md transition-colors cursor-pointer']"
              title="Vista en tabla"
            >
              <ui-icon name="list" size="sm" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-12 text-center">
      <ui-icon name="loader" size="lg" class="animate-spin text-slate-400 mx-auto" />
      <p class="text-xs text-slate-500 dark:text-slate-400 mt-3">Cargando materias registradas...</p>
    </div>

    <!-- Empty State -->
    <div v-else-if="filteredSubjects.length === 0" class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-12 text-center">
      <div class="w-12 h-12 rounded-xl flex items-center justify-center mx-auto text-slate-500 dark:text-slate-400 mb-3">
        <ui-icon name="subjects" size="lg" />
      </div>
      <h3 class="text-sm font-bold text-slate-900 dark:text-white">No se encontraron materias</h3>
      <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
        {{ isTeacher
          ? 'No tienes asignaturas que coincidan con el filtro seleccionado.'
          : 'Ajusta los filtros de búsqueda o registra una nueva asignatura con el botón superior.'
        }}
      </p>
      <button
        v-if="canManage"
        @click="openCreateModal()"
        type="button"
        class="mt-4 px-4 py-2 bg-brand-primary hover:bg-brand-primary/90 text-white font-semibold rounded-xl text-xs transition-colors cursor-pointer inline-flex items-center gap-1.5"
      >
        <ui-icon name="plus" size="xs" />
        <span>Registrar Materia</span>
      </button>
    </div>

    <!-- GRID VIEW -->
    <div v-else-if="viewMode === 'grid'" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      <div
        v-for="subject in filteredSubjects"
        :key="subject.id"
        data-testid="subject-card"
        class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between transition-colors hover:border-slate-300 dark:hover:border-slate-700"
        :class="!subject.is_active ? 'opacity-75' : ''"
      >
        <div>
          <!-- Top badges -->
          <div class="flex items-center justify-between gap-2 mb-3">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="px-2.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg font-bold text-[11px] font-mono">
                {{ subject.code }}
              </span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                <ui-icon :name="subject.is_elective ? 'star' : 'building'" size="xs" />
                <span>{{ subject.is_elective ? 'Opcional' : 'Oficial MPPE' }}</span>
              </span>
            </div>

            <span
              :class="subject.is_active ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20' : 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20'"
              class="px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0"
            >
              {{ subject.is_active ? 'Activa' : 'Inactiva' }}
            </span>
          </div>

          <h3 class="text-base font-bold text-slate-900 dark:text-white leading-snug">
            {{ subject.name }}
          </h3>

          <p class="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed mt-1.5 min-h-[32px]">
            {{ subject.description || 'Sin descripción curricular registrada.' }}
          </p>

          <!-- Scale & Level Badges -->
          <div class="mt-3 flex flex-wrap items-center gap-1.5">
            <span class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 inline-flex items-center gap-1">
              <ui-icon name="grades" size="xs" class="text-slate-500 dark:text-slate-400" />
              <span>{{ subject.grading_mode === 'qualitative' ? 'Cualitativa · C / P / I' : 'Cuantitativa · 1–20' }}</span>
            </span>
            <span v-if="subject.class_name" class="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700">
              {{ subject.class_name }}
            </span>
          </div>

          <!-- Metadata list -->
          <div class="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <ui-icon name="students" size="xs" class="text-slate-400" />
                <span class="font-semibold text-slate-800 dark:text-slate-200 truncate">{{ formatGradeLevel(subject.grade_level) }}</span>
              </div>
              <span class="text-[11px] text-slate-500 shrink-0">{{ subject.hours_per_week || 4 }} h/sem • {{ subject.credits || 0 }} CR</span>
            </div>

            <div class="flex items-center gap-2">
              <ui-icon name="folder" size="xs" class="text-slate-400" />
              <span class="truncate">{{ subject.category_name || 'General' }}</span>
            </div>

            <div v-if="!isTeacher" class="flex items-center gap-2">
              <ui-icon name="user" size="xs" class="text-slate-400" />
              <span class="truncate" :class="subject.teacher_name ? 'text-slate-800 dark:text-slate-200 font-medium' : 'text-slate-400 italic'">
                {{ subject.teacher_name || 'Docente por asignar' }}
              </span>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          <span class="text-[11px] text-slate-400">{{ subject.education_level_label }}</span>
          <div v-if="canManage" class="flex items-center gap-1">
            <button
              @click="openEditModal(subject)"
              data-testid="edit-subject-btn"
              type="button"
              class="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              title="Editar materia"
            >
              <ui-icon name="edit" size="sm" />
            </button>
            <button
              @click="promptDeleteSubject(subject)"
              data-testid="delete-subject-btn"
              type="button"
              class="p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              title="Eliminar materia"
            >
              <ui-icon name="trash" size="sm" />
            </button>
          </div>
          <NuxtLink
            v-else-if="isTeacher"
            to="/planning"
            class="text-xs font-semibold text-brand-primary dark:text-slate-200 hover:underline inline-flex items-center gap-1"
          >
            <span>Ir a planificación</span>
            <ui-icon name="arrowRight" size="xs" />
          </NuxtLink>
        </div>
      </div>
    </div>

    <!-- TABLE VIEW -->
    <div v-else class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs sm:text-sm">
          <thead class="bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[10px] font-bold border-b border-slate-200/80 dark:border-slate-800">
            <tr>
              <th class="py-3 px-4">Código / Materia</th>
              <th class="py-3 px-4">Escala MPPE</th>
              <th class="py-3 px-4">Año / Grado</th>
              <th class="py-3 px-4">Departamento</th>
              <th v-if="!isTeacher" class="py-3 px-4">Docente</th>
              <th class="py-3 px-4 text-center">Carga</th>
              <th class="py-3 px-4 text-center">Estado</th>
              <th v-if="canManage" class="py-3 px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr
              v-for="s in filteredSubjects"
              :key="s.id"
              class="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
            >
              <td class="py-3 px-4">
                <p class="font-bold text-slate-900 dark:text-white">{{ s.name }}</p>
                <p class="font-mono text-[11px] text-slate-500 dark:text-slate-400">{{ s.code }} <span v-if="s.class_name">• {{ s.class_name }}</span></p>
              </td>
              <td class="py-3 px-4">
                <span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                  {{ s.grading_mode === 'qualitative' ? 'Cualitativa · C/P/I' : 'Cuantitativa · 1–20' }}
                </span>
              </td>
              <td class="py-3 px-4 text-xs font-semibold text-slate-800 dark:text-slate-200">
                {{ formatGradeLevel(s.grade_level) }}
              </td>
              <td class="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                {{ s.category_name || 'General' }}
              </td>
              <td v-if="!isTeacher" class="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                {{ s.teacher_name || 'Por asignar' }}
              </td>
              <td class="py-3 px-4 text-center text-xs font-mono text-slate-500 dark:text-slate-400">
                {{ s.hours_per_week || 4 }}h / {{ s.credits || 0 }} CR
              </td>
              <td class="py-3 px-4 text-center">
                <span
                  :class="s.is_active ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20' : 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20'"
                  class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border"
                >
                  {{ s.is_active ? 'Activa' : 'Inactiva' }}
                </span>
              </td>
              <td v-if="canManage" class="py-3 px-4 text-right">
                <div class="inline-flex items-center gap-1">
                  <button
                    @click="openEditModal(s)"
                    type="button"
                    class="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title="Editar"
                  >
                    <ui-icon name="edit" size="sm" />
                  </button>
                  <button
                    @click="promptDeleteSubject(s)"
                    type="button"
                    class="p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title="Eliminar"
                  >
                    <ui-icon name="trash" size="sm" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- CREATE / EDIT MODAL (Admin / Coordinator only) -->
    <Teleport to="body">
      <div
        v-if="showModal"
        class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto"
        @click.self="closeModal"
      >
        <div
          data-testid="subject-modal"
          class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
        >
          <div class="flex-shrink-0 px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300">
                <ui-icon name="subjects" size="md" />
              </div>
              <div>
                <h2 class="text-base font-bold font-display text-slate-900 dark:text-white">
                  {{ editingSubject ? 'Editar Materia Curricular' : 'Nueva Materia Curricular' }}
                </h2>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  Plan de estudios oficial y carga horaria
                </p>
              </div>
            </div>
            <button
              @click="closeModal"
              type="button"
              class="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ui-icon name="close" size="sm" />
            </button>
          </div>

          <form @submit.prevent="saveSubject" class="flex-1 flex flex-col min-h-0">
            <div class="flex-1 overflow-y-auto min-h-0 p-6 space-y-5">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Código *</label>
                  <input
                    v-model="form.code"
                    data-testid="subject-code-input"
                    type="text"
                    placeholder="Ej: MAT-1A"
                    :class="[
                      formErrors.code ? 'border-rose-500 ring-1 ring-rose-500' : 'border-slate-200 dark:border-slate-700',
                      'w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border rounded-lg text-slate-900 dark:text-slate-100 font-mono uppercase focus:outline-none focus:ring-2 focus:ring-brand-primary/30'
                    ]"
                  />
                  <p v-if="formErrors.code" class="text-rose-500 text-[11px] font-semibold mt-1">{{ formErrors.code }}</p>
                </div>

                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Nombre de la Asignatura *</label>
                  <input
                    v-model="form.name"
                    data-testid="subject-name-input"
                    type="text"
                    placeholder="Ej: Matemática, Ciencias Naturales"
                    :class="[
                      formErrors.name ? 'border-rose-500 ring-1 ring-rose-500' : 'border-slate-200 dark:border-slate-700',
                      'w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-primary/30'
                    ]"
                  />
                  <p v-if="formErrors.name" class="text-rose-500 text-[11px] font-semibold mt-1">{{ formErrors.name }}</p>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Año / Grado *</label>
                  <select
                    v-model="form.grade_level"
                    data-testid="subject-level-select"
                    class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 cursor-pointer"
                  >
                    <option value="1er Año">1er Año (Media · 1–20)</option>
                    <option value="2do Año">2do Año (Media · 1–20)</option>
                    <option value="3er Año">3er Año (Media · 1–20)</option>
                    <option value="4to Año">4to Año (Media · 1–20)</option>
                    <option value="5to Año">5to Año (Media · 1–20)</option>
                    <option value="1er Grado">1er Grado (Primaria · C/P/I)</option>
                    <option value="2do Grado">2do Grado (Primaria · C/P/I)</option>
                    <option value="3er Grado">3er Grado (Primaria · C/P/I)</option>
                    <option value="4to Grado">4to Grado (Primaria · C/P/I)</option>
                    <option value="5to Grado">5to Grado (Primaria · C/P/I)</option>
                    <option value="6to Grado">6to Grado (Primaria · C/P/I)</option>
                    <option value="Inicial">Educación Inicial (C/P/I)</option>
                  </select>
                </div>

                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tipo Curricular</label>
                  <select
                    v-model="form.is_elective"
                    class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 cursor-pointer"
                  >
                    <option :value="false">Oficial del MPPE</option>
                    <option :value="true">Opcional / Electiva</option>
                  </select>
                </div>

                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Estado</label>
                  <div class="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      @click="form.is_active = true"
                      :class="[
                        form.is_active
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white font-semibold'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400',
                        'py-2 rounded-lg border text-xs transition-colors cursor-pointer'
                      ]"
                    >
                      Activa
                    </button>
                    <button
                      type="button"
                      @click="form.is_active = false"
                      :class="[
                        !form.is_active
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white font-semibold'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400',
                        'py-2 rounded-lg border text-xs transition-colors cursor-pointer'
                      ]"
                    >
                      Inactiva
                    </button>
                  </div>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Departamento Curricular</label>
                  <input
                    v-model="form.category_name"
                    data-testid="subject-category-input"
                    type="text"
                    list="departments-datalist"
                    placeholder="Ej: Ciencias Naturales y Exactas"
                    class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                  <datalist id="departments-datalist">
                    <option v-for="d in departmentsList" :key="d" :value="d" />
                  </datalist>
                </div>

                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Profesor Titular</label>
                  <input
                    v-model="form.teacher_name"
                    data-testid="subject-teacher-select"
                    type="text"
                    placeholder="Nombre del docente titular (Opcional)"
                    class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Horas Semanales</label>
                  <input
                    v-model.number="form.hours_per_week"
                    data-testid="subject-hours-input"
                    type="number"
                    min="1"
                    max="30"
                    class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Unidades de Crédito</label>
                  <input
                    v-model.number="form.credits"
                    data-testid="subject-credits-input"
                    type="number"
                    min="0"
                    max="20"
                    class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Prerrequisitos</label>
                <input
                  v-model="form.prerequisites"
                  data-testid="subject-prerequisites-input"
                  type="text"
                  placeholder="Opcional"
                  class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Descripción y Objetivos</label>
                <textarea
                  v-model="form.description"
                  data-testid="subject-description-input"
                  rows="3"
                  placeholder="Propósitos formativos de la asignatura..."
                  class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 resize-none"
                ></textarea>
              </div>
            </div>

            <div class="flex-shrink-0 px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
              <button
                type="button"
                @click="closeModal"
                class="px-4 py-2 text-xs sm:text-sm font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                data-testid="submit-subject-btn"
                :disabled="isSubmitting"
                class="inline-flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-semibold bg-brand-primary hover:bg-brand-primary/90 text-white rounded-xl disabled:opacity-50 cursor-pointer"
              >
                <ui-icon name="check" size="sm" />
                <span>{{ isSubmitting ? 'Guardando...' : (editingSubject ? 'Actualizar Materia' : 'Crear Materia') }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- DELETE CONFIRMATION MODAL -->
    <Teleport to="body">
      <div
        v-if="showDeleteModal"
        data-testid="subject-delete-modal"
        class="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
        @click.self="closeDeleteModal"
      >
        <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 text-center">
          <div class="w-12 h-12 rounded-xl text-slate-600 dark:text-slate-300 flex items-center justify-center mx-auto mb-4">
            <ui-icon name="alert" size="lg" />
          </div>
          <h3 class="text-base font-bold font-display text-slate-900 dark:text-white">¿Eliminar Materia?</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Estás a punto de eliminar <strong class="text-slate-900 dark:text-white">"{{ subjectToDelete?.name }}"</strong> ({{ subjectToDelete?.code }}).
          </p>
          <div class="mt-3 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-400 text-left flex items-start gap-2">
            <ui-icon name="info" size="sm" class="mt-0.5 flex-shrink-0" />
            <span>Se recomienda marcar la materia como "Inactiva" si existen calificaciones históricas vinculadas.</span>
          </div>
          <div class="flex items-center justify-center gap-2.5 mt-6">
            <button
              type="button"
              @click="closeDeleteModal"
              class="px-4 py-2 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              data-testid="confirm-delete-subject-btn"
              @click="confirmDeleteSubject"
              :disabled="isDeleting"
              class="px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-xl cursor-pointer"
            >
              {{ isDeleting ? 'Eliminando...' : 'Sí, Eliminar' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useLanguage } from '~/composables/useLanguage'

const { t } = useLanguage()
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'

const api = useApi()
const authStore = useAuthStore()
const toast = useToast()

const currentRole = computed(() => authStore.userRole || authStore.user?.role || 'admin')
const isStudent = computed(() => currentRole.value === 'student')
const isTeacher = computed(() => currentRole.value === 'teacher')
const canManage = computed(() => ['admin', 'control_estudio', 'coordinator'].includes(currentRole.value))

const loading = ref(true)
const viewMode = ref('grid')
const search = ref('')
const filterDepartment = ref('')
const filterMode = ref('')
const filterLevel = ref('')

const subjects = ref([])
const classSubjects = ref([])

const showModal = ref(false)
const editingSubject = ref(null)
const isSubmitting = ref(false)
const formErrors = ref({})

const showDeleteModal = ref(false)
const subjectToDelete = ref(null)
const isDeleting = ref(false)

const activeGradeTab = ref('all')
const gradeTabsRef = ref(null)
const tabRefs = ref({})

const setTabRef = (el, id) => {
  if (el) tabRefs.value[id] = el
}

const departmentsList = [
  'Ciencias Naturales y Exactas',
  'Lengua, Humanidades y Arte',
  'Matemática y Lógica',
  'Ciencias Sociales y Ciudadanía',
  'Formación Integral y Deportes',
  'Tecnología e Innovación',
  'Formación Integral y Valores'
]

const inferGradingMode = (s) => {
  if (s.grading_mode === 'qualitative' || s.grading_mode === 'quantitative') return s.grading_mode
  const lvl = `${s.education_level || ''} ${s.grade_level || ''}`.toLowerCase()
  if (lvl.includes('grado') || lvl.includes('primaria') || lvl.includes('inicial') || lvl.includes('preescolar')) {
    return 'qualitative'
  }
  return 'quantitative'
}

const inferLevelLabel = (s) => {
  const mode = inferGradingMode(s)
  const lvl = `${s.education_level || ''} ${s.grade_level || ''}`.toLowerCase()
  if (lvl.includes('inicial')) return 'Educación Inicial'
  if (mode === 'qualitative') return 'Educación Primaria'
  return 'Media General'
}

const mapSubject = (s) => {
  const mode = inferGradingMode(s)
  return {
    id: s.id,
    code: s.code || '',
    name: s.name || '',
    short_name: s.short_name || '',
    grade_level: s.grade_level || s.grade_name || '1er Año',
    class_name: s.class_name || '',
    grading_mode: mode,
    education_level: s.education_level || (mode === 'qualitative' ? 'primaria' : 'media_general'),
    education_level_label: inferLevelLabel(s),
    credits: s.credits !== undefined ? s.credits : 0,
    hours_per_week: s.hours_per_week || 4,
    description: s.description || '',
    prerequisites: s.prerequisites || '',
    category_name: s.category_name || s.department || 'Ciencias Naturales y Exactas',
    teacher_name: s.teacher_name || '',
    is_elective: Boolean(s.is_elective),
    is_active: s.is_active !== undefined ? s.is_active : true
  }
}

const totalSubjects = computed(() => subjects.value.length)
const mppeSubjectsCount = computed(() => subjects.value.filter(s => !s.is_elective).length)
const quantitativeCount = computed(() => subjects.value.filter(s => s.grading_mode !== 'qualitative').length)
const qualitativeCount = computed(() => subjects.value.filter(s => s.grading_mode === 'qualitative').length)

const gradeTabs = computed(() => [
  { id: 'all', label: 'Todas', count: subjects.value.length, icon: 'subjects' },
  { id: 'Primaria', label: 'Primaria (C/P/I)', count: subjects.value.filter(s => s.grading_mode === 'qualitative').length, icon: 'listChecks' },
  { id: '1er Año', label: '1er Año', count: subjects.value.filter(s => s.grade_level === '1er Año').length, icon: 'book' },
  { id: '2do Año', label: '2do Año', count: subjects.value.filter(s => s.grade_level === '2do Año').length, icon: 'book' },
  { id: '3er Año', label: '3er Año', count: subjects.value.filter(s => s.grade_level === '3er Año').length, icon: 'book' },
  { id: '4to Año', label: '4to Año', count: subjects.value.filter(s => s.grade_level === '4to Año').length, icon: 'book' },
  { id: '5to Año', label: '5to Año', count: subjects.value.filter(s => s.grade_level === '5to Año').length, icon: 'students' },
  { id: 'electives', label: 'Opcionales', count: subjects.value.filter(s => s.is_elective).length, icon: 'star' }
])

const activeTabIndex = computed(() => gradeTabs.value.findIndex(t => t.id === activeGradeTab.value))

const selectGradeTab = (tabId) => {
  activeGradeTab.value = tabId
  nextTick(() => {
    const el = tabRefs.value[tabId]
    if (el && gradeTabsRef.value) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
    }
  })
}

const nextGradeTab = () => {
  const idx = activeTabIndex.value
  const target = gradeTabs.value[idx < gradeTabs.value.length - 1 ? idx + 1 : 0]
  if (target) selectGradeTab(target.id)
}

const prevGradeTab = () => {
  const idx = activeTabIndex.value
  const target = gradeTabs.value[idx > 0 ? idx - 1 : gradeTabs.value.length - 1]
  if (target) selectGradeTab(target.id)
}

const switchViewMode = (mode) => {
  viewMode.value = mode
}

const filteredSubjects = computed(() => {
  return subjects.value.filter(s => {
    if (!isTeacher.value) {
      if (activeGradeTab.value === 'electives' && !s.is_elective) return false
      if (activeGradeTab.value === 'Primaria' && s.grading_mode !== 'qualitative') return false
      if (!['all', 'electives', 'Primaria'].includes(activeGradeTab.value) && s.grade_level !== activeGradeTab.value) return false
    }

    const q = search.value.trim().toLowerCase()
    const matchesSearch = !q ||
      s.name.toLowerCase().includes(q) ||
      s.code.toLowerCase().includes(q) ||
      s.category_name.toLowerCase().includes(q) ||
      (s.class_name || '').toLowerCase().includes(q)

    const matchesDept = !filterDepartment.value || s.category_name === filterDepartment.value
    const matchesMode = !filterMode.value || s.grading_mode === filterMode.value

    let matchesLevel = true
    if (filterLevel.value) {
      const lvl = `${s.education_level} ${s.grade_level}`.toLowerCase()
      if (filterLevel.value === 'media') {
        matchesLevel = s.grading_mode === 'quantitative'
      } else if (filterLevel.value === 'primaria') {
        matchesLevel = s.grading_mode === 'qualitative' && !lvl.includes('inicial')
      } else if (filterLevel.value === 'inicial') {
        matchesLevel = lvl.includes('inicial')
      }
    }

    return matchesSearch && matchesDept && matchesMode && matchesLevel
  })
})

const formatGradeLevel = (level) => {
  if (!level) return 'Media General'
  if (level.toLowerCase() === 'media') return 'Media General'
  if (level.toLowerCase() === 'primaria') return 'Primaria'
  if (level.toLowerCase() === 'inicial') return 'Educación Inicial'
  return level
}

const form = ref({
  code: '',
  name: '',
  short_name: '',
  grade_level: '1er Año',
  credits: 4,
  hours_per_week: 4,
  teacher_name: '',
  category_name: 'Ciencias Naturales y Exactas',
  prerequisites: '',
  description: '',
  is_elective: false,
  is_active: true
})

const fetchData = async () => {
  loading.value = true
  try {
    const [subRes, csRes] = await Promise.all([
      api.get('subjects').catch(() => ({ data: [] })),
      api.get('class-subjects').catch(() => ({ data: [] }))
    ])
    const rawSubs = Array.isArray(subRes?.data) ? subRes.data : (Array.isArray(subRes) ? subRes : [])
    const rawCs = Array.isArray(csRes?.data) ? csRes.data : (Array.isArray(csRes) ? csRes : [])
    classSubjects.value = rawCs
    subjects.value = rawSubs.map(mapSubject)
  } catch (err) {
    console.error('Error fetching subjects:', err)
    toast.error('Error al cargar la lista de materias.')
  } finally {
    loading.value = false
  }
}

const validateForm = () => {
  const errors = {}
  if (!form.value.code?.trim()) errors.code = 'El código es obligatorio'
  if (!form.value.name?.trim()) errors.name = 'El nombre es obligatorio'
  formErrors.value = errors
  return Object.keys(errors).length === 0
}

const openCreateModal = () => {
  editingSubject.value = null
  formErrors.value = {}
  form.value = {
    code: '',
    name: '',
    short_name: '',
    grade_level: !['all', 'electives', 'Primaria'].includes(activeGradeTab.value) ? activeGradeTab.value : '1er Año',
    credits: 4,
    hours_per_week: 4,
    teacher_name: '',
    category_name: 'Ciencias Naturales y Exactas',
    prerequisites: '',
    description: '',
    is_elective: activeGradeTab.value === 'electives',
    is_active: true
  }
  showModal.value = true
}

const openEditModal = (subject) => {
  editingSubject.value = subject
  formErrors.value = {}
  form.value = {
    code: subject.code,
    name: subject.name,
    short_name: subject.short_name || '',
    grade_level: subject.grade_level || '1er Año',
    credits: subject.credits || 0,
    hours_per_week: subject.hours_per_week || 4,
    teacher_name: subject.teacher_name === 'No asignado' ? '' : (subject.teacher_name || ''),
    category_name: subject.category_name || 'Ciencias Naturales y Exactas',
    prerequisites: Array.isArray(subject.prerequisites) ? subject.prerequisites.join(', ') : (subject.prerequisites || ''),
    description: subject.description || '',
    is_elective: Boolean(subject.is_elective),
    is_active: subject.is_active !== undefined ? subject.is_active : true
  }
  showModal.value = true
}

const closeModal = () => {
  showModal.value = false
  editingSubject.value = null
  formErrors.value = {}
}

const saveSubject = async () => {
  if (!validateForm()) {
    toast.warning('Completa los campos obligatorios (*)')
    return
  }

  const code = form.value.code.trim().toUpperCase()
  const name = form.value.name.trim()
  const isDuplicate = subjects.value.some(s =>
    s.code.toUpperCase() === code && (!editingSubject.value || String(s.id) !== String(editingSubject.value.id))
  )
  if (isDuplicate) {
    toast.error(`Ya existe una materia con el código ${code}.`)
    return
  }

  isSubmitting.value = true
  const payload = {
    code,
    name,
    grade_level: form.value.grade_level,
    description: (form.value.description || '').trim(),
    credits: Number(form.value.credits) || 0,
    hours_per_week: Number(form.value.hours_per_week) || 4,
    category_name: (form.value.category_name || '').trim() || 'General',
    prerequisites: typeof form.value.prerequisites === 'string' ? form.value.prerequisites.trim() : '',
    teacher_name: (form.value.teacher_name || '').trim() || 'No asignado',
    is_elective: Boolean(form.value.is_elective),
    is_active: form.value.is_active
  }

  try {
    if (editingSubject.value) {
      const res = await api.patch(`subjects/${editingSubject.value.id}`, payload)
      const idx = subjects.value.findIndex(s => String(s.id) === String(editingSubject.value.id))
      if (idx !== -1) subjects.value[idx] = mapSubject(res || { ...subjects.value[idx], ...payload })
      toast.success(`Materia "${name}" actualizada.`)
    } else {
      const res = await api.post('subjects', payload)
      subjects.value.unshift(mapSubject(res || { id: Date.now(), ...payload }))
      toast.success(`Materia "${name}" registrada.`)
    }
    closeModal()
  } catch (err) {
    toast.error(err?.data?.message || err?.message || 'Error al guardar la materia.')
  } finally {
    isSubmitting.value = false
  }
}

const promptDeleteSubject = (subject) => {
  subjectToDelete.value = subject
  showDeleteModal.value = true
}

const closeDeleteModal = () => {
  showDeleteModal.value = false
  subjectToDelete.value = null
}

const confirmDeleteSubject = async () => {
  if (!subjectToDelete.value) return
  isDeleting.value = true
  try {
    await api.remove(`subjects/${subjectToDelete.value.id}`)
    const deletedName = subjectToDelete.value.name
    subjects.value = subjects.value.filter(s => String(s.id) !== String(subjectToDelete.value.id))
    closeDeleteModal()
    toast.warning(`Materia "${deletedName}" eliminada.`)
  } catch (err) {
    toast.error(err?.data?.message || err?.message || 'No se pudo eliminar la materia.')
  } finally {
    isDeleting.value = false
  }
}

onMounted(() => {
  fetchData()
})
</script>
