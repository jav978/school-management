<template>
  <div class="space-y-6 pb-12">
    <!-- Header Section -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
      <div>
        <h1 class="text-2xl font-semibold font-display text-slate-900 dark:text-slate-50 tracking-tight">
          {{ t('reportsTitle') }}
        </h1>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>{{ t('reportsSubtitle') }}</span>
          <span class="px-2 py-0.5 rounded-md bg-amber-100/80 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-medium tabular-nums">
            {{ t('academicYearLabel') }} {{ activeYearName }}
          </span>
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          @click="fetchData"
          :disabled="loading"
          type="button"
          class="btn-secondary min-h-[40px]"
        >
          <ui-icon name="refresh" size="sm" :class="{ 'animate-spin': loading }" />
          <span>{{ loading ? 'Actualizando...' : 'Actualizar datos' }}</span>
        </button>
      </div>
    </div>

    <!-- Error Notice -->
    <div
      v-if="loadError"
      role="alert"
      class="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 px-4 py-3 rounded-xl text-sm flex items-center justify-between gap-4 print:hidden"
    >
      <span>{{ loadError }}</span>
      <button type="button" @click="fetchData" class="text-xs font-semibold underline cursor-pointer">Reintentar</button>
    </div>

    <!-- Native Vector PDF Center (PDFKit — zero screenshots, crisp selectable typography) -->
    <section aria-label="Reportes PDF Vectoriales Oficiales" class="surface-card p-5 space-y-4 print:hidden">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div class="flex items-center gap-2.5">
          <ui-icon name="document" size="md" class="text-slate-700 dark:text-slate-300" />
          <div>
            <h2 class="text-base font-semibold font-display text-slate-900 dark:text-slate-50">
              Reportes PDF Vectoriales Oficiales
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Generados nativamente en servidor (PDFKit) con texto seleccionable, escudos oficiales y código DEA S0098D0101.
            </p>
          </div>
        </div>
        <span class="text-[11px] font-semibold px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 self-start">
          Motor Vectorial Nativo
        </span>
      </div>

      <div v-if="vectorPdfError" class="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs">
        {{ vectorPdfError }}
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <button
          type="button"
          @click="openDirectVectorStudio('/reports-pdf/schedule', { view: 'teacher_media', academic_year: activeYearName }, 'Horario · Educación Media General', 'Horario_Media_SantaLuisa.pdf')"
          class="text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-between gap-3 cursor-pointer"
        >
          <div>
            <p class="text-xs font-bold text-slate-900 dark:text-white">Horario · Educación Media General</p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Vista previa, editar, imprimir y descargar PDF + QR</p>
          </div>
          <ui-icon name="eye" size="sm" class="text-slate-600 dark:text-slate-300 shrink-0" />
        </button>

        <button
          type="button"
          @click="openDirectVectorStudio('/reports-pdf/schedule', { view: 'teacher_primaria', academic_year: activeYearName }, 'Horario · Inicial y Primaria', 'Horario_Primaria_SantaLuisa.pdf')"
          class="text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-between gap-3 cursor-pointer"
        >
          <div>
            <p class="text-xs font-bold text-slate-900 dark:text-white">Horario · Inicial y Primaria</p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Preescolar a 6to Grado · Acto Cívico, Recesos + QR</p>
          </div>
          <ui-icon name="eye" size="sm" class="text-slate-600 dark:text-slate-300 shrink-0" />
        </button>

        <button
          type="button"
          @click="openDirectVectorStudio('/reports-pdf/schedule', { view: 'blank_media', academic_year: activeYearName }, 'Borrador en Blanco · Media General', 'Borrador_Disponibilidad_Media.pdf')"
          class="text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-between gap-3 cursor-pointer"
        >
          <div>
            <p class="text-xs font-bold text-slate-900 dark:text-white">Borrador en Blanco · Media General</p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Cuadrícula limpia para planificar a lápiz + QR</p>
          </div>
          <ui-icon name="eye" size="sm" class="text-slate-600 dark:text-slate-300 shrink-0" />
        </button>

        <button
          type="button"
          @click="openDirectVectorStudio('/reports-pdf/schedule', { view: 'blank_primaria', academic_year: activeYearName }, 'Borrador en Blanco · Inicial y Primaria', 'Borrador_Disponibilidad_Primaria.pdf')"
          class="text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-between gap-3 cursor-pointer"
        >
          <div>
            <p class="text-xs font-bold text-slate-900 dark:text-white">Borrador en Blanco · Inicial y Primaria</p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Disponibilidad docente Preescolar–6to Grado + QR</p>
          </div>
          <ui-icon name="eye" size="sm" class="text-slate-600 dark:text-slate-300 shrink-0" />
        </button>

        <button
          v-if="isAdminOrControl"
          type="button"
          data-testid="download-commercial-proposal-pdf-btn"
          @click="openDirectVectorStudio('/reports-pdf/commercial-proposal', {}, 'Propuesta Comercial y Costos SaaS', 'Propuesta_Comercial_SaaS_SantaLuisa_2026.pdf')"
          class="text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-between gap-3 cursor-pointer"
        >
          <div>
            <p class="text-xs font-bold text-slate-900 dark:text-white">Propuesta Comercial y Costos SaaS</p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Vista previa ejecutiva VPS vs AWS Amplify + QR</p>
          </div>
          <ui-icon name="eye" size="sm" class="text-slate-600 dark:text-slate-300 shrink-0" />
        </button>
      </div>
    </section>

    <!-- KPI Strip: Real Institutional Demographics & Solvency (Restricted to Admin / Control de Estudios / Coordinator) -->
    <section v-if="isAdminOrControl" aria-label="Estadísticas demográficas y financieras" class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 print:hidden">
      <!-- 1. Estudiantes por género -->
      <div class="surface-card p-5 flex flex-col justify-between space-y-3">
        <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
          <span class="text-sm font-medium">Estudiantes activos</span>
          <ui-icon name="students" size="md" />
        </div>
        <p class="text-3xl font-semibold font-display text-slate-900 dark:text-slate-50 tabular-nums">
          {{ studentsList.length }}
        </p>
        <div class="space-y-1.5">
          <div class="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
            <div class="bg-blue-900 dark:bg-blue-500 h-full" :style="{ width: `${studentGenderStats.malePct}%` }" />
            <div class="bg-amber-600 dark:bg-amber-400 h-full" :style="{ width: `${studentGenderStats.femalePct}%` }" />
          </div>
          <div class="flex justify-between text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            <span>Varones: <strong>{{ studentGenderStats.male }}</strong> ({{ studentGenderStats.malePct }}%)</span>
            <span>Hembras: <strong>{{ studentGenderStats.female }}</strong> ({{ studentGenderStats.femalePct }}%)</span>
          </div>
        </div>
      </div>

      <!-- 2. Personal total -->
      <div class="surface-card p-5 flex flex-col justify-between space-y-3">
        <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
          <span class="text-sm font-medium">Docentes y personal</span>
          <ui-icon name="teachers" size="md" />
        </div>
        <p class="text-3xl font-semibold font-display text-slate-900 dark:text-slate-50 tabular-nums">
          {{ totalStaffCount }}
        </p>
        <div class="flex justify-between text-xs text-slate-600 dark:text-slate-300 tabular-nums border-t border-slate-100 dark:border-slate-800 pt-2">
          <span>Docentes: <strong>{{ teachersList.length }}</strong></span>
          <span>Admin/Obrero: <strong>{{ staffList.length }}</strong></span>
        </div>
      </div>

      <!-- 3. Edad promedio real y antigüedad -->
      <div class="surface-card p-5 flex flex-col justify-between space-y-3">
        <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
          <span class="text-sm font-medium">Edad promedio alumnos</span>
          <ui-icon name="calendar" size="md" />
        </div>
        <p class="text-3xl font-semibold font-display text-slate-900 dark:text-slate-50 tabular-nums">
          {{ studentAgeStats.avgAge }}
          <span class="text-xs font-normal text-slate-500 dark:text-slate-400">años</span>
        </p>
        <div class="flex justify-between text-xs text-slate-600 dark:text-slate-300 tabular-nums border-t border-slate-100 dark:border-slate-800 pt-2">
          <span>≤12 años: <strong>{{ studentAgeStats.primaria }}</strong></span>
          <span>13+ años: <strong>{{ studentAgeStats.media }}</strong></span>
        </div>
      </div>

      <!-- 4. Recaudación verificada y antigüedad laboral -->
      <div class="surface-card p-5 flex flex-col justify-between space-y-3">
        <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
          <span class="text-sm font-medium">Recaudación verificada</span>
          <ui-icon name="finance" size="md" />
        </div>
        <p class="text-3xl font-semibold font-display text-emerald-700 dark:text-emerald-400 tabular-nums">
          ${{ formatMoney(financeStats.verifiedUsd) }}
        </p>
        <div class="flex justify-between text-xs text-slate-600 dark:text-slate-300 tabular-nums border-t border-slate-100 dark:border-slate-800 pt-2">
          <span>Pendiente: <strong>${{ formatMoney(financeStats.pendingUsd) }}</strong></span>
          <span>Antig. prom.: <strong>{{ staffTenureStats.avgYears }}a</strong></span>
        </div>
      </div>
    </section>

    <!-- Visual Analytics Charts (Real SVG Charts) -->
    <section class="grid grid-cols-1 lg:grid-cols-12 gap-5 print:hidden">
      <div class="lg:col-span-7">
        <ui-chart
          title="Volumen de registros por módulo"
          subtitle="Conteo real en base de datos para auditoría institucional"
          type="bar"
          :data="moduleVolumeChartData"
        />
      </div>
      <div class="lg:col-span-5">
        <ui-chart
          title="Distribución de asistencia y cobranzas"
          subtitle="Resumen operativo del período activo"
          type="horizontal-bar"
          :data="operationalBreakdownData"
        />
      </div>
    </section>

    <!-- 10 Official Report Modules Grid -->
    <section aria-label="Catálogo de reportes oficiales" class="space-y-3 print:hidden">
      <div class="flex items-center justify-between">
        <h2 class="text-base font-semibold font-display text-slate-900 dark:text-slate-50">
          Reportes oficiales disponibles
        </h2>
        <span class="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {{ reportModules.length }} módulos conectados
        </span>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <article
          v-for="mod in reportModules"
          :key="mod.key"
          class="surface-card glass-card-hover p-5 flex flex-col justify-between gap-4"
        >
          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <div class="w-9 h-9 rounded-lg text-slate-700 dark:text-slate-200 flex items-center justify-center">
                <ui-icon :name="mod.icon" size="md" />
              </div>
              <span class="px-2.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-md text-xs font-medium tabular-nums">
                {{ mod.count }} registros
              </span>
            </div>

            <h3 class="text-base font-semibold font-display text-slate-900 dark:text-slate-50 leading-snug">
              {{ mod.title }}
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {{ mod.description }}
            </p>
          </div>

          <div class="pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <button
              @click="openReportModal(mod.key)"
              type="button"
              class="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-900 dark:text-blue-400 hover:underline cursor-pointer min-h-[36px]"
            >
              <span>Generar reporte</span>
              <ui-icon name="arrowRight" size="xs" />
            </button>

            <div class="flex items-center gap-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
              <span class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">PDF</span>
              <span class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">XLS</span>
              <span class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">DOC</span>
            </div>
          </div>
        </article>
      </div>
    </section>

    <!-- Report Preview & Multi-Format Export Modal -->
    <div
      v-if="isReportModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-slate-950/70 backdrop-blur-xs overflow-y-auto print:p-0 print:bg-white print:static"
      role="dialog"
      aria-modal="true"
      :aria-label="activeModalTitle"
    >
      <div class="bg-white dark:bg-[#111827] text-slate-800 dark:text-slate-100 rounded-xl p-4 sm:p-6 max-w-6xl w-full shadow-2xl border border-slate-200 dark:border-slate-800 my-auto print:border-none print:shadow-none print:p-0 print:max-w-none">
        <!-- Modal Toolbar -->
        <div class="flex flex-col lg:flex-row items-start lg:items-center justify-between pb-4 mb-4 border-b border-slate-200 dark:border-slate-800 gap-3 print:hidden">
          <div>
            <div class="flex items-center gap-2">
              <span class="text-xs font-medium text-amber-700 dark:text-amber-400">
                Previsualización oficial
              </span>
              <span class="font-mono text-[11px] px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-slate-600 dark:text-slate-300">
                {{ activeReportCode }}
              </span>
            </div>
            <h2 class="text-lg sm:text-xl font-semibold font-display text-slate-900 dark:text-white mt-0.5">
              {{ activeModalTitle }}
            </h2>
          </div>

          <div class="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <button
              @click="generateAiReportSummary"
              :disabled="aiSummaryLoading"
              type="button"
              class="btn-secondary text-xs px-3 py-2 min-h-[38px]"
              title="Generar síntesis ejecutiva con Gemini API para incluir en el reporte"
            >
              <ui-icon :name="aiSummaryLoading ? 'loader' : 'sparkles'" size="sm" :class="{ 'animate-spin': aiSummaryLoading }" />
              <span>{{ aiSummaryLoading ? 'Sintetizando...' : 'Resumen IA' }}</span>
            </button>

            <button
              @click="openCustomReportStudio"
              type="button"
              data-testid="open-pdf-studio-btn"
              class="btn-secondary text-xs px-3 py-2 min-h-[38px]"
              title="Editar título, observaciones, orientación, firmantes y ver vista previa PDF con QR"
            >
              <ui-icon name="edit" size="sm" />
              <span>Editar / Preview PDF</span>
            </button>

            <button
              @click="triggerPrint"
              :disabled="vectorDownloading !== null"
              type="button"
              class="btn-secondary text-xs px-3 py-2 min-h-[38px]"
            >
              <ui-icon :name="vectorDownloading === 'print_report' ? 'loader' : 'print'" size="sm" :class="{ 'animate-spin': vectorDownloading === 'print_report' }" />
              <span>Imprimir PDF</span>
            </button>

            <button
              @click="downloadReportPdf"
              :disabled="vectorDownloading !== null"
              type="button"
              class="btn-primary text-xs px-3.5 py-2 min-h-[38px]"
            >
              <ui-icon :name="vectorDownloading === 'custom_report' ? 'loader' : 'download'" size="sm" :class="{ 'animate-spin': vectorDownloading === 'custom_report' }" />
              <span>{{ vectorDownloading === 'custom_report' ? 'Generando...' : 'Descargar PDF' }}</span>
            </button>

            <button
              @click="handleExportExcel"
              type="button"
              class="px-3 py-2 min-h-[38px] bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ui-icon name="boletas" size="sm" />
              <span>Excel</span>
            </button>

            <button
              @click="handleExportWord"
              type="button"
              class="px-3 py-2 min-h-[38px] bg-sky-700 hover:bg-sky-800 text-white rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ui-icon name="fileText" size="sm" />
              <span>Word</span>
            </button>

            <button
              @click="handleExportCsv"
              type="button"
              class="btn-secondary text-xs px-3 py-2 min-h-[38px]"
            >
              CSV
            </button>

            <button
              @click="isReportModalOpen = false"
              type="button"
              aria-label="Cerrar previsualización"
              class="min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ml-auto"
            >
              <ui-icon name="x" size="md" />
            </button>
          </div>
        </div>

        <!-- Dynamic Filter Bar -->
        <div class="bg-slate-50 dark:bg-slate-900/70 p-4 rounded-xl border border-slate-200 dark:border-slate-800 mb-4 print:hidden space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
              <ui-icon name="filter" size="sm" />
              <span>Filtros del reporte</span>
            </span>

            <div class="flex items-center gap-2 text-xs">
              <button
                @click="resetFilters"
                type="button"
                class="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline cursor-pointer"
              >
                Limpiar filtros
              </button>
              <button
                @click="useGraphicBanner = !useGraphicBanner"
                type="button"
                class="px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
              >
                {{ useGraphicBanner ? 'Membrete gráfico' : 'Membrete legal MPPE' }}
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <div>
              <label for="rep-search" class="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Buscar texto</label>
              <input
                id="rep-search"
                v-model.trim="filterQuery"
                type="text"
                placeholder="Nombre, cédula, materia..."
                class="input-field py-1.5 text-xs"
              />
            </div>

            <div>
              <label for="rep-gender" class="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Género</label>
              <select id="rep-gender" v-model="filterGender" class="input-field py-1.5 text-xs">
                <option value="todos">Todos</option>
                <option value="M">Masculino / Varones</option>
                <option value="F">Femenino / Hembras</option>
              </select>
            </div>

            <div>
              <label for="rep-grade" class="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Grado / Nivel</label>
              <select id="rep-grade" v-model="filterGrade" class="input-field py-1.5 text-xs">
                <option value="todos">Todos los grados</option>
                <option v-for="g in availableGrades" :key="g" :value="g">{{ g }}</option>
              </select>
            </div>

            <div>
              <label for="rep-status" class="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Estatus</label>
              <select id="rep-status" v-model="filterStatus" class="input-field py-1.5 text-xs">
                <option value="todos">Todos</option>
                <option value="active">Activo / Verificado / Presente</option>
                <option value="pending">Pendiente / Ausente / Inactivo</option>
              </select>
            </div>

            <div>
              <label for="rep-year" class="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Año escolar</label>
              <select id="rep-year" v-model="filterYear" class="input-field py-1.5 text-xs">
                <option v-for="yr in availableYears" :key="yr" :value="yr">{{ yr }}</option>
              </select>
            </div>
          </div>
        </div>

        <!-- Printable Official Document Sheet -->
        <div
          id="printable-report-sheet"
          class="bg-white text-slate-900 p-5 sm:p-7 rounded-xl border border-slate-200 print:border-none print:p-0 print:m-0"
        >
          <ui-institutional-letterhead
            :compact="false"
            :title="activeModalTitle"
            :subtitle="`Año Escolar ${filterYear} · Distrito Capital · República Bolivariana de Venezuela`"
            :report-code="activeReportCode"
            :use-graphic-banner="useGraphicBanner"
            :metadata="activeReportLetterheadMetadata"
          />

          <!-- Optional AI Executive Narrative Included in Print/PDF -->
          <div
            v-if="aiReportSummary"
            class="mb-4 p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1.5 no-break-inside"
          >
            <div class="flex items-center justify-between gap-2">
              <p class="font-semibold text-blue-900">
                Síntesis ejecutiva ({{ aiReportSummary.mode === 'gemini_interactions_api' ? 'Gemini API' : 'Analítica PostgreSQL' }})
              </p>
              <button
                type="button"
                @click="aiReportSummary = null"
                class="text-slate-400 hover:text-slate-700 print:hidden cursor-pointer"
                aria-label="Quitar resumen IA"
              >
                <ui-icon name="x" size="xs" />
              </button>
            </div>
            <p class="text-slate-700 leading-relaxed">{{ aiReportSummary.summary }}</p>
          </div>

          <!-- Document Summary Bar -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 bg-slate-50 rounded-lg mb-4 text-xs border border-slate-200 tabular-nums">
            <div>
              <span class="text-slate-500 block text-[11px]">Módulo</span>
              <span class="font-semibold text-slate-900">{{ activeModuleTitleShort }}</span>
            </div>
            <div>
              <span class="text-slate-500 block text-[11px]">Año escolar</span>
              <span class="font-semibold text-slate-900">{{ filterYear }}</span>
            </div>
            <div>
              <span class="text-slate-500 block text-[11px]">Filtro aplicado</span>
              <span class="font-semibold text-slate-900">{{ filterSummaryText }}</span>
            </div>
            <div>
              <span class="text-slate-500 block text-[11px]">Registros reales</span>
              <span class="font-semibold text-blue-900">{{ filteredReportRows.length }}</span>
            </div>
          </div>

          <!-- Data Table -->
          <div class="overflow-x-auto rounded-lg border border-slate-300 mb-6 print:overflow-visible">
            <table class="w-full text-left text-xs border-collapse tabular-nums">
              <thead class="bg-slate-100 text-slate-800 font-semibold border-b-2 border-slate-300">
                <tr>
                  <th v-for="col in currentReportColumns" :key="col.key" class="p-2.5 border-r border-slate-200 last:border-r-0">
                    {{ col.label }}
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200">
                <tr v-if="filteredReportRows.length === 0">
                  <td :colspan="currentReportColumns.length" class="p-6 text-center text-slate-500">
                    No existen registros en base de datos para los filtros seleccionados.
                  </td>
                </tr>
                <tr
                  v-for="(row, idx) in filteredReportRows"
                  :key="idx"
                  :class="idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'"
                >
                  <td v-for="col in currentReportColumns" :key="col.key" class="p-2.5 border-r border-slate-100 last:border-r-0">
                    <span :class="{ 'font-semibold text-slate-900': col.isBold }">
                      {{ row[col.key] ?? '—' }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Dynamic Institutional Signers -->
          <div class="signature-block grid grid-cols-2 sm:grid-cols-3 gap-6 pt-6 mt-4 border-t border-slate-300 text-center text-xs">
            <div>
              <div class="border-t border-slate-800 w-36 mx-auto mb-1.5" />
              <p class="font-semibold text-slate-900">{{ coordinatorSignerName }}</p>
              <p class="text-[11px] text-slate-500">Control de Estudios y Evaluación</p>
            </div>
            <div>
              <div class="border-t border-slate-800 w-36 mx-auto mb-1.5" />
              <p class="font-semibold text-slate-900">{{ principalSignerName }}</p>
              <p class="text-[11px] text-slate-500">Dirección General</p>
            </div>
            <div class="hidden sm:block">
              <div class="w-32 h-14 border border-dashed border-slate-400 rounded-lg mx-auto flex items-center justify-center p-1">
                <span class="text-[10px] text-slate-500 font-medium text-center leading-tight">
                  Sello institucional
                </span>
              </div>
              <p class="text-[11px] text-slate-500 mt-1">{{ institution.name || 'U.E. Colegio Santa Luisa' }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Live Editable Vector PDF Studio Modal -->
    <ui-pdf-studio-modal
      :open="studioOpen"
      :config="studioConfig"
      @close="studioOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useApi } from '~/composables/useApi'
import { useAuthStore } from '~/stores/auth'
import { usePdfExport } from '~/composables/usePdfExport'
import { useVectorPdf } from '~/composables/useVectorPdf'
import { useInstitution } from '~/composables/useInstitution'
import { exportToExcel, exportToWord, exportToCsv } from '~/utils/exportFormats'

import { useLanguage } from '~/composables/useLanguage'

const { t } = useLanguage()
const api = useApi()
const authStore = useAuthStore()
const {
  downloadingKey: vectorDownloading,
  pdfError: vectorPdfError,
  downloadVectorPdf,
  postDownloadVectorPdf,
  postPrintVectorPdf
} = useVectorPdf()
const { institution, fetchInstitution } = useInstitution()

const studioOpen = ref(false)
const studioConfig = ref<any>(null)

const isAdminOrControl = computed(() => ['admin', 'control_estudio', 'coordinator'].includes(authStore.user?.role || ''))

const loading = ref(false)
const loadError = ref('')

// Real PostgreSQL collections (zero fake fallback seeds)
const studentsList = ref<any[]>([])
const teachersList = ref<any[]>([])
const staffList = ref<any[]>([])
const parentsList = ref<any[]>([])
const subjectsList = ref<any[]>([])
const attendanceRecords = ref<any[]>([])
const gradesRecords = ref<any[]>([])
const schedulesList = ref<any[]>([])
const planningsList = ref<any[]>([])
const paymentsList = ref<any[]>([])
const academicYearsList = ref<any[]>([])

// Modal & filter state
const isReportModalOpen = ref(false)
const selectedModule = ref('students')
const useGraphicBanner = ref(false)
const filterQuery = ref('')
const filterGender = ref('todos')
const filterGrade = ref('todos')
const filterStatus = ref('todos')
const filterYear = ref('2026-2027')

// Gemini AI narrative summary state
const aiSummaryLoading = ref(false)
const aiReportSummary = ref<any>(null)

const normalizeGender = (val: any): 'M' | 'F' | '' => {
  const s = String(val || '').trim().toLowerCase()
  if (['m', 'male', 'masculino', 'varon', 'varón', 'hombre'].includes(s)) return 'M'
  if (['f', 'female', 'femenino', 'hembra', 'mujer'].includes(s)) return 'F'
  return ''
}

const activeYearName = computed(() => {
  const current = academicYearsList.value.find(y => y.is_current) || academicYearsList.value[0]
  return current?.name || '2026-2027'
})

const availableYears = computed(() => {
  const names = academicYearsList.value.map(y => y.name).filter(Boolean)
  return names.length ? [...new Set(names)] : ['2026-2027']
})

const availableGrades = computed(() => {
  const set = new Set<string>()
  for (const s of studentsList.value) {
    if (s.grade) set.add(String(s.grade))
  }
  for (const sc of schedulesList.value) {
    if (sc.grade) set.add(String(sc.grade))
  }
  return Array.from(set).sort()
})

const principalSignerName = computed(() => institution.value?.principal_name || 'Dirección General')
const coordinatorSignerName = computed(() => institution.value?.academic_coordinator || 'Coordinación de Control de Estudios')

const studentGenderStats = computed(() => {
  const total = studentsList.value.length
  const male = studentsList.value.filter(s => normalizeGender(s.gender) === 'M').length
  const female = studentsList.value.filter(s => normalizeGender(s.gender) === 'F').length
  return {
    male,
    female,
    malePct: total > 0 ? Math.round((male / total) * 100) : 0,
    femalePct: total > 0 ? Math.round((female / total) * 100) : 0
  }
})

const totalStaffCount = computed(() => teachersList.value.length + staffList.value.length)

const calculateAge = (dob?: string): number | null => {
  if (!dob) return null
  const birth = new Date(dob)
  if (isNaN(birth.getTime())) return null
  const diff = Date.now() - birth.getTime()
  const years = Math.floor(diff / (1000 * 60 * 60 * 24 * 365.25))
  return years >= 0 && years <= 100 ? years : null
}

const calculateYearsOfService = (hireDate?: string): number | null => {
  if (!hireDate) return null
  const hired = new Date(hireDate)
  if (isNaN(hired.getTime())) return null
  const diff = Date.now() - hired.getTime()
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24 * 365.25)))
}

