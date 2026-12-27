<template>
  <div class="space-y-5">
    <!-- Guard for Unauthorized Roles -->
    <div v-if="!canAccess" class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
      <ui-icon name="lock" size="xl" class="mx-auto text-slate-400" />
      <h1 class="text-base font-bold text-slate-900 dark:text-white">Acceso Restringido</h1>
      <p class="text-xs text-slate-500">
        Las Certificaciones de Calificaciones EMG (Código 31059) son de uso exclusivo para Dirección (Administrador) y Control de Estudios.
      </p>
    </div>

    <template v-else>
      <!-- Header -->
      <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div class="flex items-center gap-2.5">
          <ui-icon name="fileText" size="lg" class="text-slate-700 dark:text-slate-300" />
          <div>
            <h1 class="text-xl sm:text-2xl font-bold font-display text-slate-900 dark:text-white tracking-tight">
              Certificación de Calificaciones EMG (Código 31059)
            </h1>
            <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Formato oficial MPPE tamaño Oficio (8.5×14") con código QR, historial 1°–5° Año, CDCEE e ingesta complementaria desde sistemas externos.
            </p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="btn-open-emg-import"
            @click="importModal.open = true"
            class="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ui-icon name="upload" size="xs" />
            <span>Importar Excel / Otro Sistema</span>
          </button>

          <button
            type="button"
            data-testid="btn-new-emg-cert"
            @click="openNewModal"
            class="px-4 py-2 text-xs font-semibold rounded-lg bg-brand-primary hover:bg-brand-primary/90 text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ui-icon name="plus" size="xs" />
            <span>Nueva Certificación EMG</span>
          </button>
        </div>
      </div>

      <!-- Search & Summary Bar -->
      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="relative flex-1 max-w-md">
          <ui-icon name="search" size="xs" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            v-model="searchQuery"
            @input="debouncedFetch"
            type="text"
            placeholder="Buscar por cédula, apellidos, nombres o código QR..."
            class="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
          />
        </div>
        <div class="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <span>Total emitidas: <strong class="text-slate-900 dark:text-white">{{ certifications.length }}</strong></span>
          <span>·</span>
          <span>Formato oficial: <strong class="text-slate-900 dark:text-white">Oficio (8.5 × 14") + QR</strong></span>
        </div>
      </div>

      <!-- Certifications Table -->
      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden">
        <div v-if="loading" class="p-10 text-center text-xs text-slate-500">
          <ui-icon name="loader" size="md" class="animate-spin mx-auto mb-2 text-slate-400" />
          Cargando certificaciones EMG...
        </div>

        <div v-else-if="certifications.length === 0" class="p-12 text-center space-y-3">
          <ui-icon name="fileText" size="xl" class="mx-auto text-slate-300 dark:text-slate-600" />
          <p class="text-sm font-bold text-slate-800 dark:text-white">Aún no hay Certificaciones EMG registradas</p>
          <p class="text-xs text-slate-500 max-w-md mx-auto">
            Crea una certificación autocompletando desde un estudiante activo o sube un Excel/CSV proveniente de otro sistema para analizarlo y complementarlo.
          </p>
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead class="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 uppercase text-[10px] font-bold">
              <tr>
                <th class="py-3 px-4">Estudiante / C.I.</th>
                <th class="py-3 px-3">Plan / Código</th>
                <th class="py-3 px-3 text-center">Promedio</th>
                <th class="py-3 px-3">Origen / Fecha</th>
                <th class="py-3 px-3">Verificación QR</th>
                <th class="py-3 px-4 text-right">Acciones (Oficio PDF)</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr v-for="cert in certifications" :key="cert.id" class="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                <td class="py-3 px-4">
                  <p class="font-bold text-slate-900 dark:text-white">{{ cert.last_name }}, {{ cert.first_name }}</p>
                  <p class="text-[11px] font-mono text-slate-500">{{ cert.national_id }} · {{ cert.is_external_alumni ? 'Egresado / Histórico' : 'Matrícula Activa' }}</p>
                </td>
                <td class="py-3 px-3">
                  <p class="font-medium text-slate-800 dark:text-slate-200">{{ cert.plan_name }}</p>
                  <p class="text-[11px] font-mono text-slate-500">Cód. {{ cert.plan_code }}</p>
                </td>
                <td class="py-3 px-3 text-center font-mono font-bold text-slate-900 dark:text-white">
                  {{ cert.academic_average ? `${Number(cert.academic_average).toFixed(2).replace('.', ',')} pts` : '—' }}
                </td>
                <td class="py-3 px-3 text-slate-600 dark:text-slate-300">
                  <p class="truncate max-w-[160px]">{{ cert.source_system || 'interno' }}</p>
                  <p class="text-[11px] text-slate-400 tabular-nums">{{ formatShortDate(cert.expedition_date) }}</p>
                </td>
                <td class="py-3 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                  {{ cert.verification_code || '—' }}
                </td>
                <td class="py-3 px-4 text-right">
                  <div class="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      @click="previewLegalPdf(cert)"
                      class="px-2.5 py-1.5 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                      title="Vista previa PDF Oficio"
                    >
                      <ui-icon name="eye" size="xs" />
                      <span>Ver</span>
                    </button>
                    <button
                      type="button"
                      :disabled="downloadingKey === `emg-${cert.id}`"
                      @click="downloadLegalPdf(cert)"
                      class="px-2.5 py-1.5 text-[11px] font-semibold rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 inline-flex items-center gap-1 cursor-pointer"
                      title="Descargar PDF Formato Oficio"
                    >
                      <ui-icon :name="downloadingKey === `emg-${cert.id}` ? 'loader' : 'download'" size="xs" :class="downloadingKey === `emg-${cert.id}` ? 'animate-spin' : ''" />
                      <span>PDF Oficio</span>
                    </button>
                    <button
                      type="button"
                      @click="openEditModal(cert)"
                      class="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      title="Editar certificación"
                    >
                      <ui-icon name="edit" size="xs" />
                    </button>
                    <button
                      type="button"
                      @click="archiveCert(cert.id)"
                      class="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="Anular / Desactivar"
                    >
                      <ui-icon name="close" size="xs" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- MODAL 1: IMPORTAR Y ANALIZAR ARCHIVO EXTERNO (EXCEL MPPE 31059 O CSV/XLSX DE OTRO SISTEMA) -->
      <Teleport to="body">
        <div v-if="importModal.open" class="fixed inset-0 z-[115] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs" @click.self="importModal.open = false">
          <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div class="flex items-center gap-2">
                <ui-icon name="upload" size="sm" class="text-slate-700 dark:text-slate-200" />
                <div>
                  <h2 class="text-sm font-bold text-slate-900 dark:text-white">Importar y Analizar Histórico Externo (Excel / CSV)</h2>
                  <p class="text-[11px] text-slate-500">Acepta planillas oficiales MPPE 31059 (.xlsx) o listados tabulares de otro software escolar.</p>
                </div>
              </div>
              <button type="button" @click="importModal.open = false" class="p-1.5 text-slate-500 cursor-pointer">
                <ui-icon name="close" size="sm" />
              </button>
            </div>

            <div class="p-5 space-y-4 text-xs">
              <div class="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 text-center space-y-2">
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  @change="onImportFilePicked"
                  class="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-900 file:text-white dark:file:bg-slate-100 dark:file:text-slate-900 cursor-pointer"
                />
                <p class="text-[11px] text-slate-500">
                  El analizador detectará automáticamente los datos del estudiante, planteles y notas 1°–5° Año, y los complementará con registros internos si existe coincidencia en matrícula.
                </p>
              </div>

              <div v-if="importModal.analyzing" class="py-4 text-center text-slate-500">
                <ui-icon name="loader" size="md" class="animate-spin mx-auto mb-1" />
                Analizando estructura y cruzando con registros del plantel...
              </div>

              <div v-if="importModal.result" class="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 space-y-2">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-slate-900 dark:text-white">Resultado del Análisis</span>
                  <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    {{ importModal.result.detected_format === 'mppe_31059_excel' ? 'Formato Oficial MPPE 31059' : 'Formato Tabular Externo' }}
                  </span>
                </div>
                <p><strong>Estudiante:</strong> {{ importModal.result.draft.last_name }}, {{ importModal.result.draft.first_name }} ({{ importModal.result.draft.national_id || 'Sin C.I.' }})</p>
                <p><strong>Años con notas detectadas:</strong> {{ importModal.result.completed_years.length ? importModal.result.completed_years.map((y: string) => `${y}° Año`).join(', ') : 'Ninguno' }}</p>
                <p><strong>Años por complementar:</strong> {{ importModal.result.missing_years.length ? importModal.result.missing_years.map((y: string) => `${y}° Año`).join(', ') : 'Completo (1° a 5°)' }}</p>
                <p><strong>Promedio calculado:</strong> {{ importModal.result.calculated_average ? `${Number(importModal.result.calculated_average).toFixed(2).replace('.', ',')} pts` : '—' }}</p>
                <p v-if="importModal.result.matched_student" class="text-emerald-700 dark:text-emerald-400 font-semibold">
                  ✓ Coincidencia encontrada en matrícula interna: {{ importModal.result.matched_student.name }} (datos complementados automáticamente).
                </p>
                <p v-else class="text-slate-500">
                  No se encontró en matrícula activa — se creará como expediente histórico/egresado.
                </p>
              </div>
            </div>

            <div class="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button type="button" @click="importModal.open = false" class="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                Cancelar
              </button>
              <button
                type="button"
                :disabled="!importModal.result"
                @click="loadParsedDraftIntoEditor"
                class="px-4 py-2 text-xs font-semibold rounded-lg bg-brand-primary text-white disabled:opacity-40 cursor-pointer"
              >
                Abrir en Editor para Complementar y Guardar
              </button>
            </div>
          </div>
        </div>
      </Teleport>

      <!-- MODAL 2: EDITOR COMPLETO CERTIFICACIÓN EMG (CÓDIGO 31059) -->
      <Teleport to="body">
        <div v-if="editor.open" class="fixed inset-0 z-[115] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs" @click.self="editor.open = false">
          <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
            <!-- Modal Header -->
            <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  {{ editor.id ? 'Editar Certificación EMG (31059)' : 'Nueva Certificación de Calificaciones EMG (31059)' }}
                </h2>
                <p class="text-[11px] text-slate-500">
                  Promedio Académico en vivo: <strong class="text-slate-900 dark:text-white">{{ liveAverageText }}</strong> · Las casillas vacías se cerrarán automáticamente con asteriscos (**) en el PDF Oficio.
                </p>
              </div>
              <button type="button" @click="editor.open = false" class="p-1.5 text-slate-500 cursor-pointer">
                <ui-icon name="close" size="sm" />
              </button>
            </div>

            <!-- Editor Sub-Tabs -->
            <div class="px-5 pt-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1 text-xs">
              <button
                v-for="t in editorTabs"
                :key="t.id"
                type="button"
                @click="editor.tab = t.id"
                class="px-3.5 py-2 font-semibold border-b-2 transition-colors cursor-pointer"
                :class="editor.tab === t.id ? 'border-brand-primary text-brand-primary dark:text-white' : 'border-transparent text-slate-500 hover:text-slate-800'"
              >
                {{ t.label }}
              </button>
            </div>

            <!-- Editor Scrollable Body -->
            <div class="p-5 overflow-y-auto flex-1 space-y-5 text-xs">
              <!-- TAB 1: IDENTIFICACIÓN Y PLANTELES (I-IV) -->
              <template v-if="editor.tab === 'identity'">
                <!-- Autocomplete from Active Student -->
                <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div class="flex-1">
                    <p class="font-bold text-slate-800 dark:text-slate-100">Autocompletar desde Estudiante Activo (opcional)</p>
                    <p class="text-[11px] text-slate-500">Trae cédula, fecha de nacimiento y notas disponibles en el sistema; si es egresado antiguo, llena los campos manualmente.</p>
                  </div>
                  <div class="flex items-center gap-2">
                    <select v-model="selectedStudentForAutocomplete" class="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 min-w-[220px]">
                      <option value="">Seleccionar estudiante...</option>
                      <option v-for="st in activeStudents" :key="st.id" :value="st.id">
                        {{ st.last_name }}, {{ st.first_name }} ({{ st.national_id || st.student_id }})
                      </option>
                    </select>
                    <button
                      type="button"
                      :disabled="!selectedStudentForAutocomplete"
                      @click="runAutocompleteStudent"
                      class="px-3 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      Cargar
                    </button>
                  </div>
                </div>

                <!-- Section III: Student Identity -->
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Cédula de Identidad *</label>
                    <input v-model="editor.form.national_id" type="text" placeholder="Ej. V-32456789 o E-82106104" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 uppercase" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Apellidos *</label>
                    <input v-model="editor.form.last_name" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 uppercase" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Nombres *</label>
                    <input v-model="editor.form.first_name" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 uppercase" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Fecha de Nacimiento (Texto Oficial)</label>
                    <input v-model="editor.form.birth_date_text" type="text" placeholder="Ej. 11 DE JULIO DE 1982" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 uppercase" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">País de Nacimiento</label>
                    <input v-model="editor.form.birth_country" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 uppercase" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Estado / Entidad Nac.</label>
                    <input v-model="editor.form.birth_state" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 uppercase" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Municipio de Nacimiento</label>
                    <input v-model="editor.form.birth_municipality" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 uppercase" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Plan de Estudio</label>
                    <input v-model="editor.form.plan_name" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 uppercase" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Código Plan de Estudio</label>
                    <input v-model="editor.form.plan_code" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono" />
                  </div>
                </div>

                <!-- Section IV: Planteles 1-5 -->
                <div class="space-y-2">
                  <p class="font-bold text-slate-800 dark:text-slate-100">IV. Instituciones Educativas donde Cursó Estudios (Planteles 1 a 5)</p>
                  <div class="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-lg">
                    <table class="w-full text-xs border-collapse">
                      <thead class="bg-slate-50 dark:bg-slate-800 text-[11px]">
                        <tr>
                          <th class="py-2 px-2 w-10 text-center">N°</th>
                          <th class="py-2 px-2 text-left">Denominación y Epónimo</th>
                          <th class="py-2 px-2 text-left w-44">Localidad</th>
                          <th class="py-2 px-2 text-center w-20">E.F.</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                        <tr v-for="sch in editor.form.schools_json" :key="sch.num">
                          <td class="p-1.5 text-center font-bold">{{ sch.num }}</td>
                          <td class="p-1.5"><input v-model="sch.name" type="text" placeholder="** (vacío si no aplica)" class="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 uppercase" /></td>
                          <td class="p-1.5"><input v-model="sch.locality" type="text" placeholder="**" class="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 uppercase" /></td>
                          <td class="p-1.5"><input v-model="sch.ef" type="text" placeholder="DC" class="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-center uppercase" /></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </template>

              <!-- TAB 2: NOTAS 1° A 5° AÑO + ORIENTACIÓN / GCRP (V) -->
              <template v-else-if="editor.tab === 'grades'">
                <div class="flex flex-wrap gap-1.5 pb-2">
                  <button
                    v-for="yr in ['1', '2', '3', '4', '5', 'special']"
                    :key="yr"
                    type="button"
                    @click="editor.activeYear = yr"
                    class="px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
                    :class="editor.activeYear === yr ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 border-slate-900 dark:border-slate-100' : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'"
                  >
                    {{ yr === 'special' ? 'Orientación y G.C.R.P.' : `${yr}° Año` }}
                  </button>
                </div>

                <!-- Years 1-5 Matrix -->
                <div v-if="editor.activeYear !== 'special'" class="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-lg">
                  <table class="w-full text-xs border-collapse">
                    <thead class="bg-slate-50 dark:bg-slate-800 text-[11px]">
                      <tr>
                        <th class="py-2 px-3 text-left">Área de Formación ({{ editor.activeYear }}° Año)</th>
                        <th class="py-2 px-2 w-20 text-center">Nota N°</th>
                        <th class="py-2 px-2 w-32 text-center">En Letras</th>
                        <th class="py-2 px-2 w-16 text-center">T-E</th>
                        <th class="py-2 px-2 w-16 text-center">Mes</th>
                        <th class="py-2 px-2 w-20 text-center">Año</th>
                        <th class="py-2 px-2 w-16 text-center">Plantel</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                      <tr v-for="(row, rIdx) in editor.form.years_json[editor.activeYear]" :key="rIdx">
                        <td class="p-2 font-medium text-slate-800 dark:text-slate-100">{{ row.area }}</td>
                        <td class="p-1.5">
                          <input
                            v-model="row.grade"
                            @input="onEmgGradeInput(row)"
                            type="text"
                            maxlength="3"
                            placeholder="**"
                            class="w-full px-2 py-1 text-center font-mono font-bold rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 uppercase"
                          />
                        </td>
                        <td class="p-1.5 text-center font-mono text-[11px] text-slate-600 dark:text-slate-300">
                          {{ row.grade ? row.words : '**' }}
                        </td>
                        <td class="p-1.5">
                          <input v-model="row.te" type="text" maxlength="2" placeholder="F" class="w-full px-1 py-1 text-center font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 uppercase" />
                        </td>
                        <td class="p-1.5">
                          <input v-model="row.month" type="text" maxlength="2" placeholder="07" class="w-full px-1 py-1 text-center font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                        </td>
                        <td class="p-1.5">
                          <input v-model="row.year" type="text" maxlength="4" placeholder="2026" class="w-full px-1 py-1 text-center font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                        </td>
                        <td class="p-1.5">
                          <input v-model="row.school_num" type="text" maxlength="1" placeholder="1" class="w-full px-1 py-1 text-center font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <!-- Orientación & GCRP -->
                <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div class="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
                    <div class="px-3 py-2 bg-slate-50 dark:bg-slate-800 font-bold">Orientación y Convivencia (1° a 5° Año)</div>
                    <div class="divide-y divide-slate-100 dark:divide-slate-800">
                      <div v-for="yr in ['1', '2', '3', '4', '5']" :key="`ori-${yr}`" class="px-3 py-2 flex items-center justify-between">
                        <span class="font-semibold">{{ yr }}° Año</span>
                        <input v-model="editor.form.orientacion_json[yr]" type="text" maxlength="4" placeholder="Ej. 20 o A" class="w-24 px-2 py-1 text-center font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 uppercase" />
                      </div>
                    </div>
                  </div>

                  <div class="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
                    <div class="px-3 py-2 bg-slate-50 dark:bg-slate-800 font-bold">Grupos de Creación, Recreación y Producción (G.C.R.P.)</div>
                    <div class="divide-y divide-slate-100 dark:divide-slate-800">
                      <div v-for="yr in ['1', '2', '3', '4', '5']" :key="`gcrp-${yr}`" class="px-3 py-2 flex items-center gap-2">
                        <span class="font-semibold w-12">{{ yr }}° Año</span>
                        <input v-model="editor.form.gcrp_json[yr].group_name" type="text" placeholder="Ej. COMPUTACION" class="flex-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 uppercase" />
                        <input v-model="editor.form.gcrp_json[yr].value" type="text" maxlength="4" placeholder="18 / A" class="w-20 px-2 py-1 text-center font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 uppercase" />
                      </div>
                    </div>
                  </div>
                </div>
              </template>

              <!-- TAB 3: OBSERVACIONES, CDCEE Y FIRMAS (VI-VIII) -->
              <template v-else-if="editor.tab === 'official'">
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Lugar de Expedición</label>
                    <input v-model="editor.form.expedition_place" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 uppercase" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Fecha de Expedición</label>
                    <input v-model="editor.form.expedition_date" type="date" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">CDCEE (Parroquia / Zona)</label>
                    <input v-model="editor.form.cdcee_name" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 uppercase" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Municipio del Plantel</label>
                    <input v-model="editor.form.institution_municipality" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 uppercase" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Director(a) (Apellidos, Nombres)</label>
                    <input v-model="editor.form.director_name" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 uppercase" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Cédula del Director(a)</label>
                    <input v-model="editor.form.director_id_card" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono" />
                  </div>
                  <div class="sm:col-span-2 lg:col-span-3">
                    <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">VI. Observaciones</label>
                    <textarea v-model="editor.form.observations" rows="3" placeholder="Observaciones oficiales adicionales (el Promedio Académico se imprime automáticamente al pie de esta sección)." class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                  </div>
                </div>
              </template>
            </div>

            <!-- Modal Footer -->
            <div class="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
              <button type="button" @click="editor.open = false" class="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                Cancelar
              </button>
              <button
                type="button"
                :disabled="saving"
                @click="saveCertification"
                class="px-4 py-2 text-xs font-semibold rounded-lg bg-brand-primary text-white disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ui-icon :name="saving ? 'loader' : 'check'" size="xs" :class="saving ? 'animate-spin' : ''" />
                <span>{{ saving ? 'Guardando...' : 'Guardar Certificación EMG' }}</span>
              </button>
            </div>
          </div>
        </div>
      </Teleport>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'
import { useVectorPdf } from '~/composables/useVectorPdf'

const authStore = useAuthStore()
const api = useApi()
const toast = useToast()
const { downloadingKey, downloadVectorPdf, fetchVectorPdfBlob } = useVectorPdf()

const currentRole = computed(() => authStore.userRole || authStore.user?.role || '')
const canAccess = computed(() => ['admin', 'control_estudio'].includes(currentRole.value))

const certifications = ref<any[]>([])
const activeStudents = ref<any[]>([])
const instDefaults = ref<any>({})
const curriculum = ref<Record<string, string[]>>({})
const loading = ref(false)
const saving = ref(false)
const searchQuery = ref('')
const selectedStudentForAutocomplete = ref<any>('')
let searchTimer: any = null

const NUMBER_WORDS: Record<number, string> = {
  1: 'UNO', 2: 'DOS', 3: 'TRES', 4: 'CUATRO', 5: 'CINCO',
  6: 'SEIS', 7: 'SIETE', 8: 'OCHO', 9: 'NUEVE', 10: 'DIEZ',
  11: 'ONCE', 12: 'DOCE', 13: 'TRECE', 14: 'CATORCE', 15: 'QUINCE',
  16: 'DIECISEIS', 17: 'DIECISIETE', 18: 'DIECIOCHO', 19: 'DIECINUEVE', 20: 'VEINTE'
}

const editorTabs = [
  { id: 'identity', label: 'I–IV. Identificación y Planteles' },
  { id: 'grades', label: 'V. Calificaciones 1°–5° Año y G.C.R.P.' },
  { id: 'official', label: 'VI–VIII. CDCEE, Firmas y Observaciones' }
]

const importModal = reactive({
  open: false,
  analyzing: false,
  result: null as any
})

const editor = reactive({
  open: false,
  id: null as number | null,
  tab: 'identity',
  activeYear: '1',
  form: {} as any
})

const makeBlankForm = () => {
  const d = instDefaults.value || {}
  const years: Record<string, any[]> = {}
  for (const yr of ['1', '2', '3', '4', '5']) {
    years[yr] = (curriculum.value[yr] || []).map(area => ({
      area, grade: '', words: '', te: 'F', month: '07', year: '', school_num: '1'
    }))
  }
  return {
    student_id: null,
    is_external_alumni: false,
    plan_name: 'EDUCACIÓN MEDIA GENERAL',
    plan_code: '31059',
    expedition_place: d.state || 'CARACAS',
    expedition_date: new Date().toISOString().slice(0, 10),
    institution_code: d.code || 'S0098D0101',
    institution_name: d.name || 'U.E. COLEGIO SANTA LUISA',
    institution_address: d.address || '',
    institution_phone: d.phone || '',
    institution_municipality: d.municipality || 'LIBERTADOR',
    institution_state: d.state || 'CARACAS',
    cdcee_name: d.cdcee || 'LOS CARMENES',
    director_name: d.director_name || '',
    director_id_card: d.director_id_card || '',
    national_id: '',
    last_name: '',
    first_name: '',
    birth_date_text: '',
    birth_country: 'VENEZUELA',
    birth_state: '',
    birth_municipality: '',
    schools_json: [
      { num: 1, name: d.name || 'U.E. COLEGIO SANTA LUISA', locality: d.municipality || 'LIBERTADOR', ef: 'DC' },
      { num: 2, name: '', locality: '', ef: '' },
      { num: 3, name: '', locality: '', ef: '' },
      { num: 4, name: '', locality: '', ef: '' },
      { num: 5, name: '', locality: '', ef: '' }
    ],
    years_json: years,
    orientacion_json: { '1': '', '2': '', '3': '', '4': '', '5': '' },
    gcrp_json: {
      '1': { group_name: '', value: '' },
      '2': { group_name: '', value: '' },
      '3': { group_name: '', value: '' },
      '4': { group_name: '', value: '' },
      '5': { group_name: '', value: '' }
    },
    observations: '',
    source_system: 'interno'
  }
}

const liveAverageText = computed(() => {
  const nums: number[] = []
  for (const yr of ['1', '2', '3', '4', '5']) {
    for (const r of editor.form?.years_json?.[yr] || []) {
      const n = Number(String(r.grade || '').replace(',', '.'))
      if (!Number.isNaN(n) && n >= 1 && n <= 20) nums.push(n)
    }
  }
  if (!nums.length) return 'Sin calificaciones'
  return `${(nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2).replace('.', ',')} pts`
})

const onEmgGradeInput = (row: any) => {
  const n = Math.round(Number(String(row.grade || '').replace(',', '.')))
  row.words = !Number.isNaN(n) && NUMBER_WORDS[n] ? NUMBER_WORDS[n] : String(row.grade || '').toUpperCase()
}

const formatShortDate = (iso?: string) => {
  if (!iso) return '—'
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso
}

const fetchAll = async () => {
  if (!canAccess.value) return
  loading.value = true
  try {
    const qs = searchQuery.value.trim() ? `?search=${encodeURIComponent(searchQuery.value.trim())}` : ''
    const res: any = await api.get(`emg-certifications${qs}`)
    certifications.value = res?.data || []
    if (res?.inst_defaults) instDefaults.value = res.inst_defaults
    if (res?.curriculum) curriculum.value = res.curriculum
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error al cargar certificaciones EMG.')
  } finally {
    loading.value = false
  }
}

const debouncedFetch = () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(fetchAll, 250)
}

const openNewModal = () => {
  editor.id = null
  editor.tab = 'identity'
  editor.activeYear = '1'
  selectedStudentForAutocomplete.value = ''
  editor.form = makeBlankForm()
  editor.open = true
}

const openEditModal = (cert: any) => {
  editor.id = cert.id
  editor.tab = 'identity'
  editor.activeYear = '1'
  editor.form = JSON.parse(JSON.stringify({
    ...makeBlankForm(),
    ...cert,
    expedition_date: cert.expedition_date ? String(cert.expedition_date).slice(0, 10) : new Date().toISOString().slice(0, 10)
  }))
  editor.open = true
}

const runAutocompleteStudent = async () => {
  if (!selectedStudentForAutocomplete.value) return
  try {
    const res: any = await api.post('emg-certifications', {
      action: 'autocomplete_student',
      student_id: Number(selectedStudentForAutocomplete.value)
    })
    editor.form = res
    toast.success('Datos del estudiante y notas disponibles cargados.')
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudo autocompletar el estudiante.')
  }
}

const onImportFilePicked = (e: Event) => {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  importModal.analyzing = true
  importModal.result = null
  const reader = new FileReader()
  reader.onload = async () => {
    try {
      const res: any = await api.post('emg-certifications', {
        action: 'parse_external_file',
        filename: file.name,
        content_base64: String(reader.result || '')
      })
      importModal.result = res
    } catch (err: any) {
      toast.error(err?.data?.message || 'No se pudo analizar el archivo externo.')
    } finally {
      importModal.analyzing = false
    }
  }
  reader.readAsDataURL(file)
}

const loadParsedDraftIntoEditor = () => {
  if (!importModal.result?.draft) return
  editor.id = null
  editor.tab = 'grades'
  editor.activeYear = importModal.result.completed_years?.[0] || '1'
  editor.form = JSON.parse(JSON.stringify(importModal.result.draft))
  importModal.open = false
  editor.open = true
  toast.info('Datos importados listos para revisar, complementar años faltantes y guardar.')
}

const saveCertification = async () => {
  if (!editor.form.national_id?.trim() || !editor.form.last_name?.trim() || !editor.form.first_name?.trim()) {
    toast.error('Cédula, Apellidos y Nombres son obligatorios.')
    return
  }
  saving.value = true
  try {
    if (editor.id) {
      await api.patch(`emg-certifications/${editor.id}`, editor.form)
      toast.success('Certificación EMG actualizada correctamente.')
    } else {
      await api.post('emg-certifications', editor.form)
      toast.success('Certificación EMG creada con código QR de verificación.')
    }
    editor.open = false
    await fetchAll()
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error guardando la certificación EMG.')
  } finally {
    saving.value = false
  }
}

const archiveCert = async (id: number) => {
  try {
    await api.delete(`emg-certifications/${id}`)
    toast.info('Certificación anulada y archivada en auditoría.')
    await fetchAll()
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudo anular la certificación.')
  }
}

const downloadLegalPdf = async (cert: any) => {
  const ok = await downloadVectorPdf(
    `/reports-pdf/emg-certification/${cert.id}`,
    {},
    `Certificacion_EMG_31059_${cert.last_name}_${cert.first_name}.pdf`,
    `emg-${cert.id}`
  )
  if (ok) toast.success('Certificación EMG (Oficio) descargada.')
  else toast.error('Error generando PDF Oficio.')
}

const previewLegalPdf = async (cert: any) => {
  const res = await fetchVectorPdfBlob(`/reports-pdf/emg-certification/${cert.id}`, {
    method: 'GET',
    params: { preview: '1' },
    fallbackFilename: `Certificacion_EMG_31059_${cert.id}.pdf`
  })
  if (res?.blobUrl) window.open(res.blobUrl, '_blank', 'noopener,noreferrer')
  else toast.error('No se pudo abrir la vista previa PDF.')
}

onMounted(async () => {
  if (!canAccess.value) return
  await fetchAll()
  try {
    const sRes: any = await api.get('students?$limit=500')
    activeStudents.value = sRes?.data || sRes || []
  } catch (_) {}
})
</script>
