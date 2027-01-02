<template>
  <div class="space-y-6 animate-fade-in">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div class="min-w-0">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 flex-shrink-0">
            <ui-icon name="fileText" size="sm" />
          </div>
          <h1 class="text-xl sm:text-2xl font-semibold font-display text-slate-900 dark:text-white tracking-tight truncate">
            Instrumentos de Evaluación MPPE
          </h1>
        </div>
        <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          {{ institution.name || 'Institución Educativa' }} · Educación Inicial, Primaria (C/P/I) y Media General (1–20 pts) · Individual y Grupal
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
        <button
          v-if="canManageCatalog"
          type="button"
          @click="openTemplateModal()"
          class="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
        >
          <ui-icon name="plus" size="sm" />
          <span>Nueva Plantilla MPPE</span>
        </button>

        <button
          type="button"
          @click="openBuilderModal()"
          class="btn-primary flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium cursor-pointer"
        >
          <ui-icon name="plus" size="sm" />
          <span>Crear Instrumento</span>
        </button>
      </div>
    </div>

    <!-- KPI Row -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="surface-card p-5 flex items-center justify-between min-h-[92px]">
        <div class="min-w-0">
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Instrumentos creados</p>
          <p class="text-2xl sm:text-3xl font-semibold font-display text-slate-900 dark:text-white mt-1 tabular-nums">{{ instruments.length }}</p>
        </div>
        <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-300">
          <ui-icon name="fileText" size="md" />
        </div>
      </div>

      <div class="surface-card p-5 flex items-center justify-between min-h-[92px]">
        <div class="min-w-0">
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Evaluación individual</p>
          <p class="text-2xl sm:text-3xl font-semibold font-display text-slate-900 dark:text-white mt-1 tabular-nums">{{ instruments.filter(i => i.work_mode === 'individual').length }}</p>
        </div>
        <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-300">
          <ui-icon name="user" size="md" />
        </div>
      </div>

      <div class="surface-card p-5 flex items-center justify-between min-h-[92px]">
        <div class="min-w-0">
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Trabajo grupal</p>
          <p class="text-2xl sm:text-3xl font-semibold font-display text-slate-900 dark:text-white mt-1 tabular-nums">{{ instruments.filter(i => i.work_mode === 'grupal').length }}</p>
        </div>
        <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-300">
          <ui-icon name="students" size="md" />
        </div>
      </div>

      <div class="surface-card p-5 flex items-center justify-between min-h-[92px]">
        <div class="min-w-0">
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Plantillas MPPE</p>
          <p class="text-2xl sm:text-3xl font-semibold font-display text-slate-900 dark:text-white mt-1 tabular-nums">{{ templates.length }}</p>
        </div>
        <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-300">
          <ui-icon name="planning" size="md" />
        </div>
      </div>
    </div>

      <!-- Primary Tabs -->
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] pb-3">
      <div class="inline-flex p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)]">
        <button
          type="button"
          @click="activeMainTab = 'instruments'"
          :class="[
            activeMainTab === 'instruments'
              ? 'bg-[var(--primary)] text-white shadow-xs font-semibold'
              : 'text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-surface-hover)]',
            'px-3.5 py-1.5 rounded-lg text-xs sm:text-sm transition-colors cursor-pointer'
          ]"
        >
          Mis Instrumentos ({{ instruments.length }})
        </button>
        <button
          type="button"
          @click="activeMainTab = 'catalog'"
          :class="[
            activeMainTab === 'catalog'
              ? 'bg-[var(--primary)] text-white shadow-xs font-semibold'
              : 'text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-surface-hover)]',
            'px-3.5 py-1.5 rounded-lg text-xs sm:text-sm transition-colors cursor-pointer'
          ]"
        >
          Catálogo Institucional MPPE ({{ templates.length }})
        </button>
      </div>

      <p class="text-xs text-slate-500 dark:text-slate-400">
        {{ canManageCatalog
          ? 'Control de Estudios / Dirección: puede crear y editar plantillas base para todo el plantel.'
          : 'Seleccione cualquier plantilla MPPE, personalice sus criterios e imprima en PDF individual, grupal o matriz de sección.' }}
      </p>
    </div>

    <!-- ============================================================ -->
    <!-- TAB 1: MIS INSTRUMENTOS DE EVALUACIÓN                        -->
    <!-- ============================================================ -->
    <div v-if="activeMainTab === 'instruments'" class="space-y-4">
      <!-- Filters -->
      <div class="surface-card p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div class="relative w-full sm:w-80">
          <svg class="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            v-model="searchQuery"
            type="search"
            name="instruments_filter_query"
            autocomplete="off"
            spellcheck="false"
            data-testid="instruments-search-input"
            placeholder="Buscar por título, materia o tema..."
            class="input-field pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl"
          />
        </div>

        <div class="grid grid-cols-1 sm:flex sm:items-center gap-2">
          <select v-model="filterEducationLevel" data-testid="instruments-level-filter" class="input-field py-2 px-3 text-xs sm:text-sm rounded-xl cursor-pointer w-full sm:w-auto">
            <option value="">Todos los niveles</option>
            <option value="inicial">Educación Inicial (Preescolar)</option>
            <option value="primaria">Educación Primaria (1ro–6to)</option>
            <option value="media_general">Educación Media General (1er–5to)</option>
          </select>

          <select v-model="filterInstrumentType" class="input-field py-2 px-3 text-xs sm:text-sm rounded-xl cursor-pointer w-full sm:w-auto">
            <option value="">Todos los instrumentos</option>
            <option v-for="opt in instrumentTypes" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
          </select>

          <select v-model="filterWorkMode" class="input-field py-2 px-3 text-xs sm:text-sm rounded-xl cursor-pointer w-full sm:w-auto">
            <option value="">Individual y Grupal</option>
            <option value="individual">Solo Individual</option>
            <option value="grupal">Solo Grupal</option>
          </select>
        </div>
      </div>

      <!-- Loading -->
      <div v-if="isLoading" class="surface-card p-16 text-center">
        <div class="w-8 h-8 border-2 border-slate-300 dark:border-slate-700 border-t-slate-900 dark:border-t-white rounded-full animate-spin mx-auto mb-3" />
        <p class="text-xs text-slate-500">Cargando instrumentos evaluativos...</p>
      </div>

      <!-- Empty State -->
      <div v-else-if="filteredInstruments.length === 0" class="surface-card p-12 text-center max-w-2xl mx-auto border-dashed">
        <div class="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto mb-3 text-slate-500">
          <ui-icon name="fileText" size="md" />
        </div>
        <h3 class="text-base font-semibold text-slate-900 dark:text-white font-display">
          Aún no ha generado instrumentos de evaluación
        </h3>
        <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
          Elija una plantilla del catálogo MPPE (Infografía, Exposición, Maqueta, Cuadro Comparativo, Cuaderno, Examen Mixto, etc.), ajuste los criterios y descargue su PDF listo para imprimir.
        </p>
        <div class="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button type="button" @click="openBuilderModal()" class="btn-primary px-4 py-2 rounded-xl text-xs font-medium cursor-pointer">
            Crear primer instrumento
          </button>
          <button type="button" @click="activeMainTab = 'catalog'" class="px-4 py-2 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer">
            Explorar catálogo MPPE
          </button>
        </div>
      </div>

      <!-- Instruments List -->
      <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div
          v-for="item in filteredInstruments"
          :key="item.id"
          class="surface-card p-5 flex flex-col justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <div class="space-y-2.5">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-1.5 mb-1.5">
                  <span class="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                    {{ instrumentTypeLabel(item.instrument_type) }}
                  </span>
                  <span class="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80">
                    {{ evaluationTypeLabel(item.evaluation_type) }}
                  </span>
                  <span
                    v-if="item.grading_scale !== 'cualitativa_cpi'"
                    class="px-2 py-0.5 rounded-md text-[11px] font-semibold font-mono tabular-nums bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary)]/30"
                  >
                    {{ Number(item.weight_percent || Math.round((Number(item.max_points || 20) / 20) * 100)) }}% · {{ Number(item.max_points || 20) }} pts
                  </span>
                  <span
                    v-if="item.include_traits"
                    class="px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                  >
                    + Rasgos MPPE ({{ Number(item.traits_points || 2) }} pts)
                  </span>
                  <span
                    :class="[
                      item.work_mode === 'grupal'
                        ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                        : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800',
                      'px-2 py-0.5 rounded-md text-[11px] font-medium border'
                    ]"
                  >
                    {{ item.work_mode === 'grupal' ? `Grupal (${item.group_size || 3} est.)` : 'Individual' }}
                  </span>
                </div>
                <h3 class="text-sm sm:text-base font-semibold font-display text-slate-900 dark:text-white leading-snug">
                  {{ item.title }}
                </h3>
                <p v-if="item.topic" class="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                  {{ item.topic }}
                </p>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-1">
              <span><strong>Materia:</strong> {{ item.subject_name || 'General' }}</span>
              <span><strong>Sección:</strong> {{ item.class_name || levelLabel(item.education_level) }}</span>
              <span><strong>Lapso:</strong> {{ item.term_label }}</span>
              <span class="tabular-nums">
                <strong>Escala:</strong>
                {{ item.grading_scale === 'cualitativa_cpi' ? 'Cualitativa MPPE (C/P/I)' : `Cuantitativa (${Number(item.max_points || 20)} pts)` }}
              </span>
              <span class="tabular-nums"><strong>Indicadores:</strong> {{ parseList(item.criteria_json).length }}</span>
            </div>

            <!-- Expandable Indicators & C/P/I Descriptors Preview -->
            <div v-if="expandedInstrumentId === item.id" class="mt-3 pt-3 border-t border-[var(--border-color)] space-y-2">
              <div
                v-for="(crit, cIdx) in parseList(item.criteria_json)"
                :key="cIdx"
                class="rounded-lg bg-[var(--bg-alt)]/70 border border-[var(--border-color)] p-3 text-xs space-y-1.5"
              >
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <p v-if="crit.topic" class="font-semibold text-[var(--text-heading)]">
                      {{ cIdx + 1 }}. {{ crit.topic }}
                    </p>
                    <p class="text-[var(--text-main)] leading-snug" :class="crit.topic ? 'text-[11px] text-[var(--text-muted)] mt-0.5' : 'font-medium'">
                      {{ crit.topic ? crit.label : `${cIdx + 1}. ${crit.label}` }}
                    </p>
                  </div>
                  <span v-if="item.grading_scale !== 'cualitativa_cpi' && crit.points" class="text-[11px] font-mono font-semibold text-[var(--primary)] flex-shrink-0">
                    {{ crit.points }} pts
                  </span>
                </div>
                <div v-if="item.grading_scale === 'cualitativa_cpi' && Array.isArray(crit.levels) && crit.levels.length >= 3" class="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1.5">
                  <div class="rounded-md p-2 bg-emerald-500/8 border border-emerald-500/20">
                    <span class="block text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">Consolidado (C)</span>
                    <p class="text-[11px] text-[var(--text-main)] leading-snug mt-0.5">{{ crit.levels[0] }}</p>
                  </div>
                  <div class="rounded-md p-2 bg-amber-500/8 border border-amber-500/20">
                    <span class="block text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">En Proceso (P)</span>
                    <p class="text-[11px] text-[var(--text-main)] leading-snug mt-0.5">{{ crit.levels[1] }}</p>
                  </div>
                  <div class="rounded-md p-2 bg-rose-500/8 border border-rose-500/20">
                    <span class="block text-[10px] font-bold uppercase text-rose-700 dark:text-rose-400">Iniciado (I)</span>
                    <p class="text-[11px] text-[var(--text-main)] leading-snug mt-0.5">{{ crit.levels[2] }}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                @click="expandedInstrumentId = expandedInstrumentId === item.id ? null : item.id"
                data-testid="instrument-toggle-indicators-btn"
                class="btn-secondary px-3 py-1.5 text-xs"
              >
                <ui-icon name="eye" size="xs" />
                <span>{{ expandedInstrumentId === item.id ? 'Ocultar Indicadores' : 'Ver Indicadores' }}</span>
              </button>

              <button
                type="button"
                @click="downloadInstrumentPdf(item, 'sheet')"
                :disabled="downloadingId === `${item.id}-sheet`"
                data-testid="instrument-pdf-sheet-btn"
                class="btn-primary px-3 py-1.5 text-xs"
              >
                <ui-icon name="download" size="xs" />
                <span>{{ downloadingId === `${item.id}-sheet` ? 'Generando...' : (item.work_mode === 'grupal' ? 'PDF Ficha Grupal' : 'PDF Ficha Estudiante') }}</span>
              </button>

              <button
                type="button"
                @click="downloadInstrumentPdf(item, 'roster')"
                :disabled="downloadingId === `${item.id}-roster`"
                data-testid="instrument-pdf-roster-btn"
                class="btn-secondary px-3 py-1.5 text-xs"
                title="Descargar sábana de evaluación con la nómina real de la sección"
              >
                <ui-icon name="print" size="xs" />
                <span>{{ downloadingId === `${item.id}-roster` ? 'Generando...' : 'PDF Matriz Sección' }}</span>
              </button>
            </div>

            <div class="flex items-center gap-1">
              <button
                type="button"
                @click="openBuilderModal(item)"
                class="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                title="Editar instrumento"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
              </button>
              <button
                type="button"
                @click="disableInstrument(item)"
                class="p-1.5 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                title="Deshabilitar instrumento"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ============================================================ -->
    <!-- TAB 2: CATÁLOGO INSTITUCIONAL MPPE (CONTROL DE ESTUDIOS)     -->
    <!-- ============================================================ -->
    <div v-else class="space-y-4">
      <div class="surface-card p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div class="flex flex-wrap items-center gap-2">
          <select v-model="catalogLevelFilter" class="input-field py-2 px-3 text-xs sm:text-sm rounded-xl cursor-pointer w-auto">
            <option value="">Todos los niveles (Inicial, Primaria y Media)</option>
            <option value="inicial">Educación Inicial</option>
            <option value="primaria">Educación Primaria (1º–6º)</option>
            <option value="media_general">Educación Media General (1º–5º Año)</option>
          </select>

          <select v-model="catalogTypeFilter" class="input-field py-2 px-3 text-xs sm:text-sm rounded-xl cursor-pointer w-auto">
            <option value="">Todos los instrumentos MPPE</option>
            <option v-for="opt in instrumentTypes" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
          </select>
        </div>

        <span class="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          Mostrando {{ filteredTemplates.length }} de {{ templates.length }} plantillas institucionales
        </span>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div
          v-for="tpl in filteredTemplates"
          :key="tpl.id"
          class="surface-card p-5 flex flex-col justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <div class="space-y-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="px-2 py-0.5 rounded-md text-[10.5px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                {{ instrumentTypeLabel(tpl.instrument_type) }}
              </span>
              <span class="px-2 py-0.5 rounded-md text-[10.5px] font-medium bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 tabular-nums">
                {{ tpl.grading_scale === 'cualitativa_cpi' ? 'Cualitativa C/P/I' : `${Number(tpl.default_weight_percent || Math.round((Number(tpl.default_max_points || 20) / 20) * 100))}% · ${Number(tpl.default_max_points || 20)} pts` }}
              </span>
            </div>

            <h3 class="text-sm font-semibold font-display text-slate-900 dark:text-white leading-snug">
              {{ tpl.name }}
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {{ tpl.description }}
            </p>

            <div class="pt-1 text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
              <p><strong>Evaluación:</strong> {{ evaluationTypeLabel(tpl.evaluation_type) }}</p>
              <p><strong>Nivel:</strong> {{ levelLabel(tpl.education_level) }}</p>
              <p class="tabular-nums"><strong>Criterios base:</strong> {{ parseList(tpl.criteria_json).length }} indicadores</p>
            </div>
          </div>

          <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <button
              type="button"
              @click="useTemplateInBuilder(tpl)"
              class="btn-primary flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer"
            >
              <ui-icon name="check" size="xs" />
              <span>Usar esta plantilla</span>
            </button>

            <div v-if="canManageCatalog" class="flex items-center gap-1">
              <button
                type="button"
                @click="openTemplateModal(tpl)"
                class="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                title="Editar plantilla"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
              </button>
              <button
                type="button"
                @click="disableTemplate(tpl)"
                class="p-2 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                title="Deshabilitar plantilla"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ============================================================ -->
    <!-- MODAL 1: CONSTRUCTOR DE INSTRUMENTO EVALUATIVO (DOCENTE)     -->
    <!-- ============================================================ -->
    <Teleport to="body">
      <div
        v-if="showBuilderModal"
        class="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-slate-950/65 backdrop-blur-[2px] overflow-y-auto"
        @click.self="showBuilderModal = false"
      >
        <div class="relative w-full max-w-3xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl flex flex-col max-h-[92vh] my-auto overflow-hidden">
          <div class="h-1 w-full flex-shrink-0" :style="{ backgroundColor: 'var(--brand-primary, #1E3A8A)' }" />

          <!-- Header -->
          <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 flex-shrink-0">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 flex-shrink-0">
                <ui-icon name="fileText" size="md" />
              </div>
              <div class="min-w-0">
                <h3 class="font-display font-semibold text-base sm:text-lg text-slate-900 dark:text-white truncate">
                  {{ editingInstrumentId ? 'Editar Instrumento de Evaluación' : 'Constructor de Instrumento Evaluativo MPPE' }}
                </h3>
                <p class="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Seleccione la materia, estrategia evaluativa, modalidad (individual/grupal) y criterios a imprimir.
                </p>
              </div>
            </div>
            <button type="button" @click="showBuilderModal = false" class="w-9 h-9 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer">
              <ui-icon name="x" size="md" />
            </button>
          </div>

          <!-- Form Content -->
          <form @submit.prevent="saveInstrument" class="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div class="flex-1 overflow-y-auto p-6 space-y-5 text-xs sm:text-sm">

              <!-- Step 1: Template Quick Pick + Subject/Class -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Materia y Grado / Sección asignada
                  </label>
                  <select
                    v-model="builder.class_subject_id"
                    @change="onClassSubjectChange"
                    class="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 cursor-pointer"
                  >
                    <option value="">General / Sin vincular sección específica</option>
                    <option v-for="cs in assignedClassSubjects" :key="cs.id" :value="cs.id">
                      {{ cs.subject_name }} — {{ cs.grade_name || cs.class_name }} ({{ cs.class_section || 'U' }})
                    </option>
                  </select>
                </div>

                <div>
                  <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Cargar Plantilla Base (Control de Estudios)
                  </label>
                  <select
                    v-model="builder.template_id"
                    @change="applySelectedTemplate"
                    class="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 cursor-pointer"
                  >
                    <option value="">-- Personalizado / Elegir plantilla MPPE --</option>
                    <option v-for="tpl in templates" :key="tpl.id" :value="tpl.id">
                      {{ tpl.name }}
                    </option>
                  </select>
                </div>

                <div class="sm:col-span-2">
                  <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Título de la Evaluación <span class="text-rose-600">*</span>
                  </label>
                  <input
                    v-model="builder.title"
                    type="text"
                    required
                    placeholder="Ej: Infografía sobre Dispositivos de Entrada y Salida"
                    class="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Tipo de Evaluación / Producto <span class="text-rose-600">*</span>
                  </label>
                  <select v-model="builder.evaluation_type" class="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 cursor-pointer">
                    <option v-for="opt in evaluationTypes" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                  </select>
                </div>

                <div>
                  <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Tipo de Instrumento MPPE <span class="text-rose-600">*</span>
                  </label>
                  <select v-model="builder.instrument_type" class="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 cursor-pointer">
                    <option v-for="opt in instrumentTypes" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                  </select>
                </div>

                <div>
                  <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Nivel y Escala MPPE
                  </label>
                  <select v-model="builder.grading_scale" class="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 cursor-pointer">
                    <option value="cuantitativa_20">Cuantitativa (1 a 20 pts — Media General / Básica)</option>
                    <option value="cualitativa_cpi">Cualitativa MPPE (C · P · I — Inicial / Primaria)</option>
                  </select>
                </div>

                <div class="grid grid-cols-2 gap-2.5">
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Momento / Lapso</label>
                    <select v-model="builder.term_label" class="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 cursor-pointer">
                      <option value="1er Momento">1er Momento</option>
                      <option value="2do Momento">2do Momento</option>
                      <option value="3er Momento">3er Momento</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Fecha de aplicación</label>
                    <input v-model="builder.evaluation_date" type="date" class="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 tabular-nums" />
                  </div>
                </div>
              </div>

              <!-- Step 1B: PONDERACIÓN MPPE (% <-> PUNTOS BASE 20) -->
              <div
                v-if="builder.grading_scale !== 'cualitativa_cpi'"
                class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p class="text-xs font-semibold text-slate-900 dark:text-white">
                      Ponderación de la Evaluación (Base MPPE: 100% = 20 pts)
                    </p>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400">
                      Al definir el porcentaje (ej. 20%), el cuadrito calcula automáticamente su valor en puntos (4 pts).
                    </p>
                  </div>
                  <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                    <span>{{ builder.weight_percent }}%</span>
                    <span class="text-slate-400">=</span>
                    <span>{{ builder.max_points }} pts</span>
                  </div>
                </div>

                <!-- Quick Weight Chips -->
                <div class="flex flex-wrap items-center gap-1.5">
                  <button
                    v-for="preset in weightPresets"
                    :key="preset.pct"
                    type="button"
                    @click="setWeightPreset(preset.pct)"
                    :class="[
                      Number(builder.weight_percent) === preset.pct
                        ? 'bg-[var(--primary)] text-white border-transparent font-semibold'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700',
                      'px-2.5 py-1 rounded-lg text-[11px] border tabular-nums transition-colors cursor-pointer'
                    ]"
                  >
                    {{ preset.pct }}% → {{ preset.pts }} pts{{ preset.tag ? ` (${preset.tag})` : '' }}
                  </button>
                </div>

                <!-- Bidirectional Inputs (% <-> Pts) + Auto-Distribute -->
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label class="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Porcentaje (%)</label>
                    <div class="relative">
                      <input
                        v-model.number="builder.weight_percent"
                        @input="syncPointsFromPercent"
                        type="number"
                        min="1"
                        max="100"
                        step="0.5"
                        class="w-full pl-3 pr-8 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-semibold tabular-nums"
                      />
                      <span class="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-semibold">%</span>
                    </div>
                  </div>
                  <div>
                    <label class="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Valor en Puntos (Base 20)</label>
                    <div class="relative">
                      <input
                        v-model.number="builder.max_points"
                        @input="syncPercentFromPoints"
                        type="number"
                        min="0.25"
                        max="20"
                        step="0.25"
                        class="w-full pl-3 pr-10 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-semibold tabular-nums"
                      />
                      <span class="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 font-semibold">pts</span>
                    </div>
                  </div>
                  <div>
                    <button
                      type="button"
                      @click="autoDistributeCriteriaPoints"
                      class="w-full px-3 py-2 rounded-xl text-xs font-medium bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                    >
                      Auto-distribuir {{ builder.max_points }} pts en criterios
                    </button>
                  </div>
                </div>

                <!-- Reference Moment Schemes -->
                <div class="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap gap-x-4 gap-y-1">
                  <span><strong>Esquemas típicos de Lapso (100% / 20 pts):</strong></span>
                  <span class="tabular-nums">• 3×30% (6p) + Rasgos 10% (2p) = 20p</span>
                  <span class="tabular-nums">• 4×20% (4p) + 1×10% (2p) + Rasgos 10% (2p) = 20p</span>
                  <span class="tabular-nums">• 5×18% (3.6p) + Rasgos 10% (2p) = 20p</span>
                </div>
              </div>

              <!-- Step 2: Modalidad Individual vs Grupal -->
              <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p class="text-xs font-semibold text-slate-900 dark:text-white">Modalidad de Evaluación</p>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400">Define si la hoja impresa es para un solo estudiante o para un equipo de trabajo.</p>
                  </div>
                  <div class="inline-flex p-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
                    <button
                      type="button"
                      @click="builder.work_mode = 'individual'"
                      :class="[
                        builder.work_mode === 'individual' ? 'bg-[var(--primary)] text-white font-semibold' : 'text-[var(--text-muted)]',
                        'px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer'
                      ]"
                    >
                      Individual
                    </button>
                    <button
                      type="button"
                      @click="builder.work_mode = 'grupal'"
                      :class="[
                        builder.work_mode === 'grupal' ? 'bg-[var(--primary)] text-white font-semibold' : 'text-[var(--text-muted)]',
                        'px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer'
                      ]"
                    >
                      Trabajo Grupal
                    </button>
                  </div>
                </div>

                <div v-if="builder.work_mode === 'grupal'" class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Integrantes por grupo (en ficha impresa)</label>
                    <input v-model.number="builder.group_size" type="number" min="2" max="10" class="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs tabular-nums" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Nombre / Nº del equipo (opcional)</label>
                    <input v-model="builder.group_label" type="text" placeholder="Ej: Equipo 1 (o dejar vacío para llenar a mano)" class="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs" />
                  </div>
                </div>
              </div>

              <!-- Step 3: Select & Customize Criteria -->
              <div class="space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p class="text-xs font-semibold text-slate-900 dark:text-white">
                      Criterios e Indicadores a Evaluar
                    </p>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400">
                      Marque los elementos que desea incluir en el instrumento. Puede editar texto, puntos o agregar nuevos.
                    </p>
                  </div>
                  <div class="flex items-center gap-2">
                    <span
                      v-if="builder.grading_scale !== 'cualitativa_cpi'"
                      :class="[
                        selectedPointsTotal === Number(builder.max_points || 20)
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                          : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
                        'px-2.5 py-1 rounded-lg text-xs font-semibold border tabular-nums'
                      ]"
                    >
                      Total: {{ selectedPointsTotal }} / {{ builder.max_points || 20 }} pts
                    </span>
                    <button
                      type="button"
                      @click="addCriterion"
                      class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <ui-icon name="plus" size="xs" />
                      <span>Agregar criterio</span>
                    </button>
                  </div>
                </div>

                <div class="space-y-2">
                  <div
                    v-for="(crit, idx) in builder.criteria"
                    :key="crit.id || idx"
                    class="p-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/60 space-y-2"
                  >
                    <div class="flex items-start gap-2.5">
                      <input
                        v-model="crit.selected"
                        type="checkbox"
                        class="mt-2 w-4 h-4 rounded cursor-pointer flex-shrink-0"
                        title="Incluir este criterio en el instrumento"
                      />
                      <input
                        v-model="crit.label"
                        type="text"
                        placeholder="Describa el criterio o indicador observable..."
                        class="flex-1 px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                      />
                      <div v-if="builder.grading_scale !== 'cualitativa_cpi'" class="w-20 flex-shrink-0">
                        <input
                          v-model.number="crit.points"
                          type="number"
                          min="0"
                          max="20"
                          step="0.25"
                          placeholder="Pts"
                          class="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-center font-mono tabular-nums"
                        />
                      </div>
                      <button
                        type="button"
                        @click="removeCriterion(idx)"
                        class="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                        title="Quitar fila"
                      >
                        <ui-icon name="x" size="xs" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Topic & Instructions -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Tema / Contenido específico</label>
                  <input v-model="builder.topic" type="text" placeholder="Ej: Tema 2 — Sistemas Operativos y Hardware" class="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs" />
                </div>
                <div>
                  <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Instrucciones para el estudiante (opcional)</label>
                  <input v-model="builder.instructions" type="text" placeholder="Ej: Entregar en formato digital o lámina tamaño carta..." class="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs" />
                </div>
              </div>

              <!-- Step 4: RASGOS PERSONALES Y FORMATIVOS MPPE (SER Y CONVIVIR — 10% = 2 PTS) -->
              <div
                v-if="builder.evaluation_type !== 'rasgos_personales' && builder.grading_scale !== 'cualitativa_cpi'"
                class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <label class="flex items-center gap-2.5 cursor-pointer">
                    <input
                      v-model="builder.include_traits"
                      type="checkbox"
                      class="w-4 h-4 rounded cursor-pointer"
                    />
                    <div>
                      <p class="text-xs font-semibold text-slate-900 dark:text-white">
                        Anexar Rasgos Personales y Formativos MPPE al final del instrumento (Ser y Convivir · 10% = 2 pts)
                      </p>
                      <p class="text-[11px] text-slate-500 dark:text-slate-400">
                        Incluye Responsabilidad, Uniforme, Participación, Comportamiento, Respeto, Pulcritud, Honestidad e Iniciativa en la hoja impresa.
                      </p>
                    </div>
                  </label>

                  <div v-if="builder.include_traits" class="flex items-center gap-2">
                    <span
                      :class="[
                        Math.abs(selectedTraitsTotal - Number(builder.traits_points || 2)) < 0.01
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                          : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
                        'px-2.5 py-1 rounded-lg text-[11px] font-semibold border tabular-nums'
                      ]"
                    >
                      Rasgos: {{ selectedTraitsTotal }} / {{ builder.traits_points }} pts
                    </span>
                    <button
                      type="button"
                      @click="rebalanceTraitsPoints"
                      class="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      Rebalancear a {{ builder.traits_points }} pts
                    </button>
                  </div>
                </div>

                <div v-if="builder.include_traits" class="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div
                    v-for="(tr, tIdx) in builder.traits"
                    :key="tr.id || tIdx"
                    class="flex items-center gap-2 bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200/80 dark:border-slate-800"
                  >
                    <input v-model="tr.selected" type="checkbox" class="w-4 h-4 rounded cursor-pointer flex-shrink-0" />
                    <input v-model="tr.label" type="text" class="flex-1 px-2 py-1 bg-transparent text-xs text-slate-800 dark:text-slate-100 focus:outline-none" />
                    <input
                      v-model.number="tr.points"
                      type="number"
                      min="0"
                      max="2"
                      step="0.05"
                      class="w-16 px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-center font-mono tabular-nums"
                    />
                  </div>
                </div>
              </div>
            </div>

            <!-- Footer -->
            <div class="px-6 py-4 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 flex-shrink-0">
              <button type="button" @click="showBuilderModal = false" class="px-4 py-2 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-xl cursor-pointer">
                Cancelar
              </button>
              <button type="submit" :disabled="isSubmitting" class="btn-primary inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-medium rounded-xl cursor-pointer disabled:opacity-50">
                <span v-if="isSubmitting" class="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <ui-icon v-else name="check" size="sm" />
                <span>{{ isSubmitting ? 'Guardando...' : (editingInstrumentId ? 'Actualizar Instrumento' : 'Guardar Instrumento') }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- ============================================================ -->
    <!-- MODAL 2: CREAR / EDITAR PLANTILLA MPPE (CONTROL DE ESTUDIOS) -->
    <!-- ============================================================ -->
    <Teleport to="body">
      <div
        v-if="showTemplateModal && canManageCatalog"
        class="fixed inset-0 z-[105] flex items-center justify-center p-3 sm:p-5 bg-slate-950/65 backdrop-blur-[2px] overflow-y-auto"
        @click.self="showTemplateModal = false"
      >
        <div class="relative w-full max-w-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl flex flex-col max-h-[90vh] my-auto overflow-hidden">
          <div class="h-1 w-full flex-shrink-0" :style="{ backgroundColor: 'var(--brand-primary, #1E3A8A)' }" />

          <div class="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 class="font-display font-semibold text-base text-slate-900 dark:text-white">
                {{ editingTemplateId ? 'Editar Plantilla Institucional MPPE' : 'Nueva Plantilla Institucional MPPE' }}
              </h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">Disponible para todos los docentes del colegio al diseñar sus evaluaciones.</p>
            </div>
            <button type="button" @click="showTemplateModal = false" class="p-2 text-slate-400 hover:text-slate-700 rounded-xl cursor-pointer">
              <ui-icon name="x" size="md" />
            </button>
          </div>

          <form @submit.prevent="saveTemplate" class="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div class="flex-1 overflow-y-auto p-6 space-y-4 text-xs sm:text-sm">
              <div>
                <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Nombre de la Plantilla *</label>
                <input v-model="tplForm.name" type="text" required placeholder="Ej: Escala de Estimación — Línea de Tiempo" class="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm" />
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tipo de Instrumento MPPE *</label>
                  <select v-model="tplForm.instrument_type" class="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm cursor-pointer">
                    <option v-for="opt in instrumentTypes" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tipo de Evaluación *</label>
                  <select v-model="tplForm.evaluation_type" class="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm cursor-pointer">
                    <option v-for="opt in evaluationTypes" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Nivel Educativo</label>
                  <select v-model="tplForm.education_level" class="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm cursor-pointer">
                    <option value="todos">Todos los niveles (Inicial, Primaria y Media)</option>
                    <option value="inicial">Educación Inicial</option>
                    <option value="primaria">Educación Primaria (1º–6º)</option>
                    <option value="media_general">Educación Media General (1º–5º Año)</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Escala MPPE por Defecto</label>
                  <select v-model="tplForm.grading_scale" class="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm cursor-pointer">
                    <option value="cuantitativa_20">Cuantitativa (1–20 pts)</option>
                    <option value="cualitativa_cpi">Cualitativa MPPE (C / P / I)</option>
                  </select>
                </div>
              </div>

              <div>
                <label class="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Descripción pedagógica</label>
                <textarea v-model="tplForm.description" rows="2" placeholder="Propósito y recomendaciones de aplicación..." class="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs" />
              </div>

              <div class="space-y-2">
                <div class="flex items-center justify-between">
                  <label class="text-xs font-medium text-slate-700 dark:text-slate-300">Criterios Base de la Plantilla</label>
                  <button type="button" @click="tplForm.criteria.push({ id: 'c' + Date.now(), label: '', points: 4, selected: true })" class="px-2.5 py-1 rounded-lg text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 cursor-pointer">
                    + Añadir criterio
                  </button>
                </div>
                <div v-for="(c, i) in tplForm.criteria" :key="i" class="flex items-center gap-2">
                  <input v-model="c.label" type="text" placeholder="Indicador observable..." class="flex-1 px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs" />
                  <input v-model.number="c.points" type="number" min="0" max="20" class="w-16 px-2 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-center font-mono" />
                  <button type="button" @click="tplForm.criteria.splice(i, 1)" class="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"><ui-icon name="x" size="xs" /></button>
                </div>
              </div>
            </div>

            <div class="px-6 py-4 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2.5">
              <button type="button" @click="showTemplateModal = false" class="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 rounded-xl cursor-pointer">Cancelar</button>
              <button type="submit" :disabled="isSubmitting" class="btn-primary px-5 py-2 text-xs font-medium rounded-xl cursor-pointer disabled:opacity-50">
                {{ isSubmitting ? 'Guardando...' : 'Guardar Plantilla' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useInstitution } from '~/composables/useInstitution'
import { useToast } from '~/composables/useToast'

const authStore = useAuthStore()
const { institution } = useInstitution()
const toast = useToast()
const config = useRuntimeConfig()
const apiBase = config.public.apiBase || 'http://localhost:3031'
const sessionCookie = useCookie('session_token')

const userRole = computed(() => authStore.userRole || authStore.user?.role || '')
const canManageCatalog = computed(() => ['admin', 'control_estudio'].includes(userRole.value))

const activeMainTab = ref('instruments')
const isLoading = ref(false)
const isSubmitting = ref(false)
const downloadingId = ref('')

const instruments = ref([])
const templates = ref([])
const assignedClassSubjects = ref([])

const searchQuery = ref('')
const filterEducationLevel = ref('')
const filterInstrumentType = ref('')
const expandedInstrumentId = ref(null)
const filterWorkMode = ref('')
const catalogLevelFilter = ref('')
const catalogTypeFilter = ref('')

const showBuilderModal = ref(false)
const editingInstrumentId = ref(null)
const showTemplateModal = ref(false)
const editingTemplateId = ref(null)

const instrumentTypes = [
  { value: 'lista_cotejo', label: 'Lista de Cotejo (Sí / No)' },
  { value: 'escala_estimacion', label: 'Escala de Estimación (C/P/I o 1–20)' },
  { value: 'rubrica_analitica', label: 'Rúbrica Analítica (Niveles y Descriptores)' },
  { value: 'rubrica_holistica', label: 'Rúbrica Holística (Evaluación Global)' },
  { value: 'guia_observacion', label: 'Guía de Observación / Registro Descriptivo' },
  { value: 'prueba_escrita', label: 'Tabla de Especificaciones (Examen Abierto / Mixto)' }
]

const evaluationTypes = [
  { value: 'infografia', label: 'Infografía' },
  { value: 'exposicion', label: 'Exposición / Presentación Oral' },
  { value: 'maqueta', label: 'Maqueta / Modelo Tridimensional' },
  { value: 'cuadro_comparativo', label: 'Cuadro Comparativo' },
  { value: 'cuaderno', label: 'Revisión de Cuaderno / Portafolio' },
  { value: 'mapa_mental', label: 'Mapa Mental / Mapa Conceptual' },
  { value: 'taller_practico', label: 'Taller Práctico / Laboratorio' },
  { value: 'trabajo_escrito', label: 'Trabajo Escrito / Ensayo / Informe' },
  { value: 'debate_dramatizacion', label: 'Debate / Mesa Redonda / Dramatización' },
  { value: 'proyecto_aprendizaje', label: 'Proyecto de Aprendizaje (PA) / Socioproductivo' },
  { value: 'lectura_produccion', label: 'Lectura / Dictado / Producción Escrita (Primaria)' },
  { value: 'observacion_aula', label: 'Observación Continua de Aula (Inicial / Primaria)' },
  { value: 'examen_abierto', label: 'Prueba Escrita — Examen Abierto (Desarrollo)' },
  { value: 'examen_mixto', label: 'Prueba Escrita — Examen Mixto (Objetivo + Desarrollo)' },
  { value: 'demostracion_practica', label: 'Demostración Física / Deportiva / Artística' },
  { value: 'rasgos_personales', label: 'Rasgos Personales y Formativos (Ser y Convivir · 10% / 2 pts)' }
]

const weightPresets = [
  { pct: 10, pts: 2, tag: 'Rasgos' },
  { pct: 15, pts: 3, tag: '' },
  { pct: 20, pts: 4, tag: '' },
  { pct: 25, pts: 5, tag: '' },
  { pct: 30, pts: 6, tag: 'Clásico' },
  { pct: 100, pts: 20, tag: 'Total' }
]

const createDefaultMppeTraits = () => ([
  { id: 'r1', label: 'Responsabilidad y Puntualidad: asiste puntualmente, entrega asignaciones a tiempo y trae materiales', points: 0.25, selected: true },
  { id: 'r2', label: 'Presentación Personal y Uso del Uniforme Reglamentario: porta correctamente y con pulcritud el uniforme escolar', points: 0.25, selected: true },
  { id: 'r3', label: 'Participación Activa y Pertinente en Clase: interviene constructivamente, escucha y muestra interés por aprender', points: 0.25, selected: true },
  { id: 'r4', label: 'Comportamiento, Disciplina y Acuerdos de Convivencia: mantiene conducta respetuosa y acata orientaciones', points: 0.25, selected: true },
  { id: 'r5', label: 'Respeto, Solidaridad y Trabajo en Equipo: trato cordial a docentes/compañeros y cooperación grupal', points: 0.25, selected: true },
  { id: 'r6', label: 'Pulcritud, Orden y Cuidado de los Bienes del Plantel: orden en cuadernos/puesto y resguardo de instalaciones', points: 0.25, selected: true },
  { id: 'r7', label: 'Honestidad Académica e Integridad: transparencia en evaluaciones, evita el plagio y asume compromisos', points: 0.25, selected: true },
  { id: 'r8', label: 'Iniciativa, Esfuerzo y Superación Personal: constancia, actitud positiva ante correcciones y deseo de mejorar', points: 0.25, selected: true }
])

const instrumentTypeLabel = (val) => instrumentTypes.find(t => t.value === val)?.label.split(' (')[0] || val
const evaluationTypeLabel = (val) => evaluationTypes.find(t => t.value === val)?.label || val
const levelLabel = (val) => ({
  inicial: 'Educación Inicial',
  primaria: 'Primaria (1º–6º Grado)',
  media_general: 'Media General (1º–5º Año)',
  todos: 'Básica y Media General'
}[val] || 'General')

const parseList = (val) => {
  if (Array.isArray(val)) return val
  if (typeof val === 'string') {
    try { const p = JSON.parse(val); return Array.isArray(p) ? p : [] } catch (_) { return [] }
  }
  return []
}

const getAuthHeaders = () => {
  const token = sessionCookie.value || (import.meta.client ? sessionStorage.getItem('token') : null)
  const h = { 'X-Client-Time': new Date().toISOString() }
  if (token) h.Authorization = `Bearer ${token}`
  return h
}

const builder = ref({
  template_id: '',
  class_subject_id: '',
  title: '',
  topic: '',
  term_label: '1er Momento',
  evaluation_date: new Date().toISOString().slice(0, 10),
  instrument_type: 'rubrica_analitica',
  evaluation_type: 'infografia',
  education_level: 'media_general',
  grading_scale: 'cuantitativa_20',
  weight_percent: 30,
  max_points: 6,
  work_mode: 'individual',
  group_size: 4,
  group_label: '',
  instructions: '',
  include_traits: false,
  traits_points: 2,
  traits: createDefaultMppeTraits(),
  scale_labels: ['Sobresaliente (4)', 'Satisfactorio (3)', 'En Proceso (2)', 'Inicial (1)'],
  criteria: []
})

const tplForm = ref({
  name: '',
  instrument_type: 'escala_estimacion',
  evaluation_type: 'infografia',
  education_level: 'todos',
  grading_scale: 'cuantitativa_20',
  default_max_points: 20,
  description: '',
  criteria: [{ id: 'c1', label: '', points: 5, selected: true }]
})

const selectedPointsTotal = computed(() =>
  Number(
    builder.value.criteria
      .filter(c => c.selected !== false)
      .reduce((acc, c) => acc + (Number(c.points) || 0), 0)
      .toFixed(2)
  )
)

const selectedTraitsTotal = computed(() =>
  Number(
    (builder.value.traits || [])
      .filter(t => t.selected !== false)
      .reduce((acc, t) => acc + (Number(t.points) || 0), 0)
      .toFixed(2)
  )
)

const syncPointsFromPercent = () => {
  const pct = Math.max(0, Math.min(100, Number(builder.value.weight_percent || 0)))
  builder.value.max_points = Number(((pct * 20) / 100).toFixed(2))
}

const syncPercentFromPoints = () => {
  const pts = Math.max(0, Math.min(20, Number(builder.value.max_points || 0)))
  builder.value.weight_percent = Number(((pts / 20) * 100).toFixed(1))
}

const setWeightPreset = (pct) => {
  builder.value.weight_percent = pct
  syncPointsFromPercent()
  autoDistributeCriteriaPoints()
}

const autoDistributeCriteriaPoints = () => {
  const active = builder.value.criteria.filter(c => c.selected !== false)
  if (active.length === 0) return
  const target = Number(builder.value.max_points || 20)
  const currentSum = active.reduce((a, c) => a + (Number(c.points) || 0), 0)
  let allocated = 0
  active.forEach((c, idx) => {
    if (idx === active.length - 1) {
      c.points = Number(Math.max(0, target - allocated).toFixed(2))
    } else {
      const share = currentSum > 0
        ? Math.round(((Number(c.points) || 0) / currentSum) * target * 4) / 4
        : Math.round((target / active.length) * 4) / 4
      c.points = Number(Math.max(0.25, share).toFixed(2))
      allocated += c.points
    }
  })
}

const rebalanceTraitsPoints = () => {
  const active = (builder.value.traits || []).filter(t => t.selected !== false)
  if (active.length === 0) return
  const target = Number(builder.value.traits_points || 2)
  const each = Number((target / active.length).toFixed(2))
  let allocated = 0
  active.forEach((t, idx) => {
    if (idx === active.length - 1) {
      t.points = Number(Math.max(0, target - allocated).toFixed(2))
    } else {
      t.points = each
      allocated += each
    }
  })
}

const normalizeSearch = (val) => String(val || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

const filteredInstruments = computed(() => {
  const q = normalizeSearch(searchQuery.value)
  const lvl = String(filterEducationLevel.value || '').trim().toLowerCase()
  const typ = String(filterInstrumentType.value || '').trim().toLowerCase()
  const mode = String(filterWorkMode.value || '').trim().toLowerCase()
  return instruments.value.filter(i => {
    const matchQ = !q ||
      normalizeSearch(i.title).includes(q) ||
      normalizeSearch(i.topic).includes(q) ||
      normalizeSearch(i.subject_name).includes(q) ||
      normalizeSearch(i.class_name).includes(q) ||
      normalizeSearch(instrumentTypeLabel(i.instrument_type)).includes(q) ||
      normalizeSearch(evaluationTypeLabel(i.evaluation_type)).includes(q) ||
      normalizeSearch(levelLabel(i.education_level)).includes(q)
    const matchL = !lvl || String(i.education_level || '').trim().toLowerCase() === lvl
    const matchT = !typ || String(i.instrument_type || '').trim().toLowerCase() === typ
    const matchM = !mode || String(i.work_mode || '').trim().toLowerCase() === mode
    return matchQ && matchL && matchT && matchM
  })
})

const filteredTemplates = computed(() => {
  const lvl = String(catalogLevelFilter.value || '').trim().toLowerCase()
  const typ = String(catalogTypeFilter.value || '').trim().toLowerCase()
  return templates.value.filter(t => {
    const tLvl = String(t.education_level || '').trim().toLowerCase()
    const matchL = !lvl || tLvl === lvl || tLvl === 'todos'
    const matchT = !typ || String(t.instrument_type || '').trim().toLowerCase() === typ
    return matchL && matchT
  })
})

const loadAll = async () => {
  isLoading.value = true
  try {
    const headers = getAuthHeaders()
    const [tplRes, instRes, csRes] = await Promise.all([
      $fetch(`${apiBase}/evaluation-instrument-templates`, { headers }).catch(() => ({ data: [] })),
      $fetch(`${apiBase}/evaluation-instruments`, { headers }).catch(() => ({ data: [] })),
      $fetch(`${apiBase}/class-subjects?$limit=200`, { headers }).catch(() => ({ data: [] }))
    ])
    templates.value = tplRes?.data || []
    instruments.value = instRes?.data || []
    assignedClassSubjects.value = csRes?.data || []
  } finally {
    isLoading.value = false
  }
}

const onClassSubjectChange = () => {
  const cs = assignedClassSubjects.value.find(c => String(c.id) === String(builder.value.class_subject_id))
  if (!cs) return
  builder.value.education_level = cs.education_level || 'media_general'
  if (['inicial', 'primaria'].includes(cs.education_level)) {
    builder.value.grading_scale = 'cualitativa_cpi'
  } else {
    builder.value.grading_scale = 'cuantitativa_20'
  }
}

const applySelectedTemplate = () => {
  const tpl = templates.value.find(t => String(t.id) === String(builder.value.template_id))
  if (!tpl) return
  builder.value.instrument_type = tpl.instrument_type
  builder.value.evaluation_type = tpl.evaluation_type
  builder.value.grading_scale = tpl.grading_scale || builder.value.grading_scale
  builder.value.max_points = Number(tpl.default_max_points || 20)
  builder.value.weight_percent = Number(tpl.default_weight_percent || Number(((builder.value.max_points / 20) * 100).toFixed(1)))
  builder.value.scale_labels = parseList(tpl.scale_labels_json)
  builder.value.criteria = parseList(tpl.criteria_json).map((c, idx) => ({
    ...c,
    id: c.id || `c${idx + 1}`,
    selected: true
  }))
  if (!builder.value.title) {
    builder.value.title = tpl.name
  }
}

const openBuilderModal = (existing = null) => {
  if (existing) {
    editingInstrumentId.value = existing.id
    const groups = parseList(existing.groups_json)
    builder.value = {
      template_id: existing.template_id || '',
      class_subject_id: existing.class_subject_id || '',
      title: existing.title || '',
      topic: existing.topic || '',
      term_label: existing.term_label || '1er Momento',
      evaluation_date: existing.evaluation_date ? String(existing.evaluation_date).slice(0, 10) : '',
      instrument_type: existing.instrument_type,
      evaluation_type: existing.evaluation_type,
      education_level: existing.education_level || 'media_general',
      grading_scale: existing.grading_scale || 'cuantitativa_20',
      weight_percent: Number(existing.weight_percent || Number(((Number(existing.max_points || 20) / 20) * 100).toFixed(1))),
      max_points: Number(existing.max_points || 20),
      work_mode: existing.work_mode || 'individual',
      group_size: Number(existing.group_size || 4),
      group_label: groups[0]?.name || '',
      instructions: existing.instructions || '',
      include_traits: Boolean(existing.include_traits),
      traits_points: Number(existing.traits_points || 2),
      traits: parseList(existing.traits_json).length > 0 ? parseList(existing.traits_json) : createDefaultMppeTraits(),
      scale_labels: parseList(existing.scale_labels_json),
      criteria: parseList(existing.criteria_json).map((c, idx) => ({ ...c, id: c.id || `c${idx + 1}`, selected: true }))
    }
  } else {
    editingInstrumentId.value = null
    const defaultTpl = templates.value[0]
    builder.value = {
      template_id: defaultTpl?.id || '',
      class_subject_id: assignedClassSubjects.value[0]?.id || '',
      title: '',
      topic: '',
      term_label: '1er Momento',
      evaluation_date: new Date().toISOString().slice(0, 10),
      instrument_type: defaultTpl?.instrument_type || 'rubrica_analitica',
      evaluation_type: defaultTpl?.evaluation_type || 'infografia',
      education_level: 'media_general',
      grading_scale: 'cuantitativa_20',
      weight_percent: 30,
      max_points: 6,
      work_mode: 'individual',
      group_size: 4,
      group_label: '',
      instructions: '',
      include_traits: false,
      traits_points: 2,
      traits: createDefaultMppeTraits(),
      scale_labels: parseList(defaultTpl?.scale_labels_json),
      criteria: defaultTpl
        ? parseList(defaultTpl.criteria_json).map((c, idx) => ({ ...c, id: c.id || `c${idx + 1}`, selected: true }))
        : [{ id: 'c1', label: 'Dominio del contenido', points: 3, selected: true }, { id: 'c2', label: 'Presentación y ortografía', points: 3, selected: true }]
    }
    autoDistributeCriteriaPoints()
    if (builder.value.class_subject_id) onClassSubjectChange()
  }
  showBuilderModal.value = true
}

const useTemplateInBuilder = (tpl) => {
  openBuilderModal(null)
  builder.value.template_id = tpl.id
  builder.value.title = tpl.name
  applySelectedTemplate()
}

const addCriterion = () => {
  builder.value.criteria.push({
    id: `c_${Date.now()}`,
    label: '',
    points: builder.value.grading_scale === 'cualitativa_cpi' ? 0 : 4,
    selected: true
  })
}

const removeCriterion = (idx) => {
  builder.value.criteria.splice(idx, 1)
}

const saveInstrument = async () => {
  const activeCriteria = builder.value.criteria.filter(c => c.selected !== false && String(c.label || '').trim())
  if (!builder.value.title.trim()) {
    toast.error('Ingrese un título para la evaluación.', 'Validación')
    return
  }
  if (activeCriteria.length === 0) {
    toast.error('Seleccione o agregue al menos un criterio a evaluar.', 'Validación')
    return
  }

  isSubmitting.value = true
  try {
    const payload = {
      template_id: builder.value.template_id || null,
      class_subject_id: builder.value.class_subject_id || null,
      title: builder.value.title.trim(),
      topic: builder.value.topic?.trim() || null,
      term_label: builder.value.term_label,
      evaluation_date: builder.value.evaluation_date || null,
      instrument_type: builder.value.instrument_type,
      evaluation_type: builder.value.evaluation_type,
      education_level: builder.value.education_level,
      grading_scale: builder.value.grading_scale,
      weight_percent: Number(builder.value.weight_percent || 100),
      max_points: Number(builder.value.max_points || 20),
      include_traits: Boolean(builder.value.include_traits),
      traits_points: Number(builder.value.traits_points || 2),
      traits_json: builder.value.include_traits
        ? (builder.value.traits || []).filter(t => t.selected !== false && String(t.label || '').trim())
        : [],
      work_mode: builder.value.work_mode,
      group_size: builder.value.work_mode === 'grupal' ? Number(builder.value.group_size || 4) : 1,
      groups_json: builder.value.work_mode === 'grupal' && builder.value.group_label
        ? [{ name: builder.value.group_label, members: [] }]
        : [],
      scale_labels_json: builder.value.scale_labels,
      criteria_json: activeCriteria,
      instructions: builder.value.instructions?.trim() || null
    }

    if (editingInstrumentId.value) {
      await $fetch(`${apiBase}/evaluation-instruments/${editingInstrumentId.value}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: payload
      })
      toast.success('Instrumento de evaluación actualizado correctamente.', 'Actualizado')
    } else {
      await $fetch(`${apiBase}/evaluation-instruments`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: payload
      })
      toast.success('Instrumento guardado y listo para imprimir en PDF.', 'Instrumento Creado')
    }
    showBuilderModal.value = false
    activeMainTab.value = 'instruments'
    await loadAll()
  } catch (err) {
    toast.error(err.data?.message || err.message || 'No se pudo guardar el instrumento.', 'Error')
  } finally {
    isSubmitting.value = false
  }
}

const disableInstrument = async (item) => {
  try {
    await $fetch(`${apiBase}/evaluation-instruments/${item.id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })
    toast.warning('Instrumento deshabilitado y conservado en auditoría.', 'Deshabilitado')
    await loadAll()
  } catch (err) {
    toast.error(err.data?.message || 'No se pudo deshabilitar.', 'Error')
  }
}

const downloadInstrumentPdf = async (item, mode = 'sheet') => {
  downloadingId.value = `${item.id}-${mode}`
  try {
    const res = await fetch(`${apiBase}/evaluation-instruments/${item.id}/pdf`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({ mode })
    })
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}))
      throw new Error(errData.error || 'Error al generar el PDF.')
    }
    const blob = await res.blob()
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    const slug = String(item.title || 'Instrumento').replace(/\s+/g, '_').replace(/[^A-Za-z0-9_-]/g, '')
    link.download = `Instrumento_${slug}_${mode === 'roster' ? 'Matriz_Seccion' : (item.work_mode === 'grupal' ? 'Grupal' : 'Individual')}.pdf`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
    toast.success('PDF oficial del instrumento descargado con éxito.', 'Descarga Completa')
  } catch (err) {
    toast.error(err.message || 'No se pudo descargar el PDF.', 'Error PDF')
  } finally {
    downloadingId.value = ''
  }
}