const studentAgeStats = computed(() => {
  let primaria = 0
  let media = 0
  let sum = 0
  let counted = 0
  for (const s of studentsList.value) {
    const age = calculateAge(s.date_of_birth)
    if (age === null) continue
    sum += age
    counted++
    if (age <= 12) primaria++
    else media++
  }
  return {
    avgAge: counted > 0 ? (sum / counted).toFixed(1) : '—',
    primaria,
    media
  }
})

const staffTenureStats = computed(() => {
  const all = [...teachersList.value, ...staffList.value]
  let sum = 0
  let counted = 0
  for (const item of all) {
    const yrs = calculateYearsOfService(item.hire_date)
    if (yrs === null) continue
    sum += yrs
    counted++
  }
  return {
    avgYears: counted > 0 ? (sum / counted).toFixed(1) : '—'
  }
})

const financeStats = computed(() => {
  let verifiedUsd = 0
  let pendingUsd = 0
  for (const p of paymentsList.value) {
    const amt = Number(p.amount || 0)
    const st = String(p.status || '').toLowerCase()
    if (['verificado', 'aprobado', 'pagado', 'paid'].includes(st)) verifiedUsd += amt
    else if (['pendiente', 'pending'].includes(st)) pendingUsd += amt
  }
  return {
    verifiedUsd,
    pendingUsd
  }
})

