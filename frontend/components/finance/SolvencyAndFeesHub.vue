<template>
  <div class="space-y-5">
    <!-- ==================== TAB 1: SEMÁFORO DE SOLVENCIA ==================== -->
    <template v-if="activeTab === 'solvency'">
      <!-- Summary Strip + Grace Days Control -->
      <div class="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div class="surface-card p-4">
          <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Solventes</p>
          <p class="text-2xl font-bold font-display tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
            {{ rosterSummary.solvente }}
          </p>
        </div>
        <div class="surface-card p-4">
          <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">En Gracia</p>
          <p class="text-2xl font-bold font-display tabular-nums text-blue-700 dark:text-blue-400 mt-1">
            {{ rosterSummary.en_gracia }}
          </p>
        </div>
        <div class="surface-card p-4">
          <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Prórroga / Exon.</p>
          <p class="text-2xl font-bold font-display tabular-nums text-amber-700 dark:text-amber-400 mt-1">
            {{ rosterSummary.prorroga + rosterSummary.exonerado }}
          </p>
        </div>
        <div class="surface-card p-4">
          <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Morosos / Bloq.</p>
          <p class="text-2xl font-bold font-display tabular-nums text-rose-700 dark:text-rose-400 mt-1" data-testid="solvency-overdue-count">
            {{ rosterSummary.moroso + rosterSummary.bloqueo_manual }}
          </p>
        </div>
        <div class="surface-card p-4 col-span-2 lg:col-span-1">
          <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Cartera Vencida</p>
          <p class="text-2xl font-bold font-display tabular-nums text-slate-900 dark:text-white mt-1">
            ${{ Number(rosterSummary.total_overdue_usd || 0).toFixed(2) }}
          </p>
        </div>
      </div>

      <!-- Toolbar: Search, Status Filter & Grace Days Setting -->
      <div class="surface-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
          <div class="relative flex-1 min-w-[200px]">
            <ui-icon name="search" size="sm" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              v-model.trim="solvSearch"
              @input="debouncedLoadRoster"
              type="search"
              data-testid="solvency-search-input"
              placeholder="Buscar estudiante, cédula o representante..."
              class="input-field pl-9 text-xs sm:text-sm min-h-[38px]"
            />
          </div>
          <select
            v-model="solvFilter"
            @change="loadRoster"
            data-testid="solvency-status-filter"
            class="input-field text-xs font-medium min-h-[38px] sm:w-48"
          >
            <option value="all">Todos los estados</option>
            <option value="insolvente">Insolventes (Bloqueados)</option>
            <option value="moroso">Morosos por vencimiento</option>
            <option value="en_gracia">En días de gracia</option>
            <option value="prorroga">Con prórroga activa</option>
            <option value="exonerado">Exonerados / Becados</option>
            <option value="bloqueo_manual">Bloqueo manual</option>
            <option value="solvente">Solventes al día</option>
          </select>
        </div>

        <div class="flex items-center gap-2 border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-200 dark:border-slate-800">
          <label for="grace-days-input" class="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
            Días de gracia:
          </label>
          <input
            id="grace-days-input"
            v-model.number="graceDays"
            type="number"
            min="0"
            max="60"
            data-testid="grace-days-input"
            class="w-16 px-2.5 py-1.5 text-xs font-mono font-semibold text-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
          <button
            type="button"
            :disabled="savingGrace"
            @click="saveGraceDays"
            data-testid="save-grace-days-btn"
            class="btn-secondary py-1.5 px-3 text-xs"
          >
            {{ savingGrace ? '...' : 'Aplicar' }}
          </button>
        </div>
      </div>

      <!-- Solvency Roster Table -->
      <div class="surface-card overflow-hidden">
        <div v-if="loadingRoster" class="p-10 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
          <ui-icon name="loader" size="md" class="animate-spin" />
          <span>Calculando semáforo de solvencia...</span>
        </div>
        <div v-else-if="rosterRows.length === 0" class="p-10 text-center text-xs text-slate-500">
          No hay estudiantes que coincidan con el filtro seleccionado.
        </div>
        <div v-else class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead class="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-bold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th class="py-3 px-4">Estudiante</th>
                <th class="py-3 px-3">Grado / Sección</th>
                <th class="py-3 px-3">Representante</th>
                <th class="py-3 px-3 text-right">Saldo Vencido</th>
                <th class="py-3 px-3 text-center">Solvencia</th>
                <th class="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr
                v-for="row in rosterRows.slice(0, visibleLimit)"
                :key="row.student_id"
                data-testid="solvency-roster-row"
                class="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
              >
                <td class="py-3 px-4">
                  <p class="font-semibold text-slate-900 dark:text-slate-100">{{ row.full_name }}</p>
                  <p class="text-[11px] font-mono text-slate-400">{{ row.national_id || row.student_code }}</p>
                </td>
                <td class="py-3 px-3 text-slate-600 dark:text-slate-300">{{ row.class_name }}</td>
                <td class="py-3 px-3">
                  <p class="text-slate-800 dark:text-slate-200 font-medium">{{ row.parent?.full_name || 'Sin vínculo' }}</p>
                  <p v-if="row.parent?.phone" class="text-[11px] text-slate-400 font-mono">{{ row.parent.phone }}</p>
                </td>
                <td class="py-3 px-3 text-right font-mono tabular-nums">
                  <p class="font-bold" :class="row.overdue_balance > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-800 dark:text-slate-200'">
                    ${{ Number(row.overdue_balance || 0).toFixed(2) }}
                  </p>
                  <p v-if="row.pending_balance > row.overdue_balance" class="text-[10px] text-slate-400">
                    Pend: ${{ Number(row.pending_balance || 0).toFixed(2) }}
                  </p>
                </td>
                <td class="py-3 px-3 text-center">
                  <span
                    class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border"
                    :class="solvencyBadgeClass(row.status)"
                    data-testid="solvency-status-pill"
                  >
                    {{ solvencyLabel(row.status) }}
                  </span>
                  <p v-if="row.override?.valid_until" class="text-[10px] text-slate-400 mt-0.5">
                    Hasta {{ row.override.valid_until }}
                  </p>
                </td>
                <td class="py-3 px-4 text-right">
                  <div class="inline-flex items-center gap-1.5 flex-wrap justify-end">
                    <button
                      type="button"
                      @click="$emit('register-payment-for-student', row)"
                      data-testid="solvency-pay-btn"
                      class="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-[11px] font-semibold cursor-pointer"
                    >
                      Cobrar
                    </button>
                    <button
                      type="button"
                      @click="openOverrideModal(row)"
                      data-testid="solvency-override-btn"
                      class="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold cursor-pointer"
                    >
                      Excepción
                    </button>
                    <button
                      v-if="row.override"
                      type="button"
                      @click="revokeOverride(row)"
                      data-testid="solvency-revoke-override-btn"
                      class="px-2 py-1 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-semibold cursor-pointer"
                      title="Revocar prórroga o exoneración"
                    >
                      Revocar
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
          <div v-if="rosterRows.length > visibleLimit" class="p-3 text-center border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              @click="visibleLimit += 50"
              class="btn-secondary text-xs py-1.5 px-4"
            >
              Mostrar más ({{ rosterRows.length - visibleLimit }} restantes)
            </button>
          </div>
        </div>
      </div>
    </template>

    <!-- ==================== TAB 2: MENSUALIDADES Y COBRO MASIVO ==================== -->
    <template v-else-if="activeTab === 'fees'">
      <!-- Bulk Generate Tuition Card -->
      <section class="surface-card p-5 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 class="text-sm sm:text-base font-bold font-display text-slate-900 dark:text-white">
              Emisión Masiva de Mensualidades / Aranceles
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Genera cuotas para toda la matrícula activa o una sección específica sin duplicar fechas existentes.
            </p>
          </div>
        </div>

        <form @submit.prevent="runBulkGenerate" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Concepto de Arancel *</label>
            <select v-model="bulkForm.fee_type_id" required data-testid="bulk-fee-type-select" class="input-field text-xs min-h-[38px]">
              <option value="" disabled>Seleccione arancel...</option>
              <option v-for="ft in feeTypes" :key="ft.id" :value="ft.id">
                {{ ft.name }} (${{ Number(ft.amount || 0).toFixed(2) }})
              </option>
            </select>
          </div>

          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Alcance (Sección)</label>
            <select v-model="bulkForm.class_id" class="input-field text-xs min-h-[38px]">
              <option value="">Toda la matrícula activa</option>
              <option v-for="cl in classesList" :key="cl.id" :value="cl.id">{{ cl.name }}</option>
            </select>
          </div>

          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Fecha de Vencimiento *</label>
            <input v-model="bulkForm.due_date" type="date" required data-testid="bulk-due-date-input" class="input-field text-xs min-h-[38px]" />
          </div>

          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Concepto / Mes</label>
            <input v-model.trim="bulkForm.notes" type="text" placeholder="Ej. Mensualidad Octubre 2026" class="input-field text-xs min-h-[38px]" />
          </div>

          <div>
            <button type="submit" :disabled="runningBulk" data-testid="bulk-generate-btn" class="btn-primary w-full min-h-[38px] text-xs justify-center">
              <ui-icon :name="runningBulk ? 'loader' : 'plus'" size="xs" :class="runningBulk ? 'animate-spin' : ''" />
              <span>{{ runningBulk ? 'Generando...' : 'Emitir Cuotas' }}</span>
            </button>
          </div>
        </form>
      </section>

      <!-- Issued Student Fees List -->
      <div class="surface-card overflow-hidden">
        <div class="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-bold text-slate-900 dark:text-white">Cuotas Emitidas ({{ studentFees.length }})</h3>
          <div class="flex items-center gap-2">
            <select v-model="feeStatusFilter" @change="loadStudentFees" class="input-field text-xs py-1.5 min-h-[34px]">
              <option value="">Todos los estados</option>
              <option value="pending">Pendiente</option>
              <option value="overdue">Vencida</option>
              <option value="partial">Abono Parcial</option>
              <option value="paid">Pagada</option>
              <option value="waived">Exonerada</option>
            </select>
          </div>
        </div>
        <div v-if="loadingFees" class="p-8 text-center text-xs text-slate-500">Cargando cuotas...</div>
        <div v-else-if="studentFees.length === 0" class="p-8 text-center text-xs text-slate-500">
          No hay cuotas emitidas con el filtro actual. Usa el generador masivo superior para emitir mensualidades.
        </div>
        <div v-else class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead class="bg-slate-50 dark:bg-slate-800/50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th class="py-2.5 px-4">Estudiante</th>
                <th class="py-2.5 px-3">Concepto</th>
                <th class="py-2.5 px-3">Vencimiento</th>
                <th class="py-2.5 px-3 text-right">Monto / Abonado</th>
                <th class="py-2.5 px-3 text-center">Estado</th>
                <th class="py-2.5 px-4 text-right">Acción</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              <tr v-for="f in studentFees" :key="f.id" class="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                <td class="py-2.5 px-4">
                  <p class="font-semibold text-slate-900 dark:text-white">{{ f.student_last_name }} {{ f.student_first_name }}</p>
                  <p class="text-[11px] text-slate-400">{{ f.class_name || 'Sin sección' }}</p>
                </td>
                <td class="py-2.5 px-3">
                  <p class="font-medium text-slate-800 dark:text-slate-200">{{ f.fee_name || 'Arancel' }}</p>
                  <p v-if="f.notes" class="text-[11px] text-slate-400">{{ f.notes }}</p>
                </td>
                <td class="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">{{ String(f.due_date || '').slice(0, 10) }}</td>
                <td class="py-2.5 px-3 text-right font-mono tabular-nums">
                  <span class="font-bold text-slate-900 dark:text-white">${{ Number(f.amount_due || 0).toFixed(2) }}</span>
                  <span class="block text-[10px] text-emerald-600 dark:text-emerald-400">Pag: ${{ Number(f.amount_paid || 0).toFixed(2) }}</span>
                </td>
                <td class="py-2.5 px-3 text-center">
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border" :class="feeBadgeClass(f.status)">
                    {{ feeStatusLabel(f.status) }}
                  </span>
                </td>
                <td class="py-2.5 px-4 text-right">
                  <button
                    v-if="['pending', 'overdue', 'partial'].includes(f.status)"
                    type="button"
                    @click="waiveFee(f)"
                    class="px-2 py-1 rounded text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Exonerar
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <!-- ==================== TAB 3: CATÁLOGO DE ARANCELES ==================== -->
    <template v-else-if="activeTab === 'catalog'">
      <section class="surface-card p-5 space-y-4">
        <h2 class="text-sm sm:text-base font-bold font-display text-slate-900 dark:text-white">
          {{ editingFeeTypeId ? 'Editar Arancel' : 'Crear Nuevo Concepto de Arancel' }}
        </h2>
        <form @submit.prevent="saveFeeType" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div class="lg:col-span-2">
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Nombre del Concepto *</label>
            <input v-model.trim="feeTypeForm.name" required type="text" placeholder="Ej. Mensualidad Escolar" data-testid="fee-type-name-input" class="input-field text-xs min-h-[38px]" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Monto USD *</label>
            <input v-model.number="feeTypeForm.amount" required type="number" step="0.01" min="0" data-testid="fee-type-amount-input" class="input-field text-xs font-mono min-h-[38px]" />
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Frecuencia</label>
            <select v-model="feeTypeForm.frequency" class="input-field text-xs min-h-[38px]">
              <option value="monthly">Mensual</option>
              <option value="annual">Anual</option>
              <option value="one_time">Pago Único</option>
            </select>
          </div>
          <div class="flex gap-2">
            <button type="submit" :disabled="savingFeeType" data-testid="fee-type-save-btn" class="btn-primary flex-1 min-h-[38px] text-xs justify-center">
              {{ editingFeeTypeId ? 'Actualizar' : 'Agregar' }}
            </button>
            <button v-if="editingFeeTypeId" type="button" @click="cancelEditFeeType" class="btn-secondary min-h-[38px] text-xs px-2.5">
              ✕
            </button>
          </div>
        </form>
      </section>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          v-for="ft in feeTypes"
          :key="ft.id"
          class="surface-card p-4 flex flex-col justify-between gap-3"
        >
          <div class="flex items-start justify-between gap-2">
            <div>
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">{{ ft.name }}</h3>
              <p class="text-xs text-slate-500 mt-0.5">{{ ft.description || 'Arancel institucional' }}</p>
            </div>
            <span class="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              ${{ Number(ft.amount || 0).toFixed(2) }}
            </span>
          </div>
          <!-- Two-account bank split breakdown -->
          <div v-if="parseBankSplits(ft.bank_splits).length > 0" class="flex flex-wrap gap-1.5">
            <span
              v-for="(sp, sIdx) in parseBankSplits(ft.bank_splits)"
              :key="`sp-${ft.id}-${sIdx}`"
              class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 border border-blue-200/70 dark:border-blue-800/60 tabular-nums"
            >
              <span>{{ sp.bank }}:</span>
              <strong>${{ Number(sp.amount || 0).toFixed(2) }}</strong>
              <span v-if="sp.percent" class="opacity-70">({{ sp.percent }}%)</span>
            </span>
          </div>
          <div class="flex items-center justify-between pt-2.5 border-t border-slate-100 dark:border-slate-800 text-[11px]">
            <span class="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
              {{ ft.frequency === 'monthly' ? 'Mensual' : ft.frequency === 'annual' ? 'Anual' : 'Único' }}
            </span>
            <div class="flex items-center gap-2">
              <button type="button" @click="startEditFeeType(ft)" class="text-slate-600 dark:text-slate-300 hover:underline font-semibold cursor-pointer">
                Editar
              </button>
              <button type="button" @click="archiveFeeType(ft)" class="text-rose-600 dark:text-rose-400 hover:underline font-semibold cursor-pointer">
                Desactivar
              </button>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- ==================== MODAL: OTORGAR PRÓRROGA / EXONERACIÓN / BLOQUEO ==================== -->
    <Teleport to="body">
      <div
        v-if="overrideModal.open"
        class="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
        @click.self="overrideModal.open = false"
      >
        <div class="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
          <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">Excepción Administrativa de Solvencia</h3>
              <p class="text-xs text-slate-500 mt-0.5">{{ overrideModal.student?.full_name }}</p>
            </div>
            <button type="button" @click="overrideModal.open = false" class="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
              <ui-icon name="close" size="sm" />
            </button>
          </div>

          <form @submit.prevent="submitOverride" class="p-5 space-y-4 text-xs">
            <div>
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Tipo de Excepción *</label>
              <select v-model="overrideModal.override_type" data-testid="override-type-select" class="input-field text-xs min-h-[38px]">
                <option value="prorroga">Prórroga Temporal (desbloquea hasta fecha límite)</option>
                <option value="exonerado">Exonerado / Beca (solvente permanente)</option>
                <option value="bloqueo_manual">Bloqueo Manual (restringe notas/boletas)</option>
              </select>
            </div>

            <div v-if="overrideModal.override_type === 'exonerado'">
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Categoría de Exoneración *</label>
              <select v-model="overrideModal.exemption_category" data-testid="override-category-select" class="input-field text-xs min-h-[38px]">
                <option value="hijo_trabajador">Hijo/a de Trabajador (Personal Administrativo / Obrero)</option>
                <option value="hijo_docente">Hijo/a de Docente</option>
                <option value="beca_externa">Becado/a por Terceros</option>
                <option value="caso_especial">Caso Especial (Hermanas / Dirección)</option>
              </select>
            </div>

            <div v-if="overrideModal.override_type === 'prorroga'">
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Válida hasta *</label>
              <input v-model="overrideModal.valid_until" type="date" required data-testid="override-valid-until-input" class="input-field text-xs min-h-[38px]" />
            </div>

            <div>
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Motivo (registro obligatorio de auditoría) *</label>
              <textarea
                v-model.trim="overrideModal.reason"
                required
                minlength="4"
                rows="3"
                data-testid="override-reason-input"
                placeholder="Ej. Compromiso de pago acordado con Dirección hasta fin de mes..."
                class="input-field text-xs"
              />
            </div>

            <div class="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" @click="overrideModal.open = false" class="btn-secondary text-xs">Cancelar</button>
              <button type="submit" :disabled="savingOverride" data-testid="override-submit-btn" class="btn-primary text-xs">
                {{ savingOverride ? 'Guardando...' : 'Aplicar Excepción' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, watch, onMounted } from 'vue'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'

const props = defineProps<{
  activeTab: 'solvency' | 'fees' | 'catalog'
}>()

defineEmits<{
  (e: 'register-payment-for-student', studentRow: any): void
}>()

const api = useApi()
const toast = useToast()

// Solvency Roster State
const loadingRoster = ref(false)
const rosterRows = ref<any[]>([])
const rosterSummary = ref<any>({
  total_students: 0,
  solvente: 0,
  en_gracia: 0,
  prorroga: 0,
  exonerado: 0,
  moroso: 0,
  bloqueo_manual: 0,
  total_pending_usd: 0,
  total_overdue_usd: 0
})
const graceDays = ref<number>(5)
const savingGrace = ref(false)
const solvSearch = ref('')
const solvFilter = ref('all')
const visibleLimit = ref(40)
let searchTimer: any = null

// Override Modal
const savingOverride = ref(false)
const overrideModal = reactive({
  open: false,
  student: null as any,
  override_type: 'prorroga',
  exemption_category: 'hijo_trabajador',
  valid_until: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  reason: ''
})

// Fees & Catalog State
const feeTypes = ref<any[]>([])
const classesList = ref<any[]>([])
const studentFees = ref<any[]>([])
const loadingFees = ref(false)
const feeStatusFilter = ref('')
const runningBulk = ref(false)
const bulkForm = reactive({
  fee_type_id: '' as any,
  class_id: '' as any,
  due_date: new Date().toISOString().slice(0, 10),
  notes: ''
})

const editingFeeTypeId = ref<number | null>(null)
const savingFeeType = ref(false)
const feeTypeForm = reactive({
  name: '',
  amount: 65,
  frequency: 'monthly',
  description: ''
})

const solvencyLabel = (status: string) => {
  const map: Record<string, string> = {
    solvente: 'Solvente',
    en_gracia: 'En Gracia',
    prorroga: 'Prórroga',
    exonerado: 'Exonerado',
    moroso: 'Moroso',
    bloqueo_manual: 'Bloqueo Manual'
  }
  return map[status] || status
}

const solvencyBadgeClass = (status: string) => {
  if (status === 'solvente' || status === 'exonerado') {
    return 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
  }
  if (status === 'en_gracia' || status === 'prorroga') {
    return 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
  }
  return 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
}

const feeStatusLabel = (status: string) => {
  const map: Record<string, string> = {
    pending: 'Pendiente',
    overdue: 'Vencida',
    partial: 'Parcial',
    paid: 'Pagada',
    waived: 'Exonerada'
  }
  return map[status] || status
}

const feeBadgeClass = (status: string) => {
  if (status === 'paid' || status === 'waived') return 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
  if (status === 'partial') return 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
  if (status === 'overdue') return 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
  return 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
}

const loadRoster = async () => {
  loadingRoster.value = true
  try {
    const res: any = await api.post('student-fees', {
      action: 'solvency_roster',
      search: solvSearch.value,
      status: solvFilter.value
    })
    rosterRows.value = res?.data || []
    if (res?.summary) rosterSummary.value = res.summary
    if (res?.grace_days !== undefined) graceDays.value = Number(res.grace_days)
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'Error cargando semáforo de solvencia')
  } finally {
    loadingRoster.value = false
  }
}

