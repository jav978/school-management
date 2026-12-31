<template>
  <div class="space-y-5">
    <!-- Top Action Strip -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4">
      <div class="space-y-0.5">
        <h2 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ui-icon name="fileText" size="sm" class="text-slate-600 dark:text-slate-300" />
          <span>Planificación Curricular Semanal y Carpeta Pedagógica</span>
        </h2>
        <p class="text-xs text-slate-500 dark:text-slate-400">
          Carga una sola vez tu cuadro semanal (Semanas 1–14) y genera automáticamente las evaluaciones en /grades, el cronograma y toda la Carpeta Pedagógica en PDF vectorial.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2 flex-shrink-0">
        <button
          type="button"
          data-testid="open-dossier-pdf-modal-btn"
          @click="dossierModalOpen = true"
          class="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon name="print" size="xs" />
          <span>Carpeta Pedagógica PDF</span>
        </button>

        <button
          type="button"
          data-testid="save-weekly-plan-btn"
          :disabled="saving"
          @click="saveDossier"
          class="px-4 py-2 text-xs font-semibold rounded-lg bg-brand-primary hover:bg-brand-primary/90 text-white disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon :name="saving ? 'loader' : 'check'" size="xs" :class="saving ? 'animate-spin' : ''" />
          <span>{{ saving ? 'Guardando...' : 'Guardar y Sincronizar' }}</span>
        </button>
      </div>
    </div>

    <div v-if="loading" class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-10 text-center text-xs text-slate-500">
      <ui-icon name="loader" size="md" class="animate-spin mx-auto mb-2 text-slate-400" />
      Cargando planificación curricular del lapso...
    </div>

    <template v-else-if="plan">
      <!-- Card 1: Cabecera Curricular Oficial MPPE -->
      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 class="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            1. {{ isPrimaryPA ? 'Encabezado de Proyecto de Aprendizaje (Inicial / Primaria · C/P/I)' : 'Encabezado Curricular Oficial (MPPE · Media General)' }}
          </h3>
          <div class="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            <span>Nómina real: <strong class="text-slate-900 dark:text-white">{{ studentStats.total }}</strong> ({{ studentStats.male }} M · {{ studentStats.female }} F)</span>
            <span v-if="!isPrimaryPA">·</span>
            <span v-if="!isPrimaryPA">Instrumentos vinculados: <strong class="text-slate-900 dark:text-white">{{ instruments.length }}</strong></span>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Área de Formación</label>
            <input v-model="plan.area_formacion" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Horario de la Cátedra</label>
            <input v-model="plan.schedule_label" type="text" placeholder="Ej. Lunes 10:15 AM a 1:25 PM" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white" />
          </div>
          <div v-if="!isPrimaryPA">
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Esquema de Rasgos Personales (10% · 2 pts)</label>
            <select v-model="plan.traits_scheme" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white">
              <option value="4x0.5">4 Rasgos × 0.50 pts (2.0 pts)</option>
              <option value="8x0.25">8 Rasgos MPPE × 0.25 pts (2.0 pts)</option>
            </select>
          </div>
          <div v-else>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Proyecto Nro.</label>
            <input v-model="plan.proyecto_numero" type="text" placeholder="1" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white" />
          </div>

          <template v-if="isPrimaryPA">
            <div class="md:col-span-2 lg:col-span-3">
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Título del Proyecto de Aprendizaje (PA)</label>
              <input v-model="plan.tema_proyecto" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white" />
            </div>
            <div class="md:col-span-2 lg:col-span-3">
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Propósito del Proyecto</label>
              <input v-model="plan.proposito" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white" />
            </div>
            <div class="md:col-span-2">
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Objetivo del PEIC</label>
              <input v-model="plan.objetivo_peic" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white" />
            </div>
          </template>

          <template v-else>
            <div class="md:col-span-2 lg:col-span-3">
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Tema Indispensable</label>
              <input v-model="plan.tema_indispensable" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white" />
            </div>
            <div class="md:col-span-2 lg:col-span-3">
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Tema Generador</label>
              <input v-model="plan.tema_generador" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white" />
            </div>
            <div class="md:col-span-2">
              <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Tema del Proyecto (PEIC / PA)</label>
              <input v-model="plan.tema_proyecto" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white" />
            </div>
          </template>
          <div class="flex flex-col justify-end">
            <label class="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 cursor-pointer">
              <input v-model="plan.use_subgroups" type="checkbox" class="rounded border-slate-300 dark:border-slate-600" />
              <div class="min-w-0 flex-1">
                <span class="block text-xs font-semibold text-slate-900 dark:text-white">Dividir nómina en Grupo 1 / Grupo 2</span>
                <span class="block text-[10px] text-slate-500">Para laboratorio de Computación o Ed. Física</span>
              </div>
              <input
                v-if="plan.use_subgroups"
                v-model.number="plan.subgroup_split_index"
                type="number"
                min="1"
                :max="Math.max(1, studentStats.total - 1)"
                title="Último estudiante del Grupo 1"
                class="w-14 px-1.5 py-1 text-center text-xs font-mono rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
              />
            </label>
          </div>
        </div>
      </div>

      <!-- Card 2: Cuadro de Planificación Semanal (Semanas 1–14) -->
      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden">
        <div class="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
              2. Cuadro Semanal del Lapso ({{ weeks.length }} semanas · Sumativas: {{ summativePoints }} pts / {{ summativePercent }}%)
            </h3>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">
              Las semanas marcadas como <strong>Evaluación Sumativa</strong> se sincronizan automáticamente con el Registro Lineal de Calificaciones.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2 text-xs">
            <input
              v-model="autoStartDate"
              type="date"
              title="Lunes de inicio del lapso"
              class="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <button
              type="button"
              @click="autoGenerate14Weeks"
              class="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
            >
              <ui-icon name="calendar" size="xs" />
              <span>Autogenerar 14 Semanas</span>
            </button>
            <button
              type="button"
              @click="addWeekRow"
              class="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
            >
              <ui-icon name="plus" size="xs" />
              <span>Agregar Semana</span>
            </button>
          </div>
        </div>

        <div v-if="weeks.length === 0" class="p-10 text-center space-y-2 text-xs text-slate-500">
          <p class="font-semibold text-slate-700 dark:text-slate-200">No hay semanas configuradas todavía para este lapso.</p>
          <p>Usa <strong>Autogenerar 14 Semanas</strong> para crear la estructura fechada automáticamente según tu horario.</p>
        </div>

        <div v-else>
          <!-- Mobile Stacked Cards (< md): zero horizontal overflow or clipping -->
          <div class="md:hidden divide-y divide-slate-200/70 dark:divide-slate-800">
            <div
              v-for="(w, idx) in weeks"
              :key="`m-${idx}`"
              :class="w.week_type === 'sumativa' ? 'bg-slate-50/90 dark:bg-slate-800/40' : ''"
              class="p-3.5 space-y-2.5 text-xs"
            >
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span class="text-[11px] font-bold uppercase text-slate-500">Sem.</span>
                  <input
                    v-model.number="w.week_number"
                    type="number"
                    min="1"
                    max="20"
                    class="w-12 px-1.5 py-1 text-center font-bold font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                  <span
                    v-if="w.week_type !== 'sumativa'"
                    class="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500"
                  >
                    {{ w.week_type === 'superacion_6696' ? '6696' : 'Formativa' }}
                  </span>
                  <span
                    v-else
                    class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  >
                    {{ Number(w.max_points || 0) }} pts · {{ w.weight_percent || 0 }}%
                  </span>
                </div>
                <button
                  type="button"
                  @click="removeWeekRow(idx)"
                  title="Quitar semana"
                  class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ui-icon name="close" size="xs" />
                </button>
              </div>

              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block text-[10px] font-semibold text-slate-500 mb-0.5">Fecha</label>
                  <input
                    v-model="w.session_date"
                    type="date"
                    class="w-full px-2 py-1.5 text-[11px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label class="block text-[10px] font-semibold text-slate-500 mb-0.5">Tipo</label>
                  <select
                    v-model="w.week_type"
                    class="w-full px-2 py-1.5 text-[11px] font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="diagnostico">Diagnóstico</option>
                    <option value="formativa">Formativa</option>
                    <option value="sumativa">Evaluación Sumativa</option>
                    <option value="superacion_6696">Circular 006696</option>
                    <option value="cierre">Entrega / Cierre</option>
                    <option value="consejo">Consejo Docente</option>
                  </select>
                </div>
              </div>

              <div>
                <label class="block text-[10px] font-semibold text-slate-500 mb-0.5">Referente Teórico / Práctico</label>
                <textarea v-model="w.referente_teorico" rows="2" placeholder="Tema o referente..." class="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 resize-y" />
              </div>

              <div>
                <label class="block text-[10px] font-semibold text-slate-500 mb-0.5">Contenido Detallado</label>
                <textarea v-model="w.contenido_detallado" rows="2" placeholder="Contenido detallado..." class="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 resize-y" />
              </div>

              <div>
                <label class="block text-[10px] font-semibold text-slate-500 mb-0.5">Actividad de Aprendizaje</label>
                <textarea v-model="w.actividad_aprendizaje" rows="2" placeholder="Estrategias / recursos..." class="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 resize-y" />
              </div>

              <div class="grid grid-cols-1 gap-2">
                <div>
                  <label class="block text-[10px] font-semibold text-slate-500 mb-0.5">Evaluación e Instrumento</label>
                  <div class="space-y-1.5">
                    <input v-model="w.actividad_evaluativa" type="text" placeholder="Ej. Taller 1: Documento Word" class="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                    <select v-model="w.instrument_type" class="w-full px-2 py-1.5 text-[11px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                      <option value="ninguno">Sin instrumento sumativo</option>
                      <option value="lista_cotejo">Lista de Cotejo (SÍ/NO)</option>
                      <option value="escala_estimacion">Escala de Estimación</option>
                      <option value="rubrica_analitica">Rúbrica Analítica</option>
                      <option value="registro_descriptivo">Registro Descriptivo</option>
                      <option value="registro_anecdotico">Registro Anecdótico</option>
                      <option value="prueba_escrita">Prueba Escrita</option>
                    </select>
                  </div>
                </div>

                <div v-if="w.week_type === 'sumativa'" class="flex items-center justify-between gap-2 pt-1">
                  <label class="text-[10px] font-semibold text-slate-500">Ponderación (%)</label>
                  <div class="flex items-center gap-1.5">
                    <input
                      :value="w.weight_percent"
                      @input="onWeekPercentInput(w, ($event.target as HTMLInputElement).value)"
                      type="number"
                      step="5"
                      min="0"
                      max="100"
                      class="w-16 px-2 py-1 text-center font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <span class="text-xs font-mono font-bold text-slate-700 dark:text-slate-200">% ({{ Number(w.max_points || 0) }} pts)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Desktop Table (>= md) -->
          <div class="hidden md:block overflow-x-auto">
          <table class="w-full border-collapse text-xs">
            <thead>
              <tr class="bg-slate-100/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 text-[11px]">
                <th class="py-2 px-2 text-center w-14">Sem.</th>
                <th class="py-2 px-2 text-left min-w-[130px]">Fecha / Tipo</th>
                <th class="py-2 px-2 text-left min-w-[180px]">Referente Teórico / Práctico</th>
                <th class="py-2 px-2 text-left min-w-[200px]">Contenido Detallado</th>
                <th class="py-2 px-2 text-left min-w-[180px]">Actividad de Aprendizaje</th>
                <th class="py-2 px-2 text-left min-w-[175px]">Evaluación e Instrumento</th>
                <th class="py-2 px-2 text-center min-w-[105px]">Ponderación</th>
                <th class="py-2 px-2 w-8"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200/70 dark:divide-slate-800">
              <tr
                v-for="(w, idx) in weeks"
                :key="idx"
                :class="w.week_type === 'sumativa' ? 'bg-slate-50/90 dark:bg-slate-800/40' : ''"
              >
                <td class="p-2 text-center align-top">
                  <input
                    v-model.number="w.week_number"
                    type="number"
                    min="1"
                    max="20"
                    class="w-11 px-1 py-1 text-center font-bold font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </td>
                <td class="p-2 align-top space-y-1.5">
                  <input
                    v-model="w.session_date"
                    type="date"
                    title="Fecha de la sesión de clase"
                    class="w-full px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                  <select
                    v-model="w.week_type"
                    class="w-full px-2 py-1 text-[11px] font-semibold rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="diagnostico">Diagnóstico</option>
                    <option value="formativa">Formativa</option>
                    <option value="sumativa">Evaluación Sumativa</option>
                    <option value="superacion_6696">Circular 006696</option>
                    <option value="cierre">Entrega / Cierre</option>
                    <option value="consejo">Consejo Docente</option>
                  </select>
                </td>
                <td class="p-2 align-top">
                  <textarea v-model="w.referente_teorico" rows="2" placeholder="Tema o referente..." class="w-full px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 resize-y" />
                </td>
                <td class="p-2 align-top">
                  <textarea v-model="w.contenido_detallado" rows="2" placeholder="Contenido detallado..." class="w-full px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 resize-y" />
                </td>
                <td class="p-2 align-top">
                  <textarea v-model="w.actividad_aprendizaje" rows="2" placeholder="Estrategias / recursos..." class="w-full px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 resize-y" />
                </td>
                <td class="p-2 align-top space-y-1.5">
                  <input v-model="w.actividad_evaluativa" type="text" placeholder="Ej. Taller 1: Documento Word" class="w-full px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                  <select v-model="w.instrument_type" class="w-full px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <option value="ninguno">Sin instrumento sumativo</option>
                    <option value="lista_cotejo">Lista de Cotejo (SÍ/NO)</option>
                    <option value="escala_estimacion">Escala de Estimación</option>
                    <option value="rubrica_analitica">Rúbrica Analítica</option>
                    <option value="registro_descriptivo">Registro Descriptivo</option>
                    <option value="registro_anecdotico">Registro Anecdótico</option>
                    <option value="prueba_escrita">Prueba Escrita</option>
                  </select>
                </td>
                <td class="p-2 align-top text-center">
                  <div v-if="w.week_type === 'sumativa'" class="space-y-1">
                    <div class="flex items-center gap-1">
                      <input
                        :value="w.weight_percent"
                        @input="onWeekPercentInput(w, ($event.target as HTMLInputElement).value)"
                        type="number"
                        step="5"
                        min="0"
                        max="100"
                        class="w-14 px-1 py-1 text-center font-mono text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <span class="text-[10px] text-slate-500">%</span>
                    </div>
                    <p class="text-[10px] font-mono font-bold text-slate-700 dark:text-slate-200">{{ Number(w.max_points || 0) }} pts</p>
                  </div>
                  <span v-else class="inline-block px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500">
                    {{ w.week_type === 'superacion_6696' ? '6696' : 'Formativa' }}
                  </span>
                </td>
                <td class="p-2 align-top text-center">
                  <button type="button" @click="removeWeekRow(idx)" title="Quitar semana" class="p-1 text-slate-400 hover:text-rose-600 cursor-pointer">
                    <ui-icon name="close" size="xs" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
          </div>
        </div>
      </div>
    </template>

    <!-- MODAL: GENERADOR MODULAR DE CARPETA PEDAGÓGICA PDF -->
    <Teleport to="body">
      <div v-if="dossierModalOpen" class="fixed inset-0 z-[115] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs" @click.self="dossierModalOpen = false">
        <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-xl max-h-[90vh] overflow-y-auto">
          <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <ui-icon name="fileText" size="sm" class="text-slate-700 dark:text-slate-200" />
              <div>
                <h2 class="text-sm font-bold text-slate-900 dark:text-white">Generar Carpeta Pedagógica del Lapso (PDF)</h2>
                <p class="text-[11px] text-slate-500">Selecciona los bloques a incluir en un solo PDF vectorial listo para imprimir.</p>
              </div>
            </div>
            <button type="button" @click="dossierModalOpen = false" class="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
              <ui-icon name="close" size="sm" />
            </button>
          </div>

          <div class="p-5 space-y-4 text-xs">
            <div class="space-y-2">
              <p class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Secciones del Documento</p>
              <label class="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <input v-model="pdfOpts.include_curricular" type="checkbox" class="rounded" />
                <div>
                  <p class="font-semibold text-slate-900 dark:text-white">1. Cuadro de Planificación Curricular y Cronograma (Horizontal)</p>
                  <p class="text-[11px] text-slate-500">Membrete oficial MPPE + Colegio + Federación opcional, temas y Semanas 1–14.</p>
                </div>
              </label>

              <label class="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <input v-model="pdfOpts.include_general_scale" type="checkbox" class="rounded" />
                <div>
                  <p class="font-semibold text-slate-900 dark:text-white">2. Escala de Estimación General (100% exacto) + Rasgos Personales</p>
                  <p class="text-[11px] text-slate-500">4 criterios calibrados al 100.00% + Rasgos Personales (10% · 2 pts) en 1 sola hoja.</p>
                </div>
              </label>

              <label class="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <input v-model="pdfOpts.include_instruments" type="checkbox" class="rounded" />
                <div>
                  <p class="font-semibold text-slate-900 dark:text-white">3. Instrumentos de Evaluación Específicos ({{ instruments.length }} cargados)</p>
                  <p class="text-[11px] text-slate-500">1 hoja exacta por instrumento con doble escala (Base 20 ↔ Ponderación real) y firmas.</p>
                </div>
              </label>

              <label class="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <input v-model="pdfOpts.include_chronogram" type="checkbox" class="rounded" />
                <div>
                  <p class="font-semibold text-slate-900 dark:text-white">4. Cronograma Ejecutivo del Lapso (1 hoja)</p>
                  <p class="text-[11px] text-slate-500">Resumen compacto con fechas y ponderaciones para cartelera y representantes.</p>
                </div>
              </label>

              <label class="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <input v-model="pdfOpts.include_eval_roster" type="checkbox" class="rounded" />
                <div>
                  <p class="font-semibold text-slate-900 dark:text-white">5. Listado de Estudiantes — Control de Evaluación Manual</p>
                  <p class="text-[11px] text-slate-500">Columnas fechadas desde tus semanas, evaluaciones sombreadas{{ plan?.use_subgroups ? ', banda G1/G2' : '' }} y totales M/F.</p>
                </div>
              </label>

              <label class="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <input v-model="pdfOpts.include_attendance_roster" type="checkbox" class="rounded" />
                <div>
                  <p class="font-semibold text-slate-900 dark:text-white">6. Listado de Estudiantes — Control de Asistencia Semanal</p>
                  <p class="text-[11px] text-slate-500">Semanas 1–13 fechadas automáticamente, Sexo (M/F) y leyenda P / I / J.</p>
                </div>
              </label>
            </div>

            <!-- Orientation & Branding options -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Orientación de Listados Manuales</label>
                <select v-model="pdfOpts.roster_orientation" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white">
                  <option value="portrait">Vertical (Carta — carpeta estándar)</option>
                  <option value="landscape">Horizontal (casillas más amplias)</option>
                </select>
              </div>
              <div class="flex flex-col justify-center gap-1.5 pt-2">
                <label class="inline-flex items-center gap-2 cursor-pointer">
                  <input v-model="pdfOpts.include_qr" type="checkbox" class="rounded" />
                  <span>Incluir código QR de verificación</span>
                </label>
                <label class="inline-flex items-center gap-2 cursor-pointer">
                  <input v-model="pdfOpts.include_federation" type="checkbox" class="rounded" />
                  <span>Incluir logo secundario (ej. AVEC) si está cargado</span>
                </label>
              </div>
            </div>
          </div>

          <div class="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2">
            <button type="button" @click="dossierModalOpen = false" class="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer">
              Cerrar
            </button>
            <button
              type="button"
              :disabled="downloadingKey === 'dossier'"
              @click="previewDossierPdf"
              class="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ui-icon name="eye" size="xs" />
              <span>Vista Previa</span>
            </button>
            <button
              type="button"
              :disabled="downloadingKey === 'dossier'"
              @click="downloadDossierPdf"
              class="px-4 py-2 text-xs font-semibold rounded-lg bg-brand-primary text-white disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ui-icon :name="downloadingKey === 'dossier' ? 'loader' : 'download'" size="xs" :class="downloadingKey === 'dossier' ? 'animate-spin' : ''" />
              <span>{{ downloadingKey === 'dossier' ? 'Generando PDF...' : 'Descargar Carpeta PDF' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'
import { useVectorPdf } from '~/composables/useVectorPdf'

const props = defineProps<{
  classSubjectId: number | string
  moment: number
}>()

const emit = defineEmits(['synced'])

const api = useApi()
const toast = useToast()
const { downloadingKey, downloadVectorPdf, fetchVectorPdfBlob } = useVectorPdf()

const loading = ref(false)
const saving = ref(false)
const dossierModalOpen = ref(false)
const autoStartDate = ref('2026-09-14')

const plan = ref<any>(null)
const weeks = ref<any[]>([])
const instruments = ref<any[]>([])
const studentStats = ref({ total: 0, male: 0, female: 0 })

const pdfOpts = reactive({
  include_curricular: true,
  include_general_scale: true,
  include_instruments: true,
  include_chronogram: true,
  include_eval_roster: true,
  include_attendance_roster: true,
  roster_orientation: 'portrait' as 'portrait' | 'landscape',
  include_qr: true,
  include_federation: true
})

const isPrimaryPA = computed(() => plan.value?.plan_mode === 'proyecto_aprendizaje')

const summativePoints = computed(() =>
  Number(weeks.value.filter(w => w.week_type === 'sumativa').reduce((s, w) => s + Number(w.max_points || 0), 0).toFixed(2))
)
const summativePercent = computed(() =>
  Number(weeks.value.filter(w => w.week_type === 'sumativa').reduce((s, w) => s + Number(w.weight_percent || 0), 0).toFixed(2))
)

const normalizeDateInput = (val: any) => (val ? String(val).slice(0, 10) : '')

const fetchDossier = async () => {
  if (!props.classSubjectId) return
  loading.value = true
  try {
    const res: any = await api.get(`pedagogical-plans?class_subject_id=${props.classSubjectId}&moment=${props.moment}`)
    plan.value = res?.plan || null
    weeks.value = (res?.weeks || []).map((w: any) => ({
      ...w,
      date_start: normalizeDateInput(w.date_start),
      date_end: normalizeDateInput(w.date_end),
      session_date: normalizeDateInput(w.session_date),
      weight_percent: Number(w.weight_percent || 0),
      max_points: Number(w.max_points || 0)
    }))
    instruments.value = res?.instruments || []
    studentStats.value = res?.student_stats || { total: 0, male: 0, female: 0 }
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudo cargar la planificación semanal.')
  } finally {
    loading.value = false
  }
}

watch(() => [props.classSubjectId, props.moment], () => {
  fetchDossier()
}, { immediate: true })

const onWeekPercentInput = (w: any, raw: string) => {
  const pct = Math.min(100, Math.max(0, Number(raw) || 0))
  w.weight_percent = pct
  w.max_points = Number((pct / 5).toFixed(2))
}

const addWeekRow = () => {
  const nextNum = weeks.value.length > 0 ? Math.max(...weeks.value.map(w => Number(w.week_number || 0))) + 1 : 1
  weeks.value.push({
    week_number: nextNum,
    date_start: '',
    date_end: '',
    session_date: '',
    week_type: 'formativa',
    referente_teorico: '',
    contenido_detallado: '',
    actividad_aprendizaje: '',
    actividad_evaluativa: '',
    instrument_type: 'ninguno',
    weight_percent: 0,
    max_points: 0
  })
}

const removeWeekRow = (idx: number) => {
  weeks.value.splice(idx, 1)
}

const autoGenerate14Weeks = async () => {
  if (!props.classSubjectId) return
  try {
    const res: any = await api.post('pedagogical-plans', {
      action: 'auto_generate_weeks',
      class_subject_id: Number(props.classSubjectId),
      moment: props.moment,
      start_date: autoStartDate.value,
      total_weeks: 14
    })
    weeks.value = res?.generated_weeks || []
    toast.info('Se generaron 14 semanas fechadas según tu horario. Edita tus temas y haz clic en Guardar y Sincronizar.')
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudieron generar las semanas.')
  }
}

const saveDossier = async () => {
  if (!plan.value || !props.classSubjectId) return
  saving.value = true
  try {
    const res: any = await api.post('pedagogical-plans', {
      class_subject_id: Number(props.classSubjectId),
      moment: props.moment,
      plan_mode: plan.value.plan_mode,
      proyecto_numero: plan.value.proyecto_numero,
      lema_institucional: plan.value.lema_institucional,
      area_formacion: plan.value.area_formacion,
      tema_indispensable: plan.value.tema_indispensable,
      tema_generador: plan.value.tema_generador,
      tema_proyecto: plan.value.tema_proyecto,
      proposito: plan.value.proposito,
      objetivo_peic: plan.value.objetivo_peic,
      metas_json: plan.value.metas_json,
      recursos_json: plan.value.recursos_json,
      ejes_json: plan.value.ejes_json,
      competencias_json: plan.value.competencias_json,
      indicadores_json: plan.value.indicadores_json,
      tecnicas_json: plan.value.tecnicas_json,
      instrumentos_list_json: plan.value.instrumentos_list_json,
      schedule_label: plan.value.schedule_label,
      use_subgroups: Boolean(plan.value.use_subgroups),
      subgroup_split_index: plan.value.subgroup_split_index || null,
      general_scale_json: plan.value.general_scale_json,
      traits_scheme: plan.value.traits_scheme,
      weeks: weeks.value,
      sync_to_gradebook: true
    })
    plan.value = res?.plan || plan.value
    weeks.value = (res?.weeks || []).map((w: any) => ({
      ...w,
      date_start: normalizeDateInput(w.date_start),
      date_end: normalizeDateInput(w.date_end),
      session_date: normalizeDateInput(w.session_date),
      weight_percent: Number(w.weight_percent || 0),
      max_points: Number(w.max_points || 0)
    }))
    toast.success('Planificación semanal guardada y sincronizada con el Registro de Calificaciones.')
    emit('synced')
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error al guardar la planificación semanal.')
  } finally {
    saving.value = false
  }
}

const buildPdfParams = () => ({
  class_subject_id: Number(props.classSubjectId),
  moment: props.moment,
  include_curricular: String(pdfOpts.include_curricular),
  include_general_scale: String(pdfOpts.include_general_scale),
  include_instruments: String(pdfOpts.include_instruments),
  include_chronogram: String(pdfOpts.include_chronogram),
  include_eval_roster: String(pdfOpts.include_eval_roster),
  include_attendance_roster: String(pdfOpts.include_attendance_roster),
  roster_orientation: pdfOpts.roster_orientation,
  include_qr: String(pdfOpts.include_qr),
  include_federation: String(pdfOpts.include_federation)
})

const downloadDossierPdf = async () => {
  const ok = await downloadVectorPdf(
    '/reports-pdf/pedagogical-dossier',
    buildPdfParams(),
    `Carpeta_Pedagogica_M${props.moment}.pdf`,
    'dossier'
  )
  if (ok) toast.success('Carpeta Pedagógica PDF generada y descargada.')
  else toast.error('No se pudo generar la Carpeta Pedagógica PDF.')
}

const previewDossierPdf = async () => {
  const res = await fetchVectorPdfBlob('/reports-pdf/pedagogical-dossier', {
    method: 'GET',
    params: { ...buildPdfParams(), preview: '1' },
    fallbackFilename: `Carpeta_Pedagogica_M${props.moment}.pdf`
  })
  if (res?.blobUrl) {
    window.open(res.blobUrl, '_blank', 'noopener,noreferrer')
  } else {
    toast.error('No se pudo abrir la vista previa PDF.')
  }
}
</script>
