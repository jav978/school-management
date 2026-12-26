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
            Boletas de Calificaciones y Rendimiento
          </h1>
        </div>
        <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          Emisión oficial con 3 modelos de diseño, escala dual venezolana y verificación QR
        </p>
      </div>

      <!-- Action Toolbar -->
      <div class="flex items-center gap-3 w-full sm:w-auto">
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
          class="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white font-bold py-2.5 px-5 rounded-2xl text-xs sm:text-sm shadow-md shadow-orange-500/20 active:scale-[0.98] transition-all duration-200"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 4v16m8-8H4" />
          </svg>
          <span>Emitir Nueva Boleta</span>
        </button>

        <button
          @click="openBoletaStudio()"
          :disabled="!isSolvent || !activeReportCard"
          type="button"
          data-testid="btn-preview-boleta-pdf"
          class="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-45"
          title="Editar observaciones, diseño y ver vista previa PDF oficial con QR"
        >
          <ui-icon name="eye" size="sm" />
          <span>Preview / Editar PDF</span>
        </button>

        <button 
          @click="triggerPrint()" 
          :disabled="!isSolvent || vectorDownloading !== null"
          type="button"
          :class="!isSolvent ? 'opacity-50 cursor-not-allowed bg-slate-500' : 'bg-slate-800 hover:bg-slate-900 cursor-pointer'"
          class="px-3.5 py-2.5 text-white rounded-xl text-xs sm:text-sm font-bold shadow-sm inline-flex items-center gap-1.5 transition-all"
          :title="!isSolvent ? 'Impresión bloqueada: El representante no se encuentra solvente' : 'Imprimir Boleta PDF Vectorial'"
        >
          <ui-icon :name="vectorDownloading === 'boleta_print' ? 'loader' : 'print'" size="sm" :class="vectorDownloading === 'boleta_print' ? 'animate-spin' : ''" />
          <span>Imprimir</span>
        </button>

        <button 
          @click="downloadBoletaPdf()" 
          :disabled="!isSolvent || vectorDownloading !== null"
          type="button"
          :class="!isSolvent ? 'opacity-50 cursor-not-allowed bg-slate-500' : 'bg-brand-primary hover:bg-brand-primary/90 text-white cursor-pointer'"
          class="px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold shadow-sm inline-flex items-center gap-1.5 transition-all disabled:opacity-50"
          title="Descargar boletín oficial en formato PDF vectorial con QR"
        >
          <ui-icon :name="vectorDownloading === 'boleta_dl' ? 'loader' : 'download'" size="sm" :class="vectorDownloading === 'boleta_dl' ? 'animate-spin' : ''" />
          <span>{{ vectorDownloading === 'boleta_dl' ? 'Generando...' : 'Descargar PDF' }}</span>
        </button>
      </div>
    </div>

    <!-- Model Switcher & Solvency Toolbar (print:hidden) -->
    <div class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10 rounded-2xl p-4 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 print:hidden">
      <!-- Selector de Modelo de Boleta -->
      <div class="flex items-center gap-2">
        <span class="text-xs font-bold uppercase tracking-wider text-slate-400 mr-1">Modelo de Diseño:</span>
        <div class="inline-flex p-1 bg-slate-100 dark:bg-white/10 rounded-xl">
          <button 
            @click="selectedModel = 'moderna'"
            :class="selectedModel === 'moderna' ? 'bg-white dark:bg-[#1E293B] text-orange-600 dark:text-brand-gold shadow-xs font-bold' : 'text-slate-600 dark:text-slate-400 font-medium'"
            class="px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer"
          >
            Moderna
          </button>
          <button 
            @click="selectedModel = 'clasica'"
            :class="selectedModel === 'clasica' ? 'bg-white dark:bg-[#1E293B] text-orange-600 dark:text-brand-gold shadow-xs font-bold' : 'text-slate-600 dark:text-slate-400 font-medium'"
            class="px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer"
          >
            Clásica Institucional
          </button>
          <button 
            @click="selectedModel = 'compacta'"
            :class="selectedModel === 'compacta' ? 'bg-white dark:bg-[#1E293B] text-orange-600 dark:text-brand-gold shadow-xs font-bold' : 'text-slate-600 dark:text-slate-400 font-medium'"
            class="px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer"
          >
            Compacta
          </button>
        </div>
      </div>

      <!-- Selector de Boleta Activa y Control de Solvencia -->
      <div class="flex flex-wrap items-center gap-3">
        <div class="flex items-center gap-2">
          <span class="text-xs font-bold uppercase tracking-wider text-slate-400">Seleccionar Estudiante:</span>
          <select 
            v-model="selectedReportCardId"
            data-testid="select-student-report-card"
            class="px-3 py-2 text-xs bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 rounded-xl font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
          >
            <option v-for="rc in reportCards" :key="rc.id" :value="rc.id">
              {{ rc.student_name || `Estudiante #${rc.student_id}` }} • {{ rc.period }} ({{ rc.academic_year }})
            </option>
          </select>
        </div>

        <!-- Solvency Status Badge & Admin Toggle & Actions -->
        <div class="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-white/10">
          <span 
            :class="isSolvent ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30' : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30'"
            class="px-2.5 py-1 rounded-xl text-xs font-bold border flex items-center gap-1.5"
            :title="isSolvent ? 'El representante está solvente' : 'El representante tiene pagos pendientes (Boleta bloqueada)'"
          >
            <span class="w-2 h-2 rounded-full" :class="isSolvent ? 'bg-emerald-500' : 'bg-rose-500'"></span>
            <span>{{ isSolvent ? 'Solvente' : 'No Solvente' }}</span>
          </span>

          <button 
            v-if="canManage"
            @click="toggleSolvency"
            type="button"
            class="px-2.5 py-1 text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-300 rounded-xl transition-all cursor-pointer"
            title="Alternar estado de solvencia (Control Administrativo)"
          >
            {{ isSolvent ? 'Simular Insolvencia' : 'Conceder Solvencia' }}
          </button>

          <!-- Edit and Delete Buttons for active report card (Admin only) -->
          <div v-if="canManage && activeReportCard && activeReportCard.id" class="flex items-center gap-1.5 ml-1">
            <button
              @click="openEditModal()"
              type="button"
              data-testid="btn-edit-report-card"
              class="px-3 py-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              title="Modificar observaciones o notas de la boleta"
            >
              <svg class="w-3.5 h-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              <span>Editar</span>
            </button>

            <button
              @click="openDeleteModal()"
              type="button"
              data-testid="btn-delete-report-card"
              class="px-3 py-1 rounded-xl border border-rose-200 dark:border-rose-900/40 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              title="Anular y retirar boleta"
            >
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              <span>Anular</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Active Boleta Rendering Container -->
    <div v-if="loading" class="py-16 text-center">
      <div class="inline-block animate-spin rounded-full h-8 w-8 border-4 border-orange-500 border-t-transparent"></div>
      <p class="text-xs text-slate-400 mt-2">Generando modelo de boleta...</p>
    </div>

    <div v-else-if="!activeReportCard" class="bg-white dark:bg-[#111827] rounded-2xl p-12 text-center border border-slate-100 dark:border-white/10">
      <p class="text-4xl mb-2"><ui-icon name="fileText" size="sm" /></p>
      <h3 class="text-base font-bold text-slate-700 dark:text-slate-200">No hay boletas disponibles</h3>
      <p class="text-xs text-slate-400 mt-1">Presiona "Emitir Nueva Boleta" para crear una evaluación formal.</p>
    </div>

    <!-- SI EL REPRESENTANTE NO ESTÁ SOLVENTE: RESTRICCIÓN ADMINISTRATIVA -->
    <div v-else-if="!isSolvent" class="bg-white dark:bg-[#111827] border-2 border-dashed border-amber-400/50 dark:border-amber-500/40 rounded-3xl p-8 sm:p-12 text-center max-w-2xl mx-auto shadow-xl space-y-6 animate-fade-in print:hidden">
      <div class="w-20 h-20 rounded-3xl flex items-center justify-center mx-auto text-4xl text-slate-600 dark:text-slate-300">
        <ui-icon name="lock" size="sm" />
      </div>

      <div>
        <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-brand-gold border border-amber-300 dark:border-amber-700/50 mb-3">
          Restricción Administrativa • Pendiente de Solvencia
        </span>
        <h2 class="text-xl sm:text-2xl font-black font-display text-slate-900 dark:text-white">
          Boletín de Calificaciones No Disponible
        </h2>
        <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-3 leading-relaxed max-w-lg mx-auto">
          Estimado Representante de <strong class="text-slate-900 dark:text-white">{{ activeReportCard?.student_name }}</strong>:
          Para poder visualizar, descargar o imprimir la boleta de calificaciones en el sistema, es requisito indispensable encontrarse <strong>solvente con las mensualidades y compromisos administrativos</strong> de la U.E Santa Luisa.
        </p>
      </div>

      <div class="p-4 bg-slate-50 dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto text-left space-y-2">
        <p class="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
          <span><ui-icon name="building" size="sm" /></span> ¿Cómo consultar su boleta?
        </p>
        <p>• Acérquese a la oficina de <strong>Control de Estudios o Administración</strong> del plantel para revisar su estado de cuenta.</p>
        <p>• Si ya realizó su pago, registre su comprobante en el módulo de <strong>Tesorería y Finanzas</strong> para su oportuna conciliación.</p>
      </div>

      <div class="flex flex-wrap items-center justify-center gap-3 pt-2">
        <NuxtLink 
          to="/finance"
          class="px-5 py-2.5 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-2"
        >
          <span><ui-icon name="finance" size="xs" class="mr-1 align-text-bottom" /> Ir a Tesorería y Pagos</span>
        </NuxtLink>
        <button 
          @click="toggleSolvency"
          type="button"
          class="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-xl transition-all cursor-pointer"
        >
          <span><ui-icon name="sliders" size="xs" class="mr-1 align-text-bottom" /> Conceder Solvencia (Administrador)</span>
        </button>
      </div>
    </div>

    <!-- SI ESTÁ SOLVENTE: RENDERIZA LOS MODELOS DE BOLETA -->
    <div v-else id="boleta-printable-card" class="space-y-6">
      <!-- MODELO 1: MODERNA -->
      <div 
        v-if="selectedModel === 'moderna'"
        class="bg-white text-slate-900 p-8 sm:p-10 rounded-3xl border border-slate-200 shadow-xl max-w-4xl mx-auto print:shadow-none print:border-none print:p-0"
      >
        <!-- Institutional Header -->
        <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b pb-6 mb-6">
          <div class="flex items-center gap-4">
            <img src="/logocolegio.png" alt="U.E Santa Luisa" class="w-16 h-16 object-contain" />
            <div>
              <span class="text-[10px] font-bold uppercase tracking-widest text-orange-600 block">República Bolivariana de Venezuela • MPPE</span>
              <h1 class="text-xl font-black font-display tracking-tight text-slate-900 leading-tight">U.E Colegio "Santa Luisa"</h1>
              <p class="text-xs text-slate-500">Boletín Informativo de Calificaciones • {{ activeReportCard.period }}</p>
              <p class="text-[10px] text-slate-400 font-mono mt-0.5">Código DEA: S0098D0101 • RIF: J-31562801-5</p>
            </div>
          </div>

          <div class="flex items-center gap-3">
            <img src="/logomppe.png" alt="MPPE" class="h-12 object-contain hidden sm:block" />
            <!-- Dynamic QR Code -->
            <div class="flex items-center gap-3 bg-slate-50 p-2.5 rounded-2xl border border-slate-100">
              <ui-qr-code 
                :value="getVerificationUrl(activeReportCard.verification_code)"
                :size="64"
              />
              <div class="text-[10px] leading-tight">
                <p class="font-bold text-slate-800">Verificación Oficial:</p>
                <p class="font-mono text-orange-600 font-bold mt-0.5">{{ activeReportCard.verification_code }}</p>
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

        <!-- Subject Grades Table -->
        <div class="overflow-x-auto rounded-2xl border border-slate-200 mb-6">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-100 text-slate-700 uppercase tracking-wider font-bold">
              <tr>
                <th class="p-3">Asignatura / Área de Formación</th>
                <th class="p-3 text-center">Escala Numérica (1-20)</th>
                <th class="p-3 text-center">Escala Literal</th>
                <th class="p-3">Apreciación / Observaciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="(g, idx) in gradesList" :key="idx" class="hover:bg-slate-50">
                <td class="p-3 font-bold text-slate-800">{{ g.subject_name }}</td>
                <td class="p-3 text-center">
                  <span class="inline-block px-2.5 py-1 rounded-lg font-black text-xs" :class="getScoreBadge(g.score)">
                    {{ g.score }} pts
                  </span>
                </td>
                <td class="p-3 text-center font-bold text-slate-700">{{ g.letter || getLetterFromScore(g.score) }}</td>
                <td class="p-3 text-slate-600 text-[11px]">{{ g.observations || 'Buen desempeño' }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Summary Metrics & Observations -->
        <div class="grid grid-cols-1 md:grid-cols-12 gap-6 items-center p-5 bg-gradient-to-r from-orange-50 to-amber-50 rounded-2xl border border-orange-200/60 mb-6">
          <div class="md:col-span-4 text-center md:text-left">
            <span class="text-[11px] font-bold text-orange-800 uppercase tracking-wider block">Promedio General de Lapso:</span>
            <div class="flex items-baseline justify-center md:justify-start gap-2 mt-1">
              <span class="text-4xl font-black font-display text-orange-600">{{ activeReportCard.final_average }}</span>
              <span class="text-sm font-bold text-orange-800">/ 20 pts</span>
              <span class="px-2 py-0.5 rounded bg-orange-600 text-white font-bold text-xs ml-1">
                Literal: {{ activeReportCard.final_letter || 'A' }}
              </span>
            </div>
          </div>
          <div class="md:col-span-8 text-xs text-slate-700 border-t md:border-t-0 md:border-l border-orange-200 md:pl-6 pt-3 md:pt-0">
            <p class="font-bold uppercase text-[10px] text-orange-800 mb-1">Observaciones del Docente Guía:</p>
            <p class="italic">{{ activeReportCard.teacher_observations }}</p>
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
        class="bg-white text-slate-900 p-8 rounded-xl border-2 border-slate-800 max-w-4xl mx-auto font-serif print:border-none print:p-0"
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

        <!-- Classical Table -->
        <table class="w-full border-collapse border border-slate-800 text-xs mb-4">
          <thead>
            <tr class="bg-slate-100 border-b border-slate-800">
              <th class="border border-slate-800 p-2 text-left">Áreas de Formación</th>
              <th class="border border-slate-800 p-2 text-center w-24">Calificación (1-20)</th>
              <th class="border border-slate-800 p-2 text-center w-24">Literal</th>
              <th class="border border-slate-800 p-2 text-left">Rasgos Cualitativos</th>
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
        class="bg-white text-slate-900 p-6 rounded-2xl border border-slate-300 max-w-2xl mx-auto text-xs print:border-none print:p-0"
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

        <table class="w-full text-left mb-3">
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

        <div class="flex justify-between items-center bg-slate-50 p-2.5 rounded-lg border font-bold">
          <span>PROMEDIO: {{ activeReportCard.final_average }} / 20</span>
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
        <div class="bg-white dark:bg-[#111827] rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-white/10 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden animate-scale-up">
          <!-- Institutional Header Banner -->
          <div class="flex-shrink-0 px-6 py-4 bg-gradient-to-r from-brand-primary via-brand-purple to-brand-primary border-b border-brand-gold/30 text-white flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0 text-slate-600 dark:text-slate-300">
                <ui-icon name="planning" size="sm" />
              </div>
              <div>
                <h2 class="text-base sm:text-lg font-bold font-display text-white tracking-tight">
                  {{ isEditingReportCard ? 'Editar Boleta y Observaciones' : 'Emitir Nueva Boleta de Calificaciones' }}
                </h2>
                <p class="text-[11px] font-semibold text-brand-gold/90 uppercase tracking-wider">
                  U.E SANTA LUISA • EMISIÓN DE BOLETAS DE RENDIMIENTO
                </p>
              </div>
            </div>
            <button 
              @click="isCreateModalOpen = false" 
              type="button" 
              class="w-8.5 h-8.5 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-all cursor-pointer shadow-xs active:scale-95"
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
                    class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] rounded-xl border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-purple/30 disabled:opacity-60 cursor-pointer"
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
                    class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] rounded-xl border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-purple/30 cursor-pointer"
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
                    class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] rounded-xl border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-purple/30 cursor-pointer"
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
                    class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] rounded-xl border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-purple/30" 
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
                  class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] rounded-xl border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-purple/30 resize-none"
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
                class="inline-flex items-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-bold bg-gradient-to-r from-brand-primary to-brand-purple hover:from-brand-purple hover:to-brand-primary text-white rounded-xl shadow-md shadow-brand-primary/25 transition-all active:scale-[0.98] border border-brand-primary/30 cursor-pointer"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7" />
                </svg>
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
import { ref, computed, onMounted } from 'vue'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'
import { useAuthStore } from '~/stores/auth'
import { useActiveStudent } from '~/composables/useActiveStudent'
import { useVectorPdf } from '~/composables/useVectorPdf'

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
const isCreateModalOpen = ref(false)
const isEditingReportCard = ref(false)
const isDeleteModalOpen = ref(false)
const reportCardToDelete = ref(null)
const studentSolvencyMap = ref({})