const debouncedLoadRoster = () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(loadRoster, 250)
}

const saveGraceDays = async () => {
  savingGrace.value = true
  try {
    const res: any = await api.post('student-fees', {
      action: 'update_grace_days',
      grace_days: graceDays.value
    })
    toast.success(`Días de gracia actualizados a ${res.grace_days} día(s).`)
    await loadRoster()
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'No se pudieron actualizar los días de gracia.')
  } finally {
    savingGrace.value = false
  }
}

const openOverrideModal = (row: any) => {
  overrideModal.student = row
  overrideModal.override_type = row.override?.override_type || 'prorroga'
  overrideModal.exemption_category = row.override?.exemption_category || 'hijo_trabajador'
  overrideModal.valid_until = row.override?.valid_until || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  overrideModal.reason = row.override?.reason || ''
  overrideModal.open = true
}

const submitOverride = async () => {
  if (!overrideModal.student) return
  savingOverride.value = true
  try {
    await api.post('student-fees', {
      action: 'grant_override',
      student_id: overrideModal.student.student_id,
      override_type: overrideModal.override_type,
      exemption_category: overrideModal.override_type === 'exonerado' ? overrideModal.exemption_category : null,
      valid_until: overrideModal.override_type === 'prorroga' ? overrideModal.valid_until : null,
      reason: overrideModal.reason
    })
    toast.success('Excepción administrativa aplicada correctamente.')
    overrideModal.open = false
    await loadRoster()
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'Error aplicando excepción.')
  } finally {
    savingOverride.value = false
  }
}

