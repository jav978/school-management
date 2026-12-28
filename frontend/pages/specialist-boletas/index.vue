<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
      <div class="flex items-center gap-3 min-w-0">
        <div class="w-10 h-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] flex items-center justify-center text-[var(--primary)] flex-shrink-0">
          <ui-icon name="boletas" size="md" />
        </div>
        <div class="min-w-0">
          <h1 class="text-xl sm:text-2xl font-bold font-display text-[var(--text-heading)] tracking-tight truncate">
            Boletas de Especialistas (Inicial a 6to Grado)
          </h1>
          <p class="text-xs sm:text-sm text-[var(--text-muted)]">
            {{ canManage
              ? 'Carga grado por grado, banco de competencias cualitativas (C/P/I), informes individuales y lotes A4 con QR.'
              : 'Consulta y descarga los informes descriptivos de áreas especialistas publicados para tus representados.' }}
          </p>
        </div>
      </div>

      <div v-if="canManage" class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="specialist-cpi-scale-btn"
          @click="downloadGradeCpiScalePdf"
          :disabled="!activeClassSubject || downloadingPdf === 'cpi-scale'"
          class="btn-secondary px-3 py-2 text-xs"
          title="Descargar Escala de Estimación Cualitativa (C / P / I) con descriptores del grado"
        >
          <ui-icon :name="downloadingPdf === 'cpi-scale' ? 'loader' : 'fileText'" size="xs" :class="downloadingPdf === 'cpi-scale' ? 'animate-spin' : ''" />
          <span>{{ downloadingPdf === 'cpi-scale' ? 'Generando...' : 'Escala C/P/I (PDF)' }}</span>
        </button>

        <button
          type="button"
          data-testid="specialist-bank-btn"
          @click="openBankModal"
          :disabled="!activeClassSubject"
          class="btn-secondary px-3 py-2 text-xs"
        >
          <ui-icon name="planning" size="xs" />
          <span>Banco de Competencias ({{ bankCompetencies.length }})</span>
        </button>

        <button
          type="button"
          data-testid="create-specialist-boleta-btn"
          @click="openUploadModal"
          class="btn-secondary px-3 py-2 text-xs"
        >
          <ui-icon name="upload" size="xs" />
          <span>Subir Archivo</span>
        </button>

        <button
          type="button"
          data-testid="specialist-bulk-save-btn"
          @click="saveGradeBulk"
          :disabled="savingBulk || !activeClassSubject || gradeRows.length === 0"
          class="btn-primary px-4 py-2 text-xs"
        >
          <ui-icon name="check" size="xs" />
          <span>{{ savingBulk ? 'Guardando...' : (dirtyCount > 0 ? `Guardar Grado (${dirtyCount})` : 'Guardar Grado') }}</span>
        </button>
      </div>
    </div>

    <!-- =================================================================== -->
    <!-- FAMILY PORTAL VIEW (PARENT / STUDENT — STRICT SOLVENCY ENFORCEMENT) -->
    <!-- =================================================================== -->
    <template v-if="!canManage">
      <div class="surface-card p-3.5 flex flex-wrap items-center gap-3">
        <select v-model.number="selectedMoment" @change="fetchFamilyBoletas" class="input-field w-auto py-2 px-3 text-xs cursor-pointer">
          <option :value="1">1er Momento</option>
          <option :value="2">2do Momento</option>
          <option :value="3">3er Momento</option>
        </select>
        <input
          v-model="searchQuery"
          type="search"
          name="family_specialist_search"
          autocomplete="off"
          placeholder="Buscar por área o estudiante..."
          class="input-field flex-1 min-w-[200px] py-2 text-xs"
        />
      </div>

      <ui-solvency-lock-banner
        v-if="hasBlockedFamily && unlockedFamilyCount === 0"
        :student-name="firstBlockedFamilyName"
        :solvency="firstBlockedFamilySolvency"
        :role="authStore.userRole || 'parent'"
        module-label="Boletas de Especialistas"
      />

      <div v-else-if="loading" class="surface-card p-12 text-center text-xs text-[var(--text-muted)]">
        Cargando informes de especialistas...
      </div>

      <div v-else-if="filteredFamilyBoletas.length === 0" class="surface-card p-12 text-center space-y-2">
        <ui-icon name="boletas" size="xl" class="text-[var(--text-muted)] mx-auto" />
        <p class="text-sm font-semibold text-[var(--text-heading)]">No hay informes de especialistas publicados para este momento</p>
        <p class="text-xs text-[var(--text-muted)]">Aplica para Educación Inicial y Primaria (1er a 6to Grado).</p>
      </div>

      <div v-else class="grid grid-cols-1 gap-4">
        <div v-for="b in filteredFamilyBoletas" :key="b.id" class="surface-card p-5 space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="space-y-1">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-sm font-bold text-[var(--text-heading)]">{{ b.specialist_area }}</span>
                <span class="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-alt)] border border-[var(--border-color)] text-[var(--text-muted)]">
                  {{ b.moment }}° Momento · {{ b.class_name || b.grade_name }}
                </span>
                <span v-if="b.solvency_blocked" class="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                  Restringida por Solvencia
                </span>
                <span v-else :class="statusBadgeClass(b.qualitative_status)" class="px-2 py-0.5 rounded-md text-[11px] font-semibold border">
                  {{ statusLabel(b.qualitative_status) }} {{ b.final_literal ? `· Literal ${b.final_literal}` : '' }}
                </span>
              </div>
              <p class="text-xs text-[var(--text-muted)]">
                {{ `${b.student_last_name || ''} ${b.student_first_name || ''}`.trim() }}
                <span v-if="b.teacher_first_name"> · Prof. {{ b.teacher_first_name }} {{ b.teacher_last_name }}</span>
              </p>
            </div>

            <div class="flex items-center gap-2 flex-shrink-0">
              <NuxtLink v-if="b.solvency_blocked && authStore.userRole === 'parent'" to="/finance" class="btn-primary px-3 py-1.5 text-xs">
                Regularizar Pago
              </NuxtLink>
              <button
                v-else
                type="button"
                @click="downloadIndividualPdf(b)"
                :disabled="downloadingPdf === `ind-${b.id}`"
                class="btn-primary px-3 py-1.5 text-xs"
              >
                <ui-icon name="download" size="xs" />
                <span>{{ downloadingPdf === `ind-${b.id}` ? 'Generando...' : 'Descargar PDF A4' }}</span>
              </button>
            </div>
          </div>

          <p v-if="!b.solvency_blocked && (b.qualitative_summary || b.observations)" class="text-xs leading-relaxed text-[var(--text-main)] bg-[var(--bg-alt)] p-3.5 rounded-xl border border-[var(--border-color)]">
            {{ b.qualitative_summary || b.observations }}
          </p>
        </div>
      </div>
    </template>

    <!-- =================================================================== -->
    <!-- TEACHER / COORDINATOR / ADMIN GRADE-BY-GRADE WORKSPACE              -->
    <!-- =================================================================== -->
    <template v-else>
      <!-- Grade Selector Tabs + Moment Selector + Batch PDF Actions -->
      <div class="surface-card p-4 space-y-4">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <!-- Grade-by-Grade Pills (Inicial -> 6to Grado) -->
          <div class="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            <button
              v-for="cs in qualitativeClassSubjects"
              :key="cs.id"
              type="button"
              :data-testid="`specialist-grade-tab-${cs.class_id}`"
              @click="selectClassSubject(cs)"
              :class="[
                Number(selectedClassSubjectId) === Number(cs.id)
                  ? 'bg-[var(--primary)] text-white border-transparent font-semibold shadow-xs'
                  : 'bg-[var(--bg-alt)] text-[var(--text-main)] border-[var(--border-color)] hover:border-[var(--primary)]'
              ]"
              class="px-3 py-1.5 rounded-lg border text-xs whitespace-nowrap transition-all cursor-pointer"
            >
              {{ shortGradeLabel(cs.class_name || cs.grade_name) }}
            </button>
          </div>

          <!-- Moment & Area -->
          <div class="flex items-center gap-2 flex-shrink-0">
            <select
              v-model.number="selectedMoment"
              data-testid="specialist-moment-select"
              @change="loadActiveGradeData"
              class="input-field w-auto py-1.5 px-3 text-xs cursor-pointer"
            >
              <option :value="1">1er Momento (I Período)</option>
              <option :value="2">2do Momento (II Período)</option>
              <option :value="3">3er Momento (III Período)</option>
            </select>
          </div>
        </div>

        <!-- KPI Strip + 3 Native A4 PDF Export Buttons -->
        <div class="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-3 border-t border-[var(--border-color)]">
          <div class="flex flex-wrap items-center gap-2 text-xs tabular-nums">
            <span class="px-2.5 py-1 rounded-lg bg-[var(--bg-alt)] border border-[var(--border-color)] text-[var(--text-heading)] font-semibold">
              Matrícula: {{ gradeRows.length }}
            </span>
            <span class="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 font-semibold">
              Consolidado: {{ stats.consolidado }}
            </span>
            <span class="px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-700 dark:text-sky-400 font-semibold">
              En Proceso: {{ stats.proceso }}
            </span>
            <span class="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400 font-semibold">
              Iniciado: {{ stats.iniciado }}
            </span>
            <span v-if="stats.pendiente > 0" class="px-2.5 py-1 rounded-lg bg-[var(--bg-alt)] border border-[var(--border-color)] text-[var(--text-muted)]">
              Sin cargar: {{ stats.pendiente }}
            </span>
          </div>

          <!-- 3 Native A4 PDF Export Actions -->
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="specialist-batch-half-pdf-btn"
              @click="downloadBatchPdf('half')"
              :disabled="downloadingPdf === 'batch-half' || savedReportsCount === 0"
              class="btn-primary px-3 py-1.5 text-xs"
              title="Descarga un solo PDF A4 con todos los informes individuales del grado (2 boletas recortables por hoja)"
            >
              <ui-icon name="download" size="xs" />
              <span>{{ downloadingPdf === 'batch-half' ? 'Generando...' : 'Lote PDF (2/hoja)' }}</span>
            </button>

            <button
              type="button"
              data-testid="specialist-batch-single-pdf-btn"
              @click="downloadBatchPdf('single')"
              :disabled="downloadingPdf === 'batch-single' || savedReportsCount === 0"
              class="btn-secondary px-3 py-1.5 text-xs"
              title="Descarga un PDF A4 con 1 informe completo por hoja (incluye tabla de competencias)"
            >
              <ui-icon name="print" size="xs" />
              <span>{{ downloadingPdf === 'batch-single' ? 'Generando...' : 'Lote PDF (1/hoja)' }}</span>
            </button>

            <button
              type="button"
              data-testid="specialist-sabana-pdf-btn"
              @click="downloadSabanaPdf"
              :disabled="downloadingPdf === 'sabana' || savedReportsCount === 0"
              class="btn-secondary px-3 py-1.5 text-xs"
              title="Descarga la sábana consolidada A4 de todo el grado para Dirección y Maestra de Aula"
            >
              <ui-icon name="fileText" size="xs" />
              <span>{{ downloadingPdf === 'sabana' ? 'Generando...' : 'Sábana PDF' }}</span>
            </button>
          </div>
        </div>

        <!-- Search + Quick Bulk Fill Bar -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2">
          <div class="relative w-full sm:w-80">
            <ui-icon name="search" size="xs" class="text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              v-model="searchQuery"
              type="search"
              name="specialist_grade_search"
              autocomplete="off"
              placeholder="Filtrar estudiante por apellido o nombre..."
              class="input-field pl-9 py-1.5 text-xs"
            />
          </div>

          <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span class="text-[var(--text-muted)] font-medium">Llenado rápido:</span>
            <button type="button" @click="applyBulkStatus('Consolidado')" class="px-2.5 py-1 rounded-md border border-[var(--border-color)] bg-[var(--bg-alt)] hover:border-[var(--primary)] text-[var(--text-main)] font-medium cursor-pointer">
              Todos Consolidado
            </button>
            <button type="button" @click="applyBulkStatus('Proceso')" class="px-2.5 py-1 rounded-md border border-[var(--border-color)] bg-[var(--bg-alt)] hover:border-[var(--primary)] text-[var(--text-main)] font-medium cursor-pointer">
              Todos Proceso
            </button>
          </div>
        </div>
      </div>

      <!-- Grade-by-Grade Interactive Table -->
      <div class="surface-card overflow-hidden">
        <div v-if="loading" class="p-12 text-center text-xs text-[var(--text-muted)]">
          Cargando matrícula y boletas del grado...
        </div>

        <div v-else-if="filteredGradeRows.length === 0" class="p-12 text-center text-xs text-[var(--text-muted)]">
          No hay estudiantes activos para mostrar en este filtro.
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <th class="py-2.5 px-3 w-10 text-center">N°</th>
                <th class="py-2.5 px-3 min-w-[210px]">Estudiante</th>
                <th class="py-2.5 px-2 w-12 text-center">Sexo</th>
                <th class="py-2.5 px-3 w-56">Estado Cualitativo (C / P / I)</th>
                <th class="py-2.5 px-3 min-w-[280px]">Resumen Descriptivo Generado</th>
                <th class="py-2.5 px-3 w-36 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[var(--border-color)] text-xs">
              <tr v-for="(row, idx) in filteredGradeRows" :key="row.student_id" class="transition-colors">
                <td class="py-2.5 px-3 text-center font-mono text-[var(--text-muted)] tabular-nums">{{ idx + 1 }}</td>
                <td class="py-2.5 px-3">
                  <p class="font-semibold text-[var(--text-heading)] leading-tight">{{ row.last_name }} {{ row.first_name }}</p>
                  <p class="text-[11px] text-[var(--text-muted)] font-mono mt-0.5">
                    {{ row.student_code }}
                    <span v-if="row.dirty" class="ml-1.5 text-[var(--primary)] font-sans font-semibold">· Sin guardar</span>
                    <span v-else-if="!row.report_id" class="ml-1.5 text-amber-600 dark:text-amber-400 font-sans">· Pendiente</span>
                  </p>
                </td>
                <td class="py-2.5 px-2 text-center">
                  <span class="inline-flex items-center justify-center w-6 h-6 rounded-md bg-[var(--bg-alt)] border border-[var(--border-color)] font-mono text-[11px] font-semibold text-[var(--text-main)]">
                    {{ row.gender_short }}
                  </span>
                </td>
                <td class="py-2.5 px-3">
                  <div class="inline-flex rounded-lg border border-[var(--border-color)] bg-[var(--bg-alt)] p-0.5 gap-0.5">
                    <button
                      v-for="stOpt in ['Consolidado', 'Proceso', 'Iniciado']"
                      :key="stOpt"
                      type="button"
                      @click="setRowStatus(row, stOpt)"
                      :class="[
                        row.qualitative_status === stOpt
                          ? 'bg-[var(--primary)] text-white font-semibold shadow-2xs'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-heading)]'
                      ]"
                      class="px-2 py-1 rounded-md text-[11px] transition-colors cursor-pointer"
                    >
                      {{ stOpt }}
                    </button>
                  </div>
                </td>
                <td class="py-2.5 px-3">
                  <p class="text-[11.5px] text-[var(--text-main)] line-clamp-2 leading-relaxed">
                    {{ row.qualitative_summary || 'Selecciona un estado (Consolidado / Proceso / Iniciado) para redactar automáticamente.' }}
                  </p>
                </td>
                <td class="py-2.5 px-3 text-right whitespace-nowrap">
                  <div class="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      @click="openDetailModal(row)"
                      class="btn-secondary px-2 py-1 text-[11px]"
                      title="Editar competencias individuales y texto descriptivo"
                    >
                      <ui-icon name="edit" size="xs" />
                      <span>Detalle</span>
                    </button>
                    <button
                      v-if="row.report_id"
                      type="button"
                      data-testid="specialist-individual-pdf-btn"
                      @click="downloadIndividualPdf({ id: row.report_id, student_last_name: row.last_name, student_first_name: row.first_name })"
                      :disabled="downloadingPdf === `ind-${row.report_id}`"
                      class="btn-primary px-2.5 py-1 text-[11px]"
                      title="Descargar informe descriptivo individual A4 con QR"
                    >
                      <ui-icon name="download" size="xs" />
                      <span>PDF</span>
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <!-- =================================================================== -->
    <!-- MODAL 1: BANCO DE COMPETENCIAS DEL GRADO                            -->
    <!-- =================================================================== -->
    <Teleport to="body">
      <div v-if="showBankModal" class="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs overflow-y-auto" @click.self="showBankModal = false">
        <div class="modal-panel rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
          <div class="px-6 py-4 border-b border-[var(--border-color)] flex items-center justify-between">
            <div>
              <h2 class="text-base font-bold text-[var(--text-heading)]">Banco de Competencias Cualitativas</h2>
              <p class="text-xs text-[var(--text-muted)]">
                {{ activeClassSubject?.class_name }} · {{ activeArea }} · {{ selectedMoment }}° Momento
              </p>
            </div>
            <button type="button" @click="showBankModal = false" class="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-heading)] cursor-pointer">
              <ui-icon name="x" size="sm" />
            </button>
          </div>

          <div class="p-6 space-y-4 overflow-y-auto">
            <div class="flex items-center justify-between gap-2">
              <p class="text-xs text-[var(--text-muted)]">
                Marca la casilla <strong>Logrado en Proceso</strong> en los indicadores base que se incluyen como logrados cuando el estudiante está en estado <em>En Proceso</em>.
              </p>
              <button type="button" @click="addBankItem" class="btn-secondary px-3 py-1.5 text-xs flex-shrink-0">
                <ui-icon name="plus" size="xs" />
                <span>Agregar indicador</span>
              </button>
            </div>

            <div class="space-y-2 max-h-[45vh] overflow-y-auto pr-1">
              <div
                v-for="(item, i) in bankFormItems"
                :key="i"
                class="flex items-center gap-2 p-2.5 rounded-xl bg-[var(--bg-alt)] border border-[var(--border-color)]"
              >
                <span class="font-mono text-[11px] font-bold text-[var(--text-muted)] w-8 text-center">C{{ i + 1 }}</span>
                <input
                  v-model="item.label"
                  type="text"
                  placeholder="Descripción de la competencia evaluada..."
                  class="input-field py-1.5 text-xs flex-1"
                />
                <label class="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-main)] whitespace-nowrap cursor-pointer">
                  <input type="checkbox" v-model="item.achieved_in_process" class="accent-[var(--primary)] w-3.5 h-3.5 cursor-pointer" />
                  <span>Logrado en P</span>
                </label>
                <button type="button" @click="bankFormItems.splice(i, 1)" class="p-1 text-rose-500 hover:bg-rose-500/10 rounded cursor-pointer" title="Quitar">
                  <ui-icon name="x" size="xs" />
                </button>
              </div>
            </div>

            <label class="flex items-center gap-2 p-3 rounded-xl bg-[var(--bg-alt)] border border-[var(--border-color)] text-xs text-[var(--text-main)] cursor-pointer">
              <input type="checkbox" v-model="regenerateOnBankSave" class="accent-[var(--primary)] w-4 h-4 cursor-pointer" />
              <span>Regenerar automáticamente las narrativas de todos los estudiantes ya guardados en este grado y momento</span>
            </label>
          </div>

          <div class="px-6 py-4 border-t border-[var(--border-color)] flex justify-end gap-2">
            <button type="button" @click="showBankModal = false" class="btn-secondary px-4 py-2 text-xs">Cancelar</button>
            <button type="button" @click="saveBank" :disabled="savingBank" class="btn-primary px-5 py-2 text-xs">
              {{ savingBank ? 'Guardando...' : 'Guardar Banco de Competencias' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- =================================================================== -->
    <!-- MODAL 2: DETALLE INDIVIDUAL (COMPETENCIAS C/P/I + NARRATIVA)        -->
    <!-- =================================================================== -->
    <Teleport to="body">
      <div v-if="detailRow" class="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs overflow-y-auto" @click.self="detailRow = null">
        <div class="modal-panel rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
          <div class="px-6 py-4 border-b border-[var(--border-color)] flex items-center justify-between">
            <div>
              <h2 class="text-base font-bold text-[var(--text-heading)]">{{ detailRow.last_name }} {{ detailRow.first_name }}</h2>
              <p class="text-xs text-[var(--text-muted)]">
                {{ activeClassSubject?.class_name }} · Sexo: {{ detailRow.gender_short === 'F' ? 'Femenino' : 'Masculino' }} · {{ selectedMoment }}° Momento
              </p>
            </div>
            <button type="button" @click="detailRow = null" class="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-heading)] cursor-pointer">
              <ui-icon name="x" size="sm" />
            </button>
          </div>

          <div class="p-6 space-y-4 overflow-y-auto">
            <!-- Granular per-competency selector -->
            <div v-if="detailSnapshot.length > 0" class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-[var(--text-heading)]">Evaluación granular por indicador (C / P / I)</span>
                <button type="button" @click="rebuildDetailNarrative" class="btn-secondary px-2.5 py-1 text-[11px]">
                  Regenerar texto desde indicadores
                </button>
              </div>
              <div class="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                <div
                  v-for="(c, idx) in detailSnapshot"
                  :key="idx"
                  class="flex items-center justify-between gap-2 p-2 rounded-lg bg-[var(--bg-alt)] border border-[var(--border-color)] text-xs"
                >
                  <span class="text-[var(--text-main)] flex-1"><strong class="font-mono text-[var(--text-muted)] mr-1.5">{{ c.code }}</strong>{{ c.competency }}</span>
                  <div class="inline-flex rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] p-0.5 gap-0.5 flex-shrink-0">
                    <button
                      v-for="v in ['C', 'P', 'I']"
                      :key="v"
                      type="button"
                      @click="c.value = v; rebuildDetailNarrative()"
                      :class="c.value === v ? 'bg-[var(--primary)] text-white font-bold' : 'text-[var(--text-muted)]'"
                      class="w-6 h-6 rounded text-[11px] cursor-pointer"
                    >
                      {{ v }}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-[var(--text-main)] mb-1">Apreciación Descriptiva (se imprime en el PDF)</label>
              <textarea v-model="detailSummary" rows="5" class="input-field text-xs leading-relaxed" />
            </div>

            <div>
              <label class="block text-xs font-semibold text-[var(--text-main)] mb-1">Observación Pedagógica Adicional (opcional)</label>
              <input v-model="detailObservation" type="text" placeholder="Ej: Excelente disposición para ayudar a sus compañeros..." class="input-field text-xs" />
            </div>
          </div>

          <div class="px-6 py-4 border-t border-[var(--border-color)] flex justify-end gap-2">
            <button type="button" @click="detailRow = null" class="btn-secondary px-4 py-2 text-xs">Cancelar</button>
            <button type="button" @click="applyDetailToRow" class="btn-primary px-5 py-2 text-xs">Aplicar al Estudiante</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- =================================================================== -->
    <!-- MODAL 3: SUBIR ARCHIVO EXTERNO DE ESPECIALISTA                      -->
    <!-- =================================================================== -->
    <Teleport to="body">
      <div v-if="showUploadModal" class="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs overflow-y-auto" @click.self="showUploadModal = false">
        <div class="modal-panel rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
          <div class="px-6 py-4 border-b border-[var(--border-color)] flex items-center justify-between">
            <h2 class="text-base font-bold text-[var(--text-heading)]">Subir Boleta Externa (PDF / Word / Imagen)</h2>
            <button type="button" @click="showUploadModal = false" class="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-heading)] cursor-pointer">
              <ui-icon name="x" size="sm" />
            </button>
          </div>
          <form @submit.prevent="saveUploadBoleta" class="p-6 space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold text-[var(--text-main)] mb-1">Área Especialista *</label>
                <input v-model="uploadForm.specialist_area" required type="text" placeholder="Computación, Inglés, Ed. Física..." class="input-field text-xs" />
              </div>
              <div>
                <label class="block text-xs font-semibold text-[var(--text-main)] mb-1">Estudiante (opcional si es grupal)</label>
                <select v-model="uploadForm.student_id" class="input-field text-xs">
                  <option value="">Toda la sección ({{ activeClassSubject?.class_name }})</option>
                  <option v-for="r in gradeRows" :key="r.student_id" :value="r.student_id">{{ r.last_name }} {{ r.first_name }}</option>
                </select>
              </div>
            </div>
            <div>
              <label class="block text-xs font-semibold text-[var(--text-main)] mb-1">Archivo (máx. 5 MB)</label>
              <input type="file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp" @change="onFileSelected" class="w-full text-xs text-[var(--text-muted)] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[var(--border-color)] file:text-xs file:font-semibold file:bg-[var(--bg-alt)] file:text-[var(--text-main)]" />
              <p v-if="selectedFileName" class="text-[11px] text-[var(--text-muted)] mt-1">Archivo listo: {{ selectedFileName }}</p>
            </div>
            <div>
              <label class="block text-xs font-semibold text-[var(--text-main)] mb-1">Observaciones</label>
              <textarea v-model="uploadForm.observations" rows="2" class="input-field text-xs resize-none" />
            </div>
            <div class="flex justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
              <button type="button" @click="showUploadModal = false" class="btn-secondary px-4 py-2 text-xs">Cancelar</button>
              <button type="submit" :disabled="savingUpload" class="btn-primary px-5 py-2 text-xs">
                {{ savingUpload ? 'Subiendo...' : 'Guardar Archivo' }}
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
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'

const api = useApi()
const authStore = useAuthStore()
const toast = useToast()

const canManage = computed(() => ['admin', 'coordinator', 'control_estudio', 'teacher'].includes(authStore.userRole || ''))
const loading = ref(true)
const savingBulk = ref(false)
const savingBank = ref(false)
const savingUpload = ref(false)
const downloadingPdf = ref('')

const selectedMoment = ref(1)
const searchQuery = ref('')
const classSubjects = ref<any[]>([])
const selectedClassSubjectId = ref<number | null>(null)
const activeArea = ref('Computación')
const activeBank = ref<any>(null)
const gradeRows = ref<any[]>([])

// Family view state
const familyBoletas = ref<any[]>([])
const hasBlockedFamily = computed(() => familyBoletas.value.some(b => b.solvency_blocked === true))
const unlockedFamilyCount = computed(() => familyBoletas.value.filter(b => !b.solvency_blocked).length)
const firstBlockedFamily = computed(() => familyBoletas.value.find(b => b.solvency_blocked === true) || null)
const firstBlockedFamilyName = computed(() => {
  const b = firstBlockedFamily.value
  return b ? `${b.student_last_name || ''} ${b.student_first_name || ''}`.trim() : ''
})
const firstBlockedFamilySolvency = computed(() => firstBlockedFamily.value?.solvency || null)
const filteredFamilyBoletas = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return familyBoletas.value
  return familyBoletas.value.filter(b =>
    `${b.specialist_area || ''} ${b.student_last_name || ''} ${b.student_first_name || ''}`.toLowerCase().includes(q)
  )
})

