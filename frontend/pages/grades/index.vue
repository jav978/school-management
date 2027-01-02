<template>
  <div class="space-y-5">
    <!-- Top Header (Screen only) -->
    <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 print:hidden">
      <div class="flex items-center gap-2.5 min-w-0">
        <ui-icon name="grades" size="lg" class="text-slate-700 dark:text-slate-300 flex-shrink-0" />
        <div class="min-w-0">
          <h1 class="text-xl sm:text-2xl font-bold font-display text-slate-900 dark:text-white tracking-tight">
            {{ isStaffOrTeacher ? 'Registro de Calificaciones — Lineal' : 'Mis Calificaciones' }}
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {{ isStaffOrTeacher
              ? 'Columnas dinámicas enlazadas a tu Plan de Evaluación, ponderación MPPE (% ↔ 20 pts) y bitácora de observaciones.'
              : 'Consulta tus calificaciones y progreso por momento académico.'
            }}
          </p>
        </div>
      </div>

      <!-- Actions for Teacher / Admin -->
      <div v-if="isStaffOrTeacher" class="flex flex-wrap items-center gap-2">
        <ui-help-video-button module-key="grades-linear" />
        <NuxtLink
          to="/planning"
          class="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
        >
          <ui-icon name="planning" size="xs" />
          <span>Plan de Evaluación</span>
        </NuxtLink>

        <button
          type="button"
          @click="showAcronymsModal = true"
          class="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon name="info" size="xs" />
          <span>Acrónimos</span>
        </button>

        <button
          type="button"
          :disabled="!gradebook"
          @click="openSabanaStudio"
          class="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon name="eye" size="xs" />
          <span>Preview / Imprimir PDF</span>
        </button>

        <button
          type="button"
          :disabled="!gradebook || downloadingKey === 'sabana'"
          @click="downloadSabanaVectorPdf"
          class="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon :name="downloadingKey === 'sabana' ? 'loader' : 'download'" size="xs" :class="downloadingKey === 'sabana' ? 'animate-spin' : ''" />
          <span>{{ downloadingKey === 'sabana' ? 'Generando PDF...' : 'Sábana PDF' }}</span>
        </button>

        <button
          type="button"
          data-testid="download-grades-excel-btn"
          :disabled="!gradebook || downloadingTemplate"
          @click="downloadGradesExcelTemplate"
          class="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
          title="Descargar plantilla oficial Excel (.xlsx) prellenada con la nómina"
        >
          <ui-icon :name="downloadingTemplate ? 'loader' : 'fileText'" size="xs" :class="downloadingTemplate ? 'animate-spin' : ''" />
          <span>{{ downloadingTemplate ? 'Preparando...' : 'Plantilla Excel' }}</span>
        </button>

        <button
          type="button"
          data-testid="open-grades-import-btn"
          :disabled="!gradebook || plannedColumns.length === 0"
          @click="openExcelImportModal"
          class="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
          title="Importar calificaciones masivamente desde Excel o CSV con validación anti-duplicidad"
        >
          <ui-icon name="upload" size="xs" />
          <span>Importar Excel</span>
        </button>

        <button
          type="button"
          data-testid="save-linear-gradebook-btn"
          :disabled="saving || !hasDirtyChanges"
          @click="saveAllChanges"
          class="px-4 py-2 text-xs font-semibold rounded-lg bg-brand-primary hover:bg-brand-primary/90 text-white disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon :name="saving ? 'loader' : 'check'" size="xs" :class="saving ? 'animate-spin' : ''" />
          <span>{{ saving ? 'Guardando...' : (hasDirtyChanges ? 'Guardar Cambios' : 'Guardado') }}</span>
        </button>
      </div>
    </div>

    <!-- ==================== TEACHER / ADMIN LINEAR GRADEBOOK ==================== -->
    <template v-if="isStaffOrTeacher">
      <!-- Moment Tabs + Class-Subject Selector -->
      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 space-y-4 print:hidden">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <!-- 3 Moment Tabs -->
          <div class="inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-lg p-0.5 bg-slate-50 dark:bg-slate-800/60 self-start">
            <button
              v-for="m in [1, 2, 3]"
              :key="m"
              type="button"
              @click="selectMoment(m)"
              :class="[
                activeMoment === m
                  ? 'bg-brand-primary text-white font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white',
                'px-3.5 sm:px-4 py-1.5 rounded-md text-xs transition-colors cursor-pointer'
              ]"
            >
              {{ momentLabel(m) }}
            </button>
          </div>

          <!-- Class-Subject Selector -->
          <div class="flex flex-wrap items-center gap-2.5 flex-1 md:justify-end">
            <label for="gb-class-subject" class="text-xs font-semibold text-slate-600 dark:text-slate-400">Cátedra / Sección:</label>
            <select
              id="gb-class-subject"
              v-model="selectedClassSubjectId"
              @change="loadGradebook"
              class="w-full sm:w-auto sm:min-w-[260px] px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 cursor-pointer"
            >
              <option v-if="classSubjects.length === 0" value="">Sin cátedras asignadas</option>
              <optgroup v-for="group in groupedClassSubjects" :key="group.id" :label="group.label">
                <option v-for="cs in group.items" :key="cs.id" :value="cs.id">
                  {{ cs.subject_name }} — {{ cs.class_name || `${cs.grade_name || ''} ${cs.section || ''}`.trim() }} ({{ cs.grading_mode === 'qualitative' ? 'C/P/I' : '1–20' }})
                </option>
              </optgroup>
            </select>
          </div>
        </div>

        <!-- Institutional Context Strip + Dynamic Weighting Bar -->
        <div v-if="gradebook" class="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600 dark:text-slate-300">
              <span class="font-bold text-slate-900 dark:text-white">{{ gradebook.meta.subject_name }}</span>
              <span>{{ gradebook.meta.class_name }}</span>
              <span>Año Escolar: <strong>{{ gradebook.meta.academic_year }}</strong></span>
              <span>Prof: <strong>{{ gradebook.meta.teacher_name }}</strong></span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-2.5 py-0.5 rounded-md text-[11px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                {{ isQualitative ? 'Inicial / Primaria · C, P, I, NE, NA → Literal A–E' : 'Media General · Escala 1–20 Ponderada' }}
              </span>
              <span v-if="hasDirtyChanges" class="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200/80 dark:border-amber-800/60">
                Cambios sin guardar
              </span>
            </div>
          </div>

          <!-- Plan Weighting Summary + Quick Actions -->
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 rounded-lg bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/70">
            <div class="space-y-1.5 flex-1 min-w-0">
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div class="flex flex-wrap items-center gap-2 text-slate-700 dark:text-slate-200">
                  <span class="font-semibold">{{ plannedColumns.length }} {{ plannedColumns.length === 1 ? 'evaluación planificada' : 'evaluaciones planificadas' }}</span>
                  <template v-if="!isQualitative">
                    <span class="text-slate-300 dark:text-slate-600">·</span>
                    <span class="tabular-nums font-bold" :class="livePlanTotals.points > 20.01 ? 'text-rose-600 dark:text-rose-400' : Math.abs(livePlanTotals.points - 20) < 0.05 ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900 dark:text-white'">
                      {{ livePlanTotals.points }} / 20 pts ({{ livePlanTotals.percent }}%)
                    </span>
                    <span v-if="livePlanTotals.remainingPoints > 0" class="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      · Por asignar: {{ livePlanTotals.remainingPoints }} pts ({{ livePlanTotals.remainingPercent }}%)
                    </span>
                    <span v-else-if="livePlanTotals.points > 20.01" class="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                      · Excede 20 pts (100%)
                    </span>
                    <span v-else class="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      · Plan completo (100%)
                    </span>
                  </template>
                </div>
              </div>
              <div v-if="!isQualitative" class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  class="h-full rounded-full transition-all duration-300"
                  :class="livePlanTotals.points > 20.01 ? 'bg-rose-600' : Math.abs(livePlanTotals.points - 20) < 0.05 ? 'bg-emerald-600' : 'bg-slate-900 dark:bg-slate-200'"
                  :style="{ width: `${Math.min(100, (livePlanTotals.points / 20) * 100)}%` }"
                />
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-2 flex-shrink-0">
              <button
                type="button"
                data-testid="quick-add-eval-btn"
                :disabled="plannedColumns.length >= 10"
                @click="openAddEvalModal"
                class="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ui-icon name="plus" size="xs" />
                <span>Agregar Evaluación</span>
              </button>
              <button
                v-if="!isQualitative && !hasRasgosColumn && plannedColumns.length < 10"
                type="button"
                :disabled="mutatingPlan"
                @click="quickAddRasgosMppe"
                class="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
                title="Agrega automáticamente Rasgos Personales y Formativos MPPE (10% · 2 pts)"
              >
                <ui-icon name="checkSquare" size="xs" />
                <span>+ Rasgos MPPE (10% · 2 pts)</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Loading -->
      <div v-if="loading" class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-12 text-center print:hidden">
        <ui-icon name="loader" size="lg" class="animate-spin text-slate-400 mx-auto" />
        <p class="text-xs text-slate-500 mt-2">Cargando matriz de calificaciones...</p>
      </div>

      <!-- Empty class subjects -->
      <div v-else-if="!gradebook" class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-12 text-center print:hidden">
        <ui-icon name="grades" size="xl" class="text-slate-400 mx-auto mb-2" />
        <h3 class="text-sm font-bold text-slate-900 dark:text-white">Selecciona una cátedra y sección</h3>
        <p class="text-xs text-slate-500 mt-1">Elige una asignatura asignada en la barra superior para abrir el Registro Lineal.</p>
      </div>

      <!-- EMPTY PLANNED EVALUATIONS STATE (Coupled to Planning!) -->
      <div v-else-if="plannedColumns.length === 0" class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-8 sm:p-12 text-center space-y-4 print:hidden">
        <div class="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto text-slate-600 dark:text-slate-300">
          <ui-icon name="planning" size="lg" />
        </div>
        <div class="max-w-md mx-auto space-y-1.5">
          <h3 class="text-base font-bold text-slate-900 dark:text-white">
            Sin evaluaciones planificadas para el {{ momentLabel(activeMoment) }}
          </h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Las columnas del registro se generan dinámicamente a partir de tu Plan de Evaluación (Evaluación 1, Evaluación 2, etc.) con sus ponderaciones exactas (% y puntos).
          </p>
        </div>
        <div class="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            @click="openAddEvalModal"
            class="px-4 py-2 text-xs font-semibold rounded-lg bg-brand-primary text-white hover:bg-brand-primary/90 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ui-icon name="plus" size="xs" />
            <span>Crear Evaluación 1 aquí</span>
          </button>
          <NuxtLink
            to="/planning"
            class="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
          >
            <ui-icon name="planning" size="xs" />
            <span>Ir a Planificación Académica</span>
          </NuxtLink>
        </div>
      </div>

      <!-- DYNAMIC LINEAR GRADEBOOK SPREADSHEET MATRIX -->
      <div v-else class="space-y-5 print:hidden">
        <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden">
          <!-- Bulk Fill Mini Toolbar -->
          <div class="px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-400">
              <ui-icon name="listChecks" size="xs" />
              <span class="font-medium">{{ gradebook.rows.length }} estudiantes en nómina</span>
              <span class="hidden sm:inline">·</span>
              <span class="hidden sm:inline">Usa <kbd class="px-1 py-0.5 rounded border border-slate-300 dark:border-slate-600 text-[10px]">Tab</kbd> o <kbd class="px-1 py-0.5 rounded border border-slate-300 dark:border-slate-600 text-[10px]">Enter</kbd> para desplazarte.</span>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <label for="bulk-slot" class="text-[11px] font-medium text-slate-500">Llenado rápido:</label>
              <select id="bulk-slot" v-model.number="bulkSlot" class="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 max-w-[200px]">
                <option v-for="col in plannedColumns" :key="col.slot_index" :value="col.slot_index">
                  {{ col.display_label }}{{ !isQualitative && col.max_points > 0 ? ` (${col.weight_percent}% · ${col.max_points}p)` : '' }}
                </option>
              </select>
              <input
                v-model="bulkValue"
                type="text"
                :placeholder="bulkPlaceholder"
                class="w-20 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 uppercase text-center"
              />
              <button
                type="button"
                @click="applyBulkFill"
                class="px-2.5 py-1 text-xs font-semibold rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Aplicar
              </button>
            </div>
          </div>

          <!-- Quick Guide Strip: Unambiguous 0–20 Scale + NP / NA Rules -->
          <div
            v-if="!isQualitative"
            class="px-4 py-2 border-b border-slate-200/80 dark:border-slate-800 bg-[var(--bg-alt)]/60 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-muted)]"
          >
            <span class="inline-flex items-center gap-1.5 font-semibold text-[var(--text-heading)]">
              <ui-icon name="info" size="xs" class="text-[var(--primary)]" />
              <span>Escala única 0–20 en todas las evaluaciones</span>
            </span>
            <span>El sistema calcula automáticamente el aporte porcentual (ej. <strong class="font-mono">16</strong> en 30% = <strong class="font-mono">4.80/6p</strong>).</span>
            <span><strong class="text-rose-600 dark:text-rose-400 font-mono">NP</strong> = No entregó (0 pts + registro automático en Observaciones)</span>
            <span><strong class="text-amber-600 dark:text-amber-400 font-mono">NA</strong> = Pendiente Circular 006696</span>
          </div>

          <!-- ==================== MOBILE GRADEBOOK (ZERO HORIZONTAL SCROLL) ==================== -->
          <div class="md:hidden divide-y divide-slate-200/80 dark:divide-slate-800" data-testid="mobile-gradebook">
            <!-- Mobile Mode Switcher & Filter -->
            <div class="p-3 space-y-2.5 bg-slate-50/70 dark:bg-slate-800/40">
              <div class="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-200/60 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  data-testid="mobile-grades-mode-cards"
                  @click="mobileViewMode = 'cards'"
                  :class="mobileViewMode === 'cards'
                    ? 'bg-brand-primary text-white shadow-xs font-semibold'
                    : 'text-slate-700 dark:text-slate-300 font-medium'"
                  class="py-1.5 px-2.5 rounded-md text-xs transition-colors cursor-pointer"
                >
                  Tarjetas
                </button>
                <button
                  type="button"
                  data-testid="mobile-grades-mode-single"
                  @click="mobileViewMode = 'single'"
                  :class="mobileViewMode === 'single'
                    ? 'bg-brand-primary text-white shadow-xs font-semibold'
                    : 'text-slate-700 dark:text-slate-300 font-medium'"
                  class="py-1.5 px-2.5 rounded-md text-xs transition-colors cursor-pointer"
                >
                  Por Evaluación
                </button>
              </div>

              <div class="flex flex-col gap-2">
                <div v-if="mobileViewMode === 'single'" class="space-y-1">
                  <label for="mobile-eval-select" class="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Evaluación activa
                  </label>
                  <select
                    id="mobile-eval-select"
                    v-model.number="mobileSelectedSlot"
                    data-testid="mobile-eval-select"
                    class="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    <option v-for="col in plannedColumns" :key="col.slot_index" :value="col.slot_index">
                      {{ col.display_label }}{{ !isQualitative && col.max_points > 0 ? ` (${col.weight_percent}% · ${col.max_points} pts)` : '' }} — {{ col.short_label || col.topic_competency }}
                    </option>
                  </select>
                </div>

                <input
                  v-model="mobileSearchQuery"
                  type="search"
                  autocomplete="off"
                  placeholder="Filtrar estudiante por nombre o C.I...."
                  class="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400"
                />
              </div>
            </div>

            <!-- Empty state -->
            <div v-if="mobileFilteredRows.length === 0" class="py-8 px-4 text-center text-xs text-slate-500">
              {{ gradebook.rows.length === 0 ? 'No hay estudiantes matriculados en esta sección todavía.' : 'No se encontraron estudiantes con ese filtro.' }}
            </div>

            <!-- MODE 1: Collapsible Student Cards -->
            <div v-else-if="mobileViewMode === 'cards'" class="divide-y divide-slate-200/80 dark:divide-slate-800">
              <div
                v-for="row in mobileFilteredRows"
                :key="`mcard-${row.student_id}`"
                class="bg-white dark:bg-slate-900"
              >
                <button
                  type="button"
                  @click="toggleExpandedStudent(row.student_id)"
                  class="w-full px-3.5 py-3 flex items-center justify-between gap-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span class="w-6 h-6 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-center flex-shrink-0">
                      {{ row.row_num }}
                    </span>
                    <div class="min-w-0">
                      <p class="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{{ formatPersonName(row.full_name) }}</p>
                      <p class="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {{ row.dni || 'Sin C.I.' }} · Acum: {{ formatAccum(row) }}
                      </p>
                    </div>
                  </div>
                  <div class="flex items-center gap-2 flex-shrink-0">
                    <span class="min-w-[38px] px-2 py-1 rounded-md text-xs font-bold text-center tabular-nums bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                      {{ row.final_cohort_value || '—' }}
                    </span>
                    <ui-icon
                      name="chevronDown"
                      size="xs"
                      class="text-slate-400 transition-transform duration-150"
                      :class="expandedStudentId === row.student_id ? 'rotate-180' : ''"
                    />
                  </div>
                </button>

                <!-- Expanded Vertical Evaluation Form -->
                <div
                  v-if="expandedStudentId === row.student_id"
                  class="px-3.5 pb-4 pt-2 bg-slate-50/70 dark:bg-slate-800/30 border-t border-slate-100 dark:border-slate-800 space-y-2.5"
                >
                  <div
                    v-for="col in plannedColumns"
                    :key="`mcard-ev-${row.student_id}-${col.slot_index}`"
                    class="flex items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 rounded-lg px-3 py-2"
                  >
                    <div class="min-w-0 flex-1">
                      <p class="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {{ col.display_label }}
                        <span v-if="!isQualitative && col.max_points > 0" class="font-mono text-[10px] font-normal text-slate-500 dark:text-slate-400">
                          · {{ col.weight_percent }}% ({{ col.max_points }}p)
                        </span>
                      </p>
                      <p class="text-[11px] text-slate-500 dark:text-slate-400 truncate">{{ col.short_label || col.topic_competency }}</p>
                      <p
                        v-if="!isQualitative && cellWeightedHint(row.cells[col.slot_index], col)"
                        class="text-[10px] font-mono tabular-nums mt-0.5"
                        :class="cellHintClass(row.cells[col.slot_index])"
                      >
                        Aporte: {{ cellWeightedHint(row.cells[col.slot_index], col) }}
                      </p>
                    </div>
                    <input
                      :value="row.cells[col.slot_index]"
                      @input="onCellInput(row, col.slot_index, ($event.target as HTMLInputElement).value)"
                      type="text"
                      maxlength="5"
                      :disabled="col.eval_status === 'no_aplicada'"
                      :placeholder="col.eval_status === 'no_aplicada' ? 'N/A' : (isQualitative ? 'C/P/I' : '0–20')"
                      class="w-20 h-10 text-center text-sm font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white uppercase focus:outline-none focus:ring-2 focus:ring-brand-primary/40 disabled:opacity-40"
                      :class="[
                        cellStyleClass(row.cells[col.slot_index], col),
                        isCellInvalid(row.cells[col.slot_index]) ? 'ring-1 ring-rose-500' : ''
                      ]"
                    />
                  </div>

                  <!-- Special Adjustments & Final -->
                  <div class="grid grid-cols-3 gap-2 pt-1">
                    <div class="space-y-1">
                      <label class="block text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 text-center">Aprec. (+)</label>
                      <input
                        v-if="!isQualitative"
                        :value="row.bonus_points || ''"
                        @input="onSpecialInput(row, 'bonus_points', ($event.target as HTMLInputElement).value)"
                        type="number"
                        step="0.5"
                        min="-5"
                        max="5"
                        placeholder="0"
                        class="w-full h-9 text-center text-xs font-semibold tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                      <span v-else class="flex items-center justify-center h-9 text-xs text-slate-400">—</span>
                    </div>
                    <div class="space-y-1">
                      <label class="block text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 text-center">Ajuste 6696</label>
                      <input
                        v-if="!isQualitative"
                        :value="row.adjustment_points || ''"
                        @input="onSpecialInput(row, 'adjustment_points', ($event.target as HTMLInputElement).value)"
                        type="number"
                        step="0.5"
                        min="-5"
                        max="5"
                        placeholder="0"
                        class="w-full h-9 text-center text-xs font-semibold tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                      <span v-else class="flex items-center justify-center h-9 text-xs text-slate-400">—</span>
                    </div>
                    <div class="space-y-1">
                      <label class="block text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 text-center">Definitiva</label>
                      <input
                        :value="row.final_cohort_value"
                        @input="onManualFinalInput(row, ($event.target as HTMLInputElement).value)"
                        type="text"
                        maxlength="4"
                        class="w-full h-9 text-center text-xs font-bold rounded-lg border border-slate-900 dark:border-slate-200 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 uppercase"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- MODE 2: Single Evaluation Quick Classroom Entry -->
            <div v-else-if="mobileSelectedCol" class="divide-y divide-slate-200/80 dark:divide-slate-800">
              <div class="px-3.5 py-2 bg-[var(--bg-alt)]/60 text-[11px] text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2">
                <span class="font-semibold truncate">{{ mobileSelectedCol.display_label }}: {{ mobileSelectedCol.topic_competency }}</span>
                <span v-if="!isQualitative && mobileSelectedCol.max_points > 0" class="font-mono font-semibold flex-shrink-0">
                  {{ mobileSelectedCol.weight_percent }}% · {{ mobileSelectedCol.max_points }}p
                </span>
              </div>
              <div
                v-for="row in mobileFilteredRows"
                :key="`msingle-${row.student_id}-${mobileSelectedCol.slot_index}`"
                class="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white dark:bg-slate-900"
              >
                <div class="min-w-0 flex-1">
                  <p class="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    <span class="font-mono text-slate-400 mr-1">{{ row.row_num }}.</span>{{ formatPersonName(row.full_name) }}
                  </p>
                  <p class="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    Def: {{ row.final_cohort_value || '—' }}
                    <template v-if="!isQualitative && cellWeightedHint(row.cells[mobileSelectedCol.slot_index], mobileSelectedCol)">
                      · {{ cellWeightedHint(row.cells[mobileSelectedCol.slot_index], mobileSelectedCol) }}
                    </template>
                  </p>
                </div>
                <input
                  :value="row.cells[mobileSelectedCol.slot_index]"
                  @input="onCellInput(row, mobileSelectedCol.slot_index, ($event.target as HTMLInputElement).value)"
                  type="text"
                  maxlength="5"
                  :disabled="mobileSelectedCol.eval_status === 'no_aplicada'"
                  :placeholder="mobileSelectedCol.eval_status === 'no_aplicada' ? 'N/A' : (isQualitative ? 'C/P/I' : '0–20')"
                  class="w-20 h-10 text-center text-sm font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white uppercase focus:outline-none focus:ring-2 focus:ring-brand-primary/40 disabled:opacity-40"
                  :class="[
                    cellStyleClass(row.cells[mobileSelectedCol.slot_index], mobileSelectedCol),
                    isCellInvalid(row.cells[mobileSelectedCol.slot_index]) ? 'ring-1 ring-rose-500' : ''
                  ]"
                />
              </div>
            </div>
          </div>

          <!-- ==================== DESKTOP / TABLET SPREADSHEET MATRIX ==================== -->
          <div class="hidden md:block overflow-x-auto">
            <table class="w-full border-collapse text-xs">
              <thead>
                <!-- Group Row -->
                <tr class="bg-slate-100/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
                  <th colspan="3" class="py-2 px-3 text-left font-bold border-r border-slate-200 dark:border-slate-700 sm:sticky sm:left-0 z-20 bg-slate-100 dark:bg-slate-800">
                    Datos Estudiantes
                  </th>
                  <th :colspan="plannedColumns.length + 1" class="py-2 px-3 text-center font-bold border-r border-slate-200 dark:border-slate-700">
                    Evaluaciones Planificadas ({{ momentLabel(activeMoment) }})
                  </th>
                  <th colspan="3" class="py-2 px-3 text-center font-bold">
                    Registro Especial
                  </th>
                </tr>

                <!-- Column Headers Row -->
                <tr class="bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                  <th class="py-2.5 px-2 text-center font-semibold w-9 border-r border-slate-200 dark:border-slate-800 sm:sticky sm:left-0 z-20 bg-slate-50 dark:bg-slate-900">#</th>
                  <th class="py-2.5 px-2.5 text-left font-semibold min-w-[125px] border-r border-slate-200 dark:border-slate-800 sm:sticky sm:left-9 z-20 bg-slate-50 dark:bg-slate-900">DNI / C.I.</th>
                  <th class="py-2.5 px-3 text-left font-semibold min-w-[200px] border-r border-slate-200 dark:border-slate-700 sm:sticky sm:left-[162px] z-20 bg-slate-50 dark:bg-slate-900">
                    Apellidos y Nombres
                  </th>

                  <!-- Dynamic Planned Evaluation Columns: Evaluación 1, Evaluación 2... -->
                  <th
                    v-for="col in plannedColumns"
                    :key="col.slot_index"
                    :title="`${col.display_label}: ${col.topic_competency}${col.activity_name ? ` — ${col.activity_name}` : ''}${!isQualitative && col.max_points > 0 ? ` (${col.weight_percent}% · ${col.max_points} pts)` : ''}`"
                    class="py-2 px-2 text-center border-r border-slate-200 dark:border-slate-800 align-top min-w-[116px]"
                    :class="(!col.is_active_in_calc || col.eval_status === 'no_aplicada') ? 'bg-slate-100/80 dark:bg-slate-800/50 opacity-70' : ''"
                  >
                    <div class="flex flex-col items-center gap-1">
                      <div class="flex items-center justify-center gap-1.5">
                        <input
                          type="checkbox"
                          :checked="col.is_active_in_calc"
                          @change="toggleColumnActive(col)"
                          title="Incluir o excluir del cálculo del momento"
                          class="rounded border-slate-300 dark:border-slate-600 cursor-pointer"
                        />
                        <span class="font-bold text-[11px] text-slate-900 dark:text-white whitespace-nowrap">
                          {{ col.display_label }}
                        </span>
                      </div>

                      <!-- Weighting Pill (% · pts) -->
                      <span
                        v-if="!isQualitative && col.max_points > 0"
                        class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-slate-200/70 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300/60 dark:border-slate-700 tabular-nums"
                      >
                        {{ col.weight_percent }}% · {{ col.max_points }} pts
                      </span>

                      <!-- Short label -->
                      <span class="text-[10px] leading-tight text-slate-500 dark:text-slate-400 max-w-[108px] truncate font-normal">
                        {{ col.short_label || col.topic_competency }}
                      </span>

                      <!-- Status badge if no_aplicada / reprogramada -->
                      <span
                        v-if="col.eval_status === 'no_aplicada'"
                        class="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wide bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                      >
                        No aplicada
                      </span>
                      <span
                        v-else-if="col.eval_status === 'reprogramada'"
                        class="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wide bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                      >
                        Reprogramada
                      </span>

                      <!-- Compact column actions: Split & Edit -->
                      <div class="flex items-center gap-1 pt-0.5">
                        <button
                          v-if="!isQualitative && plannedColumns.length < 10 && col.max_points >= 1"
                          type="button"
                          :data-testid="`split-eval-btn-${col.eval_number}`"
                          @click="openSplitModal(col)"
                          class="p-1 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                          title="Dividir esta evaluación en dos"
                        >
                          <ui-icon name="split" size="xs" />
                        </button>
                        <button
                          type="button"
                          :data-testid="`edit-eval-btn-${col.eval_number}`"
                          @click="openEditEvalModal(col)"
                          class="p-1 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                          title="Editar ponderación, título o estado"
                        >
                          <ui-icon name="edit" size="xs" />
                        </button>
                      </div>
                    </div>
                  </th>

                  <!-- Acum -->
                  <th
                    class="py-2.5 px-2 text-center font-bold bg-slate-100/80 dark:bg-slate-800/70 text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-700 min-w-[70px]"
                    title="Suma automática de los puntos ponderados de cada evaluación (máx. 20 pts)"
                  >
                    Acum (20p)
                  </th>

                  <!-- Registro Especial -->
                  <th
                    class="py-2.5 px-1.5 text-center font-semibold border-r border-slate-200 dark:border-slate-800 min-w-[66px]"
                    title="Puntos de apreciación docente opcionales (entre -5 y +5 pts, tope final 20)"
                  >
                    Aprec. (+)
                  </th>
                  <th
                    class="py-2.5 px-1.5 text-center font-semibold border-r border-slate-200 dark:border-slate-800 min-w-[70px]"
                    title="Ajuste opcional por superación pedagógica (Circular 006696) o Consejo Docente"
                  >
                    Ajuste 6696
                  </th>
                  <th
                    class="py-2.5 px-2.5 text-center font-bold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 min-w-[82px]"
                    title="Nota definitiva del momento redondeada según normativa MPPE (01–20)"
                  >
                    Definitiva
                  </th>
                </tr>
              </thead>

              <tbody class="divide-y divide-slate-200/80 dark:divide-slate-800">
                <tr v-if="gradebook.rows.length === 0">
                  <td :colspan="plannedColumns.length + 7" class="py-10 text-center text-slate-500">
                    No hay estudiantes matriculados en esta sección todavía.
                  </td>
                </tr>

                <tr
                  v-for="(row, rIdx) in gradebook.rows"
                  :key="row.student_id"
                  class="hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                >
                  <td class="py-1.5 px-2 text-center font-mono text-slate-500 border-r border-slate-200 dark:border-slate-800 sm:sticky sm:left-0 z-10 bg-white dark:bg-slate-900">
                    {{ row.row_num }}
                  </td>
                  <td class="py-1.5 px-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800 sm:sticky sm:left-9 z-10 bg-white dark:bg-slate-900 whitespace-nowrap">
                    {{ row.dni || '—' }}
                  </td>
                  <td class="py-1.5 px-3 font-medium text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-700 sm:sticky sm:left-[162px] z-10 bg-white dark:bg-slate-900 whitespace-nowrap">
                    {{ formatPersonName(row.full_name) }}
                  </td>

                  <!-- Dynamic Planned Evaluation Editable Cells (Always 0–20 with live weighted pts preview) -->
                  <td
                    v-for="col in plannedColumns"
                    :key="col.slot_index"
                    class="p-0.5 border-r border-slate-200/80 dark:border-slate-800 align-middle"
                    :class="col.eval_status === 'no_aplicada' ? 'bg-slate-50/90 dark:bg-slate-800/40' : ''"
                  >
                    <div class="flex flex-col items-center">
                      <input
                        :value="row.cells[col.slot_index]"
                        @input="onCellInput(row, col.slot_index, ($event.target as HTMLInputElement).value)"
                        @keydown.enter.prevent="focusNextRow(rIdx, col.slot_index)"
                        :data-cell="`${rIdx}-${col.slot_index}`"
                        type="text"
                        maxlength="5"
                        :disabled="col.eval_status === 'no_aplicada'"
                        :placeholder="col.eval_status === 'no_aplicada' ? 'N/A' : (isQualitative ? 'C/P/I' : '0–20')"
                        :title="cellTooltip(row.cells[col.slot_index], col)"
                        class="w-full h-7 text-center text-xs font-semibold bg-transparent focus:bg-slate-100 dark:focus:bg-slate-800 text-slate-900 dark:text-white uppercase focus:outline-none focus:ring-1 focus:ring-brand-primary rounded disabled:opacity-40 disabled:cursor-not-allowed"
                        :class="[
                          cellStyleClass(row.cells[col.slot_index], col),
                          isCellInvalid(row.cells[col.slot_index]) ? 'ring-1 ring-rose-500 bg-rose-50/50 dark:bg-rose-950/30' : ''
                        ]"
                      />
                      <span
                        v-if="!isQualitative && cellWeightedHint(row.cells[col.slot_index], col)"
                        class="text-[9.5px] font-mono leading-tight pb-0.5 tabular-nums select-none"
                        :class="cellHintClass(row.cells[col.slot_index])"
                      >
                        {{ cellWeightedHint(row.cells[col.slot_index], col) }}
                      </span>
                    </div>
                  </td>

                  <!-- Acum (Calculated) -->
                  <td class="py-1.5 px-2 text-center font-bold tabular-nums bg-slate-50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-700">
                    {{ formatAccum(row) }}
                  </td>

                  <!-- +P Acum -->
                  <td class="p-0.5 border-r border-slate-200/80 dark:border-slate-800">
                    <input
                      v-if="!isQualitative"
                      :value="row.bonus_points || ''"
                      @input="onSpecialInput(row, 'bonus_points', ($event.target as HTMLInputElement).value)"
                      type="number"
                      step="0.5"
                      min="-5"
                      max="5"
                      placeholder="0"
                      class="w-full h-8 text-center text-xs tabular-nums bg-transparent focus:bg-slate-100 dark:focus:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-brand-primary rounded"
                    />
                    <span v-else class="block text-center text-slate-400">—</span>
                  </td>

                  <!-- ->P -->
                  <td class="p-0.5 border-r border-slate-200/80 dark:border-slate-800">
                    <input
                      v-if="!isQualitative"
                      :value="row.adjustment_points || ''"
                      @input="onSpecialInput(row, 'adjustment_points', ($event.target as HTMLInputElement).value)"
                      type="number"
                      step="0.5"
                      min="-5"
                      max="5"
                      placeholder="0"
                      class="w-full h-8 text-center text-xs tabular-nums bg-transparent focus:bg-slate-100 dark:focus:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-brand-primary rounded"
                    />
                    <span v-else class="block text-center text-slate-400">—</span>
                  </td>

                  <!-- Final Cohorte -->
                  <td class="p-0.5 bg-slate-100/90 dark:bg-slate-800/80">
                    <input
                      :value="row.final_cohort_value"
                      @input="onManualFinalInput(row, ($event.target as HTMLInputElement).value)"
                      type="text"
                      maxlength="4"
                      :title="row.is_manual_override ? 'Valor definitivo editado manualmente' : 'Valor definitivo calculado automáticamente (editable)'"
                      class="w-full h-8 text-center text-xs font-bold bg-transparent focus:bg-white dark:focus:bg-slate-900 text-slate-900 dark:text-white uppercase focus:outline-none focus:ring-1 focus:ring-brand-primary rounded"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Dynamic Evaluations Legend Footer -->
          <div class="px-4 py-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
            <span v-for="(col, idx) in plannedColumns" :key="col.slot_index">
              <strong class="text-slate-900 dark:text-slate-200">{{ col.display_label }}:</strong>
              {{ col.topic_competency }}
              <span v-if="!isQualitative && col.max_points > 0" class="font-mono text-slate-500">({{ col.weight_percent }}% · {{ col.max_points }} pts)</span>
              <span v-if="col.eval_status === 'no_aplicada'" class="text-rose-600 dark:text-rose-400 font-semibold"> [No aplicada]</span>
              <span v-else-if="col.eval_status === 'reprogramada'" class="text-amber-600 dark:text-amber-400 font-semibold"> [Reprogramada]</span>
              <span v-if="idx < plannedColumns.length - 1" class="mx-1.5 text-slate-300 dark:text-slate-600">|</span>
            </span>
          </div>
        </div>

        <!-- ==================== OBSERVACIONES E INCIDENCIAS DEL MOMENTO (ENTER PARA GUARDAR) ==================== -->
        <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <ui-icon name="message" size="sm" class="text-slate-600 dark:text-slate-300" />
              <div>
                <h2 class="text-sm font-bold text-slate-900 dark:text-white">
                  Observaciones y Novedades de Evaluación ({{ momentLabel(activeMoment) }})
                </h2>
                <p class="text-[11px] text-slate-500 dark:text-slate-400">
                  Registra si una evaluación no se pudo aplicar, fue reprogramada o ajustó su ponderación. Escribe el motivo y presiona <kbd class="px-1 py-0.5 rounded border border-slate-300 dark:border-slate-600 text-[10px] font-mono">Enter</kbd> para guardar en la base de datos.
                </p>
              </div>
            </div>
            <span class="text-[11px] font-mono text-slate-500 tabular-nums">
              {{ observationsList.length }} registro{{ observationsList.length !== 1 ? 's' : '' }}
            </span>
          </div>

          <!-- Inline Enter-to-Save Form -->
          <div class="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
            <div class="md:col-span-3">
              <label for="obs-target-eval" class="sr-only">Evaluación</label>
              <select
                id="obs-target-eval"
                v-model="obsForm.plan_item_id"
                class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
              >
                <option value="">General del momento</option>
                <option v-for="col in plannedColumns" :key="col.plan_item_id" :value="col.plan_item_id">
                  {{ col.display_label }} — {{ col.short_label }}
                </option>
              </select>
            </div>

            <div class="md:col-span-3">
              <label for="obs-category" class="sr-only">Tipo de novedad</label>
              <select
                id="obs-category"
                v-model="obsForm.category"
                class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
              >
                <option value="no_aplicada">No se pudo aplicar</option>
                <option value="reprogramada">Reprogramada</option>
                <option value="ponderacion">Cambio de ponderación</option>
                <option value="general">Observación general</option>
              </select>
            </div>

            <div class="md:col-span-6 flex items-center gap-2">
              <input
                v-model="obsForm.observation_text"
                data-testid="gradebook-observation-input"
                @keydown.enter.prevent="submitObservation"
                type="text"
                placeholder="Ej: No se aplicó por suspensión de actividades eléctricas; se reprograma para el lunes..."
                class="flex-1 min-w-0 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary"
              />
              <button
                type="button"
                data-testid="save-observation-btn"
                :disabled="savingObs || !obsForm.observation_text.trim()"
                @click="submitObservation"
                class="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer flex-shrink-0"
              >
                <ui-icon :name="savingObs ? 'loader' : 'check'" size="xs" :class="savingObs ? 'animate-spin' : ''" />
                <span>Guardar</span>
              </button>
            </div>
          </div>

          <!-- Persisted Observations Log -->
          <div v-if="observationsList.length > 0" class="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200/70 dark:border-slate-800 rounded-lg overflow-hidden">
            <div
              v-for="obs in observationsList"
              :key="obs.id"
              class="px-3.5 py-2.5 flex items-start justify-between gap-3 bg-slate-50/40 dark:bg-slate-800/20 text-xs"
            >
              <div class="space-y-1 min-w-0">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border" :class="obsCategoryBadgeClass(obs.category)">
                    {{ obsCategoryLabel(obs.category) }}
                  </span>
                  <span v-if="obs.eval_label" class="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                    {{ obs.eval_label }}
                  </span>
                  <span class="text-[11px] text-slate-400 tabular-nums">
                    {{ formatDateTime(obs.created_at) }} · {{ obs.author_name }}
                  </span>
                </div>
                <p class="text-slate-800 dark:text-slate-200 leading-snug">{{ obs.observation_text }}</p>
              </div>
              <button
                type="button"
                @click="archiveObservation(obs.id)"
                title="Desactivar observación"
                class="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer flex-shrink-0"
              >
                <ui-icon name="close" size="xs" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- ==================== STUDENT / PARENT READ-ONLY VIEW (SOLVENCY-GATED) ==================== -->
    <template v-else>
      <div class="space-y-4">
        <!-- Multi-Child Selector & Moment Selector -->
        <div class="surface-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-2">
            <button
              v-for="st in familyPortal.students"
              :key="st.id"
              type="button"
              :data-testid="`family-student-tab-${st.id}`"
              @click="selectFamilyStudent(st.id)"
              class="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer"
              :class="Number(familyPortal.active_student?.id) === Number(st.id)
                ? 'bg-brand-primary text-white border-brand-primary'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'"
            >
              <span
                class="w-2 h-2 rounded-full"
                :class="st.solvency?.is_solvent ? 'bg-emerald-400' : 'bg-rose-400'"
              />
              <span>{{ st.full_name }}</span>
              <span class="opacity-75 text-[10px]">({{ st.class_name || st.grade_name || 'Activo' }})</span>
            </button>
          </div>

          <div class="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg gap-1 self-start sm:self-auto">
            <button
              v-for="m in [1, 2, 3]"
              :key="m"
              type="button"
              @click="selectFamilyMoment(m)"
              class="px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer"
              :class="activeMoment === m
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'"
            >
              {{ momentLabel(m) }}
            </button>
          </div>
        </div>

        <div v-if="loadingStudentGrades" class="surface-card p-10 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
          <ui-icon name="loader" size="md" class="animate-spin" />
          <span>Consultando solvencia y calificaciones del momento...</span>
        </div>

        <!-- STRICT SOLVENCY LOCK BANNER -->
        <ui-solvency-lock-banner
          v-else-if="familyPortal.solvency_blocked"
          :student-name="familyPortal.active_student?.full_name"
          :solvency="familyPortal.solvency"
          :role="currentRole"
          module-label="Calificaciones"
        />

        <!-- SOLVENT: REAL PER-SUBJECT EVALUATION BREAKDOWN -->
        <div v-else-if="familyPortal.subjects.length === 0" class="surface-card p-10 text-center space-y-2">
          <ui-icon name="grades" size="lg" class="text-slate-400 mx-auto" />
          <p class="text-sm font-semibold text-slate-800 dark:text-slate-100">
            Aún no hay evaluaciones cargadas para {{ momentLabel(activeMoment) }}
          </p>
          <p class="text-xs text-slate-500">
            Tu cuenta se encuentra solvente. Cuando los docentes publiquen las evaluaciones del momento, aparecerán automáticamente aquí.
          </p>
        </div>

        <div v-else data-testid="family-grades-unlocked" class="space-y-4">
          <div class="surface-card p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex items-center gap-2">
              <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold">
                <ui-icon name="check" size="xs" />
                <span>Cuenta Solvente</span>
              </span>
              <span class="text-slate-600 dark:text-slate-300 font-medium">
                {{ familyPortal.active_student?.full_name }} · {{ familyPortal.active_student?.class_name || familyPortal.active_student?.grade_name }}
              </span>
            </div>
            <span class="text-slate-500">{{ familyPortal.subjects.length }} asignatura(s) · {{ momentLabel(activeMoment) }}</span>
          </div>

          <div
            v-for="subj in familyPortal.subjects"
            :key="subj.class_subject_id"
            class="surface-card overflow-hidden"
          >
            <div class="px-4 py-3 bg-slate-50/80 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 class="text-sm font-bold text-slate-900 dark:text-white">{{ subj.subject_name }}</h3>
                <p class="text-[11px] text-slate-500">Docente: {{ subj.teacher_name }}</p>
              </div>
              <div class="flex items-center gap-3 text-xs">
                <span v-if="subj.accumulated_score !== null" class="font-mono text-slate-600 dark:text-slate-300">
                  Acum: <strong>{{ subj.accumulated_score }}</strong>
                </span>
                <span class="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold tabular-nums">
                  Definitiva: {{ subj.final_cohort_value || 'Pend.' }}
                  <template v-if="subj.mppe_literal"> ({{ subj.mppe_literal }})</template>
                </span>
              </div>
            </div>

            <div v-if="subj.evaluations.length === 0" class="px-4 py-4 text-xs text-slate-500">
              Sin evaluaciones planificadas registradas en este momento.
            </div>
            <div v-else class="overflow-x-auto">
              <table class="w-full text-left text-xs border-collapse">
                <thead class="text-[10px] uppercase text-slate-500 border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th class="py-2 px-4">Evaluación</th>
                    <th class="py-2 px-3">Estrategia / Tema</th>
                    <th class="py-2 px-3 text-center">Ponderación</th>
                    <th class="py-2 px-4 text-center">Calificación</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr v-for="ev in subj.evaluations" :key="ev.slot_index">
                    <td class="py-2 px-4 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">Eval. {{ ev.eval_number }}</td>
                    <td class="py-2 px-3 text-slate-600 dark:text-slate-300">
                      <span class="font-medium text-slate-800 dark:text-slate-100">{{ ev.topic }}</span>
                      <span v-if="ev.activity" class="block text-[11px] text-slate-400">{{ ev.activity }}</span>
                    </td>
                    <td class="py-2 px-3 text-center font-mono text-slate-500">
                      {{ subj.grading_mode === 'qualitative' ? 'Cualitativa' : `${ev.weight_percent}% (${ev.max_points}p)` }}
                    </td>
                    <td class="py-2 px-4 text-center font-bold font-mono text-slate-900 dark:text-white">
                      {{ ev.raw_value || '—' }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- MODAL: DIVIDIR EVALUACIÓN EN DOS -->
    <Teleport to="body">
      <div v-if="splitModal.open && splitModal.col" class="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs" @click.self="splitModal.open = false">
        <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-lg max-h-[90vh] overflow-y-auto">
          <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <ui-icon name="split" size="sm" class="text-slate-700 dark:text-slate-200" />
              <div>
                <h2 class="text-sm font-bold text-slate-900 dark:text-white">
                  Dividir {{ splitModal.col.display_label }} en 2 Evaluaciones
                </h2>
                <p class="text-[11px] text-slate-500">
                  Original: {{ splitModal.col.weight_percent }}% ({{ splitModal.col.max_points }} pts) — se mantendrá el total exacto.
                </p>
              </div>
            </div>
            <button type="button" @click="splitModal.open = false" class="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
              <ui-icon name="close" size="sm" />
            </button>
          </div>

          <div class="p-5 space-y-4 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <!-- Parte 1 -->
              <div class="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-2.5">
                <p class="font-bold text-slate-900 dark:text-white">Parte 1</p>
                <div>
                  <label class="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Tema / Título</label>
                  <input v-model="splitModal.part1_title" type="text" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white" />
                </div>
                <div class="grid grid-cols-2 gap-2">
                  <div>
                    <label class="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Porcentaje (%)</label>
                    <input
                      :value="splitModal.part1_percent"
                      @input="onSplitPercentChange(1, ($event.target as HTMLInputElement).value)"
                      type="number"
                      step="2.5"
                      min="2.5"
                      :max="splitModal.col.weight_percent - 2.5"
                      class="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-center"
                    />
                  </div>
                  <div>
                    <label class="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Puntos (base 20)</label>
                    <input
                      :value="splitModal.part1_points"
                      readonly
                      class="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-mono text-center text-slate-600 dark:text-slate-300"
                    />
                  </div>
                </div>
              </div>

              <!-- Parte 2 -->
              <div class="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-2.5">
                <p class="font-bold text-slate-900 dark:text-white">Parte 2 (Nueva columna)</p>
                <div>
                  <label class="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Tema / Título</label>
                  <input v-model="splitModal.part2_title" type="text" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white" />
                </div>
                <div class="grid grid-cols-2 gap-2">
                  <div>
                    <label class="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Porcentaje (%)</label>
                    <input
                      :value="splitModal.part2_percent"
                      readonly
                      class="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-mono text-center text-slate-600 dark:text-slate-300"
                    />
                  </div>
                  <div>
                    <label class="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Puntos (base 20)</label>
                    <input
                      :value="splitModal.part2_points"
                      readonly
                      class="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-mono text-center text-slate-600 dark:text-slate-300"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Motivo / Observación del cambio (se guardará en la bitácora)
              </label>
              <input
                v-model="splitModal.observation_text"
                @keydown.enter.prevent="confirmSplitEval"
                type="text"
                placeholder="Ej: Por consenso pedagógico se dividió en evaluación teórica y práctica."
                class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div class="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
            <button type="button" @click="splitModal.open = false" class="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer">
              Cancelar
            </button>
            <button
              type="button"
              :disabled="mutatingPlan"
              @click="confirmSplitEval"
              class="px-4 py-2 text-xs font-semibold rounded-lg bg-brand-primary text-white disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ui-icon :name="mutatingPlan ? 'loader' : 'split'" size="xs" :class="mutatingPlan ? 'animate-spin' : ''" />
              <span>Confirmar División</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- MODAL: AGREGAR / EDITAR EVALUACIÓN (SINCRONIZADO CON PLANIFICACIÓN) -->
    <Teleport to="body">
      <div v-if="evalModal.open" class="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs" @click.self="evalModal.open = false">
        <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-lg max-h-[90vh] overflow-y-auto">
          <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <ui-icon :name="evalModal.mode === 'edit' ? 'edit' : 'plus'" size="sm" class="text-slate-700 dark:text-slate-200" />
              <h2 class="text-sm font-bold text-slate-900 dark:text-white">
                {{ evalModal.mode === 'edit' ? `Editar ${evalModal.displayLabel}` : `Nueva Evaluación (${momentLabel(activeMoment)})` }}
              </h2>
            </div>
            <button type="button" @click="evalModal.open = false" class="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
              <ui-icon name="close" size="sm" />
            </button>
          </div>

          <div class="p-5 space-y-4 text-xs">
            <div>
              <label class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">Tema o Competencia *</label>
              <input
                v-model="evalModal.topic_competency"
                type="text"
                placeholder="Ej: Taller práctico de algoritmos y diagramas de flujo"
                class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">Actividad / Estrategia evaluativa</label>
              <input
                v-model="evalModal.activity_name"
                type="text"
                placeholder="Ej: Prueba práctica, Infografía, Exposición oral, Maqueta..."
                class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>

            <!-- Bidirectional % <-> Points (Base 20) -->
            <div v-if="!isQualitative" class="space-y-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700">
              <div class="flex items-center justify-between">
                <span class="font-semibold text-slate-700 dark:text-slate-200">Ponderación MPPE (% ↔ Base 20 pts)</span>
                <span class="text-[11px] font-mono text-slate-500">Disponible: {{ evalModalRemainingPts }} pts</span>
              </div>
              <div class="flex flex-wrap gap-1.5">
                <button
                  v-for="preset in WEIGHT_PRESETS"
                  :key="preset.pct"
                  type="button"
                  @click="applyEvalPreset(preset.pct, preset.pts)"
                  class="px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold border transition-colors cursor-pointer"
                  :class="Number(evalModal.weight_percent) === preset.pct
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 border-slate-900 dark:border-slate-100'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'"
                >
                  {{ preset.pct }}% · {{ preset.pts }} pts
                </button>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Porcentaje (%)</label>
                  <input
                    :value="evalModal.weight_percent"
                    @input="syncEvalFromPercent(($event.target as HTMLInputElement).value)"
                    type="number"
                    step="2.5"
                    min="0"
                    max="100"
                    class="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-center"
                  />
                </div>
                <div>
                  <label class="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Puntos (sobre 20)</label>
                  <input
                    :value="evalModal.max_points"
                    @input="syncEvalFromPoints(($event.target as HTMLInputElement).value)"
                    type="number"
                    step="0.5"
                    min="0"
                    max="20"
                    class="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-center"
                  />
                </div>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">Fecha estimada</label>
                <input v-model="evalModal.evaluation_date" type="date" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white" />
              </div>
              <div v-if="evalModal.mode === 'edit'">
                <label class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">Estado de aplicación</label>
                <select v-model="evalModal.eval_status" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                  <option value="programada">Programada</option>
                  <option value="aplicada">Aplicada</option>
                  <option value="reprogramada">Reprogramada</option>
                  <option value="no_aplicada">No se pudo aplicar</option>
                </select>
              </div>
            </div>

            <div v-if="evalModal.mode === 'edit'">
              <label class="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Observación del ajuste (opcional — se registra en la bitácora)
              </label>
              <input
                v-model="evalModal.observation_note"
                type="text"
                placeholder="Motivo de cambio de ponderación, fecha o no aplicación..."
                class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div class="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <button
              v-if="evalModal.mode === 'edit'"
              type="button"
              :disabled="mutatingPlan"
              @click="archivePlanItem"
              class="px-3 py-2 text-xs font-semibold rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
            >
              Desactivar evaluación
            </button>
            <div class="flex items-center gap-2 ml-auto">
              <button type="button" @click="evalModal.open = false" class="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer">
                Cancelar
              </button>
              <button
                type="button"
                :disabled="mutatingPlan || !evalModal.topic_competency.trim()"
                @click="saveEvalModal"
                class="px-4 py-2 text-xs font-semibold rounded-lg bg-brand-primary text-white disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ui-icon :name="mutatingPlan ? 'loader' : 'check'" size="xs" :class="mutatingPlan ? 'animate-spin' : ''" />
                <span>{{ evalModal.mode === 'edit' ? 'Guardar Cambios' : 'Agregar Evaluación' }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- MODAL: ACRÓNIMOS PERMITIDOS -->
    <Teleport to="body">
      <div v-if="showAcronymsModal" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs" @click.self="showAcronymsModal = false">
        <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-lg overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <ui-icon name="info" size="md" class="text-slate-600 dark:text-slate-300" />
              <h2 class="text-base font-bold text-slate-900 dark:text-white">Acrónimos Permitidos — Normativa MPPE</h2>
            </div>
            <button type="button" @click="showAcronymsModal = false" class="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
              <ui-icon name="close" size="sm" />
            </button>
          </div>
          <div class="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
            <div>
              <h3 class="font-bold text-slate-900 dark:text-white mb-2">
                {{ isQualitative ? 'Escala Cualitativa (Inicial y Primaria 1°–6° Grado)' : 'Escala Cuantitativa (Media General 1°–5° Año)' }}
              </h3>
              <div class="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800">
                <div v-for="acr in gradebook?.acronyms?.allowed || []" :key="acr.code" class="p-2.5 flex items-start gap-3">
                  <span class="font-mono font-bold px-2 py-0.5 rounded border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white min-w-[44px] text-center">
                    {{ acr.code }}
                  </span>
                  <div>
                    <p class="font-semibold text-slate-900 dark:text-white">{{ acr.label }}</p>
                    <p class="text-slate-500 dark:text-slate-400">{{ acr.description }}</p>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <h3 class="font-bold text-slate-900 dark:text-white mb-2">Literales de Cierre MPPE (A – E)</h3>
              <div class="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800">
                <div v-for="lit in gradebook?.acronyms?.literals || []" :key="lit.literal" class="p-2.5 flex items-start gap-3">
                  <span class="font-mono font-bold px-2 py-0.5 rounded border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white min-w-[32px] text-center">
                    {{ lit.literal }}
                  </span>
                  <div>
                    <p class="font-semibold text-slate-900 dark:text-white">{{ lit.range }}</p>
                    <p class="text-slate-500 dark:text-slate-400">{{ lit.description }}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
            <button type="button" @click="showAcronymsModal = false" class="px-4 py-2 text-xs font-semibold bg-brand-primary text-white rounded-lg cursor-pointer">
              Entendido
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Excel / CSV Bulk Import & Validation Modal -->
    <Teleport to="body">
      <div
        v-if="importModal.open"
        class="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
        @click.self="closeExcelImportModal"
      >
        <div class="modal-panel rounded-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
          <div class="px-5 py-4 border-b border-[var(--border-color)] flex items-center justify-between">
            <div>
              <h2 class="text-base font-bold font-display text-[var(--text-heading)]">
                Importar Calificaciones (Excel / CSV)
              </h2>
              <p class="text-[11px] text-[var(--text-muted)]">
                Validación estricta por celda, comprobación anti-duplicidad por ID/DNI y vista previa segura antes de guardar.
              </p>
            </div>
            <button type="button" @click="closeExcelImportModal" class="p-1 text-[var(--text-muted)] hover:text-[var(--text-heading)] cursor-pointer">
              <ui-icon name="x" size="sm" />
            </button>
          </div>

          <div class="p-5 overflow-y-auto space-y-4 text-xs">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--bg-alt)]/60 border border-[var(--border-color)]">
              <div class="space-y-0.5">
                <p class="font-semibold text-[var(--text-heading)]">1. Selecciona tu archivo (.xlsx, .xls o .csv)</p>
                <p class="text-[11px] text-[var(--text-muted)]">Recomendado: usa primero el botón «Plantilla Excel» para evitar errores de encabezado.</p>
              </div>
              <label class="btn-secondary px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5 flex-shrink-0">
                <ui-icon name="upload" size="xs" />
                <span>{{ importModal.filename ? 'Cambiar archivo' : 'Elegir archivo' }}</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  class="sr-only"
                  @change="onImportFileSelected"
                />
              </label>
            </div>

            <div v-if="importModal.filename" class="flex items-center justify-between px-3 py-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)]">
              <span class="font-mono text-[11px] text-[var(--text-heading)] truncate">{{ importModal.filename }}</span>
              <span v-if="importModal.loading" class="text-[11px] text-[var(--text-muted)]">Validando...</span>
            </div>

            <div v-if="importModal.report" class="space-y-3">
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div class="p-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-alt)]/50">
                  <p class="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Estudiantes</p>
                  <p class="text-lg font-bold tabular-nums text-[var(--text-heading)]">{{ importModal.report.matched_students || 0 }}</p>
                </div>
                <div class="p-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-alt)]/50">
                  <p class="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Cambios</p>
                  <p class="text-lg font-bold tabular-nums text-[var(--primary)]">{{ importModal.report.changed_cells || 0 }}</p>
                </div>
                <div class="p-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-alt)]/50">
                  <p class="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Duplicados</p>
                  <p class="text-lg font-bold tabular-nums" :class="importModal.report.duplicates_count > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'">
                    {{ importModal.report.duplicates_count || 0 }}
                  </p>
                </div>
                <div class="p-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-alt)]/50">
                  <p class="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Errores</p>
                  <p class="text-lg font-bold tabular-nums" :class="importModal.report.errors?.length > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'">
                    {{ importModal.report.errors?.length || 0 }}
                  </p>
                </div>
              </div>

              <!-- Errors List -->
              <div v-if="importModal.report.errors?.length > 0" class="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/60 dark:bg-rose-950/25 overflow-hidden">
                <div class="px-3.5 py-2 border-b border-rose-200 dark:border-rose-800/70 font-semibold text-rose-700 dark:text-rose-300">
                  Corrige estos errores en el archivo antes de importar:
                </div>
                <ul class="divide-y divide-rose-200/70 dark:divide-rose-800/50 max-h-44 overflow-y-auto">
                  <li v-for="(err, idx) in importModal.report.errors" :key="idx" class="px-3.5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px]">
                    <span class="font-semibold text-rose-800 dark:text-rose-200">
                      Fila {{ err.row }} · {{ err.column }} <span class="font-mono font-normal">({{ err.value }})</span>
                    </span>
                    <span class="text-rose-700 dark:text-rose-300">{{ err.reason }}</span>
                  </li>
                </ul>
              </div>

              <!-- Preview Changed Students -->
              <div v-else-if="importModal.report.preview_rows?.length > 0" class="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/20 overflow-hidden">
                <div class="px-3.5 py-2 border-b border-emerald-200 dark:border-emerald-800/70 font-semibold text-emerald-700 dark:text-emerald-300">
                  Validación exitosa — Sin duplicados ni errores. Listo para importar:
                </div>
                <ul class="divide-y divide-emerald-200/60 dark:divide-emerald-800/40 max-h-40 overflow-y-auto">
                  <li v-for="pr in importModal.report.preview_rows" :key="pr.student_id" class="px-3.5 py-2 flex items-center justify-between gap-2 text-[11px]">
                    <span class="font-medium text-[var(--text-heading)] truncate">{{ pr.full_name }} <span class="font-mono text-[var(--text-muted)]">({{ pr.dni }})</span></span>
                    <span class="font-semibold text-emerald-700 dark:text-emerald-300 flex-shrink-0">{{ pr.changed_cells }} cambio{{ pr.changed_cells !== 1 ? 's' : '' }}</span>
                  </li>
                </ul>
              </div>

              <div v-else class="p-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-alt)]/50 text-[var(--text-muted)] text-center">
                El archivo es válido pero no contiene cambios nuevos respecto a las calificaciones guardadas.
              </div>
            </div>
          </div>

          <div class="px-5 py-3.5 border-t border-[var(--border-color)] flex items-center justify-end gap-2">
            <button type="button" @click="closeExcelImportModal" class="btn-secondary px-4 py-2 text-xs rounded-lg cursor-pointer">
              Cancelar
            </button>
            <button
              type="button"
              data-testid="confirm-grades-import-btn"
              :disabled="!canConfirmImport || importModal.loading"
              @click="confirmExcelImport"
              class="btn-primary px-5 py-2 text-xs rounded-lg disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ui-icon :name="importModal.loading ? 'loader' : 'check'" size="xs" :class="importModal.loading ? 'animate-spin' : ''" />
              <span>{{ importModal.loading ? 'Importando...' : 'Confirmar e Importar' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- PDF Studio Modal (Native Vector PDF Preview & Print) -->
    <ui-pdf-studio-modal
      :open="sabanaStudioOpen"
      :config="sabanaStudioConfig"
      @close="sabanaStudioOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'
import { useVectorPdf } from '~/composables/useVectorPdf'
import { useTextFormat } from '~/composables/useTextFormat'
import { useSearchFilter } from '~/composables/useSearchFilter'
import { groupClassSubjectsByLevel } from '~/composables/useSubjectGroups'

const api = useApi()
const authStore = useAuthStore()
const toast = useToast()
const { downloadingKey, downloadVectorPdf } = useVectorPdf()
const { formatPersonName } = useTextFormat()
const { matchesSearchTokens } = useSearchFilter()
const config = useRuntimeConfig()
const sabanaStudioOpen = ref(false)
const sabanaStudioConfig = ref<any>(null)
const downloadingTemplate = ref(false)

const importModal = reactive({
  open: false,
  loading: false,
  filename: '',
  contentBase64: '',
  report: null as any
})

const canConfirmImport = computed(() =>
  Boolean(
    importModal.contentBase64 &&
    importModal.report &&
    importModal.report.ok &&
    Number(importModal.report.changed_cells || 0) > 0
  )
)

const downloadGradesExcelTemplate = async () => {
  if (!selectedClassSubjectId.value) return
  downloadingTemplate.value = true
  try {
    const baseUrl = String(config.public.apiBase || '').replace(/\/$/, '')
    const token = authStore.token || (typeof localStorage !== 'undefined' ? localStorage.getItem('auth_token') : '')
    const resp = await fetch(
      `${baseUrl}/linear-gradebook/template?class_subject_id=${encodeURIComponent(String(selectedClassSubjectId.value))}&moment=${encodeURIComponent(String(activeMoment.value))}`,
      { headers: token ? { Authorization: `Bearer ${token}` } : {} }
    )
    if (!resp.ok) {
      const errJson = await resp.json().catch(() => ({}))
      throw new Error(errJson?.error || 'No se pudo descargar la plantilla Excel.')
    }
    const blob = await resp.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `Plantilla_Notas_M${activeMoment.value}.xlsx`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast.success('Plantilla lista', 'Se descargó la plantilla oficial en Excel (.xlsx).')
  } catch (err: any) {
    toast.error('Error', err?.message || 'No se pudo generar la plantilla Excel.')
  } finally {
    downloadingTemplate.value = false
  }
}

const openExcelImportModal = () => {
  importModal.open = true
  importModal.loading = false
  importModal.filename = ''
  importModal.contentBase64 = ''
  importModal.report = null
}

const closeExcelImportModal = () => {
  importModal.open = false
}

const onImportFileSelected = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input?.files?.[0]
  if (!file) return
  importModal.filename = file.name
  importModal.report = null
  importModal.loading = true
  try {
    const b64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () => reject(new Error('No se pudo leer el archivo.'))
      reader.readAsDataURL(file)
    })
    importModal.contentBase64 = b64
    const res: any = await api.post('linear-gradebook/import', {
      class_subject_id: Number(selectedClassSubjectId.value),
      moment: activeMoment.value,
      filename: file.name,
      content_base64: b64,
      dry_run: true
    })
    importModal.report = res
  } catch (err: any) {
    importModal.report = {
      ok: false,
      matched_students: 0,
      changed_cells: 0,
      duplicates_count: 0,
      errors: [{ row: '—', column: 'Archivo', value: file.name, reason: err?.data?.error || err?.message || 'Error al validar el archivo.' }]
    }
  } finally {
    importModal.loading = false
    if (input) input.value = ''
  }
}

