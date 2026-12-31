<template>
  <div class="space-y-6">
    
    <!-- Page Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <div class="flex items-center gap-2.5">
          <div class="w-10 h-10 rounded-2xl flex items-center justify-center text-xl text-slate-600 dark:text-slate-300">
            <ui-icon name="finance" size="sm" />
          </div>
          <h1 class="text-2xl sm:text-3xl font-bold font-display text-slate-900 dark:text-white tracking-tight">
            {{ isParent ? 'Estado de Cuenta y Pagos' : 'Finanzas, Cobranzas y Solvencia' }}
          </h1>
        </div>
        <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          {{ isParent
            ? 'Consulta tus cuotas pendientes, estado de solvencia y reporta comprobantes de pago para conciliación'
            : 'Conciliación bancaria, semáforo de solvencia, emisión masiva de mensualidades y recibos oficiales A4' }}
        </p>
      </div>

      <!-- Action Button -->
      <div class="flex items-center gap-2.5">
        <button
          v-if="canRegisterPayment"
          @click="openCreateModal($event)"
          type="button"
          data-testid="create-payment-btn"
          class="btn-primary text-xs sm:text-sm"
        >
          <ui-icon name="plus" size="sm" />
          <span>{{ isParent ? 'Reportar Pago' : 'Registrar Pago' }}</span>
        </button>
      </div>
    </div>

    <!-- Admin & Staff Navigation Tabs (4 Integrated Modules) -->
    <div
      v-if="isFinanceAdmin"
      class="flex flex-wrap items-center gap-1.5 p-1.5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl"
    >
      <button
        v-for="tab in financeTabs"
        :key="tab.id"
        type="button"
        :data-testid="`finance-tab-${tab.id}`"
        @click="activeFinanceTab = tab.id"
        class="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer"
        :class="activeFinanceTab === tab.id
          ? 'bg-brand-primary text-white shadow-xs'
          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'"
      >
        <ui-icon :name="tab.icon" size="xs" />
        <span>{{ tab.label }}</span>
      </button>
    </div>

    <!-- Live BCV Official Exchange Rate Strip (USD/Bs. & EUR/Bs.) -->
    <section
      data-testid="bcv-live-rate-strip"
      class="surface-card rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
        <div class="flex items-center gap-2">
          <span class="w-2 h-2 rounded-full" :class="bcvLive.live ? 'bg-emerald-500' : 'bg-amber-500'"></span>
          <span class="font-semibold text-[var(--text-heading)]">Tasa Oficial BCV</span>
        </div>
        <div class="flex items-center gap-1.5 tabular-nums">
          <span class="text-[var(--text-muted)]">USD:</span>
          <strong class="text-sm font-bold text-[var(--text-heading)] font-mono">
            {{ bcvLive.usd_ves ? `${bcvLive.usd_ves.toFixed(2)} Bs.` : '—' }}
          </strong>
        </div>
        <div class="flex items-center gap-1.5 tabular-nums">
          <span class="text-[var(--text-muted)]">EUR:</span>
          <strong class="text-sm font-bold text-[var(--text-heading)] font-mono">
            {{ bcvLive.eur_ves ? `${bcvLive.eur_ves.toFixed(2)} Bs.` : '—' }}
          </strong>
        </div>
        <span v-if="bcvLive.updated_at" class="text-[11px] text-[var(--text-muted)] tabular-nums">
          {{ bcvLive.source }} · {{ formatBcvDate(bcvLive.updated_at) }}
        </span>
      </div>
      <button
        type="button"
        :disabled="bcvLoading"
        @click="fetchBcvLive(true)"
        class="btn-secondary px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5 self-start sm:self-center cursor-pointer disabled:opacity-50"
      >
        <ui-icon :name="bcvLoading ? 'loader' : 'refresh'" size="xs" :class="bcvLoading ? 'animate-spin' : ''" />
        <span>{{ bcvLoading ? 'Consultando...' : 'Actualizar BCV' }}</span>
      </button>
    </section>

    <!-- Editable Official Bank Accounts & Payment Details -->
    <finance-bank-accounts-panel />

    <!-- Parent Account & Solvency Status Strip -->
    <section
      v-if="isParent"
      data-testid="parent-solvency-strip"
      class="surface-card p-5 space-y-4"
    >
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="text-sm sm:text-base font-bold font-display text-slate-900 dark:text-white">
            Estado de Solvencia Familiar
          </h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Al verificarse un pago en Administración, tus calificaciones y boletas se desbloquean de inmediato.
          </p>
        </div>
        <button type="button" @click="loadParentPortalAccount" class="btn-secondary text-xs py-1.5 px-3">
          <ui-icon name="refresh" size="xs" />
          <span>Actualizar estado</span>
        </button>
      </div>

      <div v-if="parentStudents.length > 0" class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div
          v-for="st in parentStudents"
          :key="st.id"
          class="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-3"
        >
          <div class="min-w-0">
            <p class="text-sm font-bold text-slate-900 dark:text-white truncate">{{ st.full_name || `${st.first_name} ${st.last_name}` }}</p>
            <p class="text-xs text-slate-500">{{ st.class_name || st.grade_name || 'Estudiante activo' }}</p>
          </div>
          <div class="text-right flex-shrink-0">
            <span
              class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border"
              :class="st.solvency?.is_solvent
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'"
            >
              {{ st.solvency?.is_solvent ? 'Solvente' : `En Mora ($${Number(st.solvency?.overdue_balance || 0).toFixed(2)})` }}
            </span>
          </div>
        </div>
      </div>

      <div v-if="parentOpenFees.length > 0" class="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
        <table class="w-full text-left text-xs">
          <thead class="bg-slate-50 dark:bg-slate-800/50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th class="py-2.5 px-3">Estudiante</th>
              <th class="py-2.5 px-3">Concepto</th>
              <th class="py-2.5 px-3">Vencimiento</th>
              <th class="py-2.5 px-3 text-right">Saldo Pendiente</th>
              <th class="py-2.5 px-3 text-right">Acción</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="fee in parentOpenFees" :key="fee.id">
              <td class="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">{{ fee.student_last_name }} {{ fee.student_first_name }}</td>
              <td class="py-2.5 px-3 text-slate-600 dark:text-slate-300">{{ fee.fee_name || fee.notes || 'Mensualidad' }}</td>
              <td class="py-2.5 px-3 font-mono text-slate-500">{{ String(fee.due_date || '').slice(0, 10) }}</td>
              <td class="py-2.5 px-3 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                ${{ Math.max(0, Number(fee.amount_due || 0) - Number(fee.discount || 0) - Number(fee.amount_paid || 0)).toFixed(2) }}
              </td>
              <td class="py-2.5 px-3 text-right">
                <button
                  type="button"
                  @click="openPaymentForStudentFee(fee, $event)"
                  class="px-2.5 py-1 rounded-lg bg-brand-primary text-white text-[11px] font-semibold cursor-pointer"
                >
                  Reportar pago
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Mounted Solvency / Fees / Catalog Hub (for admin & staff) -->
    <finance-solvency-and-fees-hub
      v-if="isFinanceAdmin && activeFinanceTab !== 'payments'"
      ref="solvencyHubRef"
      :active-tab="activeFinanceTab"
      @register-payment-for-student="openPaymentFromSolvencyRow"
    />

    <!-- Payments View (Shown on 'payments' tab for staff/admin, or always for parent) -->
    <template v-if="!isFinanceAdmin || activeFinanceTab === 'payments'">

    <!-- 4 KPI Summary Cards - Standardized Glass Cards -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <!-- Total Recaudado -->
      <div class="glass-card glass-card-hover rounded-2xl p-5 flex items-center justify-between min-h-[104px]">
        <div class="flex flex-col justify-center">
          <p class="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Total Recaudado</p>
          <div class="flex items-baseline gap-1 mt-1">
            <span class="text-lg font-bold text-emerald-600 dark:text-emerald-400">$</span>
            <p class="text-3xl font-black font-display text-emerald-600 dark:text-emerald-400 leading-tight tracking-tight">{{ totalCollectedFormatted }}</p>
          </div>
        </div>
        <div class="w-12 h-12 rounded-2xl flex items-center justify-center text-slate-500 dark:text-slate-300 flex-shrink-0">
          <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
      </div>

      <!-- Pagos Verificados -->
      <div class="glass-card glass-card-hover rounded-2xl p-5 flex items-center justify-between min-h-[104px]">
        <div class="flex flex-col justify-center">
          <p class="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Verificados</p>
          <div class="flex items-baseline gap-2 mt-1">
            <p class="text-3xl font-black font-display text-slate-850 dark:text-white leading-tight tracking-tight">{{ verifiedCount }}</p>
            <span class="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded-md">
              {{ verifiedRate }}%
            </span>
          </div>
        </div>
        <div class="w-12 h-12 rounded-2xl flex items-center justify-center text-slate-500 dark:text-slate-300 flex-shrink-0">
          <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
      </div>

      <!-- Pagos Pendientes / Por Conciliar -->
      <div class="glass-card glass-card-hover rounded-2xl p-5 flex items-center justify-between min-h-[104px]">
        <div class="flex flex-col justify-center">
          <p class="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Por Conciliar</p>
          <p class="text-3xl font-black font-display text-amber-500 mt-1 leading-tight tracking-tight">{{ pendingCount }}</p>
        </div>
        <div class="w-12 h-12 rounded-2xl flex items-center justify-center text-slate-500 dark:text-slate-300 flex-shrink-0">
          <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
      </div>

      <!-- Total Operaciones -->
      <div class="glass-card glass-card-hover rounded-2xl p-5 flex items-center justify-between min-h-[104px]">
        <div class="flex flex-col justify-center">
          <p class="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Operaciones</p>
          <p class="text-3xl font-black font-display text-slate-850 dark:text-white mt-1 leading-tight tracking-tight">{{ payments.length }}</p>
        </div>
        <div class="w-12 h-12 rounded-2xl flex items-center justify-center text-slate-500 dark:text-slate-300 flex-shrink-0">
          <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
        </div>
      </div>
    </div>

    <!-- Filters & Search Toolbar -->
    <div class="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
      <!-- Search Input -->
      <div class="relative flex-1 min-w-[240px]">
        <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
        <input
          v-model="search"
          type="text"
          placeholder="Buscar por pagador, cédula o N° de referencia..."
          class="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs sm:text-sm text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition-all"
        />
      </div>

      <!-- Filters Row -->
      <div class="flex flex-wrap items-center gap-2.5">
        <!-- Status Filter -->
        <select
          v-model="filterStatus"
          class="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
        >
          <option value="">Todos los estados</option>
          <option value="verificado">Verificados</option>
          <option value="pendiente">Pendientes</option>
          <option value="rechazado">Rechazados</option>
        </select>

        <!-- Method Filter -->
        <select
          v-model="filterType"
          class="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
        >
          <option value="">Todos los métodos</option>
          <option value="pago movil">Pago Móvil</option>
          <option value="transferencia">Transferencia</option>
          <option value="efectivo">Efectivo Divisas / Bs.</option>
          <option v-if="intlWalletsEnabled" value="paypal">PayPal</option>
          <option v-if="intlWalletsEnabled" value="binance">Binance Pay / USDT</option>
          <option v-if="intlWalletsEnabled" value="zinli">Zinli</option>
          <option value="otro">Otro</option>
        </select>

        <!-- View Mode Toggle -->
        <div class="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl gap-1">
          <button
            @click="switchViewMode('table')"
            type="button"
            :class="viewMode === 'table' ? 'bg-white dark:bg-slate-700 text-slate-850 dark:text-white shadow-xs font-bold' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'"
            class="p-1.5 rounded-lg text-xs transition-all"
            title="Vista de Tabla"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
            </svg>
          </button>
          <button
            @click="switchViewMode('grid')"
            type="button"
            :class="viewMode === 'grid' ? 'bg-white dark:bg-slate-700 text-slate-850 dark:text-white shadow-xs font-bold' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'"
            class="p-1.5 rounded-lg text-xs transition-all"
            title="Vista de Cuadrícula"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
            </svg>
          </button>
        </div>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="isLoading" class="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800/80">
      <div class="inline-flex items-center justify-center w-12 h-12 rounded-full mb-3 animate-spin text-slate-600 dark:text-slate-300">
        <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
        </svg>
      </div>
      <p class="text-sm font-semibold text-slate-600 dark:text-slate-400">Cargando registros de tesorería...</p>
    </div>

    <!-- Empty State -->
    <div v-else-if="filteredPayments.length === 0" class="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800/80">
      <div class="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto text-slate-400 mb-3">
        <svg class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
        </svg>
      </div>
      <h3 class="text-base font-bold text-slate-750 dark:text-white">No se encontraron pagos</h3>
      <p class="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-sm mx-auto">
        No hay registros que coincidan con los filtros aplicados en tesorería.
      </p>
    </div>

    <!-- Table View -->
    <div v-else-if="viewMode === 'table'" class="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl shadow-xs overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              <th class="py-3.5 px-4 sm:px-6">Pagador / Titular</th>
              <th class="py-3.5 px-4">Método & Referencia</th>
              <th class="py-3.5 px-4 text-center">Monto</th>
              <th class="py-3.5 px-4">Fecha</th>
              <th class="py-3.5 px-4 text-center">Estado</th>
              <th class="py-3.5 px-4 text-center">Comprobante</th>
              <th class="py-3.5 px-4 sm:px-6 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800/60">
            <tr
              v-for="p in filteredPayments"
              :key="p.id"
              data-testid="payment-row"
              class="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
            >
              <!-- Payer Info -->
              <td class="py-3.5 px-4 sm:px-6">
                <div>
                  <p class="text-xs sm:text-sm font-bold text-slate-850 dark:text-white" data-testid="payment-payer-name">
                    {{ p.payer_first_name }} {{ p.payer_last_name }}
                  </p>
                  <div class="flex items-center gap-2 mt-0.5">
                    <span class="font-mono text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                      {{ p.payer_id_card }}
                    </span>
                    <span v-if="p.payer_phone" class="text-[10px] text-slate-400 dark:text-slate-500">
                      • {{ p.payer_phone }}
                    </span>
                  </div>
                </div>
              </td>

              <!-- Method & Reference -->
              <td class="py-3.5 px-4">
                <div class="flex items-center gap-2">
                  <span 
                    :class="getMethodBadgeClass(p.payment_type)"
                    class="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider"
                  >
                    {{ p.payment_type }}
                  </span>
                  <span class="text-xs text-slate-600 dark:text-slate-400 font-medium">
                    {{ p.bank_name }}
                  </span>
                </div>
                <p class="font-mono text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                  Ref: {{ p.reference_number }}
                </p>
              </td>

              <!-- Amount -->
              <td class="py-3.5 px-4 text-center">
                <span class="text-xs sm:text-sm font-black text-slate-850 dark:text-white">
                  ${{ formatAmount(p.amount) }}
                </span>
              </td>

              <!-- Date -->
              <td class="py-3.5 px-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                {{ formatDate(p.payment_date) }}
              </td>

              <!-- Status -->
              <td class="py-3.5 px-4 text-center">
                <span
                  :class="getStatusClass(p.status)"
                  data-testid="payment-status-badge"
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold capitalize"
                >
                  <span class="w-1.5 h-1.5 rounded-full" :class="getStatusDotClass(p.status)"></span>
                  {{ p.status }}
                </span>
              </td>

              <!-- Comprobante / Recibo -->
              <td class="py-3.5 px-4 text-center">
                <button
                  v-if="p.receipt_image_url"
                  @click="openReceiptViewer(p, $event)"
                  type="button"
                  class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-orange-50 dark:bg-slate-800 dark:hover:bg-orange-950/30 text-slate-700 hover:text-orange-600 dark:text-slate-300 dark:hover:text-orange-400 text-xs font-bold transition-all border border-slate-200/80 dark:border-white/10 group cursor-pointer"
                  title="Ver comprobante adjunto"
                >
                  <span class="text-sm group-hover:scale-110 transition-transform"><ui-icon name="fileText" size="sm" /></span>
                  <span>Ver Recibo</span>
                </button>
                <span v-else class="text-[11px] text-slate-400 italic">
                  Sin adjunto
                </span>
              </td>

              <!-- Actions -->
              <td class="py-3.5 px-4 sm:px-6 text-right">
                <div class="inline-flex items-center gap-1">
                  <!-- Official A4 PDF Receipt (Verified Payments) -->
                  <button
                    v-if="p.status === 'verificado'"
                    @click="downloadPaymentReceiptPdf(p)"
                    :disabled="downloadingKey === `receipt_${p.id}`"
                    type="button"
                    data-testid="download-receipt-pdf-btn"
                    class="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                    title="Descargar Recibo Oficial A4 con QR"
                  >
                    <ui-icon :name="downloadingKey === `receipt_${p.id}` ? 'loader' : 'download'" size="xs" :class="downloadingKey === `receipt_${p.id}` ? 'animate-spin' : ''" />
                    <span>PDF</span>
                  </button>

                  <!-- Quick Verify if pending (admin/staff only) -->
                  <button
                    v-if="isFinanceAdmin && p.status === 'pendiente'"
                    @click="updateStatus(p, 'verificado')"
                    type="button"
                    data-testid="approve-payment-btn"
                    class="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-[11px] font-bold transition-colors cursor-pointer"
                    title="Aprobar pago y desbloquear solvencia"
                  >
                    Aprobar
                  </button>
                  <!-- Quick Reject if pending (admin/staff only) -->
                  <button
                    v-if="isFinanceAdmin && p.status === 'pendiente'"
                    @click="updateStatus(p, 'rechazado')"
                    type="button"
                    data-testid="reject-payment-btn"
                    class="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 text-[11px] font-bold transition-colors cursor-pointer"
                    title="Rechazar pago"
                  >
                    Rechazar
                  </button>

                  <button
                    v-if="isFinanceAdmin"
                    @click="openEditPaymentModal(p, $event)"
                    type="button"
                    data-testid="edit-payment-btn"
                    class="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    title="Editar datos del pago"
                  >
                    <ui-icon name="edit" size="xs" />
                  </button>

                  <button
                    v-if="userRole === 'admin'"
                    @click="promptDeletePayment(p, $event)"
                    type="button"
                    data-testid="delete-payment-btn"
                    class="w-7 h-7 rounded-lg flex items-center justify-center text-rose-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                    title="Desactivar registro (solo Administrador)"
                  >
                    <ui-icon name="trash" size="xs" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Grid View of Payment Cards -->
    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      <div
        v-for="p in filteredPayments"
        :key="p.id"
        class="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between transition-all hover:shadow-md"
      >
        <div>
          <!-- Header -->
          <div class="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <span 
              :class="getMethodBadgeClass(p.payment_type)"
              class="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider"
            >
              {{ p.payment_type }}
            </span>
            <span
              :class="getStatusClass(p.status)"
              class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize"
            >
              <span class="w-1.5 h-1.5 rounded-full" :class="getStatusDotClass(p.status)"></span>
              {{ p.status }}
            </span>
          </div>

          <!-- Body -->
          <div class="mt-3">
            <div class="flex items-baseline justify-between">
              <h4 class="text-sm font-bold text-slate-850 dark:text-white">
                {{ p.payer_first_name }} {{ p.payer_last_name }}
              </h4>
              <span class="text-base font-black text-slate-850 dark:text-white">
                ${{ formatAmount(p.amount) }}
              </span>
            </div>
            <p class="font-mono text-xs text-slate-400 dark:text-slate-500 mt-0.5">
              {{ p.payer_id_card }} • Ref: {{ p.reference_number }}
            </p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Banco: {{ p.bank_name }} | Fecha: {{ formatDate(p.payment_date) }}
            </p>
          </div>

          <!-- Notes -->
          <div v-if="p.admin_notes" class="mt-3 p-2.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl text-[11px] text-slate-600 dark:text-slate-400 italic">
            "{{ p.admin_notes }}"
          </div>
        </div>

        <!-- Footer Actions -->
        <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <span class="font-mono text-[10px] text-slate-400">
            ID: {{ p.id }}
          </span>

          <div class="flex items-center gap-1.5">
            <button
              v-if="p.status === 'verificado'"
              @click="downloadPaymentReceiptPdf(p)"
              type="button"
              class="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <ui-icon name="download" size="xs" />
              <span>PDF</span>
            </button>
            <button
              v-if="p.receipt_image_url"
              @click="openReceiptViewer(p, $event)"
              type="button"
              class="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
              title="Ver comprobante"
            >
              <span><ui-icon name="fileText" size="sm" /></span>
              <span>Recibo</span>
            </button>
            <button
              v-if="isFinanceAdmin && p.status === 'pendiente'"
              @click="updateStatus(p, 'verificado')"
              type="button"
              class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
            >
              Aprobar
            </button>
            <button
              v-if="isFinanceAdmin"
              @click="openEditPaymentModal(p, $event)"
              type="button"
              class="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Editar datos del pago"
            >
              <ui-icon name="edit" size="xs" />
            </button>
            <button
              v-if="userRole === 'admin'"
              @click="promptDeletePayment(p, $event)"
              type="button"
              class="w-7 h-7 rounded-lg flex items-center justify-center text-rose-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              title="Desactivar registro"
            >
              <ui-icon name="trash" size="xs" />
            </button>
          </div>
        </div>
      </div>
    </div>
    </template>

    <!-- Standardized Modal: Registrar / Editar Pago -->
    <Teleport to="body">
      <div 
        v-if="isModalOpen" 
        class="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto"
        @click.self="closeModal"
      >
        <div 
          class="bg-white dark:bg-[#111827] rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-white/10 w-full max-w-xl overflow-hidden flex flex-col max-h-[90vh] animate-scale-up"
          :style="modalSpatialStyle"
        >
          <!-- Institutional Header Banner -->
          <div class="flex-shrink-0 px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center flex-shrink-0 text-slate-700 dark:text-slate-200">
                <ui-icon name="finance" size="sm" />
              </div>
              <div>
                <h2 class="text-base sm:text-lg font-bold font-display text-slate-900 dark:text-white tracking-tight">
                  {{ isEditingPayment ? 'Editar Registro de Pago' : (isParent ? 'Reportar Comprobante de Pago' : 'Registrar Operación de Pago') }}
                </h2>
                <p class="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {{ isParent ? 'Su pago será conciliado por Administración para liberar solvencia' : 'La verificación concilia cuotas vencidas y desbloquea solvencia automáticamente' }}
                </p>
              </div>
            </div>
            <button
              @click="closeModal"
              type="button"
              class="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 flex items-center justify-center transition-all cursor-pointer"
            >
              <ui-icon name="close" size="sm" />
            </button>
          </div>

          <!-- Modal Scrollable Content -->
          <form @submit.prevent="submitPayment" class="p-6 space-y-4 overflow-y-auto flex-1">
            <!-- Student Selector with fast accent-insensitive search -->
            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2">
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Estudiante Asociado (Conciliación de Solvencia)
                </label>
                <span class="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {{ filteredSelectableStudents.length }} coincidencia{{ filteredSelectableStudents.length === 1 ? '' : 's' }}
                </span>
              </div>
              <input
                v-if="!isParent && selectableStudents.length > 5"
                v-model="studentPickerQuery"
                type="search"
                data-testid="payment-student-search"
                placeholder="Buscar estudiante por nombre, apellido, cédula o grado..."
                class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500"
              />
              <select
                v-model="form.student_id"
                data-testid="payment-student-select"
                class="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-850 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              >
                <option value="">-- Seleccionar estudiante --</option>
                <option v-for="st in filteredSelectableStudents" :key="st.id" :value="st.id">
                  {{ st.last_name }} {{ st.first_name }} ({{ st.class_name || st.grade_name || st.student_code || `#${st.id}` }})
                </option>
              </select>
            </div>

            <!-- Two-Account Distribution Reference (2026-2027) -->
            <div class="rounded-xl border border-blue-200/70 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/20 p-3 text-xs space-y-1.5">
              <p class="font-bold text-blue-900 dark:text-blue-200">Distribución oficial de aranceles 2026–2027</p>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-slate-700 dark:text-slate-300">
                <div class="p-2 rounded-lg bg-white/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/70">
                  <p class="font-semibold text-slate-900 dark:text-white">Aporte Colegio · Banco Banesco</p>
                  <p class="tabular-nums">Plan de Inversión: <strong>$50</strong> · Matrícula: <strong>$60</strong> · Mensualidad: <strong>$30</strong></p>
                </div>
                <div class="p-2 rounded-lg bg-white/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/70">
                  <p class="font-semibold text-slate-900 dark:text-white">Sociedad de Padres · Banco de Venezuela</p>
                  <p class="tabular-nums">Mensualidad (50%): <strong>$30</strong> (total mes: <strong>$60</strong>)</p>
                </div>
              </div>
            </div>
            <!-- Payer Name & Last Name -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Nombre del Titular *
                </label>
                <input
                  v-model="form.payer_first_name"
                  type="text"
                  required
                  data-testid="payment-payer-first-name"
                  placeholder="Ej. Roberto"
                  class="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-850 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Apellido del Titular *
                </label>
                <input
                  v-model="form.payer_last_name"
                  type="text"
                  required
                  data-testid="payment-payer-last-name"
                  placeholder="Ej. Sánchez"
                  class="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-850 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                />
              </div>
            </div>

            <!-- ID Card & Phone -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Cédula / Documento *
                </label>
                <input
                  v-model="form.payer_id_card"
                  type="text"
                  required
                  data-testid="payment-payer-id-card"
                  placeholder="Ej. V-18294821"
                  class="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-850 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Teléfono Móvil
                </label>
                <input
                  v-model="form.payer_phone"
                  type="text"
                  data-testid="payment-payer-phone"
                  placeholder="+58 414 1234567"
                  class="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-850 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                />
              </div>
            </div>

            <!-- Method & Bank -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Método de Pago *
                </label>
                <select
                  v-model="form.payment_type"
                  required
                  data-testid="payment-type-select"
                  class="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-850 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                >
                  <option value="pago movil">Pago Móvil (Bs.)</option>
                  <option value="transferencia">Transferencia Bancaria (Bs.)</option>
                  <option value="efectivo">Efectivo en Divisas ($ / € / Bs.)</option>
                  <option v-if="intlWalletsEnabled" value="paypal">PayPal (USD)</option>
                  <option v-if="intlWalletsEnabled" value="binance">Binance Pay / USDT</option>
                  <option v-if="intlWalletsEnabled" value="zinli">Zinli (USD)</option>
                  <option value="otro">Otro</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Banco *
                </label>
                <select
                  v-model="form.bank_name"
                  required
                  data-testid="payment-bank-select"
                  class="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-850 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                >
                  <option value="Banesco">Banesco</option>
                  <option value="Banco de Venezuela">Banco de Venezuela</option>
                  <option value="Mercantil">Banco Mercantil</option>
                  <option value="BNC">Banco Nacional de Crédito (BNC)</option>
                  <option value="Provincial">BBVA Provincial</option>
                  <option value="Bancaribe">Bancaribe</option>
                  <option value="Caja Principal">Caja Principal (Efectivo)</option>
                </select>
              </div>
            </div>

            <!-- Reference & Amount -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  N° de Referencia *
                </label>
                <input
                  v-model="form.reference_number"
                  type="text"
                  required
                  data-testid="payment-reference-input"
                  placeholder="Ej. REF-938210"
                  class="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-mono font-bold text-slate-850 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Monto ($ USD) *
                </label>
                <input
                  v-model.number="form.amount"
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  data-testid="payment-amount-input"
                  placeholder="75.00"
                  class="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-black text-slate-850 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                />
              </div>
            </div>

            <!-- Payment Date & Status (Status visible only for staff) -->
            <div class="grid grid-cols-1 gap-3" :class="isStaff ? 'sm:grid-cols-2' : 'sm:grid-cols-1'">
              <div>
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Fecha de Operación *
                </label>
                <input
                  v-model="form.payment_date"
                  type="date"
                  required
                  data-testid="payment-date-input"
                  class="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-850 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                />
              </div>
              <div v-if="isStaff">
                <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Estado Inicial
                </label>
                <select
                  v-model="form.status"
                  data-testid="payment-status-select"
                  class="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-850 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                >
                  <option value="verificado">Verificado</option>
                  <option value="pendiente">Pendiente</option>
                  <option value="rechazado">Rechazado</option>
                </select>
              </div>
            </div>

            <!-- Notes -->
            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Concepto / Observaciones
              </label>
              <textarea
                v-model="form.admin_notes"
                rows="2"
                data-testid="payment-notes-input"
                placeholder="Ej. Mensualidad Septiembre 2026 - Estudiante Juan Pérez"
                class="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-xl p-3 text-xs sm:text-sm text-slate-850 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              ></textarea>
            </div>

            <!-- Adjuntar Comprobante de Pago (Recibo / Capture) -->
            <div>
              <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                <span>Comprobante de Pago (Capture / PDF)</span>
                <span class="text-[10px] font-normal text-slate-400">Opcional pero recomendado</span>
              </label>

              <!-- Upload Drag & Drop Area -->
              <div 
                class="relative border-2 border-dashed rounded-2xl p-3 sm:p-4 text-center transition-all"
                :class="isDragging ? 'border-orange-500 bg-orange-50/40 dark:bg-orange-950/20' : 'border-slate-200 dark:border-slate-700/80 hover:border-orange-400/60 dark:hover:border-orange-500/40 bg-slate-50/50 dark:bg-slate-800/40'"
                @dragover.prevent="isDragging = true"
                @dragleave.prevent="isDragging = false"
                @drop.prevent="handleReceiptDrop"
              >
                <input 
                  type="file" 
                  ref="receiptFileInputRef"
                  @change="handleReceiptFileChange"
                  accept="image/png,image/jpeg,image/webp,image/jpg,application/pdf"
                  class="hidden"
                />

                <!-- File Preview / Upload Status -->
                <div v-if="form.receipt_image_url" class="flex items-center gap-3 text-left">
                  <!-- Thumbnail / Icon -->
                  <div class="w-14 h-14 rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-700 flex-shrink-0 border border-slate-200 dark:border-slate-700">
                    <img 
                      v-if="isImageUrl(form.receipt_image_url)" 
                      :src="form.receipt_image_url" 
                      alt="Comprobante" 
                      class="w-full h-full object-cover cursor-pointer"
                      @click="previewReceiptFull(form.receipt_image_url)"
                    />
                    <div v-else class="w-full h-full flex flex-col items-center justify-center text-rose-500">
                      <span class="text-xl"><ui-icon name="fileText" size="sm" /></span>
                      <span class="text-[9px] font-bold uppercase">PDF</span>
                    </div>
                  </div>

                  <!-- File Info -->
                  <div class="flex-1 min-w-0">
                    <p class="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {{ receiptFileName || 'Comprobante_adjunto' }}
                    </p>
                    <p class="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5 flex items-center gap-1">
                      <span>✓</span> Listo para registrar
                    </p>
                    <div class="flex items-center gap-2 mt-1">
                      <button 
                        type="button" 
                        @click="triggerFileInput"
                        class="text-[11px] text-orange-600 hover:text-orange-700 font-bold underline cursor-pointer"
                      >
                        Cambiar
                      </button>
                      <button 
                        type="button" 
                        @click="removeAttachedReceipt"
                        class="text-[11px] text-rose-500 hover:text-rose-700 font-bold underline cursor-pointer"
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                </div>

                <!-- Empty State Dropzone -->
                <div v-else class="cursor-pointer py-2" @click="triggerFileInput">
                  <div class="w-10 h-10 mx-auto rounded-full flex items-center justify-center mb-2 text-slate-600 dark:text-slate-300">
                    <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <p class="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Arrastra el comprobante o <span class="text-orange-600 dark:text-orange-400 underline">haz clic aquí</span>
                  </p>
                  <p class="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                    Captura Pago Móvil, transferencia bancaria (PNG, JPG, PDF máx. 5MB)
                  </p>
                </div>
              </div>
            </div>
          </form>

          <!-- Elevated Standard Footer -->
          <div class="px-6 py-4 border-t border-slate-200 dark:border-white/10 bg-slate-50/95 dark:bg-[#0F172A]/95 flex items-center justify-end gap-3 flex-shrink-0 shadow-xs">
            <button
              @click="closeModal"
              type="button"
              class="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold bg-white hover:bg-slate-100 text-slate-700 dark:bg-white/10 dark:hover:bg-white/15 dark:text-slate-200 border border-slate-200 dark:border-white/10 rounded-xl transition-all active:scale-[0.98] cursor-pointer shadow-xs"
            >
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12" />
              </svg>
              <span>Cancelar</span>
            </button>
            <button
              @click="submitPayment"
              :disabled="isSubmitting"
              type="button"
              data-testid="submit-payment-btn"
              class="btn-primary text-xs sm:text-sm"
            >
              <ui-icon name="check" size="xs" />
              <span>{{ isSubmitting ? 'Guardando...' : (isEditingPayment ? 'Guardar Cambios' : (isParent ? 'Enviar Reporte' : 'Registrar Pago')) }}</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal: Eliminar Pago -->
    <Teleport to="body">
      <div 
        v-if="isDeleteModalOpen" 
        class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs transition-opacity duration-200"
        @click.self="isDeleteModalOpen = false"
      >
        <div 
          class="bg-white dark:bg-[#111827] rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-white/10 w-full max-w-md overflow-hidden flex flex-col max-h-[85vh] transition-all animate-scale-up text-center"
          :style="modalSpatialStyle"
        >
          <div class="p-6">
            <div class="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4 text-slate-600 dark:text-slate-300">
              <svg class="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </div>
            <h3 class="text-base sm:text-lg font-bold font-display text-slate-850 dark:text-white">
              ¿Eliminar este registro de pago?
            </h3>
            <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2">
              Se eliminará el registro con referencia <strong class="text-slate-800 dark:text-slate-100">{{ paymentToDelete?.reference_number }}</strong> por ${{ paymentToDelete?.amount }}.
            </p>
          </div>

          <!-- Permanent Sticky Footer -->
          <div class="px-6 py-4 border-t border-slate-100 dark:border-white/10 bg-slate-50/95 dark:bg-[#0F172A]/95 flex items-center justify-center gap-3 flex-shrink-0">
            <button
              @click="isDeleteModalOpen = false"
              type="button"
              class="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold bg-white hover:bg-slate-100 text-slate-700 dark:bg-white/10 dark:hover:bg-white/15 dark:text-slate-200 border border-slate-200 dark:border-white/10 rounded-xl transition-all active:scale-[0.98] cursor-pointer shadow-xs"
            >
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12" />
              </svg>
              <span>Cancelar</span>
            </button>
            <button
              @click="confirmDeletePayment"
              type="button"
              data-testid="confirm-delete-payment-btn"
              class="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20 active:scale-[0.98] transition-all cursor-pointer"
            >
              Eliminar
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Floating Feedback Toast -->
    <Teleport to="body">
      <div 
        v-if="toastMessage" 
        class="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-slate-800 text-xs sm:text-sm font-bold animate-in fade-in slide-in-from-bottom-5 duration-200"
      >
        <span class="w-2 h-2 rounded-full bg-orange-500"></span>
        <span>{{ toastMessage }}</span>
      </div>
    </Teleport>

    <!-- Modal: Inspección de Comprobante / Recibo de Pago -->
    <Teleport to="body">
      <div 
        v-if="isReceiptModalOpen" 
        class="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto"
        @click.self="closeReceiptViewer"
      >
        <div 
          class="bg-white dark:bg-[#111827] rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-white/10 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] animate-scale-up"
          :style="modalSpatialStyle"
        >
          <!-- Institutional Header Banner -->
          <div class="flex-shrink-0 px-6 py-4 bg-gradient-to-r from-brand-primary via-brand-purple to-brand-primary border-b border-brand-gold/30 text-white flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0 text-slate-600 dark:text-slate-300">
                <ui-icon name="fileText" size="sm" />
              </div>
              <div>
                <h2 class="text-base sm:text-lg font-bold font-display text-white tracking-tight">
                  Comprobante de Operación Bancaria
                </h2>
                <p class="text-[11px] font-semibold text-brand-gold/90 uppercase tracking-wider">
                  U.E SANTA LUISA • AUDITORÍA Y CONCILIACIÓN
                </p>
              </div>
            </div>
            <button 
              @click="closeReceiptViewer" 
              type="button" 
              class="w-8.5 h-8.5 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-all cursor-pointer shadow-xs active:scale-95"
            >
              ✕
            </button>
          </div>

          <!-- Body: Image / Document Viewer & Payment Details -->
          <div class="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
            <!-- Payment Quick Summary Card -->
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-2xl border border-slate-100 dark:border-white/5 text-xs">
              <div>
                <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Titular</span>
                <span class="font-bold text-slate-800 dark:text-slate-200 truncate block">
                  {{ selectedReceiptPayment?.payer_first_name }} {{ selectedReceiptPayment?.payer_last_name }}
                </span>
                <span class="text-[10px] font-mono text-slate-400">{{ selectedReceiptPayment?.payer_id_card }}</span>
              </div>
              <div>
                <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Monto</span>
                <span class="text-sm font-black text-slate-850 dark:text-white block">
                  ${{ formatAmount(selectedReceiptPayment?.amount) }}
                </span>
              </div>
              <div>
                <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Fecha</span>
                <span class="font-semibold text-slate-700 dark:text-slate-300 block">
                  {{ formatDate(selectedReceiptPayment?.payment_date) }}
                </span>
              </div>
              <div>
                <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Estado Actual</span>
                <span 
                  :class="getStatusClass(selectedReceiptPayment?.status)"
                  class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold capitalize mt-0.5"
                >
                  <span class="w-1.5 h-1.5 rounded-full" :class="getStatusDotClass(selectedReceiptPayment?.status)"></span>
                  {{ selectedReceiptPayment?.status }}
                </span>
              </div>
            </div>

            <!-- Notes if any -->
            <div v-if="selectedReceiptPayment?.admin_notes" class="p-3 bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/30 rounded-xl text-xs text-amber-900 dark:text-amber-200">
              <span class="font-bold">Observación:</span> {{ selectedReceiptPayment?.admin_notes }}
            </div>

            <!-- Full-view Receipt Container -->
            <div class="relative bg-slate-900/90 dark:bg-black/80 rounded-2xl p-2 sm:p-4 min-h-[300px] flex items-center justify-center overflow-hidden border border-slate-800">
              <template v-if="isImageUrl(selectedReceiptPayment?.receipt_image_url)">
                <img 
                  :src="selectedReceiptPayment?.receipt_image_url" 
                  alt="Capture de Comprobante" 
                  class="max-h-[50vh] w-auto max-w-full rounded-xl object-contain shadow-2xl transition-transform duration-200 hover:scale-105"
                />
              </template>
              <div v-else class="text-center py-10 px-4 text-white">
                <span class="text-5xl block mb-3"><ui-icon name="planning" size="sm" /></span>
                <p class="text-sm font-bold">Documento Adjunto (PDF o Archivo Externo)</p>
                <a 
                  :href="selectedReceiptPayment?.receipt_image_url" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  class="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition-all shadow-md"
                >
                  <span>Abrir Documento Completo</span>
                  <span>↗</span>
                </a>
              </div>
            </div>
          </div>

          <!-- Sticky Footer Actions: Admin verification actions + Close -->
          <div class="px-6 py-4 border-t border-slate-200 dark:border-white/10 bg-slate-50/95 dark:bg-[#0F172A]/95 flex flex-wrap items-center justify-between gap-2 flex-shrink-0 shadow-xs">
            <!-- Left: Download or View Original -->
            <a 
              :href="selectedReceiptPayment?.receipt_image_url" 
              target="_blank" 
              download 
              class="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors flex items-center gap-1.5"
            >
              <span><ui-icon name="download" size="sm" /></span>
              <span>Descargar Comprobante</span>
            </a>

            <!-- Right: Admin Approval / Rejection Controls & Cancel Button -->
            <div class="flex items-center gap-2">
              <template v-if="isStaff && selectedReceiptPayment?.status === 'pendiente'">
                <button
                  @click="updateStatus(selectedReceiptPayment, 'rechazado'); closeReceiptViewer()"
                  type="button"
                  class="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 transition-colors cursor-pointer"
                >
                  ✕ Rechazar Pago
                </button>
                <button
                  @click="updateStatus(selectedReceiptPayment, 'verificado'); closeReceiptViewer()"
                  type="button"
                  class="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer flex items-center gap-1"
                >
                  <span>✓</span>
                  <span>Verificar y Aprobar</span>
                </button>
              </template>

              <button
                @click="closeReceiptViewer"
                type="button"
                class="inline-flex items-center justify-center gap-2 px-5 py-2 text-xs sm:text-sm font-bold bg-white hover:bg-slate-100 text-slate-700 dark:bg-white/10 dark:hover:bg-white/15 dark:text-slate-200 border border-slate-200 dark:border-white/10 rounded-xl transition-all active:scale-[0.98] cursor-pointer shadow-xs"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12" />
                </svg>
                <span>Cerrar</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/composables/useApi'