// Modals
const showBankModal = ref(false)
const bankFormItems = ref<any[]>([])
const regenerateOnBankSave = ref(true)

const detailRow = ref<any>(null)
const detailSnapshot = ref<any[]>([])
const detailSummary = ref('')
const detailObservation = ref('')

const showUploadModal = ref(false)
const selectedFileBase64 = ref('')
const selectedFileName = ref('')
const selectedFileMime = ref('')
const uploadForm = ref({ specialist_area: 'Computación', student_id: '', observations: '' })

const GRADE_ORDER = ['inicial', '1er grado', '2do grado', '3er grado', '4to grado', '5to grado', '6to grado']

const qualitativeClassSubjects = computed(() => {
  const list = classSubjects.value.filter(cs =>
    cs.grading_mode === 'qualitative' || ['inicial', 'primaria'].includes(String(cs.education_level || '').toLowerCase())
  )
  return [...list].sort((a, b) => {
    const an = String(a.class_name || a.grade_name || '').toLowerCase()
    const bn = String(b.class_name || b.grade_name || '').toLowerCase()
    const ai = GRADE_ORDER.findIndex(g => an.includes(g))
    const bi = GRADE_ORDER.findIndex(g => bn.includes(g))
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
  })
})

const activeClassSubject = computed(() =>
  qualitativeClassSubjects.value.find(cs => Number(cs.id) === Number(selectedClassSubjectId.value)) || null
)