const revokeOverride = async (row: any) => {
  try {
    await api.post('student-fees', {
      action: 'revoke_override',
      student_id: row.student_id
    })
    toast.info('Excepción revocada; solvencia recalculada automáticamente.')
    await loadRoster()
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'No se pudo revocar la excepción.')
  }
}

const loadFeeTypes = async () => {
  try {
    const res: any = await api.get('fee-types?$limit=100')
    feeTypes.value = res?.data || res || []
    if (!bulkForm.fee_type_id && feeTypes.value.length > 0) {
      bulkForm.fee_type_id = feeTypes.value[0].id
    }
  } catch (_) {}
}

const loadClasses = async () => {
  try {
    const res: any = await api.get('classes?$limit=100')
    classesList.value = res?.data || res || []
  } catch (_) {}
}

const parseBankSplits = (val) => {
  if (Array.isArray(val)) return val
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val)
      return Array.isArray(parsed) ? parsed : []
    } catch { return [] }
  }
  return []
}

const loadStudentFees = async () => {
  loadingFees.value = true
  try {
    const qs = feeStatusFilter.value ? `?$limit=100&status=${encodeURIComponent(feeStatusFilter.value)}` : '?$limit=100'
    const res: any = await api.get(`student-fees${qs}`)
    studentFees.value = res?.data || res || []
  } catch (_) {
  } finally {
    loadingFees.value = false
  }
}