const reportModules = computed(() => [
  {
    key: 'students',
    title: 'Nómina general de estudiantes',
    icon: 'students',
    count: studentsList.value.length,
    description: 'Matrícula activa real con cédula, grado, sección, género, edad calculada y estatus.'
  },
  {
    key: 'teachers',
    title: 'Nómina de docentes',
    icon: 'teachers',
    count: teachersList.value.length,
    description: 'Plantel docente con especialidad, departamento, fecha de ingreso y años de servicio.'
  },
  {
    key: 'staff',
    title: 'Personal administrativo y obrero',
    icon: 'staff',
    count: staffList.value.length,
    description: 'Trabajadores administrativos, secretaría y apoyo con cargo, área y estatus laboral.'
  },
  {
    key: 'parents',
    title: 'Directorio de representantes',
    icon: 'parents',
    count: parentsList.value.length,
    description: 'Padres y tutores legales con documento, teléfono de contacto, correo y parentesco.'
  },
  {
    key: 'finance',
    title: 'Finanzas, recaudación y pagos',
    icon: 'finance',
    count: paymentsList.value.length,
    description: 'Consolidado de pagos reportados y verificados en USD/VES, referencia bancaria y estatus.'
  },
  {
    key: 'grades',
    title: 'Calificaciones y rendimiento',
    icon: 'grades',
    count: gradesRecords.value.length,
    description: 'Actas de calificaciones registradas en escala dual MPPE con porcentaje y aprobación.'
  },
  {
    key: 'attendance',
    title: 'Control de asistencia',
    icon: 'attendance',
    count: attendanceRecords.value.length,
    description: 'Registro de asistencias, inasistencias, retrasos y justificaciones por fecha.'
  },
  {
    key: 'schedules',
    title: 'Distribución de horarios',
    icon: 'schedules',
    count: schedulesList.value.length,
    description: 'Bloques horarios asignados por grado, sección, materia, docente y aula.'
  },
  {
    key: 'subjects',
    title: 'Malla curricular y materias',
    icon: 'subjects',
    count: subjectsList.value.length,
    description: 'Asignaturas configuradas bajo normativa MPPE con código, nivel y carga semanal.'
  },
  {
    key: 'planning',
    title: 'Planificación pedagógica',
    icon: 'planning',
    count: planningsList.value.length,
    description: 'Planes de lapso y evaluaciones docentes con estado de revisión y aprobación.'
  }
])

