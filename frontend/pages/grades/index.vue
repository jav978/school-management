<template>
  <div class="space-y-5">
    <!-- Top Header (Screen only) -->
    <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 print:hidden">
      <div class="flex items-center gap-2.5">
        <ui-icon name="grades" size="lg" class="text-slate-700 dark:text-slate-300" />
        <div>
          <h1 class="text-2xl font-bold font-display text-slate-900 dark:text-white tracking-tight">
            {{ isStaffOrTeacher ? 'Registro de Calificaciones — Lineal' : 'Mis Calificaciones' }}
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {{ isStaffOrTeacher
              ? 'Matriz por momentos (C1–C10), cálculo dual MPPE (1–20 / C-P-I) y exportación oficial en Sábana PDF.'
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
          <span>Acrónimos Permitidos</span>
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
          <span>{{ downloadingKey === 'sabana' ? 'Generando PDF...' : 'Descargar Sábana PDF' }}</span>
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
                'px-4 py-1.5 rounded-md text-xs transition-colors cursor-pointer'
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
              class="min-w-[260px] px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 cursor-pointer"
            >
              <option v-if="classSubjects.length === 0" value="">Sin cátedras asignadas</option>
              <option v-for="cs in classSubjects" :key="cs.id" :value="cs.id">
                {{ cs.subject_name }} — {{ cs.class_name || `${cs.grade_name || ''} ${cs.section || ''}`.trim() }} ({{ cs.grading_mode === 'qualitative' ? 'C/P/I' : '1–20' }})
              </option>
            </select>
          </div>
        </div>

        <!-- Institutional Context Strip -->
        <div v-if="gradebook" class="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600 dark:text-slate-300">
            <span class="font-bold text-slate-900 dark:text-white">{{ gradebook.meta.subject_name }}</span>
            <span>{{ gradebook.meta.class_name }}</span>
            <span>Año Escolar: <strong>{{ gradebook.meta.academic_year }}</strong></span>
            <span>Prof: <strong>{{ gradebook.meta.teacher_name }}</strong></span>
          </div>
          <div class="flex items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-md text-[11px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
              {{ isQualitative ? 'Inicial / Primaria · C, P, I, NE, NA → Literal A–E' : 'Media General · Escala 1–20 Ponderada' }}
            </span>
            <span v-if="hasDirtyChanges" class="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
              Cambios sin guardar
            </span>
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

      <!-- LINEAR GRADEBOOK SPREADSHEET MATRIX -->
      <div v-else class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden print:hidden">
        <!-- Bulk Fill Mini Toolbar -->
        <div class="px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-2 text-slate-600 dark:text-slate-400">
            <ui-icon name="listChecks" size="xs" />
            <span>{{ gradebook.rows.length }} estudiantes en nómina</span>
            <span>·</span>
            <span>Usa <kbd class="px-1 py-0.5 rounded border border-slate-300 dark:border-slate-600 text-[10px]">Tab</kbd> o <kbd class="px-1 py-0.5 rounded border border-slate-300 dark:border-slate-600 text-[10px]">Enter</kbd> para desplazarte.</span>
          </div>

          <div class="flex items-center gap-2">
            <label for="bulk-slot" class="text-[11px] font-medium text-slate-500">Llenado rápido:</label>
            <select id="bulk-slot" v-model.number="bulkSlot" class="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">
              <option v-for="col in gradebook.columns" :key="col.slot_index" :value="col.slot_index">
                {{ col.code }}{{ col.short_label ? ` — ${col.short_label}` : '' }}
              </option>
            </select>
            <input
              v-model="bulkValue"
              type="text"
              :placeholder="isQualitative ? 'C, P, I...' : 'Ej: 18'"
              class="w-20 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 uppercase text-center"
            />
            <button
              type="button"
              @click="applyBulkFill"
              class="px-2.5 py-1 text-xs font-semibold rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Aplicar a todos
            </button>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-xs">
            <thead>
              <!-- Group Row -->
              <tr class="bg-slate-100/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
                <th colspan="3" class="py-2 px-3 text-left font-bold border-r border-slate-200 dark:border-slate-700 sticky left-0 z-20 bg-slate-100 dark:bg-slate-800">
                  Datos Estudiantes
                </th>
                <th colspan="11" class="py-2 px-3 text-center font-bold border-r border-slate-200 dark:border-slate-700">
                  Evaluación regular o continua ({{ momentLabel(activeMoment) }})
                </th>
                <th colspan="3" class="py-2 px-3 text-center font-bold">
                  Registro Especial
                </th>
              </tr>

              <!-- Column Headers Row -->
              <tr class="bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                <th class="py-2 px-2 text-center font-semibold w-9 border-r border-slate-200 dark:border-slate-800 sticky left-0 z-20 bg-slate-50 dark:bg-slate-900">#</th>
                <th class="py-2 px-2.5 text-left font-semibold w-28 border-r border-slate-200 dark:border-slate-800 sticky left-9 z-20 bg-slate-50 dark:bg-slate-900">DNI/CI</th>
                <th class="py-2 px-3 text-left font-semibold min-w-[210px] border-r border-slate-200 dark:border-slate-700 sticky left-[148px] z-20 bg-slate-50 dark:bg-slate-900">
                  Apellidos y Nombres
                </th>

                <!-- C1..C10 Columns -->
                <th
                  v-for="col in gradebook.columns"
                  :key="col.slot_index"
                  :title="col.topic_competency ? `${col.code}: ${col.topic_competency}${col.max_points ? ` (${col.max_points} pts / ${col.weight_percent}%)` : ''}` : `${col.code}: Sin tema asignado en el Plan de Evaluación`"
                  class="py-2 px-1 text-center border-r border-slate-200 dark:border-slate-800 align-top min-w-[60px]"
                  :class="col.plan_item_id && !col.is_active_in_calc ? 'opacity-45' : ''"
                >
                  <div class="flex flex-col items-center gap-1">
                    <span class="font-bold text-[11px] text-slate-900 dark:text-white">{{ col.code }}</span>
                    <input
                      v-if="col.plan_item_id"
                      type="checkbox"
                      :checked="col.is_active_in_calc"
                      @change="toggleColumnActive(col)"
                      title="Incluir o excluir del cálculo del momento"
                      class="rounded border-slate-300 dark:border-slate-600 cursor-pointer"
                    />
                    <span
                      v-if="col.short_label"
                      class="text-[10px] leading-tight text-slate-500 dark:text-slate-400 max-w-[54px] truncate font-normal"
                    >
                      {{ col.short_label }}
                    </span>
                    <span v-if="!isQualitative && col.max_points > 0" class="text-[9px] font-mono text-slate-400">
                      {{ col.max_points }}p
                    </span>
                  </div>
                </th>

                <!-- Acum -->
                <th class="py-2 px-2 text-center font-bold bg-slate-100/80 dark:bg-slate-800/70 text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-700 min-w-[64px]">
                  Acum
                </th>

                <!-- Registro Especial: +P Acum, ->P, Final Cohorte -->
                <th class="py-2 px-1.5 text-center font-semibold border-r border-slate-200 dark:border-slate-800 min-w-[62px]" title="Puntos adicionales acumulados (rasgos / apreciación)">
                  +P Acum
                </th>
                <th class="py-2 px-1.5 text-center font-semibold border-r border-slate-200 dark:border-slate-800 min-w-[56px]" title="Aproximación o ajuste de pase">
                  ->P
                </th>
                <th class="py-2 px-2.5 text-center font-bold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 min-w-[78px]">
                  Final Cohorte
                </th>
              </tr>
            </thead>

            <tbody class="divide-y divide-slate-200/80 dark:divide-slate-800">
              <tr v-if="gradebook.rows.length === 0">
                <td colspan="17" class="py-10 text-center text-slate-500">
                  No hay estudiantes matriculados en esta sección todavía.
                </td>
              </tr>

              <tr
                v-for="(row, rIdx) in gradebook.rows"
                :key="row.student_id"
                class="hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
              >
                <td class="py-1.5 px-2 text-center font-mono text-slate-500 border-r border-slate-200 dark:border-slate-800 sticky left-0 z-10 bg-white dark:bg-slate-900">
                  {{ row.row_num }}
                </td>
                <td class="py-1.5 px-2.5 font-mono text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800 sticky left-9 z-10 bg-white dark:bg-slate-900 whitespace-nowrap">
                  {{ row.dni || '—' }}
                </td>
                <td class="py-1.5 px-3 font-medium text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-700 sticky left-[148px] z-10 bg-white dark:bg-slate-900 whitespace-nowrap">
                  {{ row.full_name }}
                </td>

                <!-- C1..C10 Editable Cells -->
                <td
                  v-for="col in gradebook.columns"
                  :key="col.slot_index"
                  class="p-0.5 border-r border-slate-200/80 dark:border-slate-800"
                >
                  <input
                    :value="row.cells[col.slot_index]"
                    @input="onCellInput(row, col.slot_index, ($event.target as HTMLInputElement).value)"
                    @keydown.enter.prevent="focusNextRow(rIdx, col.slot_index)"
                    :data-cell="`${rIdx}-${col.slot_index}`"
                    type="text"
                    maxlength="5"
                    :placeholder="col.plan_item_id ? '·' : ''"
                    class="w-full h-8 text-center text-xs font-semibold bg-transparent focus:bg-slate-100 dark:focus:bg-slate-800 text-slate-900 dark:text-white uppercase focus:outline-none focus:ring-1 focus:ring-brand-primary rounded"
                    :class="cellStyleClass(row.cells[col.slot_index])"
                  />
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

        <!-- Competencies Legend Footer (matches PDF legend) -->
        <div v-if="activePlanColumns.length > 0" class="px-4 py-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
          <span v-for="(col, idx) in activePlanColumns" :key="col.slot_index">
            <strong class="text-slate-900 dark:text-slate-200">{{ col.code }}:</strong> {{ col.topic_competency }}
            <span v-if="idx < activePlanColumns.length - 1" class="mx-1.5 text-slate-400">|**|</span>
          </span>
        </div>
      </div>
    </template>

    <!-- ==================== STUDENT / PARENT READ-ONLY VIEW ==================== -->
    <template v-else>
      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden">
        <div v-if="loadingStudentGrades" class="p-10 text-center text-xs text-slate-500">Cargando calificaciones...</div>
        <div v-else-if="studentGrades.length === 0" class="p-10 text-center text-xs text-slate-500">
          Aún no hay calificaciones registradas para mostrar.
        </div>
        <div v-else class="overflow-x-auto">
          <table class="w-full text-left text-xs sm:text-sm">
            <thead class="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th class="py-3 px-4">Evaluación / Materia</th>
                <th class="py-3 px-4">Escala</th>
                <th class="py-3 px-4 text-center">Calificación</th>
                <th class="py-3 px-4">Observación</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr v-for="g in studentGrades" :key="g.id">
                <td class="py-3 px-4 font-medium text-slate-900 dark:text-white">{{ g.exam_title || g.subject_name || 'Evaluación' }}</td>
                <td class="py-3 px-4 text-xs text-slate-500">{{ g.grading_mode === 'qualitative' ? 'Cualitativa (C/P/I)' : 'Cuantitativa (1–20)' }}</td>
                <td class="py-3 px-4 text-center font-bold text-slate-900 dark:text-white">
                  {{ g.grading_mode === 'qualitative' ? `${g.qualitative_code || '-'} (${g.mppe_literal || '-'})` : `${g.marks_obtained ?? '-'} / 20` }}
                </td>
                <td class="py-3 px-4 text-xs text-slate-500">{{ g.pedagogical_observation || g.remarks || '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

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

    <!-- MODAL: SÁBANA DE CALIFICACIONES PDF (1-PAGE OFFICIAL MPPE FORMAT) -->
    <Teleport to="body">
      <div v-if="showPdfModal && gradebook" class="fixed inset-0 z-[120] bg-slate-950/80 overflow-y-auto p-3 sm:p-6 print:p-0 print:bg-white">
        <div class="max-w-4xl mx-auto bg-white text-slate-900 rounded-2xl shadow-2xl overflow-hidden print:shadow-none print:rounded-none">
          <!-- Screen Print Toolbar -->
          <div class="px-5 py-3 bg-slate-100 border-b border-slate-200 flex items-center justify-between print:hidden">
            <div class="flex items-center gap-2 text-sm font-bold text-slate-800">
              <ui-icon name="fileText" size="sm" />
              <span>Vista Previa — Sábana de Calificaciones (1 hoja)</span>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" @click="triggerPrint" class="px-4 py-1.5 bg-brand-primary text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer">
                <ui-icon name="print" size="xs" />
                <span>Imprimir / Guardar PDF</span>
              </button>
              <button type="button" @click="showPdfModal = false" class="px-3 py-1.5 text-slate-700 hover:bg-slate-200 text-xs font-semibold rounded-lg cursor-pointer">
                Cerrar
              </button>
            </div>
          </div>

          <!-- Official Printable Sheet (Single Page Fit) -->
          <div id="sabana-printable-sheet" class="p-6 sm:p-8 bg-white text-slate-900 text-[10px] leading-tight">
            <!-- Official Header matching reference PDF -->
            <div class="grid grid-cols-12 items-start pb-3">
              <div class="col-span-2">
                <img src="/logocolegio.png" alt="U.E. Santa Luisa" class="w-16 h-16 object-contain" />
              </div>
              <div class="col-span-7 text-center space-y-0.5">
                <p class="text-[11px]">República Bolivariana de Venezuela</p>
                <p class="text-[11px]">Ministerio del Poder Popular para la Educación</p>
                <p class="text-[11px] font-bold">{{ gradebook.meta.institution.name }}</p>
                <p class="text-[10px]">DEA: {{ gradebook.meta.institution.dea_code }} / RIF: {{ gradebook.meta.institution.rif }}</p>
                <p class="text-[10px]">{{ gradebook.meta.institution.location }}</p>
              </div>
              <div class="col-span-3 text-right text-[9px] text-slate-700">
                <p>{{ printTimestamp }} ( {{ gradebook.meta.teacher_initials }} )</p>
              </div>
            </div>

            <!-- Title & Teacher -->
            <div class="text-center mt-1 mb-2">
              <h2 class="text-sm font-bold">Sábana de calificaciones</h2>
              <p class="text-xs">
                {{ gradebook.meta.subject_name }}, {{ momentLabel(activeMoment) }}, {{ gradebook.meta.class_name }}, ({{ gradebook.meta.academic_year }})
              </p>
            </div>
            <div class="text-right text-[10px] mb-2">
              <strong>Prof:</strong> {{ gradebook.meta.teacher_name }}
            </div>

            <!-- Compact Official Grid -->
            <table class="w-full border-collapse border border-slate-700 text-[9.5px]">
              <thead>
                <tr class="bg-slate-200/80 font-bold text-center">
                  <th class="border border-slate-700 py-1 px-1 w-6">#</th>
                  <th class="border border-slate-700 py-1 px-1.5 w-24">DNI/CI</th>
                  <th class="border border-slate-700 py-1 px-2 text-left">Apellidos y Nombres</th>
                  <th v-for="slot in 10" :key="slot" class="border border-slate-700 py-1 px-1 w-7">C{{ slot }}</th>
                  <th class="border border-slate-700 py-1 px-1 w-9">Def.</th>
                  <th class="border border-slate-700 py-1 px-1 w-7"></th>
                  <th class="border border-slate-700 py-1 px-1 w-7"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in gradebook.rows" :key="row.student_id">
                  <td class="border border-slate-600 py-0.5 px-1 text-center">{{ row.row_num }}</td>
                  <td class="border border-slate-600 py-0.5 px-1.5 text-center font-mono">{{ row.dni }}</td>
                  <td class="border border-slate-600 py-0.5 px-2">{{ row.full_name }}</td>
                  <td v-for="slot in 10" :key="slot" class="border border-slate-600 py-0.5 px-1 text-center font-semibold">
                    {{ row.cells[slot] || '' }}
                  </td>
                  <td class="border border-slate-600 py-0.5 px-1 text-center font-bold bg-slate-100">
                    {{ row.final_cohort_value || '' }}
                  </td>
                  <td class="border border-slate-600 py-0.5 px-1"></td>
                  <td class="border border-slate-600 py-0.5 px-1"></td>
                </tr>
              </tbody>
            </table>

            <!-- Official Competencies Footer Legend -->
            <div v-if="activePlanColumns.length > 0" class="mt-3 text-[9px] leading-snug text-slate-900">
              <span v-for="(col, idx) in activePlanColumns" :key="col.slot_index">
                <strong>{{ col.code }}:</strong> {{ col.topic_competency }}
                <span v-if="idx < activePlanColumns.length - 1"> |**| </span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <ui-pdf-studio-modal
      :open="sabanaStudioOpen"
      :config="sabanaStudioConfig"
      @close="sabanaStudioOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'
import { useVectorPdf } from '~/composables/useVectorPdf'

const api = useApi()
const authStore = useAuthStore()
const toast = useToast()
const { downloadingKey, downloadVectorPdf } = useVectorPdf()
const sabanaStudioOpen = ref(false)
const sabanaStudioConfig = ref<any>(null)

const currentRole = computed(() => authStore.userRole || authStore.user?.role || 'student')
const isStaffOrTeacher = computed(() => ['admin', 'coordinator', 'control_estudio', 'teacher'].includes(currentRole.value))

const classSubjects = ref<any[]>([])
const selectedClassSubjectId = ref<any>('')
const activeMoment = ref<number>(1)
const gradebook = ref<any>(null)
const loading = ref(false)
const saving = ref(false)
const showAcronymsModal = ref(false)
const showPdfModal = ref(false)

const dirtyCells = ref<Record<string, { student_id: number; slot_index: number; raw_value: string }>>({})
const dirtySummaries = ref<Record<number, any>>({})
const dirtyToggles = ref<Record<number, boolean>>({})

const bulkSlot = ref<number>(1)
const bulkValue = ref<string>('')

// Student / parent view
const studentGrades = ref<any[]>([])
const loadingStudentGrades = ref(false)

const isQualitative = computed(() => gradebook.value?.meta?.grading_mode === 'qualitative')
const activePlanColumns = computed(() => (gradebook.value?.columns || []).filter((c: any) => Boolean(c.topic_competency)))
const hasDirtyChanges = computed(() =>
  Object.keys(dirtyCells.value).length > 0 ||
  Object.keys(dirtySummaries.value).length > 0 ||
  Object.keys(dirtyToggles.value).length > 0
)

const printTimestamp = computed(() => {
  const now = new Date()
  return `${now.toLocaleDateString('es-VE')} ${now.toLocaleTimeString('es-VE', { hour12: false })}`
})

const momentLabel = (m: number) => (m === 1 ? '1er Momento' : m === 2 ? '2do Momento' : '3er Momento')

const cellStyleClass = (val: string) => {
  const v = String(val || '').trim().toUpperCase()
  if (!v) return ''
  if (v === 'C' || (!Number.isNaN(Number(v)) && Number(v) >= 16)) return 'text-emerald-700 dark:text-emerald-400'
  if (v === 'I' || v === 'NP' || (!Number.isNaN(Number(v)) && Number(v) < 10)) return 'text-rose-700 dark:text-rose-400'
  return ''
}

const formatAccum = (row: any) => {
  if (row.accumulated_score === null || row.accumulated_score === undefined || row.accumulated_score === '') return '—'
  return isQualitative.value ? `${Math.round((Number(row.accumulated_score) / 20) * 100)}%` : Number(row.accumulated_score).toFixed(1)
}

const recalculateRowLocally = (row: any) => {
  if (!gradebook.value) return
  const cols = gradebook.value.columns || []
  const activeCols = cols.filter((c: any) => !c.plan_item_id || c.is_active_in_calc !== false)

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
    const planItems = cols.filter((c: any) => c.plan_item_id && c.is_active_in_calc !== false)
    const totalDefined = planItems.reduce((s: number, it: any) => s + Number(it.max_points || 0), 0)
    const directAdditive = totalDefined > 0 && totalDefined <= 20.01
    let acc = 0
    let count = 0
    const targetCols = planItems.length > 0 ? planItems : activeCols

    for (const c of targetCols) {
      const raw = String(row.cells[c.slot_index] || '').trim().toUpperCase()
      if (!raw || raw === 'NA') continue
      if (raw === 'NP') { count++; continue }
      const num = Number(raw.replace(',', '.'))
      if (Number.isNaN(num)) continue
      count++
      if (directAdditive) {
        const maxP = Number(c.max_points || 0)
        acc += (maxP > 0 && num > maxP) ? (Math.min(20, num) / 20) * maxP : Math.max(0, num)
      } else if (Number(c.weight_percent || 0) > 0) {
        acc += Math.min(20, Math.max(0, num)) * (Number(c.weight_percent) / 100)
      } else {
        acc += Math.min(20, Math.max(0, num))
      }
    }
    if (!count) {
      row.accumulated_score = null
      if (!row.is_manual_override) row.final_cohort_value = ''
      return
    }
    if (!directAdditive && targetCols.every((c: any) => Number(c.weight_percent || 0) === 0)) {
      acc = acc / count
    }
    row.accumulated_score = Number(Math.min(20, Math.max(0, acc)).toFixed(2))
    if (!row.is_manual_override) {
      const fin = Math.min(20, Math.max(0, row.accumulated_score + Number(row.bonus_points || 0) + Number(row.adjustment_points || 0)))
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
  row[field] = Number.isNaN(num) ? 0 : num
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
  col.is_active_in_calc = !col.is_active_in_calc
  dirtyToggles.value[col.slot_index] = col.is_active_in_calc
  for (const row of gradebook.value?.rows || []) {
    recalculateRowLocally(row)
  }
}

const applyBulkFill = () => {
  const val = bulkValue.value.trim().toUpperCase()
  if (!val || !gradebook.value) return
  for (const row of gradebook.value.rows) {
    onCellInput(row, bulkSlot.value, val)
  }
  toast.info(`Valor "${val}" aplicado en C${bulkSlot.value}. Haz clic en Guardar Cambios.`)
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

const openSabanaPdf = () => {
  showPdfModal.value = true
}

const triggerPrint = () => window.print()

onMounted(async () => {
  if (isStaffOrTeacher.value) {
    try {
      const res: any = await api.get('class-subjects')
      classSubjects.value = res?.data || res || []
      if (classSubjects.value.length > 0) {
        selectedClassSubjectId.value = classSubjects.value[0].id
        await loadGradebook()
      }
    } catch (err) {
      toast.error('No se pudieron cargar las cátedras asignadas.')
    }
  } else {
    loadingStudentGrades.value = true
    try {
      const res: any = await api.get('grades')
      studentGrades.value = res?.data || res || []
    } finally {
      loadingStudentGrades.value = false
    }
  }
})
</script>

<style>
@media print {
  @page { size: letter portrait; margin: 10mm; }
  body * { visibility: hidden; }
  #sabana-printable-sheet, #sabana-printable-sheet * { visibility: visible; }
  #sabana-printable-sheet {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    padding: 0 !important;
    margin: 0 !important;
  }
}
</style>