const confirmExcelImport = async () => {
  if (!canConfirmImport.value) return
  importModal.loading = true
  try {
    const res: any = await api.post('linear-gradebook/import', {
      class_subject_id: Number(selectedClassSubjectId.value),
      moment: activeMoment.value,
      filename: importModal.filename,
      content_base64: importModal.contentBase64,
      dry_run: false
    })
    if (res?.gradebook) {
      gradebook.value = res.gradebook
      dirtyCells.value = {}
      dirtySummaries.value = {}
      dirtyToggles.value = {}
    } else {
      await loadGradebook()
    }
    toast.success('Importación completada', `Se guardaron ${res?.saved_cells || 0} calificaciones en la base de datos.`)
    closeExcelImportModal()
  } catch (err: any) {
    toast.error('Error al importar', err?.data?.error || err?.message || 'No se pudieron guardar los datos.')
  } finally {
    importModal.loading = false
  }
}

const WEIGHT_PRESETS = [
  { pct: 10, pts: 2 },
  { pct: 15, pts: 3 },
  { pct: 20, pts: 4 },
  { pct: 25, pts: 5 },
  { pct: 30, pts: 6 }
]

const currentRole = computed(() => authStore.userRole || authStore.user?.role || 'student')
const isStaffOrTeacher = computed(() => ['admin', 'coordinator', 'control_estudio', 'teacher'].includes(currentRole.value))