import { useVectorPdf } from '~/composables/useVectorPdf'
import { useInstitution } from '~/composables/useInstitution'

const authStore = useAuthStore()
const api = useApi()
const { downloadingKey, downloadVectorPdf } = useVectorPdf()
const { institution } = useInstitution()

const intlWalletsEnabled = computed(() =>
  Boolean(institution.value?.settings?.international_wallets_enabled === true)
)

const bcvLoading = ref(false)
const bcvLive = ref({
  usd_ves: null,
  eur_ves: null,
  source: 'BCV Oficial',
  updated_at: '',
  live: false
})

const formatBcvDate = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return String(iso).slice(0, 10)
  return d.toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' })
}

const fetchBcvLive = async (force = false) => {
  bcvLoading.value = true
  try {
    const res = await api.get(`exchange-rates/bcv-live${force ? '?force=1' : ''}`, {}, { bypassCache: true })
    if (res) {
      bcvLive.value = {
        usd_ves: res.usd_ves ? Number(res.usd_ves) : null,
        eur_ves: res.eur_ves ? Number(res.eur_ves) : null,
        source: res.source || 'BCV Oficial',
        updated_at: res.updated_at || '',
        live: Boolean(res.live)
      }
    }
  } catch (_) {}
  finally {
    bcvLoading.value = false
  }
}