// Control de Estudios Template Management
const openTemplateModal = (tpl = null) => {
  if (!canManageCatalog.value) return
  if (tpl) {
    editingTemplateId.value = tpl.id
    tplForm.value = {
      name: tpl.name,
      instrument_type: tpl.instrument_type,
      evaluation_type: tpl.evaluation_type,
      education_level: tpl.education_level || 'todos',
      grading_scale: tpl.grading_scale || 'cuantitativa_20',
      default_max_points: Number(tpl.default_max_points || 20),
      description: tpl.description || '',
      criteria: parseList(tpl.criteria_json).map((c, i) => ({ ...c, id: c.id || `c${i + 1}`, selected: true }))
    }
  } else {
    editingTemplateId.value = null
    tplForm.value = {
      name: '',
      instrument_type: 'escala_estimacion',
      evaluation_type: 'infografia',
      education_level: 'todos',
      grading_scale: 'cuantitativa_20',
      default_max_points: 20,
      description: '',
      criteria: [
        { id: 'c1', label: 'Dominio conceptual del contenido', points: 6, selected: true },
        { id: 'c2', label: 'Organización, síntesis y creatividad', points: 6, selected: true },
        { id: 'c3', label: 'Ortografía, redacción y presentación', points: 4, selected: true },
        { id: 'c4', label: 'Responsabilidad y puntualidad en la entrega', points: 4, selected: true }
      ]
    }
  }
  showTemplateModal.value = true
}