const bankCompetencies = computed(() => {
  const raw = activeBank.value?.competencies_json
  if (Array.isArray(raw)) return raw
  if (typeof raw === 'string') {
    try { const p = JSON.parse(raw); return Array.isArray(p) ? p : [] } catch { return [] }
  }
  return []
})

const filteredGradeRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return gradeRows.value
  return gradeRows.value.filter(r =>
    `${r.last_name} ${r.first_name} ${r.student_code} ${r.qualitative_status || ''}`.toLowerCase().includes(q)
  )
})

const stats = computed(() => {
  const c = gradeRows.value.filter(r => r.qualitative_status === 'Consolidado').length
  const p = gradeRows.value.filter(r => r.qualitative_status === 'Proceso').length
  const i = gradeRows.value.filter(r => r.qualitative_status === 'Iniciado').length
  const pend = gradeRows.value.length - c - p - i
  return { consolidado: c, proceso: p, iniciado: i, pendiente: pend }
})

const dirtyCount = computed(() => gradeRows.value.filter(r => r.dirty).length)
const savedReportsCount = computed(() => gradeRows.value.filter(r => Boolean(r.report_id)).length)

const shortGradeLabel = (name: string) => String(name || '').replace(/\s*Sección\s*U/i, '').replace(/Educación\s+/i, '').trim()