const isSolvent = computed(() => {
  if (!activeReportCard.value) return false
  const cardId = activeReportCard.value.id
  if (studentSolvencyMap.value[cardId] !== undefined) {
    return studentSolvencyMap.value[cardId]
  }

  // Solvency rule for student and parent persona:
  // Lapso 1: Solvent (visible and printable)
  // Lapso 2: Insolvent (administrative restriction banner active)
  if (isStudentOrParent.value) {
    const period = (activeReportCard.value.period || '').toLowerCase()
    if (period.includes('2') || period.includes('segundo') || period.includes('2do')) {
      return false
    }
    return true
  }

  return activeReportCard.value.is_solvent !== false
})

const toggleSolvency = () => {
  if (!activeReportCard.value) return
  const cardId = activeReportCard.value.id
  studentSolvencyMap.value[cardId] = !isSolvent.value
}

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
      api.get('report-cards'),
      api.get('students')
    ])

    students.value = stdRes.data || stdRes || []
    const rawCards = rcRes.data || rcRes || []

    reportCards.value = rawCards
      .filter(rc => !rc.is_deleted && rc.status !== 'anulada')
      .map(rc => {
        const std = students.value.find(s => s.id === rc.student_id)
        return {
          ...rc,
          student_name: std ? `${std.first_name} ${std.last_name}` : 'Estudiante U.E Santa Luisa',
          student_code: std?.student_id || 'STU-001',
          grade_level: std?.grade || '1er Año A'
        }
      })

    if (reportCards.value.length === 0) {
      reportCards.value = [
        {
          id: 1,
          student_id: 1,
          student_name: 'Gabriel Martínez',
          student_code: 'SL-2026-301',
          grade_level: '3er Año - Sección U',
          academic_year: '2025-2026',
          period: '1er Lapso',
          education_level: 'media',
          final_average: 18.4,
          final_letter: 'A',
          is_solvent: true,
          verification_code: 'SL-BOL-2026-001',
          status: 'emitida',
          issue_date: '2026-12-18',
          teacher_observations: 'Excelente desempeño académico, compromiso y perseverancia en todas las áreas de formación.',
          subject_grades: JSON.stringify([
            { subject_name: 'Matemática', score: 19, letter: 'A', observations: 'Excelente dominio de polinomios' },
            { subject_name: 'Física Teórica', score: 18, letter: 'A', observations: 'Destacada participación en laboratorio' },
            { subject_name: 'Castellano y Literatura', score: 17, letter: 'A', observations: 'Notable capacidad de redacción y análisis' },
            { subject_name: 'Biología Celular', score: 20, letter: 'A', observations: 'Rendimiento sobresaliente' },
            { subject_name: 'Química General', score: 18, letter: 'A', observations: 'Muy buen desenvolvimiento experimental' },
            { subject_name: 'Inglés Instrumental', score: 19, letter: 'A', observations: 'Fluidez y comprensión cabal' }
          ])
        },
        {
          id: 2,
          student_id: 1,
          student_name: 'Gabriel Martínez',
          student_code: 'SL-2026-301',
          grade_level: '3er Año - Sección U',
          academic_year: '2025-2026',
          period: '2do Lapso',
          education_level: 'media',
          final_average: 17.9,
          final_letter: 'A',
          is_solvent: false,
          verification_code: 'SL-BOL-2026-002',
          status: 'emitida',
          issue_date: '2027-04-10',
          teacher_observations: 'Buen desempeño general con oportunidad de mejora en participación grupal.',
          subject_grades: JSON.stringify([
            { subject_name: 'Matemática', score: 18, letter: 'A', observations: 'Buen desempeño' },
            { subject_name: 'Física Teórica', score: 17, letter: 'A', observations: 'Aprobado sobresaliente' },
            { subject_name: 'Castellano y Literatura', score: 18, letter: 'A', observations: 'Excelente' },
            { subject_name: 'Biología Celular', score: 19, letter: 'A', observations: 'Excelente' }
          ])
        }
      ]
    }

    if (reportCards.value.length > 0 && !selectedReportCardId.value) {
      selectedReportCardId.value = reportCards.value[0].id
    }
  } catch (err) {
    console.error('Error fetching report cards:', err)
  } finally {
    loading.value = false
  }
}

