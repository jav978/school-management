<template>
  <div class="space-y-6">
    <!-- Top Operational Context Bar -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold font-display text-slate-900 dark:text-slate-50 tracking-tight">
          {{ pageTitle }}
        </h1>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>{{ formattedCurrentDate }}</span>
          <span v-if="stats?.academic_context?.academic_year" class="font-medium text-slate-700 dark:text-slate-300">
            {{ t('academicYearLabel') }} {{ stats.academic_context.academic_year.name }}
          </span>
          <span v-if="stats?.academic_context?.term" class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium">
            {{ stats.academic_context.term.name }}
          </span>
          <span v-if="isAdminOrStaff && stats?.academic_context?.exchange_rate" class="text-xs tabular-nums text-slate-500 dark:text-slate-400">
            Tasa BCV: Bs. {{ stats.academic_context.exchange_rate.rate.toFixed(2) }}
          </span>
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          @click="loadStats(true)"
          :disabled="loading"
          class="btn-secondary"
        >
          <ui-icon name="refresh" size="sm" :class="{ 'animate-spin': loading }" />
          <span>{{ t('refresh') }}</span>
        </button>
        <NuxtLink
          v-if="canEnrollStudents"
          to="/students/enrollment-form"
          class="btn-primary"
        >
          <ui-icon name="plus" size="sm" />
          <span>{{ t('newEnrollment') }}</span>
        </NuxtLink>
        <NuxtLink
          v-else-if="isTeacher"
          to="/planning"
          class="btn-primary"
        >
          <ui-icon name="planning" size="sm" />
          <span>{{ t('navPlan') }}</span>
        </NuxtLink>
      </div>
    </div>

    <!-- Error Banner -->
    <div
      v-if="loadError"
      role="alert"
      class="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 px-4 py-3 rounded-xl text-sm flex items-center justify-between gap-4"
    >
      <span>{{ loadError }}</span>
      <button type="button" @click="loadStats" class="text-xs font-semibold underline cursor-pointer">Reintentar</button>
    </div>

    <!-- Loading Skeleton -->
    <div v-if="loading && !stats" class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <div v-for="i in 4" :key="i" class="surface-card p-5 space-y-3">
        <div class="h-3.5 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
        <div class="h-8 w-20 bg-slate-200 dark:bg-slate-800 rounded" />
        <div class="h-3 w-36 bg-slate-100 dark:bg-slate-800/70 rounded" />
      </div>
    </div>

    <!-- =================================================================== -->
    <!-- 1. TEACHER DEDICATED ACADEMIC DASHBOARD (ZERO finance, ZERO HR)     -->
    <!-- =================================================================== -->
    <template v-else-if="stats && isTeacher">
      <!-- Teacher Scope & Capability Strip -->
      <section class="surface-card px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2 text-xs">
          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold">
            <ui-icon name="teachers" size="xs" />
            <span>{{ teacherScopeSummary }}</span>
          </span>
          <span
            v-if="teacherCaps.homeroom_class"
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-300 font-medium"
          >
            <ui-icon name="shield" size="xs" />
            <span>Profesor Guía · {{ teacherCaps.homeroom_class.name }}</span>
          </span>
          <span
            v-if="teacherCaps.teaches_basic_or_inicial"
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium"
          >
            <span>Básica / Inicial (Boletas Especialistas)</span>
          </span>
        </div>

        <div class="flex flex-wrap items-center gap-2 text-xs">
          <NuxtLink to="/schedules" class="btn-secondary py-1.5 px-3 text-xs">
            <ui-icon name="schedules" size="xs" />
            <span>Mi horario</span>
          </NuxtLink>
          <NuxtLink v-if="teacherCaps.can_access_supplies" to="/supplies" class="btn-secondary py-1.5 px-3 text-xs">
            <ui-icon name="supplies" size="xs" />
            <span>Útiles</span>
          </NuxtLink>
          <NuxtLink v-if="teacherCaps.can_access_behavior" to="/behavior" class="btn-secondary py-1.5 px-3 text-xs">
            <ui-icon name="behavior" size="xs" />
            <span>Convivencia</span>
          </NuxtLink>
          <NuxtLink v-if="teacherCaps.can_access_specialist_boletas" to="/specialist-boletas" class="btn-secondary py-1.5 px-3 text-xs">
            <ui-icon name="paperclip" size="xs" />
            <span>Boletas Esp.</span>
          </NuxtLink>
        </div>
      </section>

      <section aria-label="Indicadores docentes" class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <NuxtLink to="/subjects" class="surface-card glass-card-hover p-5 block">
          <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span class="text-sm font-medium">Mis materias y secciones</span>
            <ui-icon name="subjects" size="md" />
          </div>
          <p class="mt-2.5 text-3xl font-semibold font-display text-slate-900 dark:text-slate-50 tabular-nums">
            {{ stats.kpis.subjects_total }}
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {{ stats.kpis.classes_total }} secciones · {{ stats.kpis.students_total }} estudiantes
          </p>
        </NuxtLink>

        <NuxtLink to="/planning" class="surface-card glass-card-hover p-5 block">
          <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span class="text-sm font-medium">Planificaciones del lapso</span>
            <ui-icon name="planning" size="md" />
          </div>
          <p class="mt-2.5 text-3xl font-semibold font-display text-slate-900 dark:text-slate-50 tabular-nums">
            {{ stats.kpis.plannings_total }}
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Escala dual MPPE (1–20 y C / P / I)
          </p>
        </NuxtLink>

        <NuxtLink to="/assignments" class="surface-card glass-card-hover p-5 block">
          <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span class="text-sm font-medium">Entregas por calificar</span>
            <ui-icon name="assignments" size="md" />
          </div>
          <p class="mt-2.5 text-3xl font-semibold font-display text-slate-900 dark:text-slate-50 tabular-nums">
            {{ stats.kpis.pending_submissions_total }}
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {{ stats.kpis.assignments_total }} tareas activas en el lapso
          </p>
        </NuxtLink>

        <NuxtLink to="/exams" class="surface-card glass-card-hover p-5 block">
          <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span class="text-sm font-medium">Exámenes y asistencia</span>
            <ui-icon name="exams" size="md" />
          </div>
          <p class="mt-2.5 text-3xl font-semibold font-display text-slate-900 dark:text-slate-50 tabular-nums">
            {{ stats.kpis.exams_total }}
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Asistencia en mis clases: {{ stats.kpis.attendance_rate }}%
          </p>
        </NuxtLink>
      </section>

      <!-- Assigned Subjects & Dual Grading Mode Overview -->
      <!-- Solvency Semaphore Strip (Admin & Staff ONLY — ZERO finance for Coordinator/Control de Estudios) -->
      <section
        v-if="canSeeFinance && stats.solvency_summary"
        data-testid="dashboard-solvency-summary"
        class="surface-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div class="space-y-0.5">
          <h2 class="text-sm sm:text-base font-semibold font-display text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <ui-icon name="shield" size="sm" />
            <span>Semáforo de Solvencia Institucional</span>
          </h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Control automático de acceso a calificaciones y boletas ({{ stats.solvency_summary.grace_days }} días de gracia)
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5 text-xs">
          <span class="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold tabular-nums">
            Solventes: {{ stats.solvency_summary.solvente + stats.solvency_summary.exonerado }}
          </span>
          <span class="px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-semibold tabular-nums">
            Gracia / Prórroga: {{ stats.solvency_summary.en_gracia + stats.solvency_summary.prorroga }}
          </span>
          <span class="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-semibold tabular-nums">
            Morosos / Bloq.: {{ stats.solvency_summary.moroso + stats.solvency_summary.bloqueo_manual }}
          </span>
          <NuxtLink to="/finance" class="btn-primary py-1.5 px-3 text-xs">
            <span>Gestionar en Finanzas</span>
            <ui-icon name="arrowRight" size="xs" />
          </NuxtLink>
        </div>
      </section>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section class="lg:col-span-8 surface-card p-5 space-y-4">
          <div class="flex items-center justify-between gap-3">
            <div>
              <h2 class="text-base font-semibold font-display text-slate-900 dark:text-slate-50">
                Mis cursos y avance de ponderaciones
              </h2>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Asignaciones activas para el lapso en curso con su escala oficial MPPE
              </p>
            </div>
            <NuxtLink to="/grades" class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline inline-flex items-center gap-1">
              <span>Ir a calificaciones</span>
              <ui-icon name="arrowRight" size="xs" />
            </NuxtLink>
          </div>

          <ui-empty-state
            v-if="!stats.teacher_summary?.assigned_classes?.length"
            icon="subjects"
            title="Sin secciones asignadas"
            message="Solicita a Control de Estudios la asignación de tus materias y secciones del lapso."
          />

          <div v-else class="divide-y divide-slate-200 dark:divide-slate-800">
            <div
              v-for="cls in stats.teacher_summary.assigned_classes"
              :key="cls.id"
              class="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div class="min-w-0 space-y-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {{ cls.subject_name }}
                  </p>
                  <span class="px-2 py-0.5 rounded text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {{ cls.class_name }}
                  </span>
                  <span class="px-2 py-0.5 rounded text-xs font-medium bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-300">
                    {{ cls.grading_mode === 'qualitative' ? 'Cualitativa · C / P / I' : 'Cuantitativa · 1–20' }}
                  </span>
                </div>
                <p class="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {{ cls.students_count }} estudiantes · {{ cls.hours_week || 4 }} h/semana
                  <span v-if="cls.grading_mode === 'quantitative'">
                    · Ponderación cargada: {{ cls.assigned_weight_percent }}% / 100%
                  </span>
                </p>
              </div>

              <div class="flex items-center gap-2 flex-shrink-0">
                <NuxtLink to="/planning" class="btn-secondary py-1.5 px-3 text-xs">
                  Planificar
                </NuxtLink>
                <NuxtLink to="/assignments" class="btn-secondary py-1.5 px-3 text-xs">
                  Tareas
                </NuxtLink>
                <NuxtLink to="/grades" class="btn-primary py-1.5 px-3 text-xs">
                  Calificar
                </NuxtLink>
              </div>
            </div>
          </div>
        </section>

        <!-- Teacher Quick Actions & Attendance -->
        <section class="lg:col-span-4 surface-card p-5 space-y-5">
          <div>
            <h2 class="text-base font-semibold font-display text-slate-900 dark:text-slate-50">
              Accesos académicos
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Herramientas directas del docente
            </p>
          </div>

          <div class="space-y-2">
            <NuxtLink to="/planning" class="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-sm text-slate-700 dark:text-slate-200">
              <span class="inline-flex items-center gap-2.5">
                <ui-icon name="planning" size="sm" />
                <span>Plan de evaluación y ponderaciones</span>
              </span>
              <ui-icon name="chevronRight" size="xs" />
            </NuxtLink>
            <NuxtLink to="/assignments" class="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-sm text-slate-700 dark:text-slate-200">
              <span class="inline-flex items-center gap-2.5">
                <ui-icon name="assignments" size="sm" />
                <span>Tareas y entregas estudiantiles</span>
              </span>
              <ui-icon name="chevronRight" size="xs" />
            </NuxtLink>
            <NuxtLink to="/exams" class="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-sm text-slate-700 dark:text-slate-200">
              <span class="inline-flex items-center gap-2.5">
                <ui-icon name="exams" size="sm" />
                <span>Generador de exámenes</span>
              </span>
              <ui-icon name="chevronRight" size="xs" />
            </NuxtLink>
            <NuxtLink to="/grades" class="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-sm text-slate-700 dark:text-slate-200">
              <span class="inline-flex items-center gap-2.5">
                <ui-icon name="grades" size="sm" />
                <span>Registro lineal (C1–C10 · Sábana PDF)</span>
              </span>
              <ui-icon name="chevronRight" size="xs" />
            </NuxtLink>
            <NuxtLink to="/specialist-boletas" class="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-sm text-slate-700 dark:text-slate-200">
              <span class="inline-flex items-center gap-2.5">
                <ui-icon name="paperclip" size="sm" />
                <span>Boletas de especialistas (Preesc.–6to)</span>
              </span>
              <ui-icon name="chevronRight" size="xs" />
            </NuxtLink>
            <NuxtLink v-if="videoExamsEnabled" to="/video-exams" class="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-sm text-slate-700 dark:text-slate-200">
              <span class="inline-flex items-center gap-2.5">
                <ui-icon name="video" size="sm" />
                <span>Videoexámenes</span>
              </span>
              <ui-icon name="chevronRight" size="xs" />
            </NuxtLink>
            <NuxtLink to="/distinctions" class="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-sm text-slate-700 dark:text-slate-200">
              <span class="inline-flex items-center gap-2.5">
                <ui-icon name="trophy" size="sm" />
                <span>Estudiantes sobresalientes</span>
              </span>
              <ui-icon name="chevronRight" size="xs" />
            </NuxtLink>
            <NuxtLink to="/behavior" class="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-sm text-slate-700 dark:text-slate-200">
              <span class="inline-flex items-center gap-2.5">
                <ui-icon name="behavior" size="sm" />
                <span>Incidencias de estudiante o aula</span>
              </span>
              <ui-icon name="chevronRight" size="xs" />
            </NuxtLink>
            <NuxtLink to="/schedules" class="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-sm text-slate-700 dark:text-slate-200">
              <span class="inline-flex items-center gap-2.5">
                <ui-icon name="schedules" size="sm" />
                <span>Mi horario docente</span>
              </span>
              <ui-icon name="chevronRight" size="xs" />
            </NuxtLink>
            <NuxtLink to="/help" class="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-sm text-slate-700 dark:text-slate-200">
              <span class="inline-flex items-center gap-2.5">
                <ui-icon name="help" size="sm" />
                <span>Videos de ayuda</span>
              </span>
              <ui-icon name="chevronRight" size="xs" />
            </NuxtLink>
          </div>
        </section>
      </div>

      <!-- Announcements & Upcoming Teacher Exams -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section class="surface-card p-5">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-semibold font-display text-slate-900 dark:text-slate-50">
              Próximos exámenes en mis clases
            </h2>
            <NuxtLink to="/exams" class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline">
              Ver exámenes
            </NuxtLink>
          </div>
          <ui-empty-state
            v-if="!stats.upcoming_exams?.length"
            icon="exams"
            title="Sin exámenes programados"
            message="Crea evaluaciones desde el Generador de Exámenes."
          />
          <ul v-else class="divide-y divide-slate-200 dark:divide-slate-800">
            <li v-for="ex in stats.upcoming_exams" :key="ex.id" class="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs">
              <div class="min-w-0">
                <p class="font-medium text-slate-900 dark:text-slate-100 truncate">{{ ex.title }}</p>
                <p class="text-slate-500 dark:text-slate-400 mt-0.5">
                  {{ ex.subject_name || 'Materia' }} · {{ ex.class_name || 'Sección' }}
                </p>
              </div>
              <span class="text-slate-500 dark:text-slate-300 tabular-nums flex-shrink-0">{{ formatDate(ex.exam_date) }}</span>
            </li>
          </ul>
        </section>

        <section class="surface-card p-5">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-semibold font-display text-slate-900 dark:text-slate-50">
              Circulares y avisos recientes
            </h2>
            <NuxtLink to="/communication" class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline">
              Ver avisos
            </NuxtLink>
          </div>
          <ui-empty-state
            v-if="!stats.announcements?.length"
            icon="communication"
            title="Sin circulares publicadas"
            message="Los avisos institucionales de la Dirección aparecerán aquí."
          />
          <ul v-else class="divide-y divide-slate-200 dark:divide-slate-800">
            <li v-for="ann in stats.announcements" :key="ann.id" class="py-3 first:pt-0 last:pb-0">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="text-sm font-medium text-slate-900 dark:text-slate-100">{{ ann.title }}</p>
                  <p class="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">{{ ann.body }}</p>
                </div>
                <span class="text-xs text-slate-400 tabular-nums flex-shrink-0">
                  {{ formatDate(ann.published_at || ann.created_at) }}
                </span>
              </div>
            </li>
          </ul>
        </section>
      </div>
    </template>

    <!-- =================================================================== -->
    <!-- 2. ADMIN / COORDINATOR / CONTROL DE ESTUDIOS / STAFF FULL VIEW      -->
    <!-- =================================================================== -->
    <template v-else-if="stats && isAdminOrStaff">
      <section aria-label="Indicadores principales" class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <NuxtLink to="/students" class="surface-card glass-card-hover p-5 block">
          <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span class="text-sm font-medium">Estudiantes activos</span>
            <ui-icon name="students" size="md" />
          </div>
          <p class="mt-2.5 text-3xl font-semibold font-display text-slate-900 dark:text-slate-50 tabular-nums">
            {{ stats.kpis.students_total }}
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {{ stats.kpis.classes_total }} secciones · {{ stats.kpis.parents_total }} representantes
          </p>
        </NuxtLink>

        <NuxtLink to="/teachers" class="surface-card glass-card-hover p-5 block">
          <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span class="text-sm font-medium">{{ canSeeFinance ? 'Docentes y personal' : 'Planta docente y materias' }}</span>
            <ui-icon name="teachers" size="md" />
          </div>
          <p class="mt-2.5 text-3xl font-semibold font-display text-slate-900 dark:text-slate-50 tabular-nums">
            {{ canSeeFinance ? (stats.kpis.teachers_total + (stats.kpis.staff_total || 0)) : stats.kpis.teachers_total }}
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <template v-if="canSeeFinance">
              {{ stats.kpis.teachers_total }} docentes · {{ stats.kpis.staff_total || 0 }} administrativos · {{ stats.kpis.subjects_total }} materias
            </template>
            <template v-else>
              {{ stats.kpis.subjects_total }} materias activas · {{ stats.kpis.rooms_total }} aulas
            </template>
          </p>
        </NuxtLink>

        <NuxtLink to="/attendance" class="surface-card glass-card-hover p-5 block">
          <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span class="text-sm font-medium">Asistencia registrada</span>
            <ui-icon name="attendance" size="md" />
          </div>
          <p class="mt-2.5 text-3xl font-semibold font-display text-slate-900 dark:text-slate-50 tabular-nums">
            {{ stats.kpis.attendance_rate }}%
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Promedio evaluaciones: {{ stats.kpis.average_grade }} pts · {{ stats.kpis.open_incidents }} incidencias abiertas
          </p>
        </NuxtLink>

        <NuxtLink v-if="canSeeFinance" to="/finance" class="surface-card glass-card-hover p-5 block">
          <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span class="text-sm font-medium">Recaudación verificada</span>
            <ui-icon name="finance" size="md" />
          </div>
          <p class="mt-2.5 text-3xl font-semibold font-display text-emerald-700 dark:text-emerald-400 tabular-nums">
            ${{ formatMoney(stats.kpis.total_revenue_usd) }}
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {{ stats.kpis.verified_payments_count }} pagos confirmados · ${{ formatMoney(stats.kpis.pending_revenue_usd) }} pendientes
          </p>
        </NuxtLink>

        <NuxtLink v-else to="/schedules" class="surface-card glass-card-hover p-5 block">
          <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span class="text-sm font-medium">Control de Horarios</span>
            <ui-icon name="schedules" size="md" />
          </div>
          <p class="mt-2.5 text-3xl font-semibold font-display text-slate-900 dark:text-slate-50 tabular-nums">
            {{ stats.kpis.classes_total }}
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Secciones configuradas · {{ stats.kpis.subjects_total }} cátedras oficiales
          </p>
        </NuxtLink>
      </section>

      <!-- Solvency Semaphore Strip (Admin & Staff ONLY — ZERO finance for Coordinator/Control de Estudios) -->
      <section
        v-if="canSeeFinance && stats.solvency_summary"
        data-testid="dashboard-solvency-summary"
        class="surface-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div class="space-y-0.5">
          <h2 class="text-sm sm:text-base font-semibold font-display text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <ui-icon name="shield" size="sm" />
            <span>Semáforo de Solvencia Institucional</span>
          </h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Control automático de acceso a calificaciones y boletas ({{ stats.solvency_summary.grace_days }} días de gracia)
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5 text-xs">
          <span class="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold tabular-nums">
            Solventes: {{ stats.solvency_summary.solvente + stats.solvency_summary.exonerado }}
          </span>
          <span class="px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-semibold tabular-nums">
            Gracia / Prórroga: {{ stats.solvency_summary.en_gracia + stats.solvency_summary.prorroga }}
          </span>
          <span class="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-semibold tabular-nums">
            Morosos / Bloq.: {{ stats.solvency_summary.moroso + stats.solvency_summary.bloqueo_manual }}
          </span>
          <NuxtLink to="/finance" class="btn-primary py-1.5 px-3 text-xs">
            <span>Gestionar en Finanzas</span>
            <ui-icon name="arrowRight" size="xs" />
          </NuxtLink>
        </div>
      </section>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div v-if="canSeeFinance" class="lg:col-span-8 flex flex-col gap-3">
          <ui-chart
            title="Flujo mensual de recaudación (USD)"
            subtitle="Montos reales registrados en PostgreSQL por mes de pago"
            type="grouped-bar"
            :data="monthlyFinanceChartData"
            :series-labels="['Verificado', 'Pendiente']"
            value-prefix="$"
          />
          <div class="surface-card px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Aulas operativas: <strong class="text-slate-700 dark:text-slate-200 tabular-nums">{{ stats.kpis.rooms_total }}</strong></span>
            <span>Tareas activas: <strong class="text-slate-700 dark:text-slate-200 tabular-nums">{{ stats.kpis.assignments_total }}</strong></span>
            <NuxtLink to="/reports" class="font-medium text-blue-900 dark:text-blue-400 hover:underline inline-flex items-center gap-1">
              <span>Ver reportes consolidados</span>
              <ui-icon name="arrowRight" size="xs" />
            </NuxtLink>
          </div>
        </div>

        <section v-else class="lg:col-span-8 surface-card p-5 space-y-4">
          <div class="flex items-center justify-between gap-3">
            <div>
              <h2 class="text-base font-semibold font-display text-slate-900 dark:text-slate-50">
                {{ currentRole === 'coordinator' ? 'Accesos operativos de Coordinación Académica' : 'Accesos operativos de Control de Estudios' }}
              </h2>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Gestión de matrícula activa, horarios sin colisiones, supervisión pedagógica y emisión oficial PDF
              </p>
            </div>
            <NuxtLink to="/reports" class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline inline-flex items-center gap-1">
              <span>Reportes PDF</span>
              <ui-icon name="arrowRight" size="xs" />
            </NuxtLink>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <NuxtLink to="/schedules" class="p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
              <div class="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-semibold text-sm">
                <ui-icon name="schedules" size="sm" />
                <span>Asignación de Horarios</span>
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Carga de bloques 45 min, validación de colisiones y rotación G1/G2
              </p>
            </NuxtLink>

            <NuxtLink to="/subjects" class="p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
              <div class="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-semibold text-sm">
                <ui-icon name="subjects" size="sm" />
                <span>Materias y Cátedras</span>
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Asignación de asignaturas por grado, sección y docente especialista
              </p>
            </NuxtLink>

            <NuxtLink to="/students" class="p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
              <div class="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-semibold text-sm">
                <ui-icon name="students" size="sm" />
                <span>Nómina Activa 2026–2027</span>
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Consulta, actualización de expedientes y directorio de representantes
              </p>
            </NuxtLink>

            <NuxtLink to="/boletas" class="p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
              <div class="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-semibold text-sm">
                <ui-icon name="boletas" size="sm" />
                <span>Boletas y Certificados QR</span>
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Emisión oficial con membrete MPPE y código QR verificable
              </p>
            </NuxtLink>
          </div>
        </section>

        <section class="lg:col-span-4 surface-card p-5 space-y-5">
          <div>
            <h2 class="text-base font-semibold font-display text-slate-900 dark:text-slate-50">
              Composición estudiantil
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Distribución real de matrícula activa
            </p>
          </div>

          <div class="space-y-3">
            <div>
              <div class="flex justify-between text-xs mb-1">
                <span class="text-slate-600 dark:text-slate-300">Femenino</span>
                <span class="font-medium tabular-nums text-slate-900 dark:text-slate-100">
                  {{ stats.demographics.female }} ({{ pct(stats.demographics.female, stats.kpis.students_total) }}%)
                </span>
              </div>
              <div class="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div class="h-full bg-blue-900 dark:bg-blue-500 rounded-full" :style="{ width: `${pct(stats.demographics.female, stats.kpis.students_total)}%` }" />
              </div>
            </div>

            <div>
              <div class="flex justify-between text-xs mb-1">
                <span class="text-slate-600 dark:text-slate-300">Masculino</span>
                <span class="font-medium tabular-nums text-slate-900 dark:text-slate-100">
                  {{ stats.demographics.male }} ({{ pct(stats.demographics.male, stats.kpis.students_total) }}%)
                </span>
              </div>
              <div class="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div class="h-full bg-slate-500 dark:bg-slate-400 rounded-full" :style="{ width: `${pct(stats.demographics.male, stats.kpis.students_total)}%` }" />
              </div>
            </div>
          </div>

          <div class="pt-4 border-t border-slate-200 dark:border-slate-800">
            <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">Resumen de asistencia</h3>
            <dl class="grid grid-cols-2 gap-2.5 text-xs">
              <div class="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <dt class="text-slate-500 dark:text-slate-400">Presentes</dt>
                <dd class="mt-0.5 text-base font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">{{ stats.attendance.present }}</dd>
              </div>
              <div class="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <dt class="text-slate-500 dark:text-slate-400">Ausentes</dt>
                <dd class="mt-0.5 text-base font-semibold tabular-nums text-rose-600 dark:text-rose-400">{{ stats.attendance.absent }}</dd>
              </div>
              <div class="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <dt class="text-slate-500 dark:text-slate-400">Retrasos</dt>
                <dd class="mt-0.5 text-base font-semibold tabular-nums text-amber-700 dark:text-amber-400">{{ stats.attendance.late }}</dd>
              </div>
              <div class="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <dt class="text-slate-500 dark:text-slate-400">Justificados</dt>
                <dd class="mt-0.5 text-base font-semibold tabular-nums text-slate-700 dark:text-slate-200">{{ stats.attendance.excused }}</dd>
              </div>
            </dl>
          </div>
        </section>
      </div>

      <analytics-ai-copilot-card />

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section class="surface-card p-5">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-semibold font-display text-slate-900 dark:text-slate-50">
              Circulares y avisos recientes
            </h2>
            <NuxtLink to="/communication" class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline">
              Gestionar avisos
            </NuxtLink>
          </div>

          <ui-empty-state
            v-if="!stats.announcements?.length"
            icon="communication"
            title="Sin circulares publicadas"
            message="Publica avisos desde el módulo de Comunicación para mantener informada a la comunidad."
          />

          <ul v-else class="divide-y divide-slate-200 dark:divide-slate-800">
            <li v-for="ann in stats.announcements" :key="ann.id" class="py-3 first:pt-0 last:pb-0">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="text-sm font-medium text-slate-900 dark:text-slate-100">{{ ann.title }}</p>
                  <p class="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">{{ ann.body }}</p>
                </div>
                <span class="text-xs text-slate-400 tabular-nums flex-shrink-0">
                  {{ formatDate(ann.published_at || ann.created_at) }}
                </span>
              </div>
            </li>
          </ul>
        </section>

        <section class="surface-card p-5">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-semibold font-display text-slate-900 dark:text-slate-50">
              Actividad reciente de auditoría
            </h2>
            <NuxtLink to="/audit-logs" class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline">
              Ver historial
            </NuxtLink>
          </div>

          <ui-empty-state
            v-if="!stats.recent_audit?.length"
            icon="audit"
            title="Sin eventos recientes"
            message="Los cambios en calificaciones, pagos, estudiantes y respaldos aparecerán aquí."
          />
          <ul v-else class="divide-y divide-slate-200 dark:divide-slate-800">
            <li v-for="log in stats.recent_audit" :key="log.id" class="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3 text-xs">
              <div class="min-w-0">
                <p class="font-medium text-slate-900 dark:text-slate-100">
                  {{ log.action }} · <span class="font-mono text-slate-600 dark:text-slate-300">{{ log.table_name }}</span>
                </p>
                <p class="text-slate-500 dark:text-slate-400 truncate mt-0.5">{{ log.notes || log.email }}</p>
              </div>
              <span class="text-slate-400 tabular-nums flex-shrink-0">{{ formatDate(log.occurred_at) }}</span>
            </li>
          </ul>
        </section>
      </div>
    </template>

    <!-- =================================================================== -->
    <!-- 3. STUDENT / PARENT PERSONALIZED VIEW                               -->
    <!-- =================================================================== -->
    <template v-else-if="stats && isStudentOrParent">
      <!-- Live Solvency Notice when any linked student is overdue/blocked -->
      <section
        v-if="anyChildInsolvent"
        data-testid="dashboard-solvency-alert"
        class="surface-card border-2 border-dashed border-amber-400/70 dark:border-amber-600/50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div class="flex items-start gap-3">
          <div class="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 flex items-center justify-center flex-shrink-0">
            <ui-icon name="lock" size="sm" />
          </div>
          <div class="space-y-1 text-xs sm:text-sm">
            <p class="font-bold text-slate-900 dark:text-white">
              Consulta digital de calificaciones y boletas restringida por solvencia
            </p>
            <p class="text-xs text-slate-600 dark:text-slate-300">
              Para consultar notas mientras regulariza sus mensualidades, acuda a <strong>Control de Estudios</strong>.
              Convivencia escolar, asistencia, horarios y tareas continúan totalmente habilitados.
            </p>
          </div>
        </div>
        <div class="flex items-center gap-2 flex-shrink-0">
          <NuxtLink v-if="currentRole === 'parent'" to="/finance" class="btn-primary text-xs py-2 px-3.5">
            Reportar pago
          </NuxtLink>
          <NuxtLink to="/behavior" class="btn-secondary text-xs py-2 px-3.5">
            Convivencia
          </NuxtLink>
        </div>
      </section>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="surface-card p-5">
          <p class="text-sm font-medium text-slate-500 dark:text-slate-400">Estudiantes vinculados</p>
          <p class="mt-2 text-3xl font-semibold font-display tabular-nums text-slate-900 dark:text-slate-50">
            {{ stats.personal?.students?.length || 0 }}
          </p>
        </div>
        <div class="surface-card p-5">
          <p class="text-sm font-medium text-slate-500 dark:text-slate-400">Evaluaciones registradas</p>
          <p class="mt-2 text-3xl font-semibold font-display tabular-nums text-slate-900 dark:text-slate-50">
            {{ stats.personal?.recent_grades?.length || 0 }}
          </p>
        </div>
        <div v-if="currentRole === 'parent'" class="surface-card p-5">
          <p class="text-sm font-medium text-slate-500 dark:text-slate-400">Cuotas pendientes</p>
          <p class="mt-2 text-3xl font-semibold font-display tabular-nums text-slate-900 dark:text-slate-50">
            {{ pendingPersonalFees }}
          </p>
        </div>
        <div v-else class="surface-card p-5">
          <p class="text-sm font-medium text-slate-500 dark:text-slate-400">Próximos exámenes</p>
          <p class="mt-2 text-3xl font-semibold font-display tabular-nums text-slate-900 dark:text-slate-50">
            {{ stats.upcoming_exams?.length || 0 }}
          </p>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section class="surface-card p-5">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-semibold font-display">Calificaciones recientes</h2>
            <NuxtLink to="/grades" class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline">Ver todas</NuxtLink>
          </div>
          <div
            v-if="allChildrenInsolvent"
            class="p-5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50 text-center space-y-2 text-xs"
          >
            <ui-icon name="lock" size="md" class="text-amber-700 dark:text-amber-400 mx-auto" />
            <p class="font-semibold text-slate-900 dark:text-white">Calificaciones restringidas por solvencia administrativa</p>
            <p class="text-slate-600 dark:text-slate-300">Regulariza tu estado de cuenta o acude a Control de Estudios.</p>
          </div>
          <ui-empty-state
            v-else-if="!stats.personal?.recent_grades?.length"
            icon="grades"
            title="Sin calificaciones registradas"
            message="Las evaluaciones calificadas aparecerán automáticamente aquí."
          />
          <ul v-else class="divide-y divide-slate-200 dark:divide-slate-800">
            <li v-for="g in stats.personal.recent_grades" :key="g.id" class="py-2.5 flex items-center justify-between text-sm">
              <div>
                <p class="font-medium text-slate-900 dark:text-slate-100">{{ g.exam_title || 'Evaluación' }}</p>
                <p class="text-xs text-slate-500">{{ formatDate(g.exam_date) }}</p>
              </div>
              <span v-if="g.grading_mode === 'qualitative'" class="font-semibold text-blue-900 dark:text-blue-400 text-xs">
                {{ formatQualitative(g.qualitative_code) }} · Literal {{ g.mppe_literal || g.grade_letter }}
              </span>
              <span v-else class="font-semibold tabular-nums text-blue-900 dark:text-blue-400">
                {{ g.marks_obtained }} / {{ g.total_marks }}
              </span>
            </li>
          </ul>
        </section>

        <section class="surface-card p-5">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-base font-semibold font-display">Bloques de horario</h2>
            <NuxtLink to="/schedules" class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline">Horario completo</NuxtLink>
          </div>
          <ui-empty-state
            v-if="!stats.personal?.today_schedule?.length"
            icon="schedules"
            title="Sin horario asignado"
            message="Consulta el horario semanal completo desde el menú lateral."
          />
          <ul v-else class="divide-y divide-slate-200 dark:divide-slate-800">
            <li v-for="slot in stats.personal.today_schedule" :key="slot.id" class="py-2.5 flex items-center justify-between text-sm">
              <div>
                <p class="font-medium text-slate-900 dark:text-slate-100">{{ slot.subject_name || 'Asignatura' }}</p>
                <p class="text-xs text-slate-500">{{ slot.room_name || 'Aula' }} · {{ slot.day_of_week }}</p>
              </div>
              <span class="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                {{ String(slot.start_time || '').slice(0, 5) }} - {{ String(slot.end_time || '').slice(0, 5) }}
              </span>
            </li>
          </ul>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/composables/useApi'