const moduleVolumeChartData = computed(() => [
  { label: 'Estudiantes', value: studentsList.value.length },
  { label: 'Docentes', value: teachersList.value.length },
  { label: 'Personal', value: staffList.value.length },
  { label: 'Familias', value: parentsList.value.length },
  { label: 'Materias', value: subjectsList.value.length },
  { label: 'Pagos', value: paymentsList.value.length },
  { label: 'Notas', value: gradesRecords.value.length },
  { label: 'Asistencia', value: attendanceRecords.value.length }
])

const operationalBreakdownData = computed(() => {
  const present = attendanceRecords.value.filter(a => a.status === 'present').length
  const absent = attendanceRecords.value.filter(a => a.status === 'absent').length
  const verifiedPay = paymentsList.value.filter(p => ['verificado', 'aprobado', 'pagado', 'paid'].includes(String(p.status || '').toLowerCase())).length
  const pendingPay = paymentsList.value.filter(p => ['pendiente', 'pending'].includes(String(p.status || '').toLowerCase())).length
  return [
    { label: 'Asistencias presentes', value: present, accentClass: 'bg-emerald-600 dark:bg-emerald-500' },
    { label: 'Inasistencias registradas', value: absent, accentClass: 'bg-rose-600 dark:bg-rose-500' },
    { label: 'Pagos verificados', value: verifiedPay, accentClass: 'bg-blue-900 dark:bg-blue-500' },
    { label: 'Pagos pendientes', value: pendingPay, accentClass: 'bg-amber-600 dark:bg-amber-400' }
  ]
})