const statusLabel = (st: string) => {
  if (st === 'Consolidado') return 'Consolidado (C)'
  if (st === 'Iniciado') return 'Iniciado (I)'
  return 'En Proceso (P)'
}

const statusBadgeClass = (st: string) => {
  if (st === 'Consolidado') return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
  if (st === 'Iniciado') return 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30'
  return 'bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/30'
}

function parseJsonArr(val: any) {
  if (Array.isArray(val)) return val
  if (typeof val === 'string') {
    try { const p = JSON.parse(val); return Array.isArray(p) ? p : [] } catch { return [] }
  }
  return []
}

function buildSnapshotForStatus(status: string) {
  return bankCompetencies.value.map((item: any, idx: number) => ({
    code: item.code || `C${idx + 1}`,
    competency: item.label || item.competency || '',
    value: status === 'Consolidado' ? 'C' : (status === 'Iniciado' ? 'I' : (item.achieved_in_process ? 'C' : 'P'))
  }))
}

function buildNarrativeClient(genderShort: string, status: string, snap: any[]) {
  const isF = genderShort === 'F'
  const subj = isF ? 'La estudiante' : 'El estudiante'
  const pron = isF ? 'ella' : 'él'
  const pronCap = isF ? 'Ella' : 'Él'
  const orient = isF ? 'orientada' : 'orientado'
  const entusiasmo = isF ? 'interés' : 'entusiasmo'

  if (snap.length > 0) {
    const achieved = snap.filter(i => i.value === 'C').map(i => i.competency).filter(Boolean)
    const inProcess = snap.filter(i => i.value === 'P').map(i => i.competency).filter(Boolean)
    const initiated = snap.filter(i => i.value === 'I').map(i => i.competency).filter(Boolean)
    const total = achieved.length + inProcess.length + initiated.length
    if (total > 0) {
      if (achieved.length === total) {
        return `${subj} ha consolidado la totalidad de las competencias del período: ${achieved.join('; ')}. Demuestra dominio autónomo de cada una de ellas; ${pron} aplica los recursos y herramientas con seguridad y responsabilidad.`
      }
      if (initiated.length === total) {
        return `${subj} se encuentra en etapa inicial del aprendizaje y aún no ha alcanzado las competencias del período. Requiere desarrollar: ${initiated.join('; ')}. ${pronCap} será ${orient} paso a paso en cada una de ellas.`
      }
      const parts = []
      if (achieved.length) parts.push(`${subj} participa con ${entusiasmo} en las actividades de clase y ya ha logrado: ${achieved.join('; ')}.`)
      else parts.push(`${subj} participa con ${entusiasmo} en las actividades del período.`)
      if (inProcess.length) parts.push(`Requiere reforzar: ${inProcess.join('; ')}.`)
      if (initiated.length) parts.push(`Requiere desarrollar con acompañamiento guiado: ${initiated.join('; ')}.`)
      parts.push(`${pronCap} continúa en proceso de consolidación de las competencias del grado.`)
      return parts.join(' ')
    }
  }
  const b = activeBank.value
  if (b) {
    if (status === 'Consolidado') return (isF ? b.consolidado_template_f : b.consolidado_template_m) || ''
    if (status === 'Iniciado') return (isF ? b.iniciado_template_f : b.iniciado_template_m) || ''
    return (isF ? b.proceso_template_f : b.proceso_template_m) || ''
  }
  return ''
}