const runBulkGenerate = async () => {
  runningBulk.value = true
  try {
    const res: any = await api.post('student-fees', {
      action: 'generate_bulk',
      fee_type_id: Number(bulkForm.fee_type_id),
      class_id: bulkForm.class_id ? Number(bulkForm.class_id) : null,
      due_date: bulkForm.due_date,
      notes: bulkForm.notes || undefined
    })
    const exemptMsg = res.skipped_exempt ? `, ${res.skipped_exempt} exonerado(s)/becado(s)` : ''
    toast.success(`Cuotas generadas: ${res.created_count} nuevas (${res.skipped_duplicates ?? res.skipped_count} duplicadas${exemptMsg}).`)
    await Promise.all([loadStudentFees(), loadRoster()])
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'Error en generación masiva.')
  } finally {
    runningBulk.value = false
  }
}

const waiveFee = async (fee: any) => {
  try {
    await api.patch(`student-fees/${fee.id}`, { status: 'waived' })
    toast.success('Cuota marcada como exonerada.')
    await Promise.all([loadStudentFees(), loadRoster()])
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudo exonerar la cuota.')
  }
}

const startEditFeeType = (ft: any) => {
  editingFeeTypeId.value = ft.id
  feeTypeForm.name = ft.name || ''
  feeTypeForm.amount = Number(ft.amount || 0)
  feeTypeForm.frequency = ft.frequency || 'monthly'
  feeTypeForm.description = ft.description || ''
}