const classSubjects = ref<any[]>([])
const groupedClassSubjects = computed(() => groupClassSubjectsByLevel(classSubjects.value))
const selectedClassSubjectId = ref<any>('')
const activeMoment = ref<number>(1)
const gradebook = ref<any>(null)
const loading = ref(false)
const saving = ref(false)
const mutatingPlan = ref(false)
const savingObs = ref(false)
const showAcronymsModal = ref(false)

const dirtyCells = ref<Record<string, { student_id: number; slot_index: number; raw_value: string }>>({})
const dirtySummaries = ref<Record<number, any>>({})
const dirtyToggles = ref<Record<number, boolean>>({})

const bulkSlot = ref<number>(1)
const bulkValue = ref<string>('')

// Mobile Gradebook View State (zero horizontal overflow on phones)
const mobileViewMode = ref<'cards' | 'single'>('cards')
const mobileSelectedSlot = ref<number>(1)
const expandedStudentId = ref<number | null>(null)
const mobileSearchQuery = ref<string>('')

const toggleExpandedStudent = (studentId: number) => {
  expandedStudentId.value = expandedStudentId.value === studentId ? null : studentId
}

const normalizeSearchText = (val: unknown) =>
  String(val ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

const mobileFilteredRows = computed(() => {
  const rows = gradebook.value?.rows || []
  return rows.filter((row: any) =>
    matchesSearchTokens([row.full_name, row.dni, row.student_id], mobileSearchQuery.value)
  )
})

const mobileSelectedCol = computed(() => {
  const cols = plannedColumns.value || []
  return cols.find((c: any) => c.slot_index === mobileSelectedSlot.value) || cols[0] || null
})

// Inline observation form (Enter to save)
const obsForm = reactive({
  plan_item_id: '' as any,
  category: 'no_aplicada',
  observation_text: ''
})

// Split evaluation modal
const splitModal = reactive({
  open: false,
  col: null as any,
  part1_title: '',
  part2_title: '',
  part1_percent: 15,
  part2_percent: 15,
  part1_points: 3,
  part2_points: 3,
  observation_text: ''
})

// Quick Add / Edit evaluation modal
const evalModal = reactive({
  open: false,
  mode: 'create' as 'create' | 'edit',
  id: null as number | null,
  displayLabel: '',
  originalPoints: 0,
  topic_competency: '',
  activity_name: '',
  weight_percent: 20,
  max_points: 4,
  evaluation_date: '',
  eval_status: 'programada',
  observation_note: ''
})

// Student / parent portal view (real solvency-gated linear gradebook)
const loadingStudentGrades = ref(false)
const selectedFamilyStudentId = ref<number | null>(null)
const familyPortal = ref<any>({
  students: [],
  active_student: null,
  solvency: null,
  solvency_blocked: false,
  solvency_message: '',
  subjects: []
})

const loadFamilyPortalGrades = async () => {
  loadingStudentGrades.value = true
  try {
    const qs = new URLSearchParams({ moment: String(activeMoment.value) })
    if (selectedFamilyStudentId.value) qs.set('student_id', String(selectedFamilyStudentId.value))
    const res: any = await api.get(`linear-gradebook?${qs.toString()}`, {}, { bypassCache: true })
    familyPortal.value = {
      students: res?.students || [],
      active_student: res?.active_student || null,
      solvency: res?.solvency || null,
      solvency_blocked: Boolean(res?.solvency_blocked),
      solvency_message: res?.solvency_message || '',
      subjects: res?.subjects || []
    }
    if (!selectedFamilyStudentId.value && res?.active_student?.id) {
      selectedFamilyStudentId.value = Number(res.active_student.id)
    }
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudieron consultar las calificaciones.')
  } finally {
    loadingStudentGrades.value = false
  }
}

const selectFamilyStudent = (studentId: number) => {
  selectedFamilyStudentId.value = Number(studentId)
  loadFamilyPortalGrades()
}

const selectFamilyMoment = (m: number) => {
  activeMoment.value = m
  loadFamilyPortalGrades()
}

const isQualitative = computed(() => gradebook.value?.meta?.grading_mode === 'qualitative')

const plannedColumns = computed(() => {
  const cols = gradebook.value?.columns || []
  const planned = cols.filter((c: any) => Boolean(c.plan_item_id))
  return planned.map((c: any, idx: number) => ({
    ...c,
    eval_number: c.eval_number || idx + 1,
    display_label: c.display_label || `Evaluación ${idx + 1}`
  }))
})

const observationsList = computed(() => gradebook.value?.observations || [])

const livePlanTotals = computed(() => {
  const active = plannedColumns.value.filter((c: any) => c.is_active_in_calc !== false && c.eval_status !== 'no_aplicada')
  const points = Number(active.reduce((s: number, c: any) => s + Number(c.max_points || 0), 0).toFixed(2))
  const percent = Number(active.reduce((s: number, c: any) => s + Number(c.weight_percent || 0), 0).toFixed(2))
  return {
    points,
    percent,
    remainingPoints: Number(Math.max(0, 20 - points).toFixed(2)),
    remainingPercent: Number(Math.max(0, 100 - percent).toFixed(2))
  }
})

const hasRasgosColumn = computed(() =>
  plannedColumns.value.some((c: any) => /rasgo/i.test(String(c.topic_competency || '')))
)

const evalModalRemainingPts = computed(() => {
  const baseUsed = livePlanTotals.value.points - (evalModal.mode === 'edit' ? evalModal.originalPoints : 0)
  return Number(Math.max(0, 20 - baseUsed).toFixed(2))
})

const bulkPlaceholder = computed(() => {
  if (isQualitative.value) return 'C, P, I...'
  return '0–20 / NP'
})

const hasDirtyChanges = computed(() =>
  Object.keys(dirtyCells.value).length > 0 ||
  Object.keys(dirtySummaries.value).length > 0 ||
  Object.keys(dirtyToggles.value).length > 0
)

watch(plannedColumns, (cols) => {
  if (cols.length > 0 && !cols.some((c: any) => c.slot_index === bulkSlot.value)) {
    bulkSlot.value = cols[0].slot_index
  }
  if (cols.length > 0 && !cols.some((c: any) => c.slot_index === mobileSelectedSlot.value)) {
    mobileSelectedSlot.value = cols[0].slot_index
  }
}, { immediate: true })

const momentLabel = (m: number) => (m === 1 ? '1er Momento' : m === 2 ? '2do Momento' : '3er Momento')

const isCellInvalid = (val: string) => {
  const v = String(val || '').trim().toUpperCase()
  if (!v) return false
  if (isQualitative.value) return !['C', 'P', 'I', 'NE', 'NA'].includes(v)
  if (v === 'NP' || v === 'NA') return false
  const num = Number(v.replace(',', '.'))
  return Number.isNaN(num) || num < 0 || num > 20
}

const cellWeightedHint = (val: string, col: any) => {
  const v = String(val || '').trim().toUpperCase()
  if (!v) return ''
  if (v === 'NP') return '0.00p · Sin entrega'
  if (v === 'NA') return 'Pend. 6696'
  const num = Number(v.replace(',', '.'))
  if (Number.isNaN(num) || num < 0 || num > 20) return 'Solo 0–20'
  const pct = Number(col?.weight_percent || 0)
  const maxP = Number(col?.max_points || (pct > 0 ? Number(((pct * 20) / 100).toFixed(2)) : 0))
  if (pct > 0) {
    const contrib = Number((num * (pct / 100)).toFixed(2))
    return `= ${contrib.toFixed(2)}/${maxP}p`
  }
  if (maxP > 0) {
    const contrib = Number(((num / 20) * maxP).toFixed(2))
    return `= ${contrib.toFixed(2)}/${maxP}p`
  }
  return ''
}

const cellHintClass = (val: string) => {
  const v = String(val || '').trim().toUpperCase()
  if (v === 'NP') return 'text-rose-600 dark:text-rose-400 font-semibold'
  if (v === 'NA') return 'text-amber-600 dark:text-amber-400 font-semibold'
  if (isCellInvalid(v)) return 'text-rose-600 dark:text-rose-400 font-semibold'
  return 'text-slate-400 dark:text-slate-500'
}

const cellTooltip = (val: string, col: any) => {
  const v = String(val || '').trim().toUpperCase()
  if (isQualitative.value) return 'Escala cualitativa MPPE: C (Consolidado), P (En Proceso), I (Iniciado), NE, NA'
  if (v === 'NP') return 'No Presentó / No Entregó: asigna 0,00 pts y genera constancia automática en Observaciones al guardar.'
  if (v === 'NA') return 'No Asistió: pendiente de reprogramación / Circular 006696.'
  if (isCellInvalid(v)) return 'Valor fuera de rango. Ingrese una nota entre 0 y 20, NP o NA.'
  const pct = Number(col?.weight_percent || 0)
  const maxP = Number(col?.max_points || 0)
  return pct > 0
    ? `Ingrese la calificación en escala 0–20. Ponderación: ${pct}% (${maxP} pts). Escriba NP si no entregó.`
    : 'Ingrese la calificación en escala 0–20, NP (No Presentó) o NA (No Asistió).'
}

const cellStyleClass = (val: string, _col?: any) => {
  const v = String(val || '').trim().toUpperCase()
  if (!v) return ''
  if (isQualitative.value) {
    if (v === 'C') return 'text-emerald-700 dark:text-emerald-400'
    if (v === 'I') return 'text-rose-700 dark:text-rose-400'
    return ''
  }
  if (v === 'NP') return 'text-rose-700 dark:text-rose-400 font-bold'
  if (v === 'NA') return 'text-amber-700 dark:text-amber-400 font-bold'
  const num = Number(v.replace(',', '.'))
  if (Number.isNaN(num)) return ''
  if (num >= 16) return 'text-emerald-700 dark:text-emerald-400'
  if (num < 10) return 'text-rose-700 dark:text-rose-400'
  return ''
}

const formatAccum = (row: any) => {
  if (row.accumulated_score === null || row.accumulated_score === undefined || row.accumulated_score === '') return '—'
  return isQualitative.value ? `${Math.round((Number(row.accumulated_score) / 20) * 100)}%` : Number(row.accumulated_score).toFixed(1)
}

const formatDateTime = (iso?: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  return d.toLocaleDateString('es-VE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

const obsCategoryLabel = (cat: string) => {
  const map: Record<string, string> = {
    no_presento: 'No Presentó (NP)',
    no_aplicada: 'No aplicada',
    reprogramada: 'Reprogramada',
    division: 'División',
    ponderacion: 'Ponderación',
    general: 'Observación'
  }
  return map[cat] || 'Observación'
}

const obsCategoryBadgeClass = (cat: string) => {
  if (cat === 'no_aplicada' || cat === 'no_presento') return 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
  if (cat === 'reprogramada') return 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
  if (cat === 'division' || cat === 'ponderacion') return 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
  return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
}

const recalculateRowLocally = (row: any) => {
  if (!gradebook.value) return
  const cols = plannedColumns.value
  const activeCols = cols.filter((c: any) => c.is_active_in_calc !== false && c.eval_status !== 'no_aplicada')

  if (isQualitative.value) {
    const pts: number[] = []
    for (const c of activeCols) {
      const v = String(row.cells[c.slot_index] || '').trim().toUpperCase()
      if (v === 'C') pts.push(20)
      else if (v === 'P') pts.push(14)
      else if (v === 'I') pts.push(9)
    }
    if (!pts.length) {
      row.accumulated_score = null
      if (!row.is_manual_override) row.final_cohort_value = ''
      return
    }
    const avg = pts.reduce((a, b) => a + b, 0) / pts.length
    row.accumulated_score = Number(avg.toFixed(2))
    if (!row.is_manual_override) {
      row.final_cohort_value = avg >= 18.5 ? 'A' : avg >= 15.5 ? 'B' : avg >= 12.5 ? 'C' : avg >= 10 ? 'D' : 'E'
    }
  } else {
    const hasWeights = activeCols.some((c: any) => Number(c.weight_percent || 0) > 0 || Number(c.max_points || 0) > 0)
    let acc = 0
    let count = 0

    for (const c of activeCols) {
      const raw = String(row.cells[c.slot_index] || '').trim().toUpperCase()
      if (!raw || raw === 'NA') continue
      if (raw === 'NP') { count++; continue }
      const num = Number(raw.replace(',', '.'))
      if (Number.isNaN(num)) continue
      const clamped20 = Math.min(20, Math.max(0, num))
      count++
      const pct = Number(c.weight_percent || 0)
      const maxP = Number(c.max_points || 0)
      if (pct > 0) {
        acc += clamped20 * (pct / 100)
      } else if (maxP > 0) {
        acc += (clamped20 / 20) * maxP
      } else {
        acc += clamped20
      }
    }
    if (!count) {
      row.accumulated_score = null
      if (!row.is_manual_override) row.final_cohort_value = ''
      return
    }
    if (!hasWeights) {
      acc = acc / count
    }
    row.accumulated_score = Number(Math.min(20, Math.max(0, acc)).toFixed(2))
    if (!row.is_manual_override) {
      const safeBonus = Math.min(5, Math.max(-5, Number(row.bonus_points || 0)))
      const safeAdj = Math.min(5, Math.max(-5, Number(row.adjustment_points || 0)))
      const fin = Math.min(20, Math.max(0, row.accumulated_score + safeBonus + safeAdj))
      row.final_cohort_value = String(Math.round(fin))
    }
  }
}

const onCellInput = (row: any, slotIndex: number, raw: string) => {
  const clean = raw.toUpperCase()
  row.cells[slotIndex] = clean
  dirtyCells.value[`${row.student_id}-${slotIndex}`] = {
    student_id: row.student_id,
    slot_index: slotIndex,
    raw_value: clean
  }
  recalculateRowLocally(row)
}

const onSpecialInput = (row: any, field: 'bonus_points' | 'adjustment_points', raw: string) => {
  const num = raw === '' ? 0 : Number(raw)
  row[field] = Number.isNaN(num) ? 0 : Math.min(5, Math.max(-5, num))
  dirtySummaries.value[row.student_id] = {
    student_id: row.student_id,
    bonus_points: row.bonus_points,
    adjustment_points: row.adjustment_points,
    final_cohort_value: row.final_cohort_value,
    is_manual_override: row.is_manual_override
  }
  recalculateRowLocally(row)
}

const onManualFinalInput = (row: any, raw: string) => {
  const clean = raw.trim().toUpperCase()
  row.final_cohort_value = clean
  row.is_manual_override = Boolean(clean)
  dirtySummaries.value[row.student_id] = {
    student_id: row.student_id,
    bonus_points: row.bonus_points || 0,
    adjustment_points: row.adjustment_points || 0,
    final_cohort_value: clean,
    is_manual_override: row.is_manual_override
  }
}

const toggleColumnActive = (col: any) => {
  const realCol = (gradebook.value?.columns || []).find((c: any) => c.slot_index === col.slot_index)
  if (!realCol) return
  realCol.is_active_in_calc = !realCol.is_active_in_calc
  dirtyToggles.value[col.slot_index] = realCol.is_active_in_calc
  for (const row of gradebook.value?.rows || []) {
    recalculateRowLocally(row)
  }
}

const applyBulkFill = () => {
  const val = bulkValue.value.trim().toUpperCase()
  if (!val || !gradebook.value) return
  const col = plannedColumns.value.find((c: any) => c.slot_index === bulkSlot.value)
  for (const row of gradebook.value.rows) {
    onCellInput(row, bulkSlot.value, val)
  }
  toast.info(`Valor "${val}" aplicado en ${col?.display_label || 'Evaluación'}. Haz clic en Guardar Cambios.`)
}

const focusNextRow = (rowIndex: number, slotIndex: number) => {
  const next = document.querySelector(`[data-cell="${rowIndex + 1}-${slotIndex}"]`) as HTMLInputElement | null
  if (next) {
    next.focus()
    next.select()
  }
}

const selectMoment = (m: number) => {
  activeMoment.value = m
  loadGradebook()
}

const resetDirty = () => {
  dirtyCells.value = {}
  dirtySummaries.value = {}
  dirtyToggles.value = {}
}

const loadGradebook = async () => {
  if (!selectedClassSubjectId.value) return
  loading.value = true
  resetDirty()
  try {
    const res = await api.get(`linear-gradebook?class_subject_id=${selectedClassSubjectId.value}&moment=${activeMoment.value}`)
    gradebook.value = res
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error al cargar el registro lineal.')
    gradebook.value = null
  } finally {
    loading.value = false
  }
}

const saveAllChanges = async () => {
  if (!gradebook.value || !hasDirtyChanges.value) return
  saving.value = true
  try {
    const payload = {
      class_subject_id: Number(selectedClassSubjectId.value),
      moment: activeMoment.value,
      entries: Object.values(dirtyCells.value),
      summaries: Object.values(dirtySummaries.value),
      column_toggles: Object.entries(dirtyToggles.value).map(([slot, active]) => ({
        slot_index: Number(slot),
        is_active_in_calc: active
      }))
    }
    const updated = await api.post('linear-gradebook', payload)
    gradebook.value = updated
    resetDirty()
    toast.success('Calificaciones guardadas correctamente.')
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'Error al guardar calificaciones.')
  } finally {
    saving.value = false
  }
}

// ==================== SPLIT EVALUATION ====================
const openSplitModal = (col: any) => {
  const pct = Number(col.weight_percent || (col.max_points * 5) || 20)
  const halfPct = Number((pct / 2).toFixed(2))
  const restPct = Number((pct - halfPct).toFixed(2))
  splitModal.col = col
  splitModal.part1_title = `${col.topic_competency} (Parte 1)`
  splitModal.part2_title = `${col.topic_competency} (Parte 2)`
  splitModal.part1_percent = halfPct
  splitModal.part2_percent = restPct
  splitModal.part1_points = Number((halfPct / 5).toFixed(2))
  splitModal.part2_points = Number((restPct / 5).toFixed(2))
  splitModal.observation_text = ''
  splitModal.open = true
}

const onSplitPercentChange = (_part: number, raw: string) => {
  if (!splitModal.col) return
  const origPct = Number(splitModal.col.weight_percent || splitModal.col.max_points * 5)
  const val = Math.min(origPct - 2.5, Math.max(2.5, Number(raw) || 0))
  const p1Pct = Number(val.toFixed(2))
  const p2Pct = Number((origPct - p1Pct).toFixed(2))
  splitModal.part1_percent = p1Pct
  splitModal.part2_percent = p2Pct
  splitModal.part1_points = Number((p1Pct / 5).toFixed(2))
  splitModal.part2_points = Number((p2Pct / 5).toFixed(2))
}

const confirmSplitEval = async () => {
  if (!splitModal.col) return
  mutatingPlan.value = true
  try {
    await api.post('evaluation-plan-items', {
      action: 'split_item',
      item_id: splitModal.col.plan_item_id,
      part1_title: splitModal.part1_title,
      part2_title: splitModal.part2_title,
      part1_percent: splitModal.part1_percent,
      part2_percent: splitModal.part2_percent,
      part1_points: splitModal.part1_points,
      part2_points: splitModal.part2_points,
      observation_text: splitModal.observation_text
    })
    splitModal.open = false
    toast.success('Evaluación dividida y registrada en la bitácora.')
    await loadGradebook()
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'No se pudo dividir la evaluación.')
  } finally {
    mutatingPlan.value = false
  }
}

// ==================== QUICK ADD / EDIT EVALUATION ====================
const openAddEvalModal = () => {
  const remPts = livePlanTotals.value.remainingPoints
  const defaultPts = remPts >= 4 ? 4 : (remPts > 0 ? remPts : 4)
  evalModal.mode = 'create'
  evalModal.id = null
  evalModal.displayLabel = `Evaluación ${plannedColumns.value.length + 1}`
  evalModal.originalPoints = 0
  evalModal.topic_competency = ''
  evalModal.activity_name = ''
  evalModal.max_points = isQualitative.value ? 0 : defaultPts
  evalModal.weight_percent = isQualitative.value ? 0 : Number((defaultPts * 5).toFixed(2))
  evalModal.evaluation_date = ''
  evalModal.eval_status = 'programada'
  evalModal.observation_note = ''
  evalModal.open = true
}

const openEditEvalModal = (col: any) => {
  evalModal.mode = 'edit'
  evalModal.id = col.plan_item_id
  evalModal.displayLabel = col.display_label
  evalModal.originalPoints = Number(col.max_points || 0)
  evalModal.topic_competency = col.topic_competency || ''
  evalModal.activity_name = col.activity_name || ''
  evalModal.max_points = Number(col.max_points || 0)
  evalModal.weight_percent = Number(col.weight_percent || (col.max_points * 5) || 0)
  evalModal.evaluation_date = col.evaluation_date ? String(col.evaluation_date).slice(0, 10) : ''
  evalModal.eval_status = col.eval_status || 'programada'
  evalModal.observation_note = col.observation_note || ''
  evalModal.open = true
}

const applyEvalPreset = (pct: number, pts: number) => {
  evalModal.weight_percent = pct
  evalModal.max_points = pts
}

const syncEvalFromPercent = (raw: string) => {
  const pct = Math.min(100, Math.max(0, Number(raw) || 0))
  evalModal.weight_percent = pct
  evalModal.max_points = Number((pct / 5).toFixed(2))
}

const syncEvalFromPoints = (raw: string) => {
  const pts = Math.min(20, Math.max(0, Number(raw) || 0))
  evalModal.max_points = pts
  evalModal.weight_percent = Number((pts * 5).toFixed(2))
}

const saveEvalModal = async () => {
  if (!evalModal.topic_competency.trim()) return
  mutatingPlan.value = true
  try {
    if (evalModal.mode === 'create') {
      await api.post('evaluation-plan-items', {
        class_subject_id: Number(selectedClassSubjectId.value),
        moment: activeMoment.value,
        topic_competency: evalModal.topic_competency.trim(),
        activity_name: evalModal.activity_name.trim(),
        max_points: isQualitative.value ? 0 : Number(evalModal.max_points || 0),
        weight_percent: isQualitative.value ? 0 : Number(evalModal.weight_percent || 0),
        evaluation_date: evalModal.evaluation_date || null
      })
      toast.success('Evaluación agregada al plan y al registro lineal.')
    } else if (evalModal.id) {
      await api.patch(`evaluation-plan-items/${evalModal.id}`, {
        topic_competency: evalModal.topic_competency.trim(),
        activity_name: evalModal.activity_name.trim(),
        max_points: isQualitative.value ? 0 : Number(evalModal.max_points || 0),
        weight_percent: isQualitative.value ? 0 : Number(evalModal.weight_percent || 0),
        evaluation_date: evalModal.evaluation_date || null,
        eval_status: evalModal.eval_status,
        observation_note: evalModal.observation_note.trim(),
        log_observation: Boolean(evalModal.observation_note.trim())
      })
      toast.success('Evaluación actualizada correctamente.')
    }
    evalModal.open = false
    await loadGradebook()
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'Error guardando la evaluación.')
  } finally {
    mutatingPlan.value = false
  }
}