const setRowStatus = (row: any, status: string) => {
  row.qualitative_status = status
  row.final_literal = status === 'Consolidado' ? 'A' : (status === 'Iniciado' ? 'D' : 'C')
  row.competencies_snapshot = buildSnapshotForStatus(status)
  row.qualitative_summary = buildNarrativeClient(row.gender_short, status, row.competencies_snapshot)
  row.dirty = true
}

const applyBulkStatus = (status: string) => {
  for (const row of filteredGradeRows.value) {
    setRowStatus(row, status)
  }
  toast.info(`Aplicado "${status}" a ${filteredGradeRows.value.length} estudiantes. Haz clic en Guardar Grado para confirmar.`)
}

const openDetailModal = (row: any) => {
  detailRow.value = row
  const existingSnap = parseJsonArr(row.competencies_snapshot)
  detailSnapshot.value = existingSnap.length > 0
    ? JSON.parse(JSON.stringify(existingSnap))
    : buildSnapshotForStatus(row.qualitative_status || 'Proceso')
  detailSummary.value = row.qualitative_summary || buildNarrativeClient(row.gender_short, row.qualitative_status || 'Proceso', detailSnapshot.value)
  detailObservation.value = row.observations || ''
}

const rebuildDetailNarrative = () => {
  if (!detailRow.value) return
  const snap = detailSnapshot.value
  const cCount = snap.filter(i => i.value === 'C').length
  const iCount = snap.filter(i => i.value === 'I').length
  const inferred = cCount === snap.length ? 'Consolidado' : (iCount === snap.length ? 'Iniciado' : 'Proceso')
  detailSummary.value = buildNarrativeClient(detailRow.value.gender_short, inferred, snap)
}