const saveTemplate = async () => {
  if (!canManageCatalog.value) return
  const cleanCriteria = tplForm.value.criteria.filter(c => String(c.label || '').trim())
  if (!tplForm.value.name.trim() || cleanCriteria.length === 0) {
    toast.error('Ingrese nombre y al menos un criterio base.', 'Validación')
    return
  }
  isSubmitting.value = true
  try {
    const payload = {
      name: tplForm.value.name.trim(),
      instrument_type: tplForm.value.instrument_type,
      evaluation_type: tplForm.value.evaluation_type,
      education_level: tplForm.value.education_level,
      grading_scale: tplForm.value.grading_scale,
      default_max_points: Number(tplForm.value.default_max_points || 20),
      description: tplForm.value.description?.trim() || null,
      criteria_json: cleanCriteria
    }
    if (editingTemplateId.value) {
      await $fetch(`${apiBase}/evaluation-instrument-templates/${editingTemplateId.value}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: payload
      })
      toast.success('Plantilla MPPE actualizada.', 'Catálogo Actualizado')
    } else {
      await $fetch(`${apiBase}/evaluation-instrument-templates`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: payload
      })
      toast.success('Nueva plantilla MPPE agregada al catálogo institucional.', 'Plantilla Creada')
    }
    showTemplateModal.value = false
    await loadAll()
  } catch (err) {
    toast.error(err.data?.message || err.message || 'No se pudo guardar la plantilla.', 'Error')
  } finally {
    isSubmitting.value = false
  }
}

const disableTemplate = async (tpl) => {
  if (!canManageCatalog.value) return
  try {
    await $fetch(`${apiBase}/evaluation-instrument-templates/${tpl.id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })
    toast.warning('Plantilla deshabilitada del catálogo activo.', 'Deshabilitada')
    await loadAll()
  } catch (err) {
    toast.error(err.data?.message || 'No se pudo deshabilitar la plantilla.', 'Error')
  }
}

onMounted(loadAll)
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
