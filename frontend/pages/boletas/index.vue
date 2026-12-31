<template>
  <div class="space-y-6 animate-fade-in">
    <!-- Header Section -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 print:hidden">
      <div>
        <div class="flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-2xl flex items-center justify-center text-slate-600 dark:text-slate-300">
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h1 class="text-2xl sm:text-3xl font-black font-display text-slate-850 dark:text-white tracking-tight">
            {{ t('boletasTitle') }}
          </h1>
        </div>
        <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          {{ t('boletasSubtitle') }}
        </p>
      </div>

      <!-- Action Toolbar -->
      <div class="flex flex-wrap items-center gap-2 w-full sm:w-auto">
        <!-- Active child indicator for parents -->
        <div v-if="isParent" class="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/50 text-xs">
          <span class="text-base">{{ isCarlos ? '': ''}}</span>
          <div>
            <span class="font-extrabold text-slate-800 dark:text-slate-100">{{ activeStudent.full_name }}</span>
            <span class="text-[10px] text-amber-700 dark:text-brand-gold font-bold ml-1.5">{{ activeStudent.grade }}</span>
          </div>
        </div>

        <button 
          v-if="canManage"
          data-testid="btn-new-report-card"
          @click="openCreateModal()" 
          type="button"
          class="btn-primary flex-1 sm:flex-none inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl text-xs sm:text-sm"
        >
          <ui-icon name="plus" size="sm" />
          <span>Emitir Nueva Boleta</span>
        </button>

        <button
          @click="openBoletaStudio()"
          :disabled="!isSolvent || !activeReportCard"
          type="button"
          data-testid="btn-preview-boleta-pdf"
          class="btn-secondary px-3.5 py-2.5 rounded-xl text-xs sm:text-sm inline-flex items-center gap-1.5 disabled:opacity-45"
          title="Editar observaciones, diseño y ver vista previa PDF oficial con QR"
        >
          <ui-icon name="eye" size="sm" />
          <span>Preview / Editar PDF</span>
        </button>

        <button 
          @click="triggerPrint()" 
          :disabled="!isSolvent || vectorDownloading !== null"
          type="button"
          class="btn-secondary px-3.5 py-2.5 rounded-xl text-xs sm:text-sm inline-flex items-center gap-1.5 disabled:opacity-45"
          :title="!isSolvent ? 'Impresión bloqueada: El representante no se encuentra solvente' : 'Imprimir Boleta PDF Vectorial'"
        >
          <ui-icon :name="vectorDownloading === 'boleta_print' ? 'loader' : 'print'" size="sm" :class="vectorDownloading === 'boleta_print' ? 'animate-spin' : ''" />
          <span>Imprimir</span>
        </button>

        <button 
          @click="downloadBoletaPdf()" 
          :disabled="!isSolvent || vectorDownloading !== null"
          type="button"
          class="btn-primary px-3.5 py-2.5 rounded-xl text-xs sm:text-sm inline-flex items-center gap-1.5 disabled:opacity-45"
          title="Descargar boletín oficial en formato PDF vectorial con QR"
        >
          <ui-icon :name="vectorDownloading === 'boleta_dl' ? 'loader' : 'download'" size="sm" :class="vectorDownloading === 'boleta_dl' ? 'animate-spin' : ''" />
          <span>{{ vectorDownloading === 'boleta_dl' ? 'Generando...' : 'Descargar PDF' }}</span>
        </button>
      </div>
    </div>

    <!-- Model Switcher & Grade/Student Selector Toolbar (print:hidden) -->
    <div class="surface-card rounded-2xl p-4 space-y-3 print:hidden">
      <!-- Grade Filter Pills (for staff/teachers with multiple grades) -->
      <div v-if="availableGrades.length > 1" class="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          @click="selectedGradeFilter = 'ALL'"
          data-testid="boleta-grade-tab-all"
          :class="selectedGradeFilter === 'ALL' ? 'btn-primary' : 'btn-secondary'"
          class="px-3 py-1.5 rounded-xl text-[11px] whitespace-nowrap shrink-0"
        >
          Todos ({{ reportCards.length }})
        </button>
        <button
          v-for="g in availableGrades"
          :key="g.name"
          type="button"
          @click="selectedGradeFilter = g.name"
          :data-testid="`boleta-grade-tab-${g.name}`"
          :class="selectedGradeFilter === g.name ? 'btn-primary' : 'btn-secondary'"
          class="px-3 py-1.5 rounded-xl text-[11px] whitespace-nowrap shrink-0"
        >
          {{ g.shortLabel }} ({{ g.count }})
        </button>
      </div>

      <div class="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <!-- Selector de Modelo de Boleta -->
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mr-1">Modelo de Diseño:</span>
          <div class="inline-flex p-1 bg-slate-100 dark:bg-white/10 rounded-xl gap-1">
            <button
              @click="selectedModel = 'moderna'"
              data-testid="btn-model-moderna"
              type="button"
              :class="selectedModel === 'moderna' ? 'btn-primary' : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10 font-semibold'"
              class="px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer"
            >
              Moderna
            </button>
            <button
              @click="selectedModel = 'clasica'"
              data-testid="btn-model-clasica"
              type="button"
              :class="selectedModel === 'clasica' ? 'btn-primary' : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10 font-semibold'"
              class="px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer"
            >
              Clásica Institucional
            </button>
            <button
              @click="selectedModel = 'compacta'"
              data-testid="btn-model-compacta"
              type="button"
              :class="selectedModel === 'compacta' ? 'btn-primary' : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10 font-semibold'"
              class="px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer"
            >
              Compacta
            </button>
          </div>
        </div>

        <!-- Selector de Boleta Activa y Control de Solvencia -->
        <div class="flex flex-wrap items-center gap-2.5">
          <input
            v-if="reportCards.length > 5"
            v-model="studentSearch"
            type="search"
            autocomplete="off"
            placeholder="Buscar estudiante..."
            class="input-field px-3 py-1.5 text-xs w-44"
          />
          <select 
            v-model="selectedReportCardId"
            data-testid="select-student-report-card"
            class="input-field px-3 py-2 text-xs font-semibold max-w-xs cursor-pointer"
          >
            <option v-for="rc in filteredReportCards" :key="rc.id" :value="rc.id">
              {{ rc.student_name || `Estudiante #${rc.student_id}` }} • {{ rc.grade_level }} ({{ rc.period }})
            </option>
          </select>

          <!-- Solvency Status Badge & Admin Actions -->
          <div class="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-white/10">
            <span
              v-if="activeReportCard"
              data-testid="boleta-solvency-badge"
              :class="isSolvent ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30' : 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30'"
              class="px-2.5 py-1 rounded-xl text-xs font-bold border flex items-center gap-1.5"
              :title="isSolvent ? 'El representante está solvente' : 'El representante tiene pagos pendientes (Boleta bloqueada)'"
            >
              <span class="w-2 h-2 rounded-full" :class="isSolvent ? 'bg-emerald-500' : 'bg-rose-500'"></span>
              <span>{{ isSolvent ? 'Solvente' : 'No Solvente' }}</span>
            </span>

            <NuxtLink
              v-if="canManage"
              to="/finance"
              class="btn-secondary px-2.5 py-1 text-xs rounded-lg"
              title="Gestionar solvencia y prórrogas en Finanzas"
            >
              Gestionar Solvencia
            </NuxtLink>

            <!-- Edit and Delete Buttons for active report card (Admin/Control only) -->
            <div v-if="canManage && activeReportCard && activeReportCard.id" class="flex items-center gap-1.5 ml-1">
              <button
                @click="openEditModal()"
                type="button"
                data-testid="btn-edit-report-card"
                class="btn-secondary px-3 py-1 rounded-xl text-xs flex items-center gap-1.5"
                title="Modificar observaciones o notas de la boleta"
              >
                <ui-icon name="edit" size="xs" />
                <span>Editar</span>
              </button>

              <button
                @click="openDeleteModal()"
                type="button"
                data-testid="btn-delete-report-card"
                class="px-3 py-1 rounded-xl border border-rose-200 dark:border-rose-900/40 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                title="Anular y retirar boleta"
              >
                <ui-icon name="trash" size="xs" />
                <span>Anular</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Active Boleta Rendering Container -->
    <div v-if="loading" class="py-16 text-center">
      <div class="inline-block animate-spin rounded-full h-8 w-8 border-4 border-[var(--primary)] border-t-transparent"></div>
      <p class="text-xs text-slate-400 mt-2">Generando modelo de boleta...</p>
    </div>

    <div v-else-if="!activeReportCard" class="bg-white dark:bg-[#111827] rounded-2xl p-12 text-center border border-slate-100 dark:border-white/10">
      <p class="text-4xl mb-2"><ui-icon name="fileText" size="sm" /></p>
      <h3 class="text-base font-bold text-slate-700 dark:text-slate-200">No hay boletas disponibles</h3>
      <p class="text-xs text-slate-400 mt-1">Presiona "Emitir Nueva Boleta" para crear una evaluación formal.</p>
    </div>

    <!-- SI EL REPRESENTANTE / ESTUDIANTE NO ESTÁ SOLVENTE: RESTRICCIÓN ADMINISTRATIVA REAL -->
    <ui-solvency-lock-banner
      v-else-if="!isSolvent"
      :student-name="activeReportCard?.student_name"
      :solvency="activeReportCard?.solvency"
      :role="currentRole"
      module-label="Boletas de Calificaciones"
      class="print:hidden"
    />

    <!-- SI ESTÁ SOLVENTE: RENDERIZA LOS MODELOS DE BOLETA -->
    <div v-else id="boleta-printable-card" class="space-y-6">
      <!-- MODELO 1: MODERNA -->
      <div 
        v-if="selectedModel === 'moderna'"
        class="boleta-paper boleta-themed bg-white text-slate-900 p-6 sm:p-10 rounded-3xl border border-slate-200 border-t-4 border-t-[var(--primary)] shadow-xl max-w-4xl mx-auto print:shadow-none print:border-none print:p-0"
      >
        <!-- Institutional Header -->
        <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-6 mb-6">
          <div class="flex items-center gap-4">
            <img src="/logocolegio.png" alt="U.E Santa Luisa" class="w-16 h-16 object-contain" />
            <div>
              <span class="text-[10px] font-bold uppercase tracking-widest text-[var(--primary)] block">República Bolivariana de Venezuela • MPPE</span>
              <h1 class="text-xl font-black font-display tracking-tight text-slate-900 leading-tight">U.E Colegio "Santa Luisa"</h1>
              <p class="text-xs text-slate-500">Boletín Informativo de Calificaciones • {{ activeReportCard.period }}</p>
              <p class="text-[10px] text-slate-400 font-mono mt-0.5">Código DEA: S0098D0101 • RIF: J-31562801-5</p>
            </div>
          </div>

          <div class="flex items-center gap-3">
            <img src="/logomppe.png" alt="MPPE" class="h-12 object-contain hidden sm:block" />
            <!-- Dynamic QR Code -->
            <div class="flex items-center gap-3 bg-slate-50 p-2.5 rounded-2xl border border-slate-200">
              <ui-qr-code 
                :value="getVerificationUrl(activeReportCard.verification_code)"
                :size="64"
              />
              <div class="text-[10px] leading-tight">
                <p class="font-bold text-slate-800">Verificación Oficial:</p>
                <p class="font-mono text-[var(--primary)] font-bold mt-0.5">{{ activeReportCard.verification_code }}</p>
                <p class="text-slate-400 mt-0.5">Escanea para validar</p>
              </div>
            </div>
          </div>
        </div>

        <!-- Student Dossier Snapshot -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-slate-50 rounded-2xl mb-6 text-xs">
          <div>
            <span class="text-slate-400 uppercase font-bold text-[10px] block">Estudiante:</span>
            <span class="font-bold text-slate-800">{{ activeReportCard.student_name }}</span>
          </div>
          <div>
            <span class="text-slate-400 uppercase font-bold text-[10px] block">Año / Sección:</span>
            <span class="font-bold text-slate-800">{{ activeReportCard.grade_level || '1er Año A' }}</span>
          </div>
          <div>
            <span class="text-slate-400 uppercase font-bold text-[10px] block">Año Escolar:</span>
            <span class="font-bold text-slate-800">{{ activeReportCard.academic_year }}</span>
          </div>
          <div>
            <span class="text-slate-400 uppercase font-bold text-[10px] block">Nivel Educativo:</span>
            <span class="font-bold text-slate-800 capitalize">{{ activeReportCard.education_level }}</span>
          </div>
        </div>

        <!-- Subject Grades Cards (Mobile < md, screen only) -->
        <div class="md:hidden print:hidden space-y-2 mb-6" data-testid="boleta-moderna-mobile-cards">
          <div
            v-for="(g, idx) in gradesList"
            :key="`mb-mod-${idx}`"
            class="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-slate-900 leading-snug">{{ g.subject_name }}</span>
              <div class="flex items-center gap-1.5 flex-shrink-0">
                <span class="inline-block px-2 py-0.5 rounded-md font-black text-xs whitespace-nowrap" :class="getScoreBadge(g.score, g.qualitative_status)">
                  {{ formatSubjectScore(g.score) }}
                </span>
                <span class="px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-bold text-slate-700">
                  {{ g.letter || getLetterFromScore(g.score) }}
                </span>
              </div>
            </div>
            <p class="text-[11px] text-slate-600 leading-relaxed">{{ g.observations || 'Buen desempeño' }}</p>
          </div>
        </div>

        <!-- Subject Grades Table (Desktop / Tablet / Print) -->
        <div class="hidden md:block print:block overflow-x-auto rounded-2xl border border-slate-200 mb-6">
          <table class="w-full text-left text-xs">
            <thead class="text-white uppercase tracking-wider font-bold">
              <tr>
                <th class="p-3">{{ isQualitativeBoleta ? 'Área de Aprendizaje / Especialista' : 'Asignatura / Área de Formación' }}</th>
                <th class="p-3 text-center">{{ isQualitativeBoleta ? 'Nivel (C / P / I)' : 'Escala Numérica (1-20)' }}</th>
                <th class="p-3 text-center">Escala Literal</th>
                <th class="p-3">Apreciación / Observaciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="(g, idx) in gradesList" :key="idx" class="hover:bg-slate-50">
                <td class="p-3 font-bold text-slate-800">{{ g.subject_name }}</td>
                <td class="p-3 text-center">
                  <span class="inline-block px-2.5 py-1 rounded-lg font-black text-xs whitespace-nowrap" :class="getScoreBadge(g.score, g.qualitative_status)">
                    {{ formatSubjectScore(g.score) }}
                  </span>
                </td>
                <td class="p-3 text-center font-bold text-slate-700">{{ g.letter || getLetterFromScore(g.score) }}</td>
                <td class="p-3 text-slate-600 text-[11px] leading-relaxed">{{ g.observations || 'Buen desempeño' }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Summary Metrics & Observations -->
        <div class="grid grid-cols-1 md:grid-cols-12 gap-6 items-center p-5 bg-slate-50 rounded-2xl border border-slate-200 mb-6">
          <div class="md:col-span-4 text-center md:text-left">
            <span class="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              {{ isQualitativeBoleta ? 'Desempeño Global de Lapso:' : 'Promedio General de Lapso:' }}
            </span>
            <div class="flex items-baseline justify-center md:justify-start gap-2 mt-1">
              <span class="text-3xl sm:text-4xl font-black font-display text-[var(--primary)]">
                {{ isQualitativeBoleta ? qualitativeGlobalLabel : activeReportCard.final_average }}
              </span>
              <span v-if="!isQualitativeBoleta" class="text-sm font-bold text-slate-600">/ 20 pts</span>
              <span class="px-2 py-0.5 rounded bg-[var(--primary)] text-white font-bold text-xs ml-1">
                Literal: {{ activeReportCard.final_letter || 'A' }}
              </span>
            </div>
          </div>
          <div class="md:col-span-8 text-xs text-slate-700 border-t md:border-t-0 md:border-l border-slate-200 md:pl-6 pt-3 md:pt-0">
            <p class="font-bold uppercase text-[10px] text-slate-500 mb-1">Observaciones del Docente Guía / Especialista:</p>
            <p class="italic leading-relaxed">{{ activeReportCard.teacher_observations }}</p>
          </div>
        </div>

        <!-- Official Signatures -->
        <div class="grid grid-cols-3 gap-6 pt-10 text-center text-xs">
          <div>
            <div class="border-t border-slate-400 w-36 mx-auto mb-1"></div>
            <p class="font-bold">Docente Guía</p>
          </div>
          <div>
            <div class="border-t border-slate-400 w-36 mx-auto mb-1"></div>
            <p class="font-bold">Control de Estudios</p>
          </div>
          <div>
            <div class="border-t border-slate-400 w-36 mx-auto mb-1"></div>
            <p class="font-bold">Dirección General</p>
          </div>
        </div>
      </div>

      <!-- MODELO 2: CLÁSICA INSTITUCIONAL (Formato Tradicional) -->
      <div 
        v-else-if="selectedModel === 'clasica'"
        class="boleta-paper bg-white text-slate-900 p-8 rounded-xl border-2 border-slate-800 max-w-4xl mx-auto font-serif print:border-none print:p-0"
      >
        <!-- Header Formal -->
        <div class="flex items-center justify-between border-b-2 border-slate-800 pb-4 mb-4">
          <img src="/logocolegio.png" alt="U.E Santa Luisa" class="w-16 h-16 object-contain" />
          <div class="text-center flex-1 px-4">
            <p class="text-[11px] uppercase tracking-widest font-bold">República Bolivariana de Venezuela</p>
            <p class="text-[11px] uppercase tracking-widest font-bold">Ministerio del Poder Popular para la Educación</p>
            <h2 class="text-xl font-bold uppercase tracking-wider mt-0.5">U.E Colegio "Santa Luisa"</h2>
            <p class="text-xs italic">Hijas de la Caridad de San Vicente de Paúl • Código DEA: S0098D0101 • RIF: J-31562801-5</p>
            <p class="text-sm font-bold uppercase mt-1 text-slate-900">Boletín Informativo de Evaluación Integral</p>
          </div>
          <img src="/logomppe.png" alt="MPPE" class="h-14 object-contain" />
        </div>

        <!-- Student Data Formal Grid -->
        <div class="border border-slate-800 text-xs mb-4">
          <div class="grid grid-cols-12 divide-x divide-slate-800 border-b border-slate-800 p-2">
            <div class="col-span-8"><strong>Estudiante:</strong> {{ activeReportCard.student_name }}</div>
            <div class="col-span-4"><strong>Cédula / Código:</strong> {{ activeReportCard.student_code || 'V-32456789' }}</div>
          </div>
          <div class="grid grid-cols-12 divide-x divide-slate-800 p-2">
            <div class="col-span-4"><strong>Año / Grado:</strong> {{ activeReportCard.grade_level || '1er Año' }}</div>
            <div class="col-span-4"><strong>Período:</strong> {{ activeReportCard.period }}</div>
            <div class="col-span-4"><strong>Año Escolar:</strong> {{ activeReportCard.academic_year }}</div>
          </div>
        </div>

        <!-- Classical Mobile Cards (< md, screen only) -->
        <div class="md:hidden print:hidden space-y-2 mb-4 font-sans" data-testid="boleta-clasica-mobile-cards">
          <div
            v-for="(g, idx) in gradesList"
            :key="`mb-cls-${idx}`"
            class="border border-slate-800 p-2.5 bg-white space-y-1 text-xs"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="font-bold text-slate-900">{{ g.subject_name }}</span>
              <span class="font-bold tabular-nums flex-shrink-0">{{ g.score }} · {{ g.letter || getLetterFromScore(g.score) }}</span>
            </div>
            <p class="text-[11px] text-slate-600">{{ g.observations || 'Satisfactorio' }}</p>
          </div>
          <div class="border border-slate-800 p-2.5 bg-slate-50 flex items-center justify-between text-xs font-bold">
            <span>PROMEDIO GENERAL:</span>
            <span class="tabular-nums">{{ activeReportCard.final_average }} ({{ activeReportCard.final_letter || 'A' }})</span>
          </div>
        </div>

        <!-- Classical Table (Desktop / Tablet / Print) -->
        <table class="hidden md:table print:table w-full border-collapse border border-slate-800 text-xs mb-4">
          <thead>
            <tr class="bg-slate-100 border-b border-slate-800">
              <th class="border border-slate-800 p-2 text-left">{{ isQualitativeBoleta ? 'Áreas de Aprendizaje' : 'Áreas de Formación' }}</th>
              <th class="border border-slate-800 p-2 text-center w-32">{{ isQualitativeBoleta ? 'Nivel (C/P/I)' : 'Calificación (1-20)' }}</th>
              <th class="border border-slate-800 p-2 text-center w-20">Literal</th>
              <th class="border border-slate-800 p-2 text-left">Apreciación Cualitativa</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(g, idx) in gradesList" :key="idx">
              <td class="border border-slate-800 p-2 font-bold">{{ g.subject_name }}</td>
              <td class="border border-slate-800 p-2 text-center font-bold">{{ g.score }}</td>
              <td class="border border-slate-800 p-2 text-center font-bold">{{ g.letter || getLetterFromScore(g.score) }}</td>
              <td class="border border-slate-800 p-2 text-[11px]">{{ g.observations || 'Satisfactorio' }}</td>
            </tr>
            <tr class="font-bold bg-slate-50">
              <td class="border border-slate-800 p-2 text-right">PROMEDIO GENERAL:</td>
              <td class="border border-slate-800 p-2 text-center text-sm font-black">{{ activeReportCard.final_average }}</td>
              <td class="border border-slate-800 p-2 text-center">{{ activeReportCard.final_letter || 'A' }}</td>
              <td class="border border-slate-800 p-2 text-xs">Aprobado con Distinción</td>
            </tr>
          </tbody>
        </table>

        <!-- QR Verification Section -->
        <div class="flex items-center justify-between border border-slate-800 p-3 mb-6">
          <div class="text-xs space-y-1">
            <p><strong>Observaciones:</strong> {{ activeReportCard.teacher_observations }}</p>
            <p class="text-[11px] text-slate-500">Documento legal certificado por el sistema escolar U.E Santa Luisa.</p>
          </div>
          <ui-qr-code 
            :value="getVerificationUrl(activeReportCard.verification_code)"
            :size="60"
          />
        </div>

        <!-- Classical Signatures -->
        <div class="grid grid-cols-3 gap-6 pt-8 text-center text-xs">
          <div>
            <div class="border-t border-slate-800 w-36 mx-auto mb-1"></div>
            <p class="font-bold">Docente Guía</p>
          </div>
          <div>
            <div class="border-t border-slate-800 w-36 mx-auto mb-1"></div>
            <p class="font-bold">Control de Estudios</p>
          </div>
          <div>
            <div class="border-t border-slate-800 w-36 mx-auto mb-1"></div>
            <p class="font-bold">Directora General</p>
          </div>
        </div>
      </div>

      <!-- MODELO 3: COMPACTA -->
      <div 
        v-else-if="selectedModel === 'compacta'"
        class="boleta-paper bg-white text-slate-900 p-6 rounded-2xl border border-slate-300 border-t-4 border-t-[var(--primary)] max-w-2xl mx-auto text-xs print:border-none print:p-0"
      >
        <div class="flex items-center justify-between border-b pb-3 mb-3">
          <div class="flex items-center gap-3">
            <img src="/logocolegio.png" alt="Logo" class="w-10 h-10 object-contain" />
            <div>
              <h2 class="font-black text-sm uppercase">U.E Santa Luisa • Boleta Compacta</h2>
              <p class="text-[11px] text-slate-500">{{ activeReportCard.student_name }} • {{ activeReportCard.grade_level || '1er Año' }} • {{ activeReportCard.period }}</p>
            </div>
          </div>
          <ui-qr-code 
            :value="getVerificationUrl(activeReportCard.verification_code)"
            :size="48"
          />
        </div>

        <table class="hidden md:table print:table w-full text-left mb-3">
          <thead class="border-b text-slate-500 uppercase text-[10px]">
            <tr>
              <th class="py-1">Materia</th>
              <th class="py-1 text-center">Nota</th>
              <th class="py-1 text-center">Literal</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="(g, idx) in gradesList" :key="idx">
              <td class="py-1.5 font-bold">{{ g.subject_name }}</td>
              <td class="py-1.5 text-center font-bold text-orange-600">{{ g.score }}</td>
              <td class="py-1.5 text-center">{{ g.letter || getLetterFromScore(g.score) }}</td>
            </tr>
          </tbody>
        </table>

        <!-- Compacta Mobile Cards (< md, screen only) -->
        <div class="md:hidden print:hidden divide-y divide-slate-200 border border-slate-200 rounded-xl mb-3 overflow-hidden" data-testid="boleta-compacta-mobile-cards">
          <div
            v-for="(g, idx) in gradesList"
            :key="`mb-cmp-${idx}`"
            class="px-3 py-2 flex items-center justify-between gap-2 bg-slate-50/50"
          >
            <span class="font-bold text-slate-800 truncate">{{ g.subject_name }}</span>
            <div class="flex items-center gap-2 flex-shrink-0 tabular-nums">
              <span class="font-bold text-[var(--primary)]">{{ g.score }}</span>
              <span class="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-bold text-slate-700">{{ g.letter || getLetterFromScore(g.score) }}</span>
            </div>
          </div>
        </div>

        <div class="flex flex-wrap justify-between items-center gap-2 bg-slate-50 p-2.5 rounded-lg border font-bold">
          <span>{{ isQualitativeBoleta ? `DESEMPEÑO: ${qualitativeGlobalLabel}` : `PROMEDIO: ${activeReportCard.final_average} / 20` }}</span>
          <span>LITERAL: {{ activeReportCard.final_letter || 'A' }}</span>
          <span>ASISTENCIA: {{ activeReportCard.attendance_present || 58 }} días</span>
        </div>
      </div>
    </div>

    <!-- Create / Edit Report Card Modal (Standardized Institutional Header) -->
    <Teleport to="body">
      <div 
        v-if="isCreateModalOpen"
        class="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto"
        @click.self="isCreateModalOpen = false"
      >
        <div class="modal-panel rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden animate-scale-up">
          <!-- Institutional Header Banner -->
          <div class="flex-shrink-0 px-6 py-4 bg-slate-50 dark:bg-white/[0.03] border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-xl bg-slate-200/70 dark:bg-white/10 flex items-center justify-center flex-shrink-0 text-slate-700 dark:text-slate-200">
                <ui-icon name="planning" size="sm" />
              </div>
              <div>
                <h2 class="text-base sm:text-lg font-bold font-display text-slate-900 dark:text-white tracking-tight">
                  {{ isEditingReportCard ? 'Editar Boleta y Observaciones' : 'Emitir Nueva Boleta de Calificaciones' }}
                </h2>
                <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  U.E SANTA LUISA • EMISIÓN DE BOLETAS DE RENDIMIENTO
                </p>
              </div>
            </div>
            <button 
              @click="isCreateModalOpen = false" 
              type="button" 
              class="btn-secondary w-8 h-8 rounded-full flex items-center justify-center"
            >
              ✕
            </button>
          </div>

          <!-- Scrollable Modal Body -->
          <form @submit.prevent="saveReportCard" class="flex-1 flex flex-col min-h-0">
            <div class="flex-1 overflow-y-auto min-h-0 p-6 space-y-4">
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Estudiante *</label>
                  <select 
                    v-model="modalForm.student_id" 
                    data-testid="modal-student-id"
                    required
                    :disabled="isEditingReportCard"
                    class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] rounded-xl border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--primary-soft)] disabled:opacity-60 cursor-pointer"
                  >
                    <option v-for="s in students" :key="s.id" :value="s.id">
                      {{ s.first_name }} {{ s.last_name }} ({{ s.grade }})
                    </option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Lapso / Período *</label>
                  <select 
                    v-model="modalForm.period" 
                    data-testid="modal-period"
                    class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] rounded-xl border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--primary-soft)] cursor-pointer"
                  >
                    <option value="1er lapso">1er Lapso</option>
                    <option value="2do lapso">2do Lapso</option>
                    <option value="3er lapso">3er Lapso</option>
                    <option value="final">Final Anual</option>
                  </select>
                </div>
              </div>

              <div class="grid grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Nivel Educativo *</label>
                  <select 
                    v-model="modalForm.education_level" 
                    data-testid="modal-education-level"
                    class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] rounded-xl border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--primary-soft)] cursor-pointer"
                  >
                    <option value="media">Media General (1-20)</option>
                    <option value="primaria">Primaria (A-E)</option>
                    <option value="preescolar">Preescolar (A-E)</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Promedio Obtenido *</label>
                  <input 
                    v-model.number="modalForm.final_average" 
                    data-testid="modal-final-average"
                    type="number" 
                    step="0.01" 
                    required 
                    placeholder="18.5"
                    class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] rounded-xl border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--primary-soft)]" 
                  />
                </div>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Observaciones del Docente</label>
                <textarea 
                  v-model="modalForm.teacher_observations" 
                  data-testid="modal-teacher-observations"
                  rows="3"
                  placeholder="Desempeño y apreciación cualitativa del estudiante..."
                  class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] rounded-xl border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--primary-soft)] resize-none"
                ></textarea>
              </div>
            </div>

            <!-- Elevated Standard Footer -->
            <div class="flex-shrink-0 px-6 py-4 bg-slate-50/95 dark:bg-[#0F172A]/95 border-t border-slate-200 dark:border-white/10 flex items-center justify-end gap-3 shadow-xs">
              <button 
                type="button" 
                @click="isCreateModalOpen = false" 
                class="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold bg-white hover:bg-slate-100 text-slate-700 dark:bg-white/10 dark:hover:bg-white/15 dark:text-slate-200 border border-slate-200 dark:border-white/10 rounded-xl transition-all active:scale-[0.98] cursor-pointer shadow-xs"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12" />
                </svg>
                <span>Cancelar</span>
              </button>
              <button 
                type="submit" 
                data-testid="btn-submit-report-card"
                class="btn-primary inline-flex items-center gap-2 px-6 py-2.5 text-xs sm:text-sm rounded-xl"
              >
                <ui-icon name="check" size="sm" />
                <span>{{ isEditingReportCard ? 'Guardar Cambios' : 'Guardar y Emitir' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- Anular / Eliminar Boleta Modal -->
    <Teleport to="body">
      <div 
        v-if="isDeleteModalOpen"
        class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
        @click.self="isDeleteModalOpen = false"
      >
        <div class="bg-white dark:bg-[#111827] rounded-2xl sm:rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-white/10 animate-scale-up text-center">
          <div class="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4 text-slate-600 dark:text-slate-300">
            <svg class="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </div>
          <h3 class="text-lg font-black text-slate-900 dark:text-white">¿Anular esta Boleta?</h3>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2">
            Está a punto de anular la boleta de 
            <strong class="text-slate-800 dark:text-slate-100">{{ reportCardToDelete?.student_name }}</strong> 
            correspondiente al lapso <strong>{{ reportCardToDelete?.period }}</strong>. Esta boleta ya no estará disponible para impresión.
          </p>

          <div class="flex items-center justify-center gap-3 mt-6 pt-4 border-t border-slate-100 dark:border-white/10">
            <button 
              type="button" 
              @click="isDeleteModalOpen = false" 
              class="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold bg-white hover:bg-slate-100 text-slate-700 dark:bg-white/10 dark:hover:bg-white/15 dark:text-slate-200 border border-slate-200 dark:border-white/10 rounded-xl transition-all active:scale-[0.98] cursor-pointer shadow-xs"
            >
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12" />
              </svg>
              <span>Cancelar</span>
            </button>
            <button 
              type="button" 
              data-testid="btn-confirm-delete-report-card"
              @click="confirmDeleteReportCard"
              class="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-md shadow-rose-600/20 transition-all cursor-pointer"
            >
              Confirmar Anulación
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <ui-pdf-studio-modal
      :open="boletaStudioOpen"
      :config="boletaStudioConfig"
      @close="boletaStudioOpen = false"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'
import { useAuthStore } from '~/stores/auth'
import { useActiveStudent } from '~/composables/useActiveStudent'
import { useVectorPdf } from '~/composables/useVectorPdf'

import { useLanguage } from '~/composables/useLanguage'

const { t } = useLanguage()
const api = useApi()
const toast = useToast()
const authStore = useAuthStore()
const { activeStudent, isCarlos, isMaria } = useActiveStudent()
const { downloadingKey: vectorDownloading, postDownloadVectorPdf, postPrintVectorPdf } = useVectorPdf()
const boletaStudioOpen = ref(false)
const boletaStudioConfig = ref(null)

const currentRole = computed(() => authStore.userRole || authStore.user?.role || 'admin')
const canManage = computed(() => ['admin', 'control_estudio', 'coordinator'].includes(currentRole.value))
const isParent = computed(() => currentRole.value === 'parent')
const isStudentOrParent = computed(() => ['student', 'parent'].includes(currentRole.value))

const reportCards = ref([])
const students = ref([])
const loading = ref(true)
const selectedModel = ref('moderna') // 'moderna' | 'clasica' | 'compacta'
const selectedReportCardId = ref(null)
const selectedGradeFilter = ref('ALL')
const studentSearch = ref('')
const isCreateModalOpen = ref(false)
const isEditingReportCard = ref(false)
const isDeleteModalOpen = ref(false)
const reportCardToDelete = ref(null)
const studentSolvencyMap = ref({})

const isSolvent = computed(() => {
  if (!activeReportCard.value) return false
  if (activeReportCard.value.solvency_blocked === true) return false
  if (activeReportCard.value.solvency && activeReportCard.value.solvency.is_solvent === false) return false
  return activeReportCard.value.is_solvent !== false
})

const modalForm = ref({
  student_id: 1,
  academic_year: '2026-2027',
  period: '1er lapso',
  education_level: 'media',
  final_average: 18.5,
  final_letter: 'A',
  teacher_observations: 'Excelente estudiante, alta motivación y disciplina.'
})

const fetchReportCards = async () => {
  loading.value = true
  try {
    const [rcRes, stdRes] = await Promise.all([
      api.get('report-cards', { $limit: 500 }, { bypassCache: true }),
      api.get('students', { $limit: 500 }).catch(() => ({ data: [] }))
    ])

    students.value = stdRes?.data || stdRes || []
    const rawCards = rcRes?.data || rcRes || []

    reportCards.value = rawCards
      .filter(rc => !rc.is_deleted && rc.status !== 'anulada')
      .map(rc => {
        const std = students.value.find(s => Number(s.id) === Number(rc.student_id))
        return {
          ...rc,
          student_name: rc.student_name || (std ? `${std.first_name} ${std.last_name}` : `Estudiante #${rc.student_id}`),
          student_code: rc.student_code || std?.student_id || '—',
          grade_level: rc.grade_level || std?.grade || 'U.E. Santa Luisa'
        }
      })

    if (reportCards.value.length > 0 && !selectedReportCardId.value) {
      selectedReportCardId.value = reportCards.value[0].id
    }
  } catch (err) {
    console.error('Error fetching report cards:', err)
  } finally {
    loading.value = false
  }
}

const GRADE_ORDER = [
  'Educación Inicial',
  '1er Grado', '2do Grado', '3er Grado', '4to Grado', '5to Grado', '6to Grado',
  '1er Año', '2do Año', '3er Año', '4to Año', '5to Año'
]

const availableGrades = computed(() => {
  const map = new Map()
  for (const rc of reportCards.value) {
    const name = rc.grade_level || 'Sin grado'
    if (!map.has(name)) {
      map.set(name, {
        name,
        shortLabel: name.replace(/\s*Sección\s*U\b/i, '').trim(),
        count: 0
      })
    }
    map.get(name).count++
  }
  return [...map.values()].sort((a, b) => {
    const ia = GRADE_ORDER.findIndex(k => a.name.toLowerCase().includes(k.toLowerCase()))
    const ib = GRADE_ORDER.findIndex(k => b.name.toLowerCase().includes(k.toLowerCase()))
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
  })
})

const filteredReportCards = computed(() => {
  let list = reportCards.value
  if (selectedGradeFilter.value !== 'ALL') {
    list = list.filter(rc => rc.grade_level === selectedGradeFilter.value)
  }
  const q = (studentSearch.value || '').trim().toLowerCase()
  if (q && q !== 'null') {
    const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    const nq = norm(q)
    list = list.filter(rc =>
      norm(rc.student_name).includes(nq) ||
      norm(rc.student_code).includes(nq) ||
      norm(rc.grade_level).includes(nq)
    )
  }
  return list
})

watch(filteredReportCards, (list) => {
  if (list.length > 0 && !list.some(rc => rc.id === selectedReportCardId.value)) {
    selectedReportCardId.value = list[0].id
  }
})

const activeReportCard = computed(() => {
  return filteredReportCards.value.find(rc => rc.id === selectedReportCardId.value)
    || filteredReportCards.value[0]
    || reportCards.value[0]
    || null
})

const isQualitativeBoleta = computed(() => {
  const lvl = String(activeReportCard.value?.education_level || '').toLowerCase()
  return lvl === 'primaria' || lvl === 'preescolar'
})

const qualitativeGlobalLabel = computed(() => {
  const l = String(activeReportCard.value?.final_letter || 'A').toUpperCase()
  if (l === 'A') return 'Consolidado (C)'
  if (l === 'B') return 'En Proceso (P)'
  return 'Iniciado (I)'
})

const formatSubjectScore = (score) => {
  if (score === null || score === undefined || score === '') return '—'
  if (typeof score === 'number' || /^\d+(\.\d+)?$/.test(String(score).trim())) {
    return `${score} pts`
  }
  return String(score)
}

const gradesList = computed(() => {
  if (!activeReportCard.value?.subject_grades) return []
  if (Array.isArray(activeReportCard.value.subject_grades)) return activeReportCard.value.subject_grades
  try {
    return JSON.parse(activeReportCard.value.subject_grades)
  } catch {
    return []
  }
})

const getLetterFromScore = (score) => {
  if (score >= 18) return 'A'
  if (score >= 15) return 'B'
  if (score >= 12) return 'C'
  if (score >= 10) return 'D'
  return 'E'
}

const getScoreBadge = (score, qualStatus = null) => {
  const s = String(qualStatus || score || '').toLowerCase()
  if (s.includes('consolidado')) return 'bg-emerald-100 text-emerald-700'
  if (s.includes('proceso')) return 'bg-amber-100 text-amber-700'
  if (s.includes('iniciado')) return 'bg-rose-100 text-rose-700'
  const num = Number(score)
  if (Number.isFinite(num)) {
    if (num >= 18) return 'bg-emerald-100 text-emerald-700'
    if (num >= 15) return 'bg-blue-100 text-blue-700'
    if (num >= 10) return 'bg-amber-100 text-amber-700'
    return 'bg-rose-100 text-rose-700'
  }
  return 'bg-slate-100 text-slate-700'
}

const getVerificationUrl = (code) => {
  if (process.client) {
    return `${window.location.origin}/verificar-boleta/${code || 'SL-BOL-2026-001'}`
  }
  return `https://santaluisa.edu.ve/verificar-boleta/${code || 'SL-BOL-2026-001'}`
}

const buildBoletaPdfPayload = () => {
  const rc = activeReportCard.value || {}
  let subjects = []
  try {
    subjects = Array.isArray(rc.subject_grades)
      ? rc.subject_grades
      : (typeof rc.subject_grades === 'string' ? JSON.parse(rc.subject_grades) : [])
  } catch (_) {
    subjects = []
  }
  return {
    student_id: rc.student_id,
    model: selectedModel.value || 'moderna',
    title: `BOLETÍN INFORMATIVO DE CALIFICACIONES — ${(rc.period || '1er Momento').toUpperCase()}`,
    subtitle: `Año Escolar ${rc.academic_year || '2026-2027'} · Escala Oficial MPPE`,
    student_name: rc.student_name || 'Estudiante',
    student_code: rc.student_code || '—',
    grade_label: rc.grade_level || 'Educación Media General',
    period: rc.period || '1er Momento',
    academic_year: rc.academic_year || '2026-2027',
    education_level: rc.education_level || 'media',
    final_average: rc.final_average,
    final_letter: rc.final_letter || getLetterFromScore(rc.final_average || 18),
    attendance_pct: rc.attendance_pct || 98,
    teacher_observations: rc.teacher_observations || '',
    subjects,
    verification_code: rc.verification_code || 'SL-BOL-2026-001',
    verify_origin: import.meta.client ? window.location.origin : '',
    include_qr: true,
    include_mppe_logo: true
  }
}

const openBoletaStudio = () => {
  if (!isSolvent.value) {
    toast.warning('Vista Previa Restringida', 'El representante debe estar solvente con la institución para generar el boletín.')
    return
  }
  const payload = buildBoletaPdfPayload()
  boletaStudioConfig.value = {
    endpoint: '/reports-pdf/boleta',
    method: 'POST',
    modalTitle: `Boleta · ${payload.student_name}`,
    fallbackFilename: `Boleta_${payload.student_name.replace(/\s+/g, '_')}_${payload.academic_year}.pdf`,
    allowOrientation: false,
    showSigners: true,
    observationsLabel: 'Apreciación Cualitativa y Observaciones del Docente',
    modelOptions: [
      { value: 'moderna', label: 'Moderna Institucional' },
      { value: 'clasica', label: 'Clásica con Marco Oficial' },
      { value: 'compacta', label: 'Compacta (1 Hoja)' }
    ],
    initialDraft: {
      title: payload.title,
      subtitle: payload.subtitle,
      observations: payload.teacher_observations,
      model: payload.model,
      include_qr: true,
      include_mppe_logo: true
    },
    baseBody: payload
  }
  boletaStudioOpen.value = true
}

const triggerPrint = async () => {
  if (!isSolvent.value) {
    toast.warning('Impresión Restringida', 'El representante debe estar solvente con la institución para imprimir el boletín.')
    return
  }
  await postPrintVectorPdf('/reports-pdf/boleta', buildBoletaPdfPayload(), 'boleta_print')
}

const downloadBoletaPdf = async () => {
  if (!isSolvent.value) {
    toast.warning('Descarga Restringida', 'El representante debe estar solvente con la institución para descargar el boletín.')
    return
  }
  const payload = buildBoletaPdfPayload()
  const studentSlug = (payload.student_name || 'Estudiante').replace(/\s+/g, '_')
  const periodSlug = (payload.period || 'Momento').replace(/\s+/g, '_')
  await postDownloadVectorPdf('/reports-pdf/boleta', payload, `Boleta_${studentSlug}_${periodSlug}_2026_2027.pdf`, 'boleta_dl')
}

const openCreateModal = () => {
  isEditingReportCard.value = false
  modalForm.value = {
    student_id: students.value[0]?.id || 1,
    academic_year: '2026-2027',
    period: '1er lapso',
    education_level: 'media',
    final_average: 18.0,
    final_letter: 'A',
    teacher_observations: 'Demuestra alto rendimiento y puntualidad en sus entregas.'
  }
  isCreateModalOpen.value = true
}

const openEditModal = () => {
  if (!activeReportCard.value || !activeReportCard.value.id) return
  isEditingReportCard.value = true
  modalForm.value = {
    student_id: activeReportCard.value.student_id,
    academic_year: activeReportCard.value.academic_year || '2026-2027',
    period: activeReportCard.value.period || '1er lapso',
    education_level: activeReportCard.value.education_level || 'media',
    final_average: activeReportCard.value.final_average || 18.0,
    final_letter: activeReportCard.value.final_letter || getLetterFromScore(activeReportCard.value.final_average || 18),
    teacher_observations: activeReportCard.value.teacher_observations || ''
  }
  isCreateModalOpen.value = true
}

const openDeleteModal = (rc = null) => {
  reportCardToDelete.value = rc || activeReportCard.value
  isDeleteModalOpen.value = true
}

const confirmDeleteReportCard = async () => {
  if (!reportCardToDelete.value) return
  const id = reportCardToDelete.value.id
  try {
    await api.patch(`report-cards/${id}`, { status: 'anulada', is_deleted: true }).catch(() => null)
    reportCards.value = reportCards.value.filter(rc => rc.id !== id)
    if (selectedReportCardId.value === id) {
      selectedReportCardId.value = reportCards.value[0]?.id || null
    }
    isDeleteModalOpen.value = false
    toast.success('Boleta Anulada', 'La boleta ha sido anulada y retirada con éxito.')
  } catch (err) {
    toast.error('Error al anular', err.message || 'No se pudo anular la boleta')
  }
}

const saveReportCard = async () => {
  try {
    if (isEditingReportCard.value && selectedReportCardId.value) {
      const payload = {
        academic_year: modalForm.value.academic_year,
        period: modalForm.value.period,
        education_level: modalForm.value.education_level,
        final_average: modalForm.value.final_average,
        final_letter: getLetterFromScore(modalForm.value.final_average),
        teacher_observations: modalForm.value.teacher_observations
      }
      await api.patch(`report-cards/${selectedReportCardId.value}`, payload)
      
      const idx = reportCards.value.findIndex(rc => rc.id === selectedReportCardId.value)
      if (idx !== -1) {
        reportCards.value[idx] = { ...reportCards.value[idx], ...payload }
      }
      isCreateModalOpen.value = false
      toast.success('Boleta Actualizada', 'Los datos y apreciaciones de la boleta se actualizaron correctamente.')
      return
    }

    const code = `SL-BOL-2026-${String(reportCards.value.length + 1).padStart(3, '0')}`
    const defaultSubjects = [
      { subject_name: 'Matemáticas', score: 19, letter: 'A', observations: 'Excelente' },
      { subject_name: 'Castellano y Literatura', score: 18, letter: 'A', observations: 'Muy bueno' },
      { subject_name: 'Física', score: 17, letter: 'B', observations: 'Sobresaliente' },
      { subject_name: 'Química', score: 18, letter: 'A', observations: 'Notable' },
      { subject_name: 'Inglés', score: 19, letter: 'A', observations: 'Excelente' }
    ]

    const payload = {
      ...modalForm.value,
      final_letter: getLetterFromScore(modalForm.value.final_average),
      verification_code: code,
      status: 'emitida',
      issue_date: new Date().toISOString().split('T')[0],
      subject_grades: JSON.stringify(defaultSubjects)
    }

    const created = await api.post('report-cards', payload)
    isCreateModalOpen.value = false
    await fetchReportCards()
    if (created?.id) selectedReportCardId.value = created.id
    toast.success('Boleta Emitida', 'Se emitió y registró la nueva boleta con su respectivo código QR.')
  } catch (err) {
    toast.error('Error al guardar', err.message || 'No se pudo emitir la boleta')
  }
}

onMounted(fetchReportCards)
</script>