const applyDetailToRow = () => {
  if (!detailRow.value) return
  const snap = detailSnapshot.value
  const cCount = snap.filter(i => i.value === 'C').length
  const iCount = snap.filter(i => i.value === 'I').length
  const inferred = snap.length > 0
    ? (cCount === snap.length ? 'Consolidado' : (iCount === snap.length ? 'Iniciado' : 'Proceso'))
    : (detailRow.value.qualitative_status || 'Proceso')

  detailRow.value.qualitative_status = inferred
  detailRow.value.final_literal = inferred === 'Consolidado' ? 'A' : (inferred === 'Iniciado' ? 'D' : 'C')
  detailRow.value.competencies_snapshot = JSON.parse(JSON.stringify(snap))
  detailRow.value.qualitative_summary = detailSummary.value.trim()
  detailRow.value.observations = detailObservation.value.trim()
  detailRow.value.dirty = true
  detailRow.value = null
}

const selectClassSubject = async (cs: any) => {
  selectedClassSubjectId.value = Number(cs.id)
  await loadActiveGradeData()
}

const loadActiveGradeData = async () => {
  const cs = activeClassSubject.value
  if (!cs) {
    gradeRows.value = []
    loading.value = false
    return
  }
  loading.value = true
  try {
    const [studentsRes, reportsRes, banksRes]: any = await Promise.all([
      api.get('students', { current_class_id: cs.class_id, $limit: 200 }, { bypassCache: true }).catch(() => ({ data: [] })),
      api.get('specialist-report-cards', { class_id: cs.class_id, moment: selectedMoment.value, specialist_area: activeArea.value }, { bypassCache: true }).catch(() => ({ data: [] })),
      api.get('specialist-competency-banks', { class_subject_id: cs.id, moment: selectedMoment.value, specialist_area: activeArea.value }, { bypassCache: true }).catch(() => ({ data: [] }))
    ])

    const studentsList = (studentsRes?.data || studentsRes || [])
      .filter((s: any) => s.status !== 'inactive' && !s.is_deleted)
      .sort((a: any, b: any) => `${a.last_name || ''} ${a.first_name || ''}`.localeCompare(`${b.last_name || ''} ${b.first_name || ''}`, 'es'))

    const reportsList = reportsRes?.data || reportsRes || []
    const reportByStudent = new Map<number, any>()
    for (const r of reportsList) {
      if (r.student_id) reportByStudent.set(Number(r.student_id), r)
    }

    const banksList = banksRes?.data || banksRes || []
    activeBank.value = banksList[0] || null

    gradeRows.value = studentsList.map((st: any) => {
      const rep = reportByStudent.get(Number(st.id))
      const gShort = String(st.gender || '').toLowerCase().startsWith('f') ? 'F' : 'M'
      return {
        student_id: Number(st.id),
        student_code: st.student_id || '',
        last_name: st.last_name || '',
        first_name: st.first_name || '',
        gender_short: gShort,
        report_id: rep?.id || null,
        qualitative_status: rep?.qualitative_status || '',
        final_literal: rep?.final_literal || '',
        qualitative_summary: rep?.qualitative_summary || '',
        competencies_snapshot: parseJsonArr(rep?.competencies_snapshot),
        observations: rep?.observations || '',
        dirty: false
      }
    })
  } finally {
    loading.value = false
  }
}