const currentReportMeta = computed(() => {
  const found = reportModules.value.find(m => m.key === selectedModule.value)
  return found || reportModules.value[0]
})

const activeModalTitle = computed(() => currentReportMeta.value?.title || 'Reporte Oficial')
const activeModuleTitleShort = computed(() => activeModalTitle.value.split(' ').slice(0, 2).join(' '))
const activeReportCode = computed(() => `SL-${selectedModule.value.toUpperCase().slice(0, 4)}-${filterYear.value.replace('-', '')}`)

const filterSummaryText = computed(() => {
  const parts: string[] = []
  if (filterGender.value !== 'todos') parts.push(`Género ${filterGender.value}`)
  if (filterGrade.value !== 'todos') parts.push(filterGrade.value)
  if (filterStatus.value !== 'todos') parts.push(filterStatus.value === 'active' ? 'Activos/Verificados' : 'Pendientes')
  if (filterQuery.value) parts.push(`"${filterQuery.value}"`)
  return parts.length ? parts.join(' · ') : 'Sin restricciones'
})

const activeReportLetterheadMetadata = computed(() => [
  { label: 'Módulo', value: activeModalTitle.value },
  { label: 'Año Escolar', value: filterYear.value },
  { label: 'Registros', value: String(filteredReportRows.value.length) }
])