const archivePlanItem = async () => {
  if (!evalModal.id) return
  mutatingPlan.value = true
  try {
    await api.delete(`evaluation-plan-items/${evalModal.id}`)
    evalModal.open = false
    toast.success('Evaluación desactivada del registro.')
    await loadGradebook()
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudo desactivar la evaluación.')
  } finally {
    mutatingPlan.value = false
  }
}

const quickAddRasgosMppe = async () => {
  mutatingPlan.value = true
  try {
    await api.post('evaluation-plan-items', {
      class_subject_id: Number(selectedClassSubjectId.value),
      moment: activeMoment.value,
      topic_competency: 'Rasgos Personales y Formativos (Ser y Convivir)',
      short_label: 'Rasgos MPPE',
      activity_name: 'Responsabilidad, puntualidad, uniforme, participación y convivencia (8 indicadores × 0,25 pts)',
      max_points: 2,
      weight_percent: 10
    })
    toast.success('Rasgos MPPE (10% · 2 pts) agregados al registro.')
    await loadGradebook()
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudieron agregar los Rasgos MPPE.')
  } finally {
    mutatingPlan.value = false
  }
}

// ==================== OBSERVATIONS (ENTER TO SAVE) ====================
const submitObservation = async () => {
  const text = obsForm.observation_text.trim()
  if (!text || !selectedClassSubjectId.value) return
  savingObs.value = true
  try {
    await api.post('gradebook-observations', {
      class_subject_id: Number(selectedClassSubjectId.value),
      moment: activeMoment.value,
      plan_item_id: obsForm.plan_item_id ? Number(obsForm.plan_item_id) : null,
      category: obsForm.category,
      observation_text: text
    })
    obsForm.observation_text = ''
    toast.success('Observación guardada en la base de datos.')
    await loadGradebook()
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudo guardar la observación.')
  } finally {
    savingObs.value = false
  }
}

