<template>
  <div class="min-h-screen pb-20 text-[var(--text-main)] transition-colors">
    <!-- SCREEN ONLY: Main Interface Header -->
    <div class="print:hidden max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-4">
      <!-- Breadcrumb & Top Bar -->
      <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[var(--border-color)] pb-5">
        <div>
          <div class="flex items-center gap-2 text-xs font-semibold text-[var(--primary)] uppercase tracking-wider mb-1">
            <span>Gestión Académica</span>
            <span>•</span>
            <span>Listas de Útiles</span>
          </div>
          <h1 class="text-2xl sm:text-3xl font-bold font-display text-[var(--text-heading)] tracking-tight flex items-center gap-2.5">
            <span>Listas Oficiales de Útiles Escolares {{ activeList?.academic_year_name || institution.academic_year_label || '2026-2027' }}</span>
          </h1>
          <p class="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
            {{ institution.name || 'U.E. Colegio "Santa Luisa"' }}
            <span v-if="!canManage" class="ml-1.5 text-[11px] opacity-80">· Consulta, descarga PDF y envío de sugerencias a Coordinación</span>
          </p>
        </div>

        <!-- Action Buttons -->
        <div class="flex items-center flex-wrap gap-2">
          <!-- Print / PDF Buttons (Available to all authorized viewers) -->
          <button
            @click="triggerPrint"
            :disabled="!activeList"
            type="button"
            data-testid="supplies-print-btn"
            class="btn-secondary px-3.5 py-2 text-xs"
            title="Imprimir o Guardar como PDF Oficial"
          >
            <ui-icon name="print" size="xs" />
            <span>Imprimir</span>
          </button>

          <button
            @click="downloadSuppliesPdf"
            :disabled="isExporting || !activeList"
            type="button"
            data-testid="supplies-pdf-btn"
            class="btn-primary px-3.5 py-2 text-xs"
            title="Descargar archivo PDF directamente"
          >
            <ui-icon name="download" size="xs" />
            <span>{{ isExporting ? 'Generando PDF...' : 'Descargar PDF' }}</span>
          </button>

          <!-- Non-manager Suggestion Shortcut (Docente Guía / Aula, Representante, Estudiante) -->
          <button
            v-if="!canManage && activeList && activeList.allow_suggestions !== false"
            @click="scrollToSuggestions"
            type="button"
            data-testid="supplies-suggest-scroll-btn"
            class="btn-secondary px-3.5 py-2 text-xs"
            title="Enviar una sugerencia u observación a Coordinación"
          >
            <ui-icon name="message" size="xs" />
            <span>Enviar Sugerencia</span>
          </button>

          <!-- Coordinator & Admin Actions ONLY -->
          <template v-if="canManage">
            <!-- Toggle Allow Suggestions switch -->
            <button
              v-if="activeList"
              @click="toggleAllowSuggestions"
              type="button"
              data-testid="supplies-toggle-suggestions-btn"
              class="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer"
              :class="activeList.allow_suggestions !== false
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-color)] hover:bg-[var(--bg-surface-hover)]'"
              :title="activeList.allow_suggestions !== false ? 'Buzón abierto para docentes y representantes. Clic para cerrarlo.' : 'Buzón cerrado. Clic para abrirlo.'"
            >
              <span class="w-2 h-2 rounded-full" :class="activeList.allow_suggestions !== false ? 'bg-emerald-500' : 'bg-slate-400'"></span>
              <span>{{ activeList.allow_suggestions !== false ? 'Buzón Abierto' : 'Buzón Cerrado' }}</span>
            </button>

            <!-- View Suggestions with pending badge -->
            <button
              v-if="activeList"
              @click="openSuggestionsModal"
              type="button"
              data-testid="supplies-suggestions-manage-btn"
              class="btn-secondary px-3 py-2 text-xs"
              title="Revisar sugerencias enviadas por docentes y representantes"
            >
              <ui-icon name="info" size="xs" />
              <span>Sugerencias</span>
              <span
                v-if="pendingSuggestionsCount > 0"
                class="px-1.5 py-0.5 rounded-full bg-[var(--primary)] text-white font-mono text-[10px] font-bold leading-none"
              >
                {{ pendingSuggestionsCount }}
              </span>
            </button>

            <button
              v-if="activeList"
              @click="openEditModal"
              type="button"
              data-testid="supplies-edit-btn"
              class="btn-secondary px-3.5 py-2 text-xs"
            >
              <ui-icon name="edit" size="xs" />
              <span>Editar Lista</span>
            </button>

            <button
              v-if="activeList"
              @click="openCloneModal"
              type="button"
              data-testid="supplies-clone-btn"
              class="btn-secondary px-3.5 py-2 text-xs"
              title="Duplicar para otro año escolar"
            >
              <ui-icon name="copy" size="xs" />
              <span>Clonar Lista</span>
            </button>

            <button
              @click="openCreateModal"
              type="button"
              data-testid="supplies-create-btn"
              class="btn-primary px-3.5 py-2 text-xs"
            >
              <ui-icon name="plus" size="xs" />
              <span>Nueva Lista</span>
            </button>
          </template>
        </div>
      </div>

      <!-- Education Levels & Grade Switcher -->
      <div class="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <!-- Level Tabs -->
        <div class="inline-flex p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] text-xs font-medium">
          <button
            v-for="level in levels"
            :key="level.id"
            type="button"
            @click="selectedLevel = level.id"
            :class="[
              selectedLevel === level.id
                ? 'bg-[var(--primary)] text-white shadow-xs font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-surface-hover)]'
            ]"
            class="px-3.5 py-2 rounded-lg transition-all cursor-pointer flex items-center gap-1.5"
          >
            <ui-icon :name="level.icon" size="xs" />
            <span>{{ level.label }}</span>
          </button>
        </div>

        <!-- Shopping Checklist Mode Switch -->
        <div class="flex items-center gap-3 bg-[var(--bg-surface)] border border-[var(--border-color)] px-3.5 py-2 rounded-xl">
          <label class="flex items-center gap-2 text-xs font-medium text-[var(--text-main)] cursor-pointer select-none">
            <input
              type="checkbox"
              v-model="checklistMode"
              class="rounded border-[var(--border-color)] accent-[var(--primary)] w-4 h-4 cursor-pointer"
            />
            <span>Modo Checklist de Compras</span>
          </label>
          <span v-if="checklistMode" class="text-[11px] font-mono font-semibold text-[var(--primary)] tabular-nums">
            ({{ boughtCount }}/{{ activeItems.length }})
          </span>
        </div>
      </div>

      <!-- Grade Selector Pills -->
      <div class="mt-4 flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        <button
          v-for="list in filteredLists"
          :key="list.id"
          type="button"
          @click="activeListId = list.id"
          :class="[
            activeListId === list.id
              ? 'bg-[var(--primary)] text-white font-semibold border-transparent shadow-xs'
              : 'bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-color)] hover:border-[var(--primary)]'
          ]"
          class="px-4 py-2 rounded-xl border text-xs whitespace-nowrap transition-all cursor-pointer flex items-center gap-2"
        >
          <span>{{ list.grade_name }}</span>
          <span
            :class="[
              activeListId === list.id ? 'bg-white/20 text-white' : 'bg-[var(--bg-alt)] text-[var(--text-muted)]',
              'text-[10px] font-mono px-1.5 py-0.5 rounded-md font-semibold tabular-nums'
            ]"
          >
            {{ list.items?.length || 0 }} útiles
          </span>
        </button>
      </div>

      <!-- Shopping Progress Bar -->
      <div v-if="checklistMode && activeItems.length > 0" class="mt-4 p-4 rounded-xl surface-card">
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-medium mb-2">
          <span class="text-[var(--text-heading)] flex items-center gap-2">
            <ui-icon name="supplies" size="xs" class="text-[var(--primary)]" />
            <span>Progreso de compra escolar</span>
            <span class="font-semibold text-[var(--primary)] tabular-nums">({{ boughtPercentage }}%)</span>
          </span>
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              @click="checklistFilter = 'all'"
              :class="checklistFilter === 'all' ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text-heading)]'"
              class="px-2 py-0.5 rounded text-[11px] cursor-pointer transition-colors"
            >
              Todos ({{ activeItems.length }})
            </button>
            <button
              type="button"
              @click="checklistFilter = 'pending'"
              :class="checklistFilter === 'pending' ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text-heading)]'"
              class="px-2 py-0.5 rounded text-[11px] cursor-pointer transition-colors"
            >
              Pendientes ({{ activeItems.length - boughtCount }})
            </button>
            <button
              type="button"
              @click="checklistFilter = 'bought'"
              :class="checklistFilter === 'bought' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text-heading)]'"
              class="px-2 py-0.5 rounded text-[11px] cursor-pointer transition-colors"
            >
              Comprados ({{ boughtCount }})
            </button>
          </div>
        </div>
        <div class="w-full bg-[var(--bg-alt)] rounded-full h-2 overflow-hidden">
          <div
            class="h-2 rounded-full transition-all duration-500"
            style="background-color: var(--primary);"
            :style="{ width: `${boughtPercentage}%` }"
          ></div>
        </div>
      </div>
    </div>

    <!-- MAIN DISPLAY CONTENT (Clean Institutional Card & Printable Sheet) -->
    <div class="max-w-4xl mx-auto px-4 sm:px-6 mt-4">
      <!-- Loading State -->
      <div v-if="loading" class="py-20 text-center">
        <div class="inline-block w-8 h-8 border-2 border-[var(--border-color)] border-t-[var(--primary)] rounded-full animate-spin"></div>
        <p class="text-xs text-[var(--text-muted)] mt-2 font-mono">Cargando lista oficial...</p>
      </div>

      <!-- Empty State -->
      <div v-else-if="!activeList" class="py-16 text-center surface-card p-8">
        <div class="w-12 h-12 rounded-xl bg-[var(--bg-alt)] border border-[var(--border-color)] flex items-center justify-center mx-auto mb-3 text-[var(--text-muted)]">
          <ui-icon name="planning" size="sm" />
        </div>
        <h3 class="text-base font-semibold text-[var(--text-heading)]">No hay lista registrada para este nivel</h3>
        <p class="text-xs text-[var(--text-muted)] mt-1 max-w-sm mx-auto">
          {{ canManage ? 'Selecciona otro nivel o crea una nueva lista oficial de útiles escolares.' : 'Selecciona otro nivel en las pestañas superiores para consultar su lista oficial.' }}
        </p>
      </div>

      <!-- ACTIVE LIST CARD (Visual Preview on Screen + Official Print on Paper) -->
      <div
        v-else
        class="surface-card print:bg-white print:text-black print:border-none print:shadow-none p-6 sm:p-10 transition-all"
        id="printable-supply-list"
      >
        <!-- INSTITUTIONAL MEMBRETE (Standard Venezuelan School Official Header) -->
        <div class="border-b-2 border-[var(--border-hover)] print:border-slate-900 pb-5 mb-6 text-center">
          <div class="flex items-center justify-between gap-4 mb-3">
            <!-- Left: National Coat of Arms / MPPE -->
            <div class="w-16 h-18 sm:w-20 sm:h-20 flex items-center justify-center flex-shrink-0">
              <img src="/logomppe.png" alt="MPPE" class="max-w-full max-h-full object-contain" @error="$event.target.style.display='none'" />
            </div>

            <!-- Center: Institutional Names -->
            <div class="flex-1 text-center px-1">
              <p class="text-[11px] sm:text-xs tracking-wide uppercase font-sans text-[var(--text-main)] print:text-slate-800 font-semibold">
                República Bolivariana de Venezuela
              </p>
              <p class="text-[10px] sm:text-[11px] tracking-wide uppercase font-sans text-[var(--text-muted)] print:text-slate-700 font-medium">
                Ministerio del Poder Popular para la Educación
              </p>
              <h2 class="text-lg sm:text-2xl font-bold font-display text-[var(--text-heading)] print:text-black tracking-tight mt-1 uppercase">
                {{ institution.name || 'U. E. COLEGIO "SANTA LUISA"' }}
              </h2>
            </div>

            <!-- Right: Official School Logo -->
            <div class="w-16 h-18 sm:w-20 sm:h-20 flex items-center justify-center flex-shrink-0">
              <img :src="resolvePhotoUrl(institution.logo_url) || '/logocolegio.png'" :alt="institution.name || 'Colegio'" class="max-w-full max-h-full object-contain" />
            </div>
          </div>

          <!-- Document Title & Grade Header -->
          <div class="mt-2 pt-2 border-t border-[var(--border-color)] print:border-slate-300">
            <h3 class="text-base sm:text-lg font-bold tracking-wider uppercase text-[var(--text-heading)] print:text-black">
              {{ activeList.title || `LISTA ESCOLAR ${activeList.academic_year_name} - ${activeList.grade_name.toUpperCase()}` }}
            </h3>
            <p class="text-xs font-semibold text-[var(--primary)] print:text-slate-700 uppercase tracking-widest mt-0.5">
              {{ activeList.grade_name }} • AÑO ESCOLAR {{ activeList.academic_year_name }}
            </p>
          </div>
        </div>

        <!-- SECTION 1: TEXTOS SUGERIDOS (If any) -->
        <div v-if="textbooks.length > 0" class="mb-6">
          <div class="flex items-center gap-2 mb-2.5">
            <span class="w-2 h-2 rounded-full bg-amber-500"></span>
            <h4 class="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white print:text-black font-sans">
              TEXTOS SUGERIDOS:
            </h4>
          </div>
          <div class="grid grid-cols-1 gap-1.5 pl-3 border-l-2 border-amber-500/40">
            <div
              v-for="book in textbooks"
              :key="book.id"
              :class="[
                checklistMode && isItemBought(book.id) ? 'opacity-40 line-through' : '',
                'text-xs flex items-start justify-between py-1 transition-opacity'
              ]"
            >
              <div class="flex items-start gap-2">
                <input
                  v-if="checklistMode"
                  type="checkbox"
                  :checked="isItemBought(book.id)"
                  @change="toggleItemBought(book.id)"
                  class="mt-0.5 rounded border-amber-300 text-amber-600 focus:ring-amber-500 w-3.5 h-3.5 cursor-pointer print:hidden"
                />
                <span class="text-slate-400 font-bold print:text-slate-800">✓</span>
                <div>
                  <span class="font-bold text-slate-900 dark:text-white print:text-black uppercase">
                    {{ book.item_name }}
                  </span>
                  <span v-if="book.specification" class="text-slate-600 dark:text-slate-300 print:text-slate-700 ml-1">
                    . {{ book.specification }}
                  </span>
                </div>
              </div>
              <span v-if="!book.is_mandatory" class="text-[10px] font-medium text-amber-600 dark:text-amber-400 print:text-slate-500 print:italic flex-shrink-0 ml-2">
                (Sugerido)
              </span>
            </div>
          </div>
        </div>

        <!-- SECTION 2: LIBRETAS Y CUADERNOS (If any) -->
        <div v-if="notebooks.length > 0" class="mb-6">
          <div class="flex items-center gap-2 mb-2.5">
            <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
            <h4 class="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white print:text-black font-sans">
              LIBRETAS / CUADERNOS:
            </h4>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-3 border-l-2 border-emerald-500/40">
            <div
              v-for="nb in notebooks"
              :key="nb.id"
              :class="[
                checklistMode && isItemBought(nb.id) ? 'opacity-40 line-through' : '',
                'text-xs flex items-start gap-2 py-1'
              ]"
            >
              <input
                v-if="checklistMode"
                type="checkbox"
                :checked="isItemBought(nb.id)"
                @change="toggleItemBought(nb.id)"
                class="mt-0.5 rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5 cursor-pointer print:hidden"
              />
              <span class="font-bold font-mono text-emerald-600 dark:text-emerald-400 print:text-black flex-shrink-0">
                {{ nb.quantity }}
              </span>
              <div>
                <span class="font-medium text-slate-900 dark:text-slate-100 print:text-black">
                  {{ nb.item_name }}
                </span>
                <span v-if="nb.specification" class="text-[11px] text-slate-500 dark:text-slate-400 print:text-slate-600 ml-1">
                  ({{ nb.specification }})
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- SECTION 3: ÚTILES ESCOLARES Y PAPELERÍA (Organized in 2 balanced columns matching user document) -->
        <div v-if="stationeryAndMaterials.length > 0" class="mb-6">
          <div class="flex items-center gap-2 mb-2.5">
            <span class="w-2 h-2 rounded-full bg-sky-500"></span>
            <h4 class="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white print:text-black font-sans">
              ÚTILES ESCOLARES Y MATERIALES:
            </h4>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5 pl-3 border-l-2 border-sky-500/40">
            <!-- Column 1 -->
            <div class="space-y-1.5">
              <div
                v-for="item in stationeryCol1"
                :key="item.id"
                :class="[
                  checklistMode && isItemBought(item.id) ? 'opacity-40 line-through' : '',
                  'text-xs flex items-start gap-2 py-0.5'
                ]"
              >
                <input
                  v-if="checklistMode"
                  type="checkbox"
                  :checked="isItemBought(item.id)"
                  @change="toggleItemBought(item.id)"
                  class="mt-0.5 rounded border-sky-300 text-sky-600 focus:ring-sky-500 w-3.5 h-3.5 cursor-pointer print:hidden"
                />
                <span class="font-bold font-mono text-slate-900 dark:text-white print:text-black flex-shrink-0 min-w-[20px]">
                  {{ item.quantity }}
                </span>
                <span class="text-slate-800 dark:text-slate-200 print:text-black">
                  {{ item.item_name }}
                  <span v-if="item.specification" class="text-[11px] text-slate-500 dark:text-slate-400 print:text-slate-600">
                    ({{ item.specification }})
                  </span>
                </span>
              </div>
            </div>

            <!-- Column 2 -->
            <div class="space-y-1.5">
              <div
                v-for="item in stationeryCol2"
                :key="item.id"
                :class="[
                  checklistMode && isItemBought(item.id) ? 'opacity-40 line-through' : '',
                  'text-xs flex items-start gap-2 py-0.5'
                ]"
              >
                <input
                  v-if="checklistMode"
                  type="checkbox"
                  :checked="isItemBought(item.id)"
                  @change="toggleItemBought(item.id)"
                  class="mt-0.5 rounded border-sky-300 text-sky-600 focus:ring-sky-500 w-3.5 h-3.5 cursor-pointer print:hidden"
                />
                <span class="font-bold font-mono text-slate-900 dark:text-white print:text-black flex-shrink-0 min-w-[20px]">
                  {{ item.quantity }}
                </span>
                <span class="text-slate-800 dark:text-slate-200 print:text-black">
                  {{ item.item_name }}
                  <span v-if="item.specification" class="text-[11px] text-slate-500 dark:text-slate-400 print:text-slate-600">
                    ({{ item.specification }})
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- SECTION 4: ASEO / OTROS (If any) -->
        <div v-if="hygieneAndOther.length > 0" class="mb-6">
          <div class="flex items-center gap-2 mb-2.5">
            <span class="w-2 h-2 rounded-full bg-purple-500"></span>
            <h4 class="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white print:text-black font-sans">
              ARTÍCULOS DE ASEO E HIGIENE PERSONAL:
            </h4>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-3 border-l-2 border-purple-500/40">
            <div
              v-for="item in hygieneAndOther"
              :key="item.id"
              :class="[
                checklistMode && isItemBought(item.id) ? 'opacity-40 line-through' : '',
                'text-xs flex items-start gap-2 py-1'
              ]"
            >
              <input
                v-if="checklistMode"
                type="checkbox"
                :checked="isItemBought(item.id)"
                @change="toggleItemBought(item.id)"
                class="mt-0.5 rounded border-purple-300 text-purple-600 focus:ring-purple-500 w-3.5 h-3.5 cursor-pointer print:hidden"
              />
              <span class="font-bold font-mono text-purple-600 dark:text-purple-400 print:text-black flex-shrink-0">
                {{ item.quantity }}
              </span>
              <div>
                <span class="font-medium text-slate-900 dark:text-slate-100 print:text-black">
                  {{ item.item_name }}
                </span>
                <span v-if="item.specification" class="text-[11px] text-slate-500 dark:text-slate-400 print:text-slate-600 ml-1">
                  ({{ item.specification }})
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- INSTITUTIONAL OFFICIAL NOTE BOX (Matching user document prompt) -->
        <div class="mt-8 p-4 rounded-2xl border-2 border-slate-900 dark:border-white/20 print:border-slate-900 bg-slate-50 dark:bg-white/5 print:bg-white">
          <p class="text-xs font-black uppercase text-slate-900 dark:text-white print:text-black font-sans">
            NOTA:
          </p>
          <p class="text-xs font-bold text-slate-800 dark:text-slate-200 print:text-black mt-1">
            {{ activeList.general_notes || 'TODOS LOS ÚTILES DEBEN ESTAR DEBIDAMENTE FORRADOS E IDENTIFICADOS CON NOMBRE, APELLIDO Y GRADO.' }}
          </p>
          <p v-if="activeList.delivery_instructions" class="text-[11px] text-slate-600 dark:text-slate-400 print:text-slate-700 mt-1">
            {{ activeList.delivery_instructions }}
          </p>
        </div>

        <!-- OFFICIAL SIGNATURE & SEAL FOOTER (Visible on Print and Screen) -->
        <div class="mt-12 pt-6 border-t border-slate-200 dark:border-white/10 print:border-slate-400 flex items-end justify-between gap-8">
          <div class="text-center w-48">
            <div class="border-b border-slate-400 print:border-slate-900 h-12 mb-1.5 flex items-end justify-center">
              <span class="text-[10px] text-slate-400 dark:text-slate-500 italic">Firma y Sello</span>
            </div>
            <p class="text-[10px] font-bold uppercase text-slate-700 dark:text-slate-300 print:text-black">
              Coordinación Académica
            </p>
            <p class="text-[9px] text-slate-400 print:text-slate-600">U.E. Colegio "Santa Luisa"</p>
          </div>

          <!-- Official School Seal Stamp Badge -->
          <div class="flex flex-col items-center justify-center">
            <div class="w-16 h-16 rounded-full border-2 border-dashed border-amber-600/60 dark:border-brand-gold/60 print:border-slate-700 flex flex-col items-center justify-center text-center p-1">
              <span class="text-[8px] font-black uppercase tracking-tighter text-amber-700 dark:text-brand-gold print:text-black leading-tight">SELLO OFICIAL</span>
              <span class="text-[7px] text-slate-500 print:text-slate-700 font-mono">SANTA LUISA</span>
              <span class="text-[7px] font-bold text-slate-400">{{ activeList.academic_year_name }}</span>
            </div>
          </div>

          <div class="text-center w-48">
            <div class="border-b border-slate-400 print:border-slate-900 h-12 mb-1.5 flex items-end justify-center">
              <span class="text-[10px] text-slate-400 dark:text-slate-500 italic">Firma de Dirección</span>
            </div>
            <p class="text-[10px] font-bold uppercase text-slate-700 dark:text-slate-300 print:text-black">
              Dirección General
            </p>
            <p class="text-[9px] text-slate-400 print:text-slate-600">U.E. Colegio "Santa Luisa"</p>
          </div>
        </div>
      </div>

      <!-- SUGGESTIONS BOX FOR TEACHERS & PARENTS (Screen Only) -->
      <div id="suggestions-box" class="mt-8 print:hidden">
        <!-- If suggestions are allowed for this list -->
        <div
          v-if="activeList && activeList.allow_suggestions !== false"
          class="p-6 sm:p-8 surface-card transition-all"
        >
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4 mb-5">
            <div>
              <div class="flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)] uppercase tracking-wider mb-1">
                <span><ui-icon name="info" size="xs" class="mr-1 align-text-bottom" /> Buzón de Sugerencias</span>
                <span>•</span>
                <span>Canal Directo hacia Coordinación</span>
              </div>
              <h3 class="text-lg font-bold font-display text-[var(--text-heading)] tracking-tight">
                ¿Deseas proponer alguna sugerencia sobre esta lista?
              </h3>
              <p class="text-xs text-[var(--text-muted)] mt-1 max-w-xl">
                La elaboración y edición oficial de las listas de útiles corresponde a la Coordinación. Los docentes guía y representantes pueden enviar sugerencias para su revisión en consejo.
              </p>
            </div>
            
            <div class="flex-shrink-0">
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-semibold border border-emerald-500/20">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                <span>Recepción Abierta</span>
              </span>
            </div>
          </div>

          <!-- Success Alert when sent -->
          <div
            v-if="suggestionSentSuccess"
            class="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs flex items-center justify-between gap-3 mb-4"
          >
            <div class="flex items-center gap-2">
              <ui-icon name="check" size="xs" />
              <span><strong>¡Sugerencia registrada con éxito!</strong> La Coordinación revisará tu aporte para su consideración.</span>
            </div>
            <button type="button" @click="suggestionSentSuccess = false" class="text-xs font-semibold hover:underline cursor-pointer">
              Enviar otra
            </button>
          </div>

          <!-- Suggestion Form -->
          <form v-else @submit.prevent="submitSuggestion" class="space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-semibold text-[var(--text-main)] mb-1">
                  Artículo o Texto en Cuestión (Opcional)
                </label>
                <input
                  v-model="suggestionForm.suggested_item_name"
                  type="text"
                  placeholder="ej. Libro de Física 3er Año o Libreta Cuadriculada"
                  class="input-field text-xs"
                />
              </div>

              <div>
                <label class="block text-xs font-semibold text-[var(--text-main)] mb-1">
                  Categoría del Útil
                </label>
                <select
                  v-model="suggestionForm.suggested_category"
                  class="input-field text-xs cursor-pointer"
                >
                  <option value="textbook">Texto Sugerido / Libro</option>
                  <option value="notebook">Libreta / Cuaderno</option>
                  <option value="stationery">Útil Escolar / Papelería</option>
                  <option value="hygiene">Aseo / Higiene Personal</option>
                  <option value="other">Otro Material</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-[var(--text-main)] mb-1">
                Detalle de tu Sugerencia u Observación *
              </label>
              <textarea
                ref="suggestionTextareaRef"
                v-model="suggestionForm.suggestion_text"
                required
                rows="3"
                placeholder="Indica si un material requiere ajuste, alternativa de edición o recomendación pedagógica para la Coordinación..."
                class="input-field text-xs resize-none"
              ></textarea>
            </div>

            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <span class="text-[11px] text-[var(--text-muted)]">
                Se enviará identificado como <strong class="text-[var(--text-heading)]">{{ currentUserName }}</strong> ({{ currentUserRoleLabel }}).
              </span>

              <button
                type="submit"
                data-testid="supplies-submit-suggestion-btn"
                :disabled="sendingSuggestion || !suggestionForm.suggestion_text.trim()"
                class="btn-primary px-5 py-2.5 text-xs"
              >
                <span v-if="sendingSuggestion" class="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                <span>Enviar Sugerencia a Coordinación</span>
              </button>
            </div>
          </form>
        </div>

        <!-- If suggestions are disabled for this list -->
        <div
          v-else-if="activeList"
          class="p-5 surface-card text-center"
        >
          <p class="text-xs font-medium text-[var(--text-muted)] flex items-center justify-center gap-2">
            <ui-icon name="lock" size="sm" />
            <span>El buzón de sugerencias para esta lista de grado se encuentra cerrado por la Coordinación. La lista es definitiva.</span>
          </p>
        </div>
      </div>
    </div>

    <!-- MODAL: EDIT / CREATE SUPPLY LIST (Coordinator / Admin ONLY) -->
    <Teleport to="body">
      <div
        v-if="isEditModalOpen && canManage"
        class="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs overflow-y-auto"
        @click.self="closeEditModal"
      >
        <div class="modal-panel rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl p-6">
          <div class="flex items-center justify-between border-b border-[var(--border-color)] pb-4 mb-4">
            <h3 class="text-lg font-bold text-[var(--text-heading)]">
              {{ modalForm.id ? 'Editar Lista de Útiles' : 'Crear Nueva Lista de Útiles' }}
            </h3>
            <button type="button" @click="closeEditModal" class="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-heading)] rounded-lg cursor-pointer">
              <ui-icon name="x" size="sm" />
            </button>
          </div>

          <form @submit.prevent="saveSupplyList" class="space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-semibold text-[var(--text-main)] mb-1">Nombre del Grado</label>
                <input
                  v-model="modalForm.grade_name"
                  type="text"
                  required
                  placeholder="ej. Tercer Año"
                  class="input-field text-xs"
                />
              </div>
              <div>
                <label class="block text-xs font-semibold text-[var(--text-main)] mb-1">Nivel Educativo</label>
                <select
                  v-model="modalForm.education_level"
                  class="input-field text-xs"
                >
                  <option value="preescolar">Educación Inicial (Preescolar)</option>
                  <option value="primaria">Educación Primaria (1º a 6º)</option>
                  <option value="media_general">Educación Media General (1º a 5º Año)</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-[var(--text-main)] mb-1">Título de la Lista</label>
              <input
                v-model="modalForm.title"
                type="text"
                required
                placeholder="ej. LISTA ESCOLAR 2026-2027 - TERCER AÑO"
                class="input-field text-xs"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold text-[var(--text-main)] mb-1">Nota Institucional</label>
              <textarea
                v-model="modalForm.general_notes"
                rows="2"
                class="input-field text-xs"
                placeholder="ej. TODOS LOS ÚTILES DEBEN ESTAR DEBIDAMENTE FORRADOS E IDENTIFICADOS"
              ></textarea>
            </div>

            <!-- Allow Suggestions toggle in modalForm -->
            <div class="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-alt)] border border-[var(--border-color)]">
              <div>
                <p class="text-xs font-semibold text-[var(--text-heading)]">Buzón de Sugerencias (Docentes y Representantes)</p>
                <p class="text-[11px] text-[var(--text-muted)]">Permite recibir observaciones para revisión en consejo con Coordinación</p>
              </div>
              <input
                type="checkbox"
                v-model="modalForm.allow_suggestions"
                class="w-4 h-4 rounded accent-[var(--primary)] cursor-pointer"
              />
            </div>

            <!-- Items Editor Table -->
            <div class="border-t border-[var(--border-color)] pt-3">
              <div class="flex items-center justify-between mb-2">
                <span class="text-xs font-semibold text-[var(--text-heading)]">Artículos de la Lista ({{ modalForm.items.length }})</span>
                <button
                  @click="addEmptyItem"
                  type="button"
                  class="px-2.5 py-1 text-xs rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] font-semibold hover:opacity-90 cursor-pointer"
                >
                  + Agregar Artículo
                </button>
              </div>

              <div class="max-h-60 overflow-y-auto space-y-2 pr-1">
                <div
                  v-for="(it, idx) in modalForm.items"
                  :key="idx"
                  class="flex items-center gap-2 p-2 rounded-xl bg-[var(--bg-alt)] border border-[var(--border-color)] text-xs"
                >
                  <select v-model="it.category" class="px-2 py-1.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-main)] text-[11px] w-28">
                    <option value="textbook">Texto Sugerido</option>
                    <option value="notebook">Libreta / Cuaderno</option>
                    <option value="stationery">Útil / Papelería</option>
                    <option value="art">Arte / Foami</option>
                    <option value="hygiene">Aseo Personal</option>
                  </select>

                  <input
                    v-model="it.quantity"
                    type="text"
                    placeholder="Cant."
                    class="w-16 px-2 py-1.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-main)] text-[11px]"
                  />

                  <input
                    v-model="it.item_name"
                    type="text"
                    placeholder="Nombre del útil o libro"
                    required
                    class="flex-1 px-2 py-1.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-main)] text-[11px]"
                  />

                  <input
                    v-model="it.specification"
                    type="text"
                    placeholder="Editorial / Detalle"
                    class="w-32 px-2 py-1.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-main)] text-[11px]"
                  />

                  <button
                    @click="removeItem(idx)"
                    type="button"
                    class="p-1 text-rose-500 hover:bg-rose-500/10 rounded cursor-pointer"
                    title="Eliminar"
                  >
                    <ui-icon name="x" size="xs" />
                  </button>
                </div>
              </div>
            </div>

            <!-- Footer Buttons -->
            <div class="flex items-center justify-end gap-2 pt-4 border-t border-[var(--border-color)]">
              <button
                @click="closeEditModal"
                type="button"
                class="btn-secondary px-4 py-2 text-xs"
              >
                Cancelar
              </button>
              <button
                type="submit"
                :disabled="saving"
                class="btn-primary px-5 py-2 text-xs"
              >
                {{ saving ? 'Guardando...' : 'Guardar Lista' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- MODAL: CLONE SUPPLY LIST -->
    <Teleport to="body">
      <div
        v-if="isCloneModalOpen && canManage"
        class="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs"
        @click.self="isCloneModalOpen = false"
      >
        <div class="modal-panel rounded-2xl w-full max-w-md p-6 shadow-2xl">
          <h3 class="text-base font-bold text-[var(--text-heading)] mb-2">Clonar Lista de Útiles</h3>
          <p class="text-xs text-[var(--text-muted)] mb-4">
            Duplica todos los artículos de <span class="font-semibold text-[var(--primary)]">{{ activeList?.grade_name }}</span> para un nuevo año escolar en un solo clic.
          </p>

          <div class="space-y-3">
            <div>
              <label class="block text-xs font-semibold text-[var(--text-main)] mb-1">Año Escolar Destino</label>
              <input
                v-model="cloneTargetYear"
                type="text"
                class="input-field text-xs font-mono"
                placeholder="ej. 2027-2028"
              />
            </div>
          </div>

          <div class="flex items-center justify-end gap-2 mt-6">
            <button
              @click="isCloneModalOpen = false"
              type="button"
              class="btn-secondary px-3.5 py-2 text-xs"
            >
              Cancelar
            </button>
            <button
              @click="executeClone"
              :disabled="cloning"
              class="btn-primary px-4 py-2 text-xs"
            >
              {{ cloning ? 'Clonando...' : 'Confirmar Clonación' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- MODAL: COORDINATOR SUGGESTIONS REVIEW & 1-CLICK INCORPORATION -->
    <Teleport to="body">
      <div
        v-if="isSuggestionsModalOpen && canManage"
        class="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs overflow-y-auto"
        @click.self="isSuggestionsModalOpen = false"
      >
        <div class="modal-panel rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl p-6">
          <div class="flex items-center justify-between border-b border-[var(--border-color)] pb-4 mb-4">
            <div>
              <div class="flex items-center gap-2 text-xs font-semibold text-[var(--primary)] uppercase tracking-wider">
                <span>Gestión de Sugerencias</span>
                <span>•</span>
                <span>{{ activeList?.grade_name }}</span>
              </div>
              <h3 class="text-lg font-bold font-display text-[var(--text-heading)]">
                Sugerencias y Observaciones Recibidas
              </h3>
            </div>
            <button type="button" @click="isSuggestionsModalOpen = false" class="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-heading)] rounded-lg cursor-pointer">
              <ui-icon name="x" size="sm" />
            </button>
          </div>

          <!-- Filter tabs -->
          <div class="flex items-center gap-2 mb-4 border-b border-[var(--border-color)] pb-3">
            <button
              v-for="st in [
                { id: 'all', label: 'Todas' },
                { id: 'pending', label: 'Pendientes' },
                { id: 'accepted', label: 'Aceptadas' },
                { id: 'discarded', label: 'Descartadas' }
              ]"
              :key="st.id"
              type="button"
              @click="suggestionsFilter = st.id"
              :class="suggestionsFilter === st.id ? 'bg-[var(--primary)] text-white font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text-heading)]'"
              class="px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer"
            >
              {{ st.label }}
            </button>
          </div>

          <!-- Loading state -->
          <div v-if="loadingSuggestions" class="py-12 text-center text-xs text-slate-400">
            Cargando sugerencias...
          </div>

          <!-- Empty state -->
          <div v-else-if="filteredSuggestions.length === 0" class="py-12 text-center text-xs text-slate-400">
            No hay sugerencias en esta categoría para la lista actual.
          </div>

          <!-- Suggestions List -->
          <div v-else class="max-h-[60vh] overflow-y-auto space-y-3 pr-1">
            <div
              v-for="sug in filteredSuggestions"
              :key="sug.id"
              class="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-3"
            >
              <div class="flex items-start justify-between gap-3">
                <div>
                  <div class="flex items-center gap-2">
                    <span class="text-xs font-bold text-slate-900 dark:text-white">{{ sug.user_name }}</span>
                    <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-white/10 font-mono text-slate-600 dark:text-slate-300">
                      {{ sug.user_role }}
                    </span>
                  </div>
                  <p class="text-[11px] text-slate-400 mt-0.5">{{ sug.user_email }} • {{ formatDate(sug.created_at) }}</p>
                </div>

                <!-- Status Badge -->
                <span
                  class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
                  :class="[
                    sug.status === 'pending' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20' :
                    sug.status === 'accepted' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' :
                    sug.status === 'reviewed' ? 'bg-sky-500/10 text-sky-600 border border-sky-500/20' :
                    'bg-slate-200 dark:bg-white/10 text-slate-500'
                  ]"
                >
                  {{ sug.status === 'pending'? 'Pendiente': sug.status === 'accepted'? 'Aceptada': sug.status === 'reviewed'? 'Revisada': 'Descartada'}}
                </span>
              </div>

              <!-- Item info & suggestion text -->
              <div class="bg-white dark:bg-white/5 p-3 rounded-xl border border-slate-100 dark:border-white/5 text-xs">
                <div v-if="sug.suggested_item_name" class="font-bold text-slate-900 dark:text-white mb-1 flex items-center gap-2">
                  <span><ui-icon name="mapPin" size="xs" class="mr-1 align-text-bottom" /> Artículo:</span>
                  <span class="text-amber-600 dark:text-brand-gold">{{ sug.suggested_item_name }}</span>
                  <span class="text-[10px] text-slate-400 font-normal">({{ sug.suggested_category }})</span>
                </div>
                <p class="text-slate-700 dark:text-slate-300 italic leading-relaxed">
                  "{{ sug.suggestion_text }}"
                </p>
                <p v-if="sug.admin_notes" class="text-[11px] text-emerald-600 dark:text-emerald-400 mt-2 font-medium">
                  ✓ Nota de Coordinación: {{ sug.admin_notes }}
                </p>
              </div>

              <!-- Action buttons -->
              <div class="flex items-center justify-end gap-2 pt-1">
                <!-- 1-Click Incorporation Button -->
                <button
                  v-if="sug.status !== 'accepted'"
                  @click="incorporateSuggestion(sug)"
                  :disabled="incorporatingId === sug.id"
                  type="button"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs active:scale-95 transition-all cursor-pointer"
                  title="Crea automáticamente el ítem en la lista oficial de útiles y marca como aceptada"
                >
                  <span v-if="incorporatingId === sug.id" class="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  <span v-else><ui-icon name="plus" size="sm" /></span>
                  <span>Incorporar a Lista Oficial</span>
                </button>

                <button
                  v-if="sug.status === 'pending'"
                  @click="updateSuggestionStatus(sug.id, 'reviewed')"
                  type="button"
                  class="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-white/10 cursor-pointer"
                >
                  Marcar Revisada
                </button>

                <button
                  v-if="sug.status !== 'discarded'"
                  @click="updateSuggestionStatus(sug.id, 'discarded')"
                  type="button"
                  class="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                >
                  Descartar
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useToast } from '~/composables/useToast'
import { useApi } from '~/composables/useApi'
import { useInstitution } from '~/composables/useInstitution'
import { resolvePhotoUrl } from '~/composables/usePhotoUrl'

const authStore = useAuthStore()
const toast = useToast()
const api = useApi()
const { institution } = useInstitution()
const suggestionTextareaRef = ref(null)

// State
const loading = ref(true)
const lists = ref([])
const activeListId = ref(null)
const selectedLevel = ref('media_general')
const checklistMode = ref(true)
const checklistFilter = ref('all')
const boughtItemIds = ref({})

// Modals
const isEditModalOpen = ref(false)
const isCloneModalOpen = ref(false)
const isSuggestionsModalOpen = ref(false)
const saving = ref(false)
const cloning = ref(false)
const cloneTargetYear = ref('2027-2028')

// Suggestions state
const suggestionsList = ref([])
const suggestionsFilter = ref('all')
const loadingSuggestions = ref(false)
const suggestionForm = ref({
  suggested_item_name: '',
  suggested_category: 'stationery',
  suggestion_text: ''
})
const sendingSuggestion = ref(false)
const suggestionSentSuccess = ref(false)
const incorporatingId = ref(null)

const modalForm = ref({
  id: null,
  grade_level: '',
  grade_name: '',
  education_level: 'media_general',
  academic_year_name: '2026-2027',
  title: '',
  general_notes: '',
  delivery_instructions: '',
  is_published: true,
  allow_suggestions: true,
  items: []
})

const levels = [
  { id: 'preescolar', label: 'Educación Inicial', icon: 'star' },
  { id: 'primaria', label: 'Primaria', icon: 'supplies' },
  { id: 'media_general', label: 'Media General', icon: 'students' }
]

// Strictly Coordinator and Superusuario (Admin) can create, edit, clone or manage supply lists.
// Homeroom / classroom teachers can ONLY view, print, download PDF, and submit suggestions.
const canManage = computed(() => {
  const role = String(authStore.userRole || authStore.user?.role || '').toLowerCase().trim()
  return ['admin', 'coordinator'].includes(role)
})

const scrollToSuggestions = () => {
  if (!import.meta.client) return
  const box = document.getElementById('suggestions-box')
  if (box) {
    box.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setTimeout(() => suggestionTextareaRef.value?.focus(), 350)
  }
}

const pendingSuggestionsCount = computed(() => {
  return activeList.value?.suggestions_meta?.pending || 0
})

const currentUserName = computed(() => {
  if (authStore?.user) {
    const u = authStore.user
    return u.first_name ? `${u.first_name} ${u.last_name || ''}`.trim() : (u.name || u.email)
  }
  return 'Representante'
})

const currentUserRole = computed(() => {
  return String(authStore?.user?.role || authStore?.userRole || 'parent').toLowerCase().trim()
})

const currentUserRoleLabel = computed(() => {
  const roles = {
    admin: 'Administrador',
    director: 'Director',
    coordinator: 'Coordinador',
    teacher: 'Docente',
    parent: 'Representante',
    student: 'Estudiante',
    staff: 'Personal Administrativo'
  }
  return roles[currentUserRole.value] || 'Representante'
})

// Fetch all supply lists from backend (authenticated via useApi)
const fetchSupplyLists = async () => {
  loading.value = true
  try {
    const data = await api.get('supply-lists', {}, { bypassCache: true })
    lists.value = Array.isArray(data) ? data : (data?.data || [])

    // Ensure active level & active list match available records cleanly
    if (lists.value.length > 0) {
      const inCurrent = lists.value.filter(l => l.education_level === selectedLevel.value)
      if (inCurrent.length > 0) {
        const currentStillExists = inCurrent.find(l => l.id === activeListId.value)
        if (!currentStillExists) {
          const thirdYear = inCurrent.find(l => l.grade_level === 'secundaria_3')
          activeListId.value = thirdYear ? thirdYear.id : inCurrent[0].id
        }
      } else {
        selectedLevel.value = lists.value[0].education_level || 'media_general'
        activeListId.value = lists.value[0].id
      }
    } else {
      activeListId.value = null
    }
  } catch (err) {
    console.error('Error fetching supply lists:', err)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  fetchSupplyLists()
  loadBoughtState()
})

const filteredLists = computed(() => {
  return lists.value.filter(l => l.education_level === selectedLevel.value)
})

watch(selectedLevel, () => {
  const firstInLevel = filteredLists.value[0]
  if (firstInLevel) {
    activeListId.value = firstInLevel.id
  }
})

const activeList = computed(() => {
  return lists.value.find(l => l.id === activeListId.value) || null
})

const activeItems = computed(() => {
  return activeList.value?.items || []
})

// Categorized items
const textbooks = computed(() => {
  return activeItems.value.filter(i => i.category === 'textbook')
})

const notebooks = computed(() => {
  return activeItems.value.filter(i => i.category === 'notebook')
})

const stationeryAndMaterials = computed(() => {
  return activeItems.value.filter(i => i.category === 'stationery' || i.category === 'art')
})

const stationeryCol1 = computed(() => {
  const items = stationeryAndMaterials.value
  const half = Math.ceil(items.length / 2)
  return items.slice(0, half)
})

const stationeryCol2 = computed(() => {
  const items = stationeryAndMaterials.value
  const half = Math.ceil(items.length / 2)
  return items.slice(half)
})

const hygieneAndOther = computed(() => {
  return activeItems.value.filter(i => i.category === 'hygiene' || i.category === 'other')
})

// Shopping Checklist Storage
const loadBoughtState = () => {
  if (import.meta.client) {
    try {
      const stored = localStorage.getItem('santa_luisa_bought_supplies')
      if (stored) {
        boughtItemIds.value = JSON.parse(stored)
      }
    } catch (_) {}
  }
}

const saveBoughtState = () => {
  if (import.meta.client) {
    try {
      localStorage.setItem('santa_luisa_bought_supplies', JSON.stringify(boughtItemIds.value))
    } catch (_) {}
  }
}

const isItemBought = (itemId) => {
  return Boolean(boughtItemIds.value[itemId])
}

const toggleItemBought = (itemId) => {
  boughtItemIds.value[itemId] = !boughtItemIds.value[itemId]
  saveBoughtState()
}

const boughtCount = computed(() => {
  return activeItems.value.filter(i => isItemBought(i.id)).length
})

const boughtPercentage = computed(() => {
  if (activeItems.value.length === 0) return 0
  return Math.round((boughtCount.value / activeItems.value.length) * 100)
})

// Print & PDF Export
const { downloadPdf, isExporting } = usePdfExport()

const triggerPrint = () => {
  window.print()
}

const downloadSuppliesPdf = async () => {
  if (!activeList.value) return
  const safeTitle = (activeList.value.grade_name || 'utiles')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
  const filename = `lista_utiles_${safeTitle}_${activeList.value.academic_year_name || '2026-2027'}.pdf`
  await downloadPdf('printable-supply-list', filename, {
    orientation: 'portrait',
    format: 'letter',
    margin: [8, 8, 8, 8]
  })
}

// Modal actions
const openCreateModal = () => {
  modalForm.value = {
    id: null,
    grade_level: selectedLevel.value === 'media_general' ? 'secundaria_4' : 'primaria_2',
    grade_name: '',
    education_level: selectedLevel.value,
    academic_year_name: '2026-2027',
    title: '',
    general_notes: 'TODOS LOS ÚTILES DEBEN ESTAR DEBIDAMENTE FORRADOS E IDENTIFICADOS CON NOMBRE, APELLIDO Y AÑO.',
    delivery_instructions: '',
    is_published: true,
    allow_suggestions: true,
    items: [
      { category: 'stationery', quantity: '1', item_name: 'Caja de lápices', specification: 'Grafito HB' },
      { category: 'notebook', quantity: '1', item_name: 'Cuaderno empastado', specification: 'Una línea' }
    ]
  }
  isEditModalOpen.value = true
}

const openEditModal = () => {
  if (!activeList.value) return
  modalForm.value = {
    id: activeList.value.id,
    grade_level: activeList.value.grade_level,
    grade_name: activeList.value.grade_name,
    education_level: activeList.value.education_level,
    academic_year_name: activeList.value.academic_year_name,
    title: activeList.value.title,
    general_notes: activeList.value.general_notes,
    delivery_instructions: activeList.value.delivery_instructions,
    is_published: activeList.value.is_published,
    allow_suggestions: activeList.value.allow_suggestions !== false,
    items: JSON.parse(JSON.stringify(activeList.value.items || []))
  }
  isEditModalOpen.value = true
}

const closeEditModal = () => {
  isEditModalOpen.value = false
}

const addEmptyItem = () => {
  modalForm.value.items.push({
    category: 'stationery',
    quantity: '1',
    item_name: '',
    specification: '',
    is_mandatory: true
  })
}

const removeItem = (index) => {
  modalForm.value.items.splice(index, 1)
}

const saveSupplyList = async () => {
  if (!canManage.value) return
  saving.value = true
  try {
    const isEdit = Boolean(modalForm.value.id)
    const saved = isEdit
      ? await api.patch(`supply-lists/${modalForm.value.id}`, modalForm.value)
      : await api.post('supply-lists', modalForm.value)

    toast.success(isEdit ? 'Lista actualizada con éxito' : 'Lista creada con éxito')
    await fetchSupplyLists()
    if (saved?.id) activeListId.value = saved.id
    closeEditModal()
  } catch (err) {
    toast.error('Error al guardar lista', err.data?.message || err.message)
  } finally {
    saving.value = false
  }
}

const openCloneModal = () => {
  if (!canManage.value) return
  isCloneModalOpen.value = true
}

const executeClone = async () => {
  if (!activeList.value || !canManage.value) return
  cloning.value = true
  try {
    const cloned = await api.post('supply-lists', {
      action: 'clone',
      source_list_id: activeList.value.id,
      target_academic_year: cloneTargetYear.value
    })
    toast.success(`Lista clonada exitosamente para el año ${cloneTargetYear.value}`)
    await fetchSupplyLists()
    if (cloned?.id) activeListId.value = cloned.id
    isCloneModalOpen.value = false
  } catch (err) {
    toast.error('Error al clonar lista', err.data?.message || err.message)
  } finally {
    cloning.value = false
  }
}

// Coordinator/Admin Toggle: Allow Suggestions
const toggleAllowSuggestions = async () => {
  if (!activeList.value || !canManage.value) return
  const currentVal = activeList.value.allow_suggestions !== false
  const newVal = !currentVal
  try {
    await api.patch(`supply-lists/${activeList.value.id}`, {
      allow_suggestions: newVal
    })
    activeList.value.allow_suggestions = newVal
    toast.success(newVal ? 'Buzón de sugerencias abierto para esta lista' : 'Buzón de sugerencias cerrado para esta lista')
  } catch (err) {
    console.error('Error toggling suggestions:', err)
    toast.error('Error', 'No se pudo actualizar el estado del buzón')
  }
}

// Open Suggestions Management Modal
const openSuggestionsModal = async () => {
  if (!canManage.value) return
  isSuggestionsModalOpen.value = true
  await fetchSuggestions()
}

const fetchSuggestions = async () => {
  if (!activeList.value) return
  loadingSuggestions.value = true
  try {
    const data = await api.get('supply-suggestions', { list_id: activeList.value.id }, { bypassCache: true })
    suggestionsList.value = Array.isArray(data) ? data : (data?.data || [])
  } catch (err) {
    console.error('Error fetching suggestions:', err)
  } finally {
    loadingSuggestions.value = false
  }
}

const filteredSuggestions = computed(() => {
  if (suggestionsFilter.value === 'all') return suggestionsList.value
  return suggestionsList.value.filter(s => s.status === suggestionsFilter.value)
})

// Submit Suggestion as Teacher / Parent / Student
const submitSuggestion = async () => {
  if (!activeList.value || !suggestionForm.value.suggestion_text.trim()) return
  sendingSuggestion.value = true
  try {
    await api.post('supply-suggestions', {
      list_id: activeList.value.id,
      suggested_item_name: suggestionForm.value.suggested_item_name,
      suggested_category: suggestionForm.value.suggested_category,
      suggestion_text: suggestionForm.value.suggestion_text,
      user_name: currentUserName.value,
      user_email: authStore?.user?.email || null,
      user_role: currentUserRole.value,
      user_id: authStore?.user?.id || null
    })
    suggestionSentSuccess.value = true
    suggestionForm.value = {
      suggested_item_name: '',
      suggested_category: 'stationery',
      suggestion_text: ''
    }
    if (activeList.value.suggestions_meta) {
      activeList.value.suggestions_meta.pending++
      activeList.value.suggestions_meta.total++
    }
  } catch (err) {
    console.error('Error enviando sugerencia:', err)
    toast.error('Error al enviar sugerencia', err.data?.message || err.message)
  } finally {
    sendingSuggestion.value = false
  }
}

// 1-Click Incorporation into Official Supply List
const incorporateSuggestion = async (sug) => {
  if (!canManage.value) return
  incorporatingId.value = sug.id
  try {
    await api.patch(`supply-suggestions/${sug.id}`, {
      action: 'incorporate'
    })
    toast.success('¡Artículo incorporado exitosamente a la lista oficial!')
    await fetchSupplyLists()
    await fetchSuggestions()
  } catch (err) {
    console.error('Error incorporando sugerencia:', err)
    toast.error('Error', err.data?.message || 'No se pudo incorporar el artículo')
  } finally {
    incorporatingId.value = null
  }
}

// Update Status
const updateSuggestionStatus = async (sugId, newStatus) => {
  if (!canManage.value) return
  try {
    await api.patch(`supply-suggestions/${sugId}`, {
      status: newStatus
    })
    toast.success(`Estado actualizado a ${newStatus}`)
    await fetchSuggestions()
    await fetchSupplyLists()
  } catch (err) {
    console.error('Error actualizando estado:', err)
    toast.error('Error al actualizar estado')
  }
}

const formatDate = (dateStr) => {
  if (!dateStr) return ''
  try {
    const d = new Date(dateStr)
    return d.toLocaleDateString('es-VE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    })
  } catch (_) {
    return dateStr
  }
}
</script>

<style>
@media print {
  @page {
    size: A4 portrait;
    margin: 12mm 15mm;
  }
  body {
    background-color: white !important;
    color: black !important;
  }
  .print\:hidden {
    display: none !important;
  }
  #printable-supply-list {
    border: none !important;
    box-shadow: none !important;
    padding: 0 !important;
    width: 100% !important;
  }
}
</style>