const saveGradeBulk = async () => {
  const cs = activeClassSubject.value
  if (!cs) return
  const evaluated = gradeRows.value.filter(r => Boolean(r.qualitative_status))
  if (evaluated.length === 0) {
    toast.warning('Selecciona al menos un estudiante con estado Consolidado, Proceso o Iniciado.')
    return
  }
  savingBulk.value = true
  try {
    const res: any = await api.post('specialist-report-cards', {
      action: 'bulk_upsert_grade',
      class_subject_id: Number(cs.id),
      moment: selectedMoment.value,
      specialist_area: activeArea.value,
      status: 'publicada',
      entries: evaluated.map(r => ({
        student_id: r.student_id,
        qualitative_status: r.qualitative_status,
        final_literal: r.final_literal,
        qualitative_summary: r.qualitative_summary,
        competencies_snapshot: r.competencies_snapshot,
        observations: r.observations
      }))
    })
    toast.success(`Se guardaron ${res?.saved || evaluated.length} informes descriptivos de ${shortGradeLabel(cs.class_name)}.`)
    await loadActiveGradeData()
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'Error al guardar la carga del grado.')
  } finally {
    savingBulk.value = false
  }
}

// Competency Bank Modal
const openBankModal = () => {
  bankFormItems.value = bankCompetencies.value.length > 0
    ? JSON.parse(JSON.stringify(bankCompetencies.value))
    : [{ code: 'C1', label: '', achieved_in_process: true }]
  regenerateOnBankSave.value = true
  showBankModal.value = true
}

const addBankItem = () => {
  bankFormItems.value.push({
    code: `C${bankFormItems.value.length + 1}`,
    label: '',
    achieved_in_process: false
  })
}

const saveBank = async () => {
  const cs = activeClassSubject.value
  if (!cs) return
  const clean = bankFormItems.value
    .map((it, idx) => ({ code: `C${idx + 1}`, label: String(it.label || '').trim(), achieved_in_process: Boolean(it.achieved_in_process) }))
    .filter(it => it.label.length > 0)
  if (clean.length === 0) {
    toast.error('Agrega al menos un indicador de competencia.')
    return
  }
  savingBank.value = true
  try {
    await api.post('specialist-competency-banks', {
      class_subject_id: Number(cs.id),
      moment: selectedMoment.value,
      specialist_area: activeArea.value,
      competencies_json: clean,
      regenerate_reports: regenerateOnBankSave.value
    })
    toast.success('Banco de competencias actualizado correctamente.')
    showBankModal.value = false
    await loadActiveGradeData()
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'No se pudo guardar el banco.')
  } finally {
    savingBank.value = false
  }
}