const archiveObservation = async (id: number) => {
  try {
    await api.delete(`gradebook-observations/${id}`)
    toast.info('Observación desactivada.')
    await loadGradebook()
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudo desactivar la observación.')
  }
}

// ==================== PDF STUDIO ====================
const openSabanaStudio = () => {
  if (!selectedClassSubjectId.value) return
  sabanaStudioConfig.value = {
    endpoint: '/reports-pdf/sabana',
    method: 'GET',
    modalTitle: `Sábana · ${gradebook.value?.meta?.subject_name || 'Calificaciones'}`,
    fallbackFilename: `Sabana_Calificaciones_M${activeMoment.value}.pdf`,
    allowOrientation: false,
    showSigners: false,
    observationsLabel: 'Observaciones adicionales al pie de la sábana (opcional)',
    initialDraft: {
      title: '',
      subtitle: '',
      observations: '',
      include_qr: true,
      include_mppe_logo: true
    },
    baseParams: {
      class_subject_id: Number(selectedClassSubjectId.value),
      moment: activeMoment.value
    }
  }
  sabanaStudioOpen.value = true
}

const downloadSabanaVectorPdf = async () => {
  if (!selectedClassSubjectId.value) return
  const ok = await downloadVectorPdf(
    '/reports-pdf/sabana',
    { class_subject_id: Number(selectedClassSubjectId.value), moment: activeMoment.value },
    `Sabana_Calificaciones_M${activeMoment.value}.pdf`,
    'sabana'
  )
  if (ok) toast.success('Sábana de calificaciones PDF vectorial generada.')
  else toast.error('No se pudo generar la sábana PDF.')
}

onMounted(async () => {
  if (isStaffOrTeacher.value) {
    try {
      const res: any = await api.get('class-subjects')
      classSubjects.value = res?.data || res || []
      if (classSubjects.value.length > 0) {
        selectedClassSubjectId.value = classSubjects.value[0].id
        await loadGradebook()
      }
    } catch (_) {
      toast.error('No se pudieron cargar las cátedras asignadas.')
    }
  } else {
    await loadFamilyPortalGrades()
  }
})
</script>