const activeReportCard = computed(() => {
  if (isParent.value && activeStudent.value) {
    const studentName = isCarlos.value ? 'Carlos' : 'María'
    const match = reportCards.value.find(rc => rc.student_name.toLowerCase().includes(studentName.toLowerCase()))
    if (match) return match

    // If no exact match in fetched data, dynamically generate the official report card for this child
    if (isMaria.value) {
      return {
        id: 99,
        student_id: 2,
        student_name: 'María Johnson Vásquez',
        student_code: 'SL-2026-102',
        grade_level: '1° Primaria - Sección U',
        academic_year: '2025-2026',
        period: '1er Lapso',
        education_level: 'primaria',
        final_average: 19.1,
        final_letter: 'A',
        is_solvent: true,
        verification_code: 'SL-BOL-2026-089',
        status: 'emitida',
        issue_date: '2026-12-18',
        teacher_observations: 'Excelente desenvolvimiento, lectoescritura avanzada, compañerismo y destacada creatividad.',
        subject_grades: [
          { subject_name: 'Lengua y Literatura', score: 19, letter: 'A', observations: 'Excelente fluidez lectora y caligrafía' },
          { subject_name: 'Matemática y Pensamiento Lógico', score: 20, letter: 'A', observations: 'Habilidad sobresaliente en cálculo inicial' },
          { subject_name: 'Ciencias Naturales y Salud', score: 19, letter: 'A', observations: 'Muy participativa en proyectos ecológicos' },
          { subject_name: 'Identidad, Ciudadanía y Soberanía', score: 18, letter: 'A', observations: 'Sentido de pertenencia y buenos valores' },
          { subject_name: 'Educación Física y Deporte', score: 20, letter: 'A', observations: 'Coordinación motriz excelente' },
          { subject_name: 'Artes Plásticas y Música', score: 19, letter: 'A', observations: 'Gran sensibilidad y talento artístico' }
        ]
      }
    } else {
      return {
        id: 1,
        student_id: 1,
        student_name: 'Carlos Johnson Vásquez',
        student_code: 'SL-2026-301',
        grade_level: '3er Año - Sección U',
        academic_year: '2025-2026',
        period: '1er Lapso',
        education_level: 'media',
        final_average: 18.4,
        final_letter: 'A',
        is_solvent: true,
        verification_code: 'SL-BOL-2026-042',
        status: 'emitida',
        issue_date: '2026-12-18',
        teacher_observations: 'Excelente desempeño académico, liderazgo estudiantil y disciplina en las ciencias exactas.',
        subject_grades: [
          { subject_name: 'Matemática', score: 19, letter: 'A', observations: 'Excelente dominio de polinomios' },
          { subject_name: 'Física Teórica', score: 18, letter: 'A', observations: 'Destacada participación en laboratorio' },
          { subject_name: 'Castellano y Literatura', score: 17, letter: 'A', observations: 'Notable capacidad de redacción y análisis' },
          { subject_name: 'Biología Celular', score: 20, letter: 'A', observations: 'Rendimiento sobresaliente' },
          { subject_name: 'Química General', score: 18, letter: 'A', observations: 'Muy buen desenvolvimiento experimental' },
          { subject_name: 'Inglés Instrumental', score: 19, letter: 'A', observations: 'Fluidez y comprensión cabal' }
        ]
      }
    }
  }

  return reportCards.value.find(rc => rc.id === selectedReportCardId.value) || reportCards.value[0]
})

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

const getScoreBadge = (score) => {
  if (score >= 18) return 'bg-emerald-100 text-emerald-700'
  if (score >= 15) return 'bg-blue-100 text-blue-700'
  if (score >= 10) return 'bg-amber-100 text-amber-700'
  return 'bg-rose-100 text-rose-700'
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
