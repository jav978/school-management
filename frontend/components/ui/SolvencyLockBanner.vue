<template>
  <section
    data-testid="solvency-lock-banner"
    class="surface-card border-2 border-dashed border-amber-400/60 dark:border-amber-500/40 rounded-2xl p-6 sm:p-10 max-w-2xl mx-auto text-center space-y-5"
  >
    <div class="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 flex items-center justify-center mx-auto text-amber-700 dark:text-amber-400">
      <ui-icon name="lock" size="lg" />
    </div>

    <div class="space-y-2">
      <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300/80 dark:border-amber-800">
        <ui-icon name="alertTriangle" size="xs" />
        <span>Restricción Administrativa · Solvencia Pendiente</span>
      </span>

      <h2 class="text-xl sm:text-2xl font-bold font-display text-slate-900 dark:text-white tracking-tight">
        {{ moduleLabel }} temporalmente restringidas
      </h2>

      <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mx-auto">
        <template v-if="studentName">
          Para consultar {{ moduleLabel.toLowerCase() }} de <strong class="text-slate-900 dark:text-white">{{ studentName }}</strong> en la plataforma digital, la cuenta debe encontrarse <strong>al día con las mensualidades</strong>.
        </template>
        <template v-else>
          Para consultar {{ moduleLabel.toLowerCase() }} en la plataforma digital, la cuenta debe encontrarse <strong>al día con las mensualidades</strong>.
        </template>
      </p>
    </div>

    <!-- Financial Summary Pill -->
    <div
      v-if="solvency && (Number(solvency.overdue_balance || 0) > 0 || solvency.status === 'bloqueo_manual')"
      class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs max-w-lg mx-auto"
    >
      <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
        <span class="block text-[10px] uppercase tracking-wider font-semibold text-slate-500">Estado</span>
        <span class="mt-0.5 block font-bold text-rose-600 dark:text-rose-400">
          {{ solvency.status === 'bloqueo_manual' ? 'Bloqueo Administrativo' : 'Cuotas Vencidas' }}
        </span>
      </div>
      <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
        <span class="block text-[10px] uppercase tracking-wider font-semibold text-slate-500">Saldo Vencido</span>
        <span class="mt-0.5 block font-bold font-mono tabular-nums text-slate-900 dark:text-white">
          ${{ Number(solvency.overdue_balance || 0).toFixed(2) }}
        </span>
      </div>
      <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
        <span class="block text-[10px] uppercase tracking-wider font-semibold text-slate-500">Cuotas en Mora</span>
        <span class="mt-0.5 block font-bold tabular-nums text-slate-900 dark:text-white">
          {{ solvency.overdue_fees_count || 0 }}
        </span>
      </div>
    </div>

    <!-- Institutional Guidance -->
    <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 text-left max-w-lg mx-auto space-y-2">
      <p class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
        <ui-icon name="info" size="xs" />
        <span>¿Cómo regularizar el acceso o consultar notas?</span>
      </p>
      <p>• Si necesita conocer las calificaciones mientras regulariza su pago, acuda personalmente al departamento de <strong>Control de Estudios</strong>.</p>
      <p>• Al verificarse su pago en <strong>Administración y Cobranzas</strong> (o al otorgarse una prórroga), el acceso a calificaciones y boletas se desbloquea <strong>automáticamente</strong>.</p>
      <p class="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/80 dark:border-slate-800">
        Nota: <strong>Convivencia Escolar, Asistencia, Horarios, Tareas, Útiles y Avisos</strong> permanecen siempre habilitados para su consulta.
      </p>
    </div>

    <!-- Action Links -->
    <div class="flex flex-wrap items-center justify-center gap-2.5 pt-1">
      <NuxtLink
        v-if="role === 'parent'"
        to="/finance"
        data-testid="solvency-go-finance-btn"
        class="btn-primary text-xs sm:text-sm"
      >
        <ui-icon name="finance" size="sm" />
        <span>Ir a Estado de Cuenta y Reportar Pago</span>
      </NuxtLink>
      <NuxtLink
        to="/behavior"
        data-testid="solvency-go-behavior-btn"
        class="btn-secondary text-xs sm:text-sm"
      >
        <ui-icon name="behavior" size="sm" />
        <span>Ver Convivencia Escolar</span>
      </NuxtLink>
      <NuxtLink
        to="/attendance"
        class="btn-secondary text-xs sm:text-sm"
      >
        <ui-icon name="attendance" size="sm" />
        <span>Ver Asistencia</span>
      </NuxtLink>
    </div>
  </section>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  studentName?: string
  solvency?: Record<string, any> | null
  role?: string
  moduleLabel?: string
}>(), {
  studentName: '',
  solvency: null,
  role: 'parent',
  moduleLabel: 'Calificaciones'
})
</script>