const currentReportColumns = computed(() => {
  switch (selectedModule.value) {
    case 'students':
      return [
        { key: 'code', label: 'Código / Cédula', isBold: true },
        { key: 'full_name', label: 'Estudiante', isBold: true },
        { key: 'gender_label', label: 'Género' },
        { key: 'age', label: 'Edad' },
        { key: 'grade_section', label: 'Grado / Sección' },
        { key: 'status', label: 'Estatus' }
      ]
    case 'teachers':
      return [
        { key: 'code', label: 'ID', isBold: true },
        { key: 'full_name', label: 'Docente', isBold: true },
        { key: 'specialization', label: 'Especialidad' },
        { key: 'gender_label', label: 'Género' },
        { key: 'tenure', label: 'Antigüedad' },
        { key: 'status', label: 'Estatus' }
      ]
    case 'staff':
      return [
        { key: 'code', label: 'ID', isBold: true },
        { key: 'full_name', label: 'Trabajador', isBold: true },
        { key: 'position', label: 'Cargo' },
        { key: 'department', label: 'Departamento' },
        { key: 'tenure', label: 'Antigüedad' },
        { key: 'status', label: 'Estatus' }
      ]
    case 'parents':
      return [
        { key: 'national_id', label: 'Cédula', isBold: true },
        { key: 'full_name', label: 'Representante', isBold: true },
        { key: 'relationship', label: 'Parentesco' },
        { key: 'phone', label: 'Teléfono' },
        { key: 'email', label: 'Correo' }
      ]
    case 'finance':
      return [
        { key: 'date', label: 'Fecha' },
        { key: 'payer', label: 'Pagador', isBold: true },
        { key: 'reference', label: 'Referencia' },
        { key: 'method', label: 'Método' },
        { key: 'amount', label: 'Monto (USD)', isBold: true },
        { key: 'status', label: 'Estatus' }
      ]
    case 'grades':
      return [
        { key: 'student', label: 'Estudiante', isBold: true },
        { key: 'subject', label: 'Asignatura' },
        { key: 'exam', label: 'Evaluación' },
        { key: 'score', label: 'Calificación', isBold: true },
        { key: 'percentage', label: '%' },
        { key: 'status', label: 'Resultado' }
      ]
    case 'attendance':
      return [
        { key: 'date', label: 'Fecha' },
        { key: 'student', label: 'Estudiante', isBold: true },
        { key: 'status', label: 'Estado' },
        { key: 'remarks', label: 'Observaciones' }
      ]
    case 'schedules':
      return [
        { key: 'day', label: 'Día', isBold: true },
        { key: 'time', label: 'Horario' },
        { key: 'grade_section', label: 'Grado / Sección' },
        { key: 'subject', label: 'Asignatura', isBold: true },
        { key: 'teacher', label: 'Docente' }
      ]
    case 'subjects':
      return [
        { key: 'code', label: 'Código', isBold: true },
        { key: 'name', label: 'Asignatura', isBold: true },
        { key: 'level', label: 'Nivel / Grado' },
        { key: 'hours', label: 'Horas/Sem' }
      ]
    default:
      return [
        { key: 'title', label: 'Planificación', isBold: true },
        { key: 'subject', label: 'Asignatura' },
        { key: 'period', label: 'Lapso' },
        { key: 'status', label: 'Estatus' }
      ]
  }
})