import { useInstitution } from '~/composables/useInstitution'

import { useLanguage } from '~/composables/useLanguage'

const { t } = useLanguage()
const authStore = useAuthStore()
const api = useApi()
const { videoExamsEnabled } = useInstitution()

const stats = ref<any>(null)
const loading = ref(true)
const loadError = ref('')

const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

const currentRole = computed(() => authStore.userRole || authStore.user?.role || '')
const isTeacher = computed(() => currentRole.value === 'teacher')
const isAdminOrStaff = computed(() => ['admin', 'coordinator', 'control_estudio', 'staff'].includes(currentRole.value))
const canSeeFinance = computed(() => ['admin', 'staff'].includes(currentRole.value))
const canEnrollStudents = computed(() => ['admin', 'control_estudio'].includes(currentRole.value))
const isStudentOrParent = computed(() => ['student', 'parent'].includes(currentRole.value))
const teacherCaps = computed<Record<string, any>>(() => stats.value?.teacher_summary?.capabilities || authStore.user?.capabilities || {})
const teacherScopeSummary = computed(() => {
  const c = teacherCaps.value
  if (c.is_homeroom_teacher && c.teaches_basic_or_inicial && c.teaches_media) return 'Docente Especialista (Básica y Media) + Profesor Guía'
  if (c.is_classroom_teacher) return 'Docente de Aula / Planta'
  if (c.is_homeroom_teacher) return 'Docente + Profesor Guía'
  if (c.teaches_basic_or_inicial && c.teaches_media) return 'Docente Especialista (Básica y Media)'
  if (c.teaches_basic_or_inicial) return 'Docente Especialista (Inicial / Primaria)'
  return 'Docente de Educación Media General'
})