const userRole = computed(() => authStore.userRole || authStore.user?.role || 'parent')
const isFinanceAdmin = computed(() => ['admin', 'staff'].includes(userRole.value))
const isStaff = computed(() => isFinanceAdmin.value)
const isParent = computed(() => userRole.value === 'parent')
const canManage = computed(() => isFinanceAdmin.value)
const canRegisterPayment = computed(() => isFinanceAdmin.value || isParent.value)

const financeTabs = [
  { id: 'payments', label: 'Conciliación de Pagos', icon: 'finance' },
  { id: 'solvency', label: 'Semáforo de Solvencia', icon: 'shield' },
  { id: 'fees', label: 'Mensualidades y Cobro Masivo', icon: 'calendar' },
  { id: 'catalog', label: 'Catálogo de Aranceles', icon: 'tag' }
]
const activeFinanceTab = ref('payments')
const solvencyHubRef = ref(null)

// Selectable students for payment-to-fee reconciliation (with accent-insensitive search)
const allStudents = ref([])
const parentStudents = ref([])
const parentOpenFees = ref([])
const studentPickerQuery = ref('')
const selectableStudents = computed(() => (isParent.value ? parentStudents.value : allStudents.value))

const normalizeSearchText = (val) =>
  String(val || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()

const filteredSelectableStudents = computed(() => {
  const list = selectableStudents.value || []
  const raw = normalizeSearchText(studentPickerQuery.value)
  if (!raw) return list
  const tokens = raw.split(/\s+/).filter(Boolean)
  return list.filter(st => {
    const haystack = normalizeSearchText(
      `${st.last_name || ''} ${st.first_name || ''} ${st.student_code || ''} ${st.id_card || ''} ${st.class_name || ''} ${st.grade_name || ''}`
    )
    return tokens.every(tok => haystack.includes(tok))
  })
})

// State
const payments = ref([])
const search = ref('')
const filterStatus = ref('')
const filterType = ref('')
const viewMode = ref('table') // 'table' | 'grid'
const isLoading = ref(false)
const isSubmitting = ref(false)
const toastMessage = ref('')

// Receipt file attachment state
const receiptFileInputRef = ref(null)
const isDragging = ref(false)
const receiptFileName = ref('')

// Receipt full inspection modal state
const isReceiptModalOpen = ref(false)
const selectedReceiptPayment = ref(null)

// Modal state
const isModalOpen = ref(false)
const isDeleteModalOpen = ref(false)
const paymentToDelete = ref(null)

const triggerOrigin = ref({ x: 50, y: 50 })
const modalSpatialStyle = computed(() => ({
  transformOrigin: `${triggerOrigin.value.x}% ${triggerOrigin.value.y}%`
}))

const form = ref({
  student_id: '',
  payer_first_name: '',
  payer_last_name: '',
  payer_id_card: '',
  payer_phone: '',
  payment_type: 'pago movil',
  bank_name: 'Banesco',
  reference_number: '',
  amount: 65.00,
  payment_date: new Date().toISOString().split('T')[0],
  status: isStaff.value ? 'verificado' : 'pendiente',
  receipt_image_url: '',
  admin_notes: '',
  caller_role: userRole.value
})

// KPIs
const totalCollected = computed(() => {
  return payments.value
    .filter(p => p.status === 'verificado')
    .reduce((acc, p) => acc + Number(p.amount || 0), 0)
})

const totalCollectedFormatted = computed(() => {
  return totalCollected.value.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
})

const verifiedCount = computed(() => payments.value.filter(p => p.status === 'verificado').length)
const pendingCount = computed(() => payments.value.filter(p => p.status === 'pendiente').length)

const verifiedRate = computed(() => {
  if (payments.value.length === 0) return 0
  return Math.round((verifiedCount.value / payments.value.length) * 100)
})

// Filtered payments
const filteredPayments = computed(() => {
  let list = payments.value

  if (filterStatus.value) {
    list = list.filter(p => p.status === filterStatus.value)
  }

  if (filterType.value) {
    list = list.filter(p => p.payment_type === filterType.value)
  }

  if (search.value.trim()) {
    const q = search.value.toLowerCase().trim()
    list = list.filter(p => 
      `${p.payer_first_name} ${p.payer_last_name}`.toLowerCase().includes(q) ||
      (p.payer_id_card && p.payer_id_card.toLowerCase().includes(q)) ||
      (p.reference_number && p.reference_number.toLowerCase().includes(q)) ||
      (p.bank_name && p.bank_name.toLowerCase().includes(q))
    )
  }

  return list
})

const formatAmount = (val) => {
  if (val === null || val === undefined) return '0.00'
  return Number(val).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const formatDate = (d) => {
  if (!d) return ''
  const str = typeof d === 'string' ? d.split('T')[0] : new Date(d).toISOString().split('T')[0]
  return str
}

const getStatusClass = (status) => {
  if (status === 'verificado') return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
  if (status === 'pendiente') return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
  return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
}

const getStatusDotClass = (status) => {
  if (status === 'verificado') return 'bg-emerald-500'
  if (status === 'pendiente') return 'bg-amber-500'
  return 'bg-rose-500'
}

const getMethodBadgeClass = (type) => {
  if (type === 'pago movil') return 'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300'
  if (type === 'transferencia') return 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
  if (type === 'efectivo') return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
  return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
}

const switchViewMode = (mode) => {
  viewMode.value = mode
}

// Modal actions
const captureTriggerOrigin = (event) => {
  if (event && event.clientX && event.clientY) {
    triggerOrigin.value = {
      x: Math.round((event.clientX / window.innerWidth) * 100),
      y: Math.round((event.clientY / window.innerHeight) * 100)
    }
  } else {
    triggerOrigin.value = { x: 50, y: 50 }
  }
}

const isEditingPayment = ref(false)
const editingPaymentId = ref(null)

const openCreateModal = (event) => {
  captureTriggerOrigin(event)
  isEditingPayment.value = false
  editingPaymentId.value = null
  receiptFileName.value = ''
  
  // Default values based on current logged in user
  const u = authStore.user || {}
  const defaultFirstName = u.first_name || (u.name ? u.name.split(' ')[0] : '')
  const defaultLastName = u.last_name || (u.name ? u.name.split(' ').slice(1).join(' ') : '')

  form.value = {
    student_id: isParent.value && parentStudents.value[0]?.id ? parentStudents.value[0].id : '',
    payer_first_name: defaultFirstName,
    payer_last_name: defaultLastName,
    payer_id_card: u.id_card || '',
    payer_phone: u.phone || '',
    payment_type: 'pago movil',
    bank_name: 'Banesco',
    reference_number: `REF-${Date.now().toString().slice(-6)}`,
    amount: 65.00,
    payment_date: new Date().toISOString().split('T')[0],
    status: isStaff.value ? 'verificado' : 'pendiente',
    receipt_image_url: '',
    admin_notes: '',
    caller_role: userRole.value
  }
  isModalOpen.value = true
}

const openPaymentFromSolvencyRow = (row) => {
  isEditingPayment.value = false
  editingPaymentId.value = null
  receiptFileName.value = ''
  const pNameParts = String(row.parent?.full_name || row.full_name || '').trim().split(/\s+/)
  form.value = {
    student_id: row.student_id || '',
    payer_first_name: pNameParts[0] || '',
    payer_last_name: pNameParts.slice(1).join(' ') || pNameParts[0] || '',
    payer_id_card: row.parent?.national_id || row.national_id || '',
    payer_phone: row.parent?.phone || '',
    payment_type: 'pago movil',
    bank_name: 'Banesco',
    reference_number: `REF-${Date.now().toString().slice(-6)}`,
    amount: Number(row.overdue_balance || row.pending_balance || 65),
    payment_date: new Date().toISOString().split('T')[0],
    status: 'verificado',
    receipt_image_url: '',
    admin_notes: `Cancelación mensualidad - ${row.full_name}`,
    caller_role: userRole.value
  }
  isModalOpen.value = true
}

const openPaymentForStudentFee = (fee, event) => {
  captureTriggerOrigin(event)
  openCreateModal(event)
  const owed = Math.max(1, Number(fee.amount_due || 0) - Number(fee.discount || 0) - Number(fee.amount_paid || 0))
  form.value.student_id = fee.student_id || ''
  form.value.amount = Number(owed.toFixed(2))
  form.value.admin_notes = `${fee.fee_name || 'Mensualidad'} - ${fee.student_last_name || ''} ${fee.student_first_name || ''}`.trim()
}

const downloadPaymentReceiptPdf = async (p) => {
  const ok = await downloadVectorPdf(
    `/reports-pdf/payment-receipt/${p.id}`,
    {},
    `Recibo_Pago_${p.id}.pdf`,
    `receipt_${p.id}`
  )
  if (ok) showToast('Recibo oficial A4 descargado correctamente')
  else showToast('No se pudo generar el recibo PDF')
}

const openEditPaymentModal = (payment, event) => {
  captureTriggerOrigin(event)
  isEditingPayment.value = true
  editingPaymentId.value = payment.id
  receiptFileName.value = payment.receipt_image_url ? 'Comprobante_registrado' : ''
  form.value = {
    payer_first_name: payment.payer_first_name || '',
    payer_last_name: payment.payer_last_name || '',
    payer_id_card: payment.payer_id_card || '',
    payer_phone: payment.payer_phone || '',
    payment_type: payment.payment_type || 'pago movil',
    bank_name: payment.bank_name || 'Banesco',
    reference_number: payment.reference_number || '',
    amount: Number(payment.amount) || 0,
    payment_date: payment.payment_date ? payment.payment_date.split('T')[0] : new Date().toISOString().split('T')[0],
    status: payment.status || 'verificado',
    receipt_image_url: payment.receipt_image_url || '',
    admin_notes: payment.admin_notes || '',
    caller_role: userRole.value
  }
  isModalOpen.value = true
}

const closeModal = () => {
  isModalOpen.value = false
  isEditingPayment.value = false
  editingPaymentId.value = null
  receiptFileName.value = ''
}

// Receipt File Upload & Drop Handlers
const triggerFileInput = () => {
  if (receiptFileInputRef.value) {
    receiptFileInputRef.value.click()
  }
}

const handleReceiptFileChange = (e) => {
  const file = e.target.files?.[0]
  if (file) {
    processReceiptFile(file)
  }
}

const handleReceiptDrop = (e) => {
  isDragging.value = false
  const file = e.dataTransfer.files?.[0]
  if (file) {
    processReceiptFile(file)
  }
}

const processReceiptFile = (file) => {
  // Validate size (max 5MB)
  if (file.size > 5 * 1024 * 1024) {
    showToast('El archivo supera el límite de 5 MB')
    return
  }

  receiptFileName.value = file.name

  const reader = new FileReader()
  reader.onload = (event) => {
    form.value.receipt_image_url = event.target.result
    showToast('Comprobante adjuntado con éxito')
  }
  reader.onerror = () => {
    showToast('Error al leer el archivo')
  }
  reader.readAsDataURL(file)
}

const removeAttachedReceipt = () => {
  form.value.receipt_image_url = ''
  receiptFileName.value = ''
  if (receiptFileInputRef.value) {
    receiptFileInputRef.value.value = ''
  }
}

const isImageUrl = (url) => {
  if (!url) return false
  if (url.startsWith('data:image/')) return true
  if (url.match(/\.(jpeg|jpg|png|webp|gif)($|\?)/i)) return true
  return !url.includes('.pdf') && !url.startsWith('data:application/pdf')
}

// Full Receipt Viewer Modal
const openReceiptViewer = (payment, event) => {
  captureTriggerOrigin(event)
  selectedReceiptPayment.value = payment
  isReceiptModalOpen.value = true
}

const closeReceiptViewer = () => {
  isReceiptModalOpen.value = false
  selectedReceiptPayment.value = null
}

// Submit payment (Create or Edit)
const submitPayment = async () => {
  isSubmitting.value = true
  try {
    if (isEditingPayment.value && editingPaymentId.value) {
      await api.service('payments').patch(editingPaymentId.value, form.value)
      showToast('Pago actualizado exitosamente')
    } else {
      await api.service('payments').create(form.value)
      showToast('Pago registrado exitosamente')
    }
    await fetchPayments()
    if (isParent.value) await loadParentPortalAccount()
    if (solvencyHubRef.value?.loadRoster) await solvencyHubRef.value.loadRoster()
    closeModal()
  } catch (error) {
    console.error('Error submitting payment:', error)
    showToast(error.message || 'Error al procesar el pago')
  } finally {
    isSubmitting.value = false
  }
}

// Status quick update
const updateStatus = async (payment, newStatus) => {
  try {
    await api.service('payments').patch(payment.id, { status: newStatus })
    payment.status = newStatus
    showToast(newStatus === 'verificado'
      ? 'Pago verificado: cuotas conciliadas y solvencia actualizada automáticamente'
      : `Pago marcado como ${newStatus}`)
    if (solvencyHubRef.value?.loadRoster) await solvencyHubRef.value.loadRoster()
  } catch (error) {
    console.error('Error updating status:', error)
    showToast(error.message || 'Error al actualizar el estado')
  }
}

// Delete payment
const promptDeletePayment = (payment, event) => {
  captureTriggerOrigin(event)
  paymentToDelete.value = payment
  isDeleteModalOpen.value = true
}

const confirmDeletePayment = async () => {
  if (!paymentToDelete.value) return
  try {
    await api.service('payments').remove(paymentToDelete.value.id)
    showToast('Registro de pago eliminado')
    await fetchPayments()
  } catch (error) {
    console.error('Error removing payment:', error)
    showToast(error.message || 'Error al eliminar el pago')
  } finally {
    isDeleteModalOpen.value = false
    paymentToDelete.value = null
  }
}

// Fetch Payments
const fetchPayments = async () => {
  isLoading.value = true
  try {
    const res = await api.service('payments').find({
      query: {
        $limit: 100
      }
    })
    payments.value = res.data || res || []
  } catch (error) {
    console.error('Error fetching payments:', error)
  } finally {
    isLoading.value = false
  }
}

const showToast = (msg) => {
  toastMessage.value = msg
  setTimeout(() => {
    toastMessage.value = ''
  }, 3500)
}

const loadParentPortalAccount = async () => {
  try {
    const [statsRes, feesRes] = await Promise.all([
      api.get('dashboard-stats', { _nocache: '1' }, { bypassCache: true }).catch(() => null),
      api.get('student-fees?$limit=100').catch(() => ({ data: [] }))
    ])
    parentStudents.value = statsRes?.personal?.students || []
    const allFees = feesRes?.data || feesRes || []
    parentOpenFees.value = allFees.filter(f => ['pending', 'overdue', 'partial'].includes(f.status))
  } catch (_) {}
}

onMounted(async () => {
  fetchBcvLive()
  await fetchPayments()
  if (isFinanceAdmin.value) {
    try {
      const stRes = await api.get('students?$limit=500')
      allStudents.value = stRes?.data || stRes || []
    } catch (_) {}
  } else if (isParent.value) {
    await loadParentPortalAccount()
  }
})
</script>