const rawModuleRows = computed(() => {
  switch (selectedModule.value) {
    case 'students':
      return studentsList.value.map(s => {
        const g = normalizeGender(s.gender)
        const age = calculateAge(s.date_of_birth)
        return {
          code: s.national_id || s.student_id || `#${s.id}`,
          full_name: s.full_name || `${s.first_name || ''} ${s.last_name || ''}`.trim(),
          gender: g,
          gender_label: g === 'M' ? 'Masculino' : (g === 'F' ? 'Femenino' : '—'),
          age: age !== null ? `${age} años` : '—',
          grade: s.grade || '',
          grade_section: [s.grade, s.section].filter(Boolean).join(' - ') || 'Sin asignar',
          status: s.status || 'active',
          _active: (s.status || 'active') === 'active'
        }
      })
    case 'teachers':
      return teachersList.value.map(t => {
        const g = normalizeGender(t.gender)
        const yrs = calculateYearsOfService(t.hire_date)
        return {
          code: t.employee_id || `DOC-${t.id}`,
          full_name: `${t.first_name || ''} ${t.last_name || ''}`.trim(),
          specialization: t.specialization || t.department || 'General',
          gender: g,
          gender_label: g === 'M' ? 'Masculino' : (g === 'F' ? 'Femenino' : '—'),
          tenure: yrs !== null ? `${yrs} años` : '—',
          status: t.status || 'active',
          _active: (t.status || 'active') === 'active'
        }
      })
    case 'staff':
      return staffList.value.map(st => {
        const g = normalizeGender(st.gender)
        const yrs = calculateYearsOfService(st.hire_date)
        return {
          code: st.employee_id || `STF-${st.id}`,
          full_name: `${st.first_name || ''} ${st.last_name || ''}`.trim(),
          position: st.position_title || st.category || 'Personal',
          department: st.department || 'General',
          gender: g,
          tenure: yrs !== null ? `${yrs} años` : '—',
          status: st.status || 'active',
          _active: (st.status || 'active') === 'active'
        }
      })
    case 'parents':
      return parentsList.value.map(p => ({
        national_id: p.national_id || '—',
        full_name: `${p.first_name || ''} ${p.last_name || ''}`.trim(),
        relationship: p.relationship || 'Representante',
        phone: p.phone_mobile || p.phone_home || '—',
        email: p.email || '—',
        gender: normalizeGender(p.gender),
        _active: true
      }))
    case 'finance':
      return paymentsList.value.map(p => {
        const st = String(p.status || 'pendiente').toLowerCase()
        const isOk = ['verificado', 'aprobado', 'pagado', 'paid'].includes(st)
        return {
          date: formatDate(p.payment_date || p.created_at),
          payer: `${p.payer_first_name || ''} ${p.payer_last_name || ''}`.trim() || '—',
          reference: p.reference_number || '—',
          method: p.payment_type || p.payment_method || '—',
          amount: `$${formatMoney(p.amount)}`,
          status: p.status || 'pendiente',
          _active: isOk
        }
      })
    case 'grades':
      return gradesRecords.value.map(g => ({
        student: `${g.student_first_name || ''} ${g.student_last_name || ''}`.trim() || `#${g.student_id}`,
        subject: g.subject_name || '—',
        exam: g.exam_title || 'Evaluación',
        score: `${g.marks_obtained ?? 0} / ${g.total_marks ?? 20}`,
        percentage: g.percentage !== undefined && g.percentage !== null ? `${Number(g.percentage).toFixed(0)}%` : '—',
        status: g.is_passed === false ? 'Reprobado' : 'Aprobado',
        _active: g.is_passed !== false
      }))
    case 'attendance':
      return attendanceRecords.value.map(a => ({
        date: formatDate(a.attendance_date || a.created_at),
        student: a.student_name || `${a.student_first_name || ''} ${a.student_last_name || ''}`.trim() || `Estudiante #${a.student_id}`,
        status: a.status || '—',
        remarks: a.remarks || '—',
        _active: ['present', 'excused'].includes(String(a.status || '').toLowerCase())
      }))
    case 'schedules':
      return schedulesList.value.map(sc => ({
        day: sc.day_of_week || '—',
        time: `${String(sc.start_time || '').slice(0, 5)} - ${String(sc.end_time || '').slice(0, 5)}`,
        grade: sc.grade || '',
        grade_section: [sc.grade, sc.section].filter(Boolean).join(' - ') || '—',
        subject: sc.subject_name || `Materia #${sc.subject_id || ''}`,
        teacher: `${sc.teacher_first_name || ''} ${sc.teacher_last_name || ''}`.trim() || '—',
        _active: true
      }))
    case 'subjects':
      return subjectsList.value.map(sb => ({
        code: sb.code || `SUB-${sb.id}`,
        name: sb.name || '—',
        level: sb.grade_level || sb.level || 'MPPE',
        hours: sb.hours_per_week ? `${sb.hours_per_week} h` : '—',
        _active: sb.is_active !== false
      }))
    default:
      return planningsList.value.map(pl => ({
        title: pl.title || pl.topic || `Plan #${pl.id}`,
        subject: pl.subject_name || pl.subject || '—',
        period: pl.term_name || pl.period || 'Lapso',
        status: pl.status || 'activo',
        _active: !['borrador', 'pendiente', 'rechazado'].includes(String(pl.status || '').toLowerCase())
      }))
  }
})

const filteredReportRows = computed(() => {
  return rawModuleRows.value.filter((row: any) => {
    if (filterGender.value !== 'todos' && row.gender && row.gender !== filterGender.value) {
      return false
    }
    if (filterGrade.value !== 'todos' && row.grade !== undefined && row.grade !== filterGrade.value) {
      return false
    }
    if (filterStatus.value === 'active' && !row._active) {
      return false
    }
    if (filterStatus.value === 'pending' && row._active) {
      return false
    }
    if (filterQuery.value) {
      const needle = filterQuery.value.toLowerCase()
      const hay = Object.values(row).join(' ').toLowerCase()
      if (!hay.includes(needle)) return false
    }
    return true
  })
})

const extractList = (res: any): any[] => {
  if (Array.isArray(res)) return res
  if (Array.isArray(res?.data)) return res.data
  return []
}