const pageTitle = computed(() => {
  if (currentRole.value === 'parent') return 'Portal de Representantes'
  if (currentRole.value === 'student') return 'Portal Estudiantil'
  if (currentRole.value === 'teacher') return 'Panel Docente'
  if (currentRole.value === 'control_estudio') return 'Panel de Control de Estudios'
  if (currentRole.value === 'coordinator') return 'Panel de Coordinación Académica'
  if (currentRole.value === 'staff') return 'Panel de Administración y Cobranzas'
  return 'Panel Institucional'
})

const personalStudents = computed(() => stats.value?.personal?.students || [])
const anyChildInsolvent = computed(() =>
  personalStudents.value.some((s: any) => s.solvency && s.solvency.is_solvent === false)
)
const allChildrenInsolvent = computed(() =>
  personalStudents.value.length > 0 && personalStudents.value.every((s: any) => s.solvency && s.solvency.is_solvent === false)
)

const formattedCurrentDate = computed(() => {
  const now = new Date()
  const str = now.toLocaleDateString('es-VE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return str.charAt(0).toUpperCase() + str.slice(1)
})

const monthlyFinanceChartData = computed(() =>
  (stats.value?.monthly_finance || []).map((m: any, idx: number) => ({
    label: monthNames[idx] || `M${idx + 1}`,
    value: Number(m.verified_usd || 0),
    secondary: Number(m.pending_usd || 0)
  }))
)

const pendingPersonalFees = computed(() => {
  const fees = stats.value?.personal?.fees || []
  return fees.filter((f: any) => ['pending', 'overdue', 'partial'].includes(f.status)).length
})

const formatQualitative = (code?: string) => {
  if (code === 'C') return 'C · Consolidado'
  if (code === 'P') return 'P · En Proceso'
  if (code === 'I') return 'I · Iniciado'
  return code || '—'
}

const pct = (part: number, total: number) => {
  if (!total) return 0
  return Math.round((part / total) * 100)
}

const formatMoney = (val: number) => Number(val || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const formatDate = (iso?: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return String(iso)
  return d.toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' })
}

const loadStats = async (forceRefresh = false) => {
  loading.value = true
  loadError.value = ''
  try {
    stats.value = await api.get(
      'dashboard-stats',
      forceRefresh ? { _nocache: '1' } : {},
      forceRefresh ? { bypassCache: true } : {}
    )
  } catch (err: any) {
    loadError.value = err?.userMessage || err?.data?.message || err?.message || 'No se pudieron cargar las métricas del panel.'
  } finally {
    loading.value = false
  }
}

onMounted(() => loadStats(false))
</script>