const cancelEditFeeType = () => {
  editingFeeTypeId.value = null
  feeTypeForm.name = ''
  feeTypeForm.amount = 65
  feeTypeForm.frequency = 'monthly'
  feeTypeForm.description = ''
}

const saveFeeType = async () => {
  savingFeeType.value = true
  try {
    if (editingFeeTypeId.value) {
      await api.patch(`fee-types/${editingFeeTypeId.value}`, { ...feeTypeForm })
      toast.success('Arancel actualizado.')
    } else {
      await api.post('fee-types', { ...feeTypeForm, currency: 'USD', is_mandatory: true })
      toast.success('Arancel creado.')
    }
    cancelEditFeeType()
    await loadFeeTypes()
  } catch (err: any) {
    toast.error(err?.data?.message || err?.message || 'Error guardando arancel.')
  } finally {
    savingFeeType.value = false
  }
}

const archiveFeeType = async (ft: any) => {
  try {
    await api.delete(`fee-types/${ft.id}`)
    toast.info(`Arancel "${ft.name}" desactivado.`)
    await loadFeeTypes()
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudo desactivar el arancel.')
  }
}

watch(() => props.activeTab, (tab) => {
  if (tab === 'solvency') loadRoster()
  if (tab === 'fees') {
    loadFeeTypes()
    loadClasses()
    loadStudentFees()
  }
  if (tab === 'catalog') loadFeeTypes()
}, { immediate: true })

defineExpose({ loadRoster, loadStudentFees })

onMounted(() => {
  loadFeeTypes()
})
</script>