const fetchData = async () => {
  loading.value = true
  loadError.value = ''
  try {
    const [
      stdRes, tchRes, stfRes, prtRes, sbjRes,
      attRes, grdRes, schRes, plnRes, payRes, yrRes
    ] = await Promise.all([
      api.get('students', { $limit: 500 }).catch(() => []),
      api.get('teachers', { $limit: 200 }).catch(() => []),
      api.get('staff', { $limit: 200 }).catch(() => []),
      api.get('parents', { $limit: 500 }).catch(() => []),
      api.get('subjects', { $limit: 200 }).catch(() => []),
      api.get('attendance', { $limit: 500 }).catch(() => []),
      api.get('grades', { $limit: 500 }).catch(() => []),
      api.get('schedules', { $limit: 300 }).catch(() => []),
      api.get('academic-plannings', { $limit: 200 }).catch(() => []),
      api.get('payments', { $limit: 500 }).catch(() => []),
      api.get('academic-years').catch(() => [])
    ])

    studentsList.value = extractList(stdRes)
    teachersList.value = extractList(tchRes)
    staffList.value = extractList(stfRes)
    parentsList.value = extractList(prtRes)
    subjectsList.value = extractList(sbjRes)
    attendanceRecords.value = extractList(attRes)
    gradesRecords.value = extractList(grdRes)
    schedulesList.value = extractList(schRes)
    planningsList.value = extractList(plnRes)
    paymentsList.value = extractList(payRes)
    academicYearsList.value = extractList(yrRes)

    filterYear.value = activeYearName.value
  } catch (err: any) {
    loadError.value = err?.data?.message || err?.message || 'Error cargando los datos de reportes.'
  } finally {
    loading.value = false
  }
}

const openReportModal = (moduleKey: string) => {
  selectedModule.value = moduleKey
  aiReportSummary.value = null
  isReportModalOpen.value = true
}

const resetFilters = () => {
  filterQuery.value = ''
  filterGender.value = 'todos'
  filterGrade.value = 'todos'
  filterStatus.value = 'todos'
}

const generateAiReportSummary = async () => {
  aiSummaryLoading.value = true
  try {
    aiReportSummary.value = await api.post('ai-insights', {
      scope: 'report_summary',
      report_context: {
        module: selectedModule.value,
        title: activeModalTitle.value,
        academic_year: filterYear.value,
        total_rows: filteredReportRows.value.length,
        filters: filterSummaryText.value
      }
    })
  } catch (_) {
    aiReportSummary.value = null
  } finally {
    aiSummaryLoading.value = false
  }
}

const buildCustomReportPayload = () => ({
  module_key: selectedModule.value,
  title: activeModalTitle.value,
  subtitle: `Año Escolar ${filterYear.value} · Filtro: ${filterSummaryText.value}`,
  academic_year: filterYear.value,
  report_code: activeReportCode.value,
  orientation: currentReportColumns.value.length >= 6 ? 'landscape' : 'portrait',
  metadata: activeReportLetterheadMetadata.value,
  columns: currentReportColumns.value,
  rows: filteredReportRows.value,
  ai_summary: aiReportSummary.value?.summary || '',
  observations: '',
  coordinator_signer: coordinatorSignerName.value,
  principal_signer: principalSignerName.value,
  include_qr: true,
  include_mppe_logo: true,
  verify_origin: import.meta.client ? window.location.origin : ''
})

const openCustomReportStudio = () => {
  const payload = buildCustomReportPayload()
  studioConfig.value = {
    endpoint: '/reports-pdf/custom-report',
    method: 'POST',
    modalTitle: activeModalTitle.value,
    fallbackFilename: `${activeReportCode.value}.pdf`,
    allowOrientation: true,
    showSigners: true,
    observationsLabel: 'Observaciones / Nota Ejecutiva en el PDF',
    initialDraft: {
      title: payload.title,
      subtitle: payload.subtitle,
      observations: payload.ai_summary || '',
      orientation: payload.orientation,
      coordinator_signer: payload.coordinator_signer,
      principal_signer: payload.principal_signer,
      include_qr: true,
      include_mppe_logo: true
    },
    baseBody: payload
  }
  studioOpen.value = true
}

const openDirectVectorStudio = (endpoint: string, baseParams: Record<string, any>, modalTitle: string, fallbackFilename: string) => {
  studioConfig.value = {
    endpoint,
    method: 'GET',
    modalTitle,
    fallbackFilename,
    allowOrientation: false,
    showSigners: false,
    observationsLabel: 'Nota al pie personalizada (opcional)',
    initialDraft: {
      title: '',
      subtitle: '',
      observations: '',
      include_qr: true,
      include_mppe_logo: true
    },
    baseParams
  }
  studioOpen.value = true
}

const triggerPrint = async () => {
  await postPrintVectorPdf('/reports-pdf/custom-report', buildCustomReportPayload(), 'print_report')
}

const downloadReportPdf = async () => {
  await postDownloadVectorPdf('/reports-pdf/custom-report', buildCustomReportPayload(), `${activeReportCode.value}.pdf`, 'custom_report')
}

const handleExportExcel = () => {
  exportToExcel({
    filename: activeReportCode.value,
    title: activeModalTitle.value,
    subtitle: `Año Escolar ${filterYear.value}`,
    reportCode: activeReportCode.value,
    columns: currentReportColumns.value,
    rows: filteredReportRows.value,
    metadata: activeReportLetterheadMetadata.value,
    institutionName: institution.value?.name
  })
}

const handleExportWord = () => {
  exportToWord({
    filename: activeReportCode.value,
    title: activeModalTitle.value,
    subtitle: `Año Escolar ${filterYear.value}`,
    reportCode: activeReportCode.value,
    columns: currentReportColumns.value,
    rows: filteredReportRows.value,
    metadata: activeReportLetterheadMetadata.value,
    institutionName: institution.value?.name
  })
}

const handleExportCsv = () => {
  exportToCsv({
    filename: activeReportCode.value,
    columns: currentReportColumns.value,
    rows: filteredReportRows.value
  })
}

const formatMoney = (val: any) =>
  Number(val || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const formatDate = (iso?: string) => {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return String(iso)
  return d.toLocaleDateString('es-VE', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

onMounted(async () => {
  await Promise.all([fetchInstitution(), fetchData()])
})
</script>
