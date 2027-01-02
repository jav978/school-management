<template>
  <div class="space-y-5">
    <!-- Header -->
    <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 print:hidden">
      <div class="flex items-center gap-2.5">
        <ui-icon name="planning" size="lg" class="text-slate-700 dark:text-slate-300" />
        <div>
          <h1 class="text-2xl font-bold font-display text-slate-900 dark:text-white tracking-tight">
            {{ t('planningTitle') }}
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {{ t('planningSubtitle') }}
          </p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <ui-help-video-button module-key="eval-plan" />
        <NuxtLink
          to="/instruments"
          class="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
        >
          <ui-icon name="fileText" size="xs" />
          <span>{{ t('instrumentsBtn') }}</span>
        </NuxtLink>

        <NuxtLink
          to="/grades"
          class="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
        >
          <ui-icon name="grades" size="xs" />
          <span>Registro Lineal</span>
        </NuxtLink>

        <button
          type="button"
          :disabled="items.length === 0"
          @click="showDuplicateModal = true"
          class="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon name="duplicate" size="xs" />
          <span>Duplicar Momento</span>
        </button>

        <button
          type="button"
          :disabled="!selectedClassSubject"
          @click="openPlanStudio"
          class="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon name="eye" size="xs" />
          <span>Preview / Imprimir PDF</span>
        </button>

        <button
          type="button"
          :disabled="!selectedClassSubject || downloadingKey === 'plan'"
          @click="downloadPlanVectorPdf"
          class="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon :name="downloadingKey === 'plan' ? 'loader' : 'download'" size="xs" :class="downloadingKey === 'plan' ? 'animate-spin' : ''" />
          <span>{{ downloadingKey === 'plan' ? 'Generando PDF...' : 'Descargar Plan PDF' }}</span>
        </button>

        <button
          data-testid="create-planning-btn"
          type="button"
          :disabled="!selectedClassSubjectId || items.length >= 10"
          @click="openItemModal()"
          class="px-4 py-2 text-xs font-semibold rounded-lg bg-brand-primary hover:bg-brand-primary/90 text-white disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon name="plus" size="xs" />
          <span>Nuevo Tema / Competencia</span>
        </button>
      </div>
    </div>

    <!-- Subject / Section Selector + 3 Moment Tabs -->
    <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 space-y-4 print:hidden">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <!-- 3 Moment Tabs (only active MPPE 2do Momento clickable) -->
        <div class="inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-lg p-0.5 bg-slate-50 dark:bg-slate-800/60 self-start">
          <button
            v-for="m in [1, 2, 3]"
            :key="m"
            type="button"
            :disabled="isMomentLocked(m)"
            :title="momentTooltip(m)"
            @click="selectMoment(m)"
            :class="[
              activeMoment === m
                ? 'bg-brand-primary text-white font-semibold'
                : isMomentLocked(m)
                  ? 'text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-65'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer',
              'px-4 py-1.5 rounded-md text-xs inline-flex items-center gap-1.5 transition-colors'
            ]"
          >
            <ui-icon v-if="isMomentLocked(m)" name="lock" size="xs" class="opacity-70" />
            <span>{{ momentLabel(m) }}</span>
            <span
              :class="activeMoment === m ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'"
              class="px-1.5 py-0.2 rounded-full text-[10px] font-bold"
            >
              {{ m === 2 ? (classSubjects.length || momentCounts[m] || 0) : (momentCounts[m] || 0) }}
            </span>
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-2.5 flex-1 md:justify-end">
          <label for="plan-class-subject" class="text-xs font-semibold text-slate-600 dark:text-slate-400">Cátedra / Sección:</label>
          <select
            id="plan-class-subject"
            v-model="selectedClassSubjectId"
            @change="fetchPlanItems"
            class="min-w-[260px] px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 cursor-pointer"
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

      <!-- Selected Class Banner -->
      <div v-if="selectedClassSubject" class="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="text-slate-700 dark:text-slate-200">
          <strong class="text-slate-900 dark:text-white">{{ selectedClassSubject.subject_name }}</strong>
          <span class="mx-1.5 text-slate-400">·</span>
          <span>{{ selectedClassSubject.class_name }}</span>
          <span class="mx-1.5 text-slate-400">·</span>
          <span>{{ momentLabel(activeMoment) }}</span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <div class="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-0.5 text-[11px]">
            <button
              type="button"
              @click="activePlanView = 'evaluations'"
              :class="activePlanView === 'evaluations' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'"
              class="px-3 py-1 rounded-md transition-colors cursor-pointer"
            >
              Evaluaciones (20 pts)
            </button>
            <button
              type="button"
              data-testid="tab-weekly-dossier"
              @click="activePlanView = 'weekly'"
              :class="activePlanView === 'weekly' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'"
              class="px-3 py-1 rounded-md transition-colors cursor-pointer"
            >
              Cuadro Semanal y Carpeta PDF
            </button>
          </div>
          <span class="px-2.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
            {{ isQualitative ? 'Inicial / Primaria (C / P / I)' : 'Media General · 20 Pts / 100%' }}
          </span>
        </div>
      </div>
    </div>

    <!-- Tab 2: Planificación Curricular Semanal y Carpeta Pedagógica PDF -->
    <planning-pedagogical-dossier-tab
      v-if="activePlanView === 'weekly' && selectedClassSubjectId"
      :class-subject-id="selectedClassSubjectId"
      :moment="activeMoment"
      @synced="fetchPlanItems"
      class="print:hidden"
    />

    <!-- Main Plan Table (Reference 2 upgraded) -->
    <div v-show="activePlanView === 'evaluations'" class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden print:hidden">
      <div v-if="loading" class="p-12 text-center">
        <ui-icon name="loader" size="lg" class="animate-spin text-slate-400 mx-auto" />
        <p class="text-xs text-slate-500 mt-2">Cargando plan de evaluación...</p>
      </div>

      <div v-else-if="items.length === 0" class="p-12 text-center">
        <ui-icon name="planning" size="xl" class="text-slate-400 mx-auto mb-2" />
        <h3 class="text-sm font-bold text-slate-900 dark:text-white">Sin temas registrados en {{ momentLabel(activeMoment) }}</h3>
        <p class="text-xs text-slate-500 mt-1">
          Agrega temas o competencias (hasta C10) o duplica los de otro momento.
        </p>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-xs sm:text-sm border-collapse">
          <thead class="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold uppercase">
            <tr>
              <th class="py-3 px-3 w-14 text-center">Col</th>
              <th class="py-3 px-4">Tema / Competencia</th>
              <th class="py-3 px-4">Actividad Evaluativa</th>
              <th class="py-3 px-3 text-center whitespace-nowrap">{{ isQualitative ? 'Escala' : 'Ptos / %' }}</th>
              <th class="py-3 px-3 text-center whitespace-nowrap">Fecha Eval</th>
              <th class="py-3 px-4 text-right whitespace-nowrap">Operaciones</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200/70 dark:divide-slate-800">
            <tr v-for="item in items" :key="item.id" class="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
              <td class="py-3 px-3 text-center font-mono font-bold text-slate-700 dark:text-slate-200">
                C{{ item.slot_index }}
              </td>
              <td class="py-3 px-4 max-w-md">
                <p class="font-semibold text-slate-900 dark:text-white leading-snug">{{ item.topic_competency }}</p>
                <div class="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <span class="font-mono">Cód. {{ item.item_code || item.id }}</span>
                  <span v-if="item.creator_first_name || item.creator_username">
                    {{ item.creator_first_name ? `${item.creator_last_name || ''} ${item.creator_first_name}`.trim() : item.creator_username }}
                  </span>
                  <span>{{ formatDateTime(item.created_at) }}</span>
                </div>
              </td>
              <td class="py-3 px-4 text-slate-700 dark:text-slate-300">
                <p>{{ item.activity_name || 'Sin actividad definida' }}</p>
                <button
                  v-if="item.instrument_attachment_id"
                  type="button"
                  @click="downloadInstrument(item.instrument_attachment_id)"
                  class="inline-flex items-center gap-1 mt-1 text-[11px] font-semibold text-brand-primary dark:text-slate-200 hover:underline cursor-pointer"
                >
                  <ui-icon name="paperclip" size="xs" />
                  <span>{{ item.instrument_file_name || 'Descargar instrumento' }}</span>
                </button>
              </td>
              <td class="py-3 px-3 text-center whitespace-nowrap font-semibold text-slate-800 dark:text-slate-200">
                <span v-if="isQualitative">C / P / I</span>
                <span v-else>{{ Number(item.max_points || 0) }} Ptos — {{ Number(item.weight_percent || 0) }}%</span>
              </td>
              <td class="py-3 px-3 text-center whitespace-nowrap font-mono text-xs text-slate-600 dark:text-slate-300">
                {{ formatDate(item.evaluation_date) }}
              </td>
              <td class="py-3 px-4 text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-1">
                  <button
                    type="button"
                    @click="openInstrumentUpload(item)"
                    class="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded cursor-pointer"
                    title="Subir instrumento de evaluación (rúbrica / lista de cotejo)"
                  >
                    <ui-icon name="paperclip" size="sm" />
                  </button>
                  <NuxtLink
                    v-if="videoExamsEnabled"
                    to="/video-exams"
                    class="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded"
                    title="Videoexámenes"
                  >
                    <ui-icon name="video" size="sm" />
                  </NuxtLink>
                  <button
                    type="button"
                    @click="openItemModal(item)"
                    class="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded cursor-pointer"
                    title="Editar tema/competencia"
                  >
                    <ui-icon name="edit" size="sm" />
                  </button>
                  <NuxtLink
                    to="/assignments"
                    class="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded"
                    title="Gestionar tareas de esta materia"
                  >
                    <ui-icon name="assignments" size="sm" />
                  </NuxtLink>
                  <NuxtLink
                    to="/grades"
                    class="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded"
                    title="Calificar en Registro Lineal"
                  >
                    <ui-icon name="grades" size="sm" />
                  </NuxtLink>
                  <button
                    type="button"
                    @click="promptDelete(item)"
                    class="p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 rounded cursor-pointer"
                    title="Eliminar tema/competencia"
                  >
                    <ui-icon name="trash" size="sm" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>

          <!-- Summary Footer Row (matches Reference 2: Evaluados / Total / Por Evaluar) -->
          <tfoot class="bg-slate-50 dark:bg-slate-800/70 border-t-2 border-slate-200 dark:border-slate-700 text-xs font-bold">
            <tr v-if="!isQualitative">
              <td colspan="2" class="py-3 px-4 text-slate-600 dark:text-slate-300">
                Resumen del {{ momentLabel(activeMoment) }} ({{ items.length }} / 10 temas)
              </td>
              <td class="py-3 px-4 text-center text-slate-900 dark:text-white">
                Evaluados: {{ summary.evaluated_points }} Pts / {{ summary.evaluated_percent }}%
              </td>
              <td class="py-3 px-3 text-center text-slate-900 dark:text-white">
                Total: 20 Pts / 100%
              </td>
              <td class="py-3 px-3 text-center" :class="summary.remaining_percent === 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'">
                Por Evaluar: {{ summary.remaining_points }} Pts / {{ summary.remaining_percent }}%
              </td>
              <td class="py-3 px-4"></td>
            </tr>
            <tr v-else>
              <td colspan="6" class="py-3 px-4 text-slate-700 dark:text-slate-200 flex items-center justify-between">
                <span>Competencias configuradas para {{ momentLabel(activeMoment) }}: {{ items.length }} / 10 (C1–C10)</span>
                <span class="font-normal text-slate-500">Se exportan automáticamente en la leyenda inferior de la Sábana PDF</span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <!-- MODAL: CREATE / EDIT ITEM -->
    <Teleport to="body">
      <div v-if="showItemModal" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto" @click.self="showItemModal = false">
        <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-xl overflow-hidden">
          <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <ui-icon name="planning" size="md" class="text-slate-600 dark:text-slate-300" />
              <h2 class="text-base font-bold text-slate-900 dark:text-white">
                {{ editingItem ? 'Editar Tema / Competencia' : `Nuevo Tema / Competencia (${momentLabel(activeMoment)})` }}
              </h2>
            </div>
            <button type="button" @click="showItemModal = false" class="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
              <ui-icon name="close" size="sm" />
            </button>
          </div>

          <form @submit.prevent="saveItem" class="p-6 space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Columna (C1–C10)</label>
                <select v-model.number="itemForm.slot_index" class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100">
                  <option v-for="n in 10" :key="n" :value="n">C{{ n }}</option>
                </select>
              </div>
              <div class="sm:col-span-2">
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Etiqueta corta (cabecera matriz)</label>
                <input v-model="itemForm.short_label" type="text" maxlength="25" placeholder="Ej: Ecuaciones 1er G" class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tema / Competencia completa *</label>
              <textarea v-model="itemForm.topic_competency" required rows="2" placeholder="Describe la competencia o tema a evaluar (aparecerá en la leyenda de la Sábana PDF)..." class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 resize-none"></textarea>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Actividad evaluativa</label>
              <input v-model="itemForm.activity_name" type="text" placeholder="Ej: Taller 1: Documento digital en Word" class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
            </div>

            <!-- Quick MPPE Weighting Presets (% <-> Points) & Rasgos Personales 1-Click -->
            <div v-if="!isQualitative" class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                  Ponderación rápida MPPE (% ⇄ Puntos sobre 20):
                </span>
                <button
                  type="button"
                  @click="applyMppeTraitsPreset"
                  class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-300/80 dark:border-amber-800 hover:bg-amber-100 cursor-pointer"
                >
                  + Cargar Rasgos Personales MPPE (10% · 2 pts)
                </button>
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                <button
                  v-for="p in [{pct: 10, pts: 2}, {pct: 15, pts: 3}, {pct: 20, pts: 4}, {pct: 25, pts: 5}, {pct: 30, pts: 6}]"
                  :key="p.pct"
                  type="button"
                  @click="itemForm.weight_percent = p.pct; itemForm.max_points = p.pts"
                  :class="[
                    Number(itemForm.weight_percent) === p.pct
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 font-semibold'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100',
                    'px-2.5 py-1 rounded-lg text-[11px] border font-mono tabular-nums cursor-pointer'
                  ]"
                >
                  {{ p.pct }}% → {{ p.pts }} pts
                </button>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div v-if="!isQualitative">
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Ponderación (%)</label>
                <input
                  v-model.number="itemForm.weight_percent"
                  @input="itemForm.max_points = Number(((itemForm.weight_percent || 0) * 0.2).toFixed(2))"
                  type="number"
                  step="1"
                  min="0"
                  max="100"
                  class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono tabular-nums"
                />
              </div>
              <div v-if="!isQualitative">
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Equivalencia (Pts / 20)</label>
                <input
                  v-model.number="itemForm.max_points"
                  @input="itemForm.weight_percent = Number(((itemForm.max_points || 0) * 5).toFixed(1))"
                  type="number"
                  step="0.25"
                  min="0"
                  max="20"
                  class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono tabular-nums"
                />
              </div>
              <div :class="isQualitative ? 'sm:col-span-3' : ''">
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Fecha de Evaluación</label>
                <input v-model="itemForm.evaluation_date" type="date" class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
              </div>
            </div>

            <div class="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button type="button" @click="showItemModal = false" class="px-4 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 cursor-pointer">
                Cancelar
              </button>
              <button type="submit" :disabled="saving" class="px-4 py-2 text-xs font-semibold bg-brand-primary text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer">
                <ui-icon name="check" size="xs" />
                <span>{{ saving ? 'Guardando...' : (editingItem ? 'Actualizar' : 'Guardar Tema') }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- MODAL: DUPLICATE MOMENT -->
    <Teleport to="body">
      <div v-if="showDuplicateModal" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs" @click.self="showDuplicateModal = false">
        <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-4">
          <h3 class="text-base font-bold text-slate-900 dark:text-white">Duplicar {{ momentLabel(activeMoment) }}</h3>
          <p class="text-xs text-slate-500">Copia los {{ items.length }} temas/competencias actuales a otro momento de esta misma cátedra.</p>
          <div>
            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Momento de destino</label>
            <select v-model.number="duplicateTargetMoment" class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100">
              <option v-for="m in [1, 2, 3].filter(x => x !== activeMoment)" :key="m" :value="m">{{ momentLabel(m) }}</option>
            </select>
          </div>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" @click="showDuplicateModal = false" class="px-4 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 cursor-pointer">Cancelar</button>
            <button type="button" @click="confirmDuplicateMoment" class="px-4 py-2 text-xs font-semibold bg-brand-primary text-white rounded-lg cursor-pointer">Duplicar</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- MODAL: PRINT PLAN PDF -->
    <Teleport to="body">
      <div v-if="showPdfModal && selectedClassSubject" class="fixed inset-0 z-[120] bg-slate-950/80 overflow-y-auto p-4 print:p-0 print:bg-white">
        <div class="max-w-4xl mx-auto bg-white text-slate-900 rounded-2xl shadow-2xl overflow-hidden print:shadow-none">
          <div class="px-5 py-3 bg-slate-100 border-b border-slate-200 flex items-center justify-between print:hidden">
            <span class="text-sm font-bold text-slate-800">Vista Previa — Plan de Evaluación</span>
            <div class="flex items-center gap-2">
              <button type="button" @click="triggerPrint" class="px-4 py-1.5 bg-brand-primary text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer">
                <ui-icon name="print" size="xs" />
                <span>Imprimir / PDF</span>
              </button>
              <button type="button" @click="showPdfModal = false" class="px-3 py-1.5 text-slate-700 hover:bg-slate-200 text-xs font-semibold rounded-lg cursor-pointer">Cerrar</button>
            </div>
          </div>

          <div id="plan-printable-sheet" class="p-8 bg-white text-slate-900 text-xs">
            <div class="flex items-center justify-between border-b-2 border-slate-900 pb-3 mb-5">
              <div class="flex items-center gap-3">
                <img src="/logocolegio.png" alt="U.E. Santa Luisa" class="w-14 h-14 object-contain" />
                <div>
                  <p class="text-[10px]">República Bolivariana de Venezuela · Ministerio del Poder Popular para la Educación</p>
                  <h2 class="text-base font-bold">Unidad Educativa Santa Luisa</h2>
                  <p class="text-[10px]">DEA: S0098D0101 / RIF: J-31562801-5 · Caracas - Distrito Capital</p>
                </div>
              </div>
              <div class="text-right text-[11px]">
                <p class="font-bold uppercase">Plan de Evaluación</p>
                <p>{{ momentLabel(activeMoment) }}</p>
              </div>
            </div>

            <div class="mb-4 text-xs">
              <p><strong>Asignatura:</strong> {{ selectedClassSubject.subject_name }} · <strong>Sección:</strong> {{ selectedClassSubject.class_name }}</p>
            </div>

            <table class="w-full border-collapse border border-slate-700 text-[11px]">
              <thead>
                <tr class="bg-slate-100 font-bold">
                  <th class="border border-slate-700 p-2 w-12 text-center">Col</th>
                  <th class="border border-slate-700 p-2 text-left">Tema / Competencia</th>
                  <th class="border border-slate-700 p-2 text-left">Actividad</th>
                  <th class="border border-slate-700 p-2 w-28 text-center">{{ isQualitative ? 'Escala' : 'Ptos / %' }}</th>
                  <th class="border border-slate-700 p-2 w-24 text-center">Fecha Eval</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in items" :key="item.id">
                  <td class="border border-slate-600 p-2 text-center font-bold">C{{ item.slot_index }}</td>
                  <td class="border border-slate-600 p-2">{{ item.topic_competency }}</td>
                  <td class="border border-slate-600 p-2">{{ item.activity_name || '—' }}</td>
                  <td class="border border-slate-600 p-2 text-center">
                    {{ isQualitative ? 'C / P / I' : `${item.max_points} Ptos (${item.weight_percent}%)` }}
                  </td>
                  <td class="border border-slate-600 p-2 text-center font-mono">{{ formatDate(item.evaluation_date) }}</td>
                </tr>
              </tbody>
              <tfoot v-if="!isQualitative">
                <tr class="bg-slate-50 font-bold">
                  <td colspan="3" class="border border-slate-700 p-2 text-right">Evaluados: {{ summary.evaluated_points }} Pts / {{ summary.evaluated_percent }}%</td>
                  <td class="border border-slate-700 p-2 text-center">Total: 20 Pts / 100%</td>
                  <td class="border border-slate-700 p-2 text-center">Por Evaluar: {{ summary.remaining_points }} Pts</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- MODAL: UPLOAD EVALUATION INSTRUMENT -->
    <Teleport to="body">
      <div v-if="instrumentTarget" class="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs" @click.self="instrumentTarget = null">
        <div class="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-md w-full border border-slate-200 dark:border-slate-800 space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Subir Instrumento de Evaluación</h3>
            <button type="button" @click="instrumentTarget = null" class="p-1 text-slate-500 cursor-pointer"><ui-icon name="close" size="sm" /></button>
          </div>
          <p class="text-xs text-slate-500">
            Adjunta rúbrica, lista de cotejo o escala de estimación (PDF, Word, Excel o imagen · máx. 5 MB) para <strong>C{{ instrumentTarget.slot_index }}: {{ instrumentTarget.topic_competency }}</strong>.
          </p>
          <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp" @change="onInstrumentFileChange" class="w-full text-xs text-slate-600 dark:text-slate-300" />
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" @click="instrumentTarget = null" class="px-4 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 cursor-pointer">Cancelar</button>
            <button type="button" :disabled="uploadingInstrument || !instrumentFileBase64" @click="uploadInstrument" class="px-4 py-2 text-xs font-semibold bg-brand-primary text-white rounded-lg disabled:opacity-40 cursor-pointer">
              {{ uploadingInstrument ? 'Subiendo...' : 'Adjuntar Instrumento' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- DELETE CONFIRMATION -->
    <Teleport to="body">
      <div v-if="deleteTarget" class="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs" @click.self="deleteTarget = null">
        <div class="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-md w-full border border-slate-200 dark:border-slate-800 text-center space-y-4">
          <ui-icon name="alert" size="xl" class="text-slate-600 dark:text-slate-300 mx-auto" />
          <h3 class="text-base font-bold text-slate-900 dark:text-white">¿Eliminar este tema/competencia?</h3>
          <p class="text-xs text-slate-500">Se eliminará <strong>C{{ deleteTarget.slot_index }}: {{ deleteTarget.topic_competency }}</strong> del {{ momentLabel(activeMoment) }}.</p>
          <div class="flex justify-center gap-2 pt-2">
            <button type="button" @click="deleteTarget = null" class="px-4 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 cursor-pointer">Cancelar</button>
            <button type="button" @click="confirmDelete" class="px-4 py-2 text-xs font-semibold bg-rose-600 text-white rounded-lg cursor-pointer">Eliminar</button>
          </div>
        </div>
      </div>
    </Teleport>

    <ui-pdf-studio-modal
      :open="planStudioOpen"
      :config="planStudioConfig"
      @close="planStudioOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'
import { useVectorPdf } from '~/composables/useVectorPdf'
import { useInstitution } from '~/composables/useInstitution'

import { useLanguage } from '~/composables/useLanguage'
import { groupClassSubjectsByLevel } from '~/composables/useSubjectGroups'

const { t } = useLanguage()
const api = useApi()
const authStore = useAuthStore()
const toast = useToast()
const { downloadingKey, downloadVectorPdf } = useVectorPdf()
const { videoExamsEnabled } = useInstitution()
const planStudioOpen = ref(false)
const planStudioConfig = ref<any>(null)

const classSubjects = ref<any[]>([])
const selectedClassSubjectId = ref<any>('')
const activeMoment = ref<number>(2)
const groupedClassSubjects = computed(() => groupClassSubjectsByLevel(classSubjects.value))
const isMomentLocked = (m: number) => m !== 2
const momentTooltip = (m: number) => {
  if (m === 1) return '1er Momento cerrado y archivado'
  if (m === 3) return '3er Momento aún no iniciado'
  return `${classSubjects.value.length || momentCounts.value[2] || 0} cátedras planificadas en 2do Momento`
}
const activePlanView = ref<'evaluations' | 'weekly'>('weekly')
const items = ref<any[]>([])
const momentCounts = ref<Record<number, number>>({ 1: 0, 2: 0, 3: 0 })
const summary = ref({
  evaluated_points: 0,
  evaluated_percent: 0,
  total_points: 20,
  total_percent: 100,
  remaining_points: 20,
  remaining_percent: 100
})

const loading = ref(false)
const saving = ref(false)
const showItemModal = ref(false)
const editingItem = ref<any>(null)
const deleteTarget = ref<any>(null)
const showDuplicateModal = ref(false)
const duplicateTargetMoment = ref<number>(2)
const showPdfModal = ref(false)
const instrumentTarget = ref<any>(null)
const instrumentFileBase64 = ref('')
const instrumentFileName = ref('')
const instrumentFileMime = ref('')
const uploadingInstrument = ref(false)

const openInstrumentUpload = (item: any) => {
  instrumentTarget.value = item
  instrumentFileBase64.value = ''
  instrumentFileName.value = ''
  instrumentFileMime.value = ''
}

const onInstrumentFileChange = (e: Event) => {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  if (file.size > 5 * 1024 * 1024) {
    toast.error('El archivo supera el límite de 5 MB.')
    return
  }
  instrumentFileName.value = file.name
  instrumentFileMime.value = file.type || 'application/pdf'
  const r = new FileReader()
  r.onload = () => { instrumentFileBase64.value = String(r.result || '') }
  r.readAsDataURL(file)
}

const uploadInstrument = async () => {
  if (!instrumentTarget.value || !instrumentFileBase64.value) return
  uploadingInstrument.value = true
  try {
    const att: any = await api.post('academic-attachments', {
      entity_type: 'evaluation_instrument',
      entity_id: instrumentTarget.value.id,
      file_name: instrumentFileName.value,
      mime_type: instrumentFileMime.value,
      content_base64: instrumentFileBase64.value
    })
    await api.patch(`evaluation-plan-items/${instrumentTarget.value.id}`, {
      instrument_attachment_id: att.id
    })
    toast.success('Instrumento de evaluación adjuntado.')
    instrumentTarget.value = null
    await fetchPlanItems()
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error al subir el instrumento.')
  } finally {
    uploadingInstrument.value = false
  }
}

const downloadInstrument = (attachmentId: number) => {
  window.open(`/api/academic-attachments/${attachmentId}/download?token=${encodeURIComponent(authStore.token || '')}`, '_blank')
}

const itemForm = ref({
  slot_index: 1,
  topic_competency: '',
  short_label: '',
  activity_name: '',
  max_points: 6,
  weight_percent: 30,
  evaluation_date: new Date().toISOString().slice(0, 10)
})

const applyMppeTraitsPreset = () => {
  itemForm.value.short_label = 'Rasgos MPPE'
  itemForm.value.topic_competency = 'Rasgos Personales y Formativos (Responsabilidad, Puntualidad, Uniforme, Participación, Comportamiento, Respeto, Pulcritud, Honestidad e Iniciativa · Ser y Convivir MPPE)'
  itemForm.value.activity_name = 'Escala de Estimación — Rasgos Personales MPPE (8 indicadores × 0.25 pts)'
  itemForm.value.max_points = 2
  itemForm.value.weight_percent = 10
}

const selectedClassSubject = computed(() =>
  classSubjects.value.find(c => String(c.id) === String(selectedClassSubjectId.value)) || null
)
const isQualitative = computed(() => selectedClassSubject.value?.grading_mode === 'qualitative')

const momentLabel = (m: number) => (m === 1 ? '1er Momento' : m === 2 ? '2do Momento' : '3er Momento')

const formatDate = (d?: string) => {
  if (!d) return '—'
  const dt = new Date(d)
  return Number.isNaN(dt.getTime()) ? d : dt.toLocaleDateString('es-VE', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

const formatDateTime = (d?: string) => {
  if (!d) return ''
  const dt = new Date(d)
  return Number.isNaN(dt.getTime()) ? '' : dt.toLocaleDateString('es-VE', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

const selectMoment = (m: number) => {
  if (isMomentLocked(m)) return
  activeMoment.value = m
  duplicateTargetMoment.value = m === 1 ? 2 : 1
  fetchPlanItems()
}

const fetchPlanItems = async () => {
  if (!selectedClassSubjectId.value) return
  loading.value = true
  try {
    const res: any = await api.get(`evaluation-plan-items?class_subject_id=${selectedClassSubjectId.value}&moment=${activeMoment.value}`)
    items.value = res?.data || []
    if (res?.moment_counts) momentCounts.value = res.moment_counts
    if (res?.summary) summary.value = res.summary
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error al cargar el plan de evaluación.')
  } finally {
    loading.value = false
  }
}

const openItemModal = (item: any = null) => {
  editingItem.value = item
  if (item) {
    itemForm.value = {
      slot_index: Number(item.slot_index || 1),
      topic_competency: item.topic_competency || '',
      short_label: item.short_label || '',
      activity_name: item.activity_name || '',
      max_points: Number(item.max_points || 0),
      weight_percent: Number(item.weight_percent || 0),
      evaluation_date: item.evaluation_date ? String(item.evaluation_date).slice(0, 10) : ''
    }
  } else {
    const used = new Set(items.value.map(i => Number(i.slot_index)))
    let nextSlot = 1
    while (used.has(nextSlot) && nextSlot <= 10) nextSlot++
    itemForm.value = {
      slot_index: Math.min(10, nextSlot),
      topic_competency: '',
      short_label: '',
      activity_name: '',
      max_points: isQualitative.value ? 0 : Math.min(5, summary.value.remaining_points || 5),
      weight_percent: isQualitative.value ? 0 : Math.min(25, summary.value.remaining_percent || 25),
      evaluation_date: new Date().toISOString().slice(0, 10)
    }
  }
  showItemModal.value = true
}

const saveItem = async () => {
  saving.value = true
  try {
    const payload = {
      class_subject_id: Number(selectedClassSubjectId.value),
      moment: activeMoment.value,
      ...itemForm.value
    }
    if (editingItem.value) {
      await api.patch(`evaluation-plan-items/${editingItem.value.id}`, payload)
      toast.success('Tema/competencia actualizado.')
    } else {
      await api.post('evaluation-plan-items', payload)
      toast.success('Tema/competencia registrado.')
    }
    showItemModal.value = false
    await fetchPlanItems()
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'Error al guardar.')
  } finally {
    saving.value = false
  }
}

const promptDelete = (item: any) => { deleteTarget.value = item }

const confirmDelete = async () => {
  if (!deleteTarget.value) return
  try {
    await api.remove(`evaluation-plan-items/${deleteTarget.value.id}`)
    toast.warning('Tema eliminado del plan.')
    deleteTarget.value = null
    await fetchPlanItems()
  } catch (err: any) {
    toast.error('Error al eliminar tema.')
  }
}

const confirmDuplicateMoment = async () => {
  try {
    const res: any = await api.post('evaluation-plan-items', {
      action: 'duplicate_moment',
      class_subject_id: Number(selectedClassSubjectId.value),
      from_moment: activeMoment.value,
      to_moment: duplicateTargetMoment.value
    })
    toast.success(`Se duplicaron ${res?.duplicated || 0} temas al ${momentLabel(duplicateTargetMoment.value)}.`)
    showDuplicateModal.value = false
    activeMoment.value = duplicateTargetMoment.value
    await fetchPlanItems()
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudo duplicar el momento.')
  }
}

const openPlanStudio = () => {
  if (!selectedClassSubjectId.value) return
  planStudioConfig.value = {
    endpoint: '/reports-pdf/evaluation-plan',
    method: 'GET',
    modalTitle: `Plan de Evaluación · ${selectedClassSubject.value?.subject_name || ''}`,
    fallbackFilename: `Plan_Evaluacion_M${activeMoment.value}.pdf`,
    allowOrientation: false,
    showSigners: false,
    observationsLabel: 'Observaciones pedagógicas adicionales (opcional)',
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
  planStudioOpen.value = true
}

const downloadPlanVectorPdf = async () => {
  if (!selectedClassSubjectId.value) return
  const ok = await downloadVectorPdf(
    '/reports-pdf/evaluation-plan',
    { class_subject_id: Number(selectedClassSubjectId.value), moment: activeMoment.value },
    `Plan_Evaluacion_M${activeMoment.value}.pdf`,
    'plan'
  )
  if (ok) toast.success('Plan de evaluación PDF vectorial generado.')
  else toast.error('No se pudo generar el plan en PDF.')
}

const triggerPrint = () => window.print()

onMounted(async () => {
  try {
    const res: any = await api.get('class-subjects')
    classSubjects.value = res?.data || res || []
    if (classSubjects.value.length > 0) {
      selectedClassSubjectId.value = classSubjects.value[0].id
      await fetchPlanItems()
    }
  } catch (err) {
    toast.error('No se pudieron cargar las cátedras asignadas.')
  }
})
</script>

<style>
@media print {
  body * { visibility: hidden; }
  #plan-printable-sheet, #plan-printable-sheet * { visibility: visible; }
  #plan-printable-sheet {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    padding: 15px !important;
  }
}
</style>