// Authenticated PDF Download helper
async function fetchAndSavePdf(endpoint: string, filename: string, key: string) {
  downloadingPdf.value = key
  try {
    const token = authStore.token || (import.meta.client ? sessionStorage.getItem('token') : '') || ''
    const res = await fetch(`/api${endpoint}`, {
      headers: { Authorization: `Bearer ${token}` }
    })
    if (!res.ok) {
      let msg = 'No se pudo generar el PDF.'
      try { const j = await res.json(); msg = j.error || j.message || msg } catch {}
      throw new Error(msg)
    }
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  } catch (err: any) {
    toast.error(err?.message || 'Error generando el informe PDF.')
  } finally {
    downloadingPdf.value = ''
  }
}

const downloadIndividualPdf = (b: any) => {
  const slug = `${b.student_last_name || ''}_${b.student_first_name || ''}`.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 35)
  fetchAndSavePdf(`/reports-pdf/specialist-boleta/${b.id}`, `Informe_Especialista_${slug}_M${selectedMoment.value}.pdf`, `ind-${b.id}`)
}

const downloadBatchPdf = (layout: 'half' | 'single') => {
  const cs = activeClassSubject.value
  if (!cs) return
  const slug = shortGradeLabel(cs.class_name).replace(/[^a-zA-Z0-9]+/g, '_')
  const qs = new URLSearchParams({
    class_id: String(cs.class_id),
    moment: String(selectedMoment.value),
    specialist_area: activeArea.value,
    layout
  })
  fetchAndSavePdf(`/reports-pdf/specialist-boletas-batch?${qs}`, `Lote_Informes_${slug}_${layout === 'half' ? '2porHoja' : '1porHoja'}_M${selectedMoment.value}.pdf`, `batch-${layout}`)
}

const downloadSabanaPdf = () => {
  const cs = activeClassSubject.value
  if (!cs) return
  const slug = shortGradeLabel(cs.class_name).replace(/[^a-zA-Z0-9]+/g, '_')
  const qs = new URLSearchParams({
    class_id: String(cs.class_id),
    moment: String(selectedMoment.value),
    specialist_area: activeArea.value
  })
  fetchAndSavePdf(`/reports-pdf/specialist-boletas-sabana?${qs}`, `Sabana_Especialista_${slug}_M${selectedMoment.value}.pdf`, 'sabana')
}

const downloadGradeCpiScalePdf = async () => {
  const cs = activeClassSubject.value
  if (!cs) return
  downloadingPdf.value = 'cpi-scale'
  try {
    const res: any = await api.get('evaluation-instruments', { class_id: cs.class_id, grading_scale: 'cualitativa_cpi' }, { bypassCache: true })
    const list = res?.data || res || []
    const scale = list[0]
    if (!scale?.id) {
      toast.warning('Sin escala registrada', `No se encontró una Escala de Estimación C/P/I para ${cs.class_name}. Puedes crearla en Instrumentos Evaluativos.`)
      return
    }
    const slug = shortGradeLabel(cs.class_name).replace(/[^a-zA-Z0-9]+/g, '_')
    await fetchAndSavePdf(`/evaluation-instruments/${scale.id}/pdf?mode=sheet`, `Escala_Estimacion_CPI_${slug}.pdf`, 'cpi-scale')
  } catch (err: any) {
    toast.error('Error', err?.message || 'No se pudo generar la Escala C/P/I.')
  } finally {
    if (downloadingPdf.value === 'cpi-scale') downloadingPdf.value = ''
  }
}

// External file upload modal
const openUploadModal = () => {
  selectedFileBase64.value = ''
  selectedFileName.value = ''
  selectedFileMime.value = ''
  uploadForm.value = { specialist_area: activeArea.value, student_id: '', observations: '' }
  showUploadModal.value = true
}

const onFileSelected = (e: Event) => {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  if (file.size > 5 * 1024 * 1024) {
    toast.error('El archivo supera el límite de 5 MB.')
    return
  }
  selectedFileName.value = file.name
  selectedFileMime.value = file.type || 'application/pdf'
  const reader = new FileReader()
  reader.onload = () => { selectedFileBase64.value = String(reader.result || '') }
  reader.readAsDataURL(file)
}

const saveUploadBoleta = async () => {
  const cs = activeClassSubject.value
  savingUpload.value = true
  try {
    let attachmentId = null
    if (selectedFileBase64.value) {
      const att: any = await api.post('academic-attachments', {
        entity_type: 'specialist_boleta',
        file_name: selectedFileName.value,
        mime_type: selectedFileMime.value,
        content_base64: selectedFileBase64.value
      })
      attachmentId = att?.id || null
    }
    await api.post('specialist-report-cards', {
      action: 'file_upload',
      specialist_area: uploadForm.value.specialist_area,
      moment: selectedMoment.value,
      class_subject_id: cs ? Number(cs.id) : null,
      student_id: uploadForm.value.student_id ? Number(uploadForm.value.student_id) : null,
      attachment_id: attachmentId,
      observations: uploadForm.value.observations,
      status: 'publicada'
    })
    toast.success('Archivo de boleta especialista cargado correctamente.')
    showUploadModal.value = false
    await loadActiveGradeData()
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'Error al subir la boleta.')
  } finally {
    savingUpload.value = false
  }
}

const fetchFamilyBoletas = async () => {
  loading.value = true
  try {
    const res: any = await api.get('specialist-report-cards', { moment: selectedMoment.value }, { bypassCache: true })
    familyBoletas.value = res?.data || res || []
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  if (!canManage.value) {
    await fetchFamilyBoletas()
    return
  }
  loading.value = true
  try {
    const csRes: any = await api.get('class-subjects', {}, { bypassCache: true }).catch(() => ({ data: [] }))
    classSubjects.value = csRes?.data || csRes || []
    if (qualitativeClassSubjects.value.length > 0) {
      selectedClassSubjectId.value = Number(qualitativeClassSubjects.value[0].id)
      await loadActiveGradeData()
    } else {
      loading.value = false
    }
  } catch {
    loading.value = false
  }
})
</script>
