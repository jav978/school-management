<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="idleState.warningOpen"
        data-testid="idle-timeout-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="idle-timeout-title"
        class="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
      >
        <div class="modal-panel rounded-2xl w-full max-w-md p-6 space-y-5 shadow-2xl border-t-2 border-t-[var(--primary)]">
          <div class="flex items-start gap-3.5">
            <div class="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center flex-shrink-0">
              <ui-icon name="shield" size="md" />
            </div>
            <div class="min-w-0 space-y-1">
              <h2 id="idle-timeout-title" class="text-base font-semibold font-display text-[var(--text-heading)]">
                Cierre automático por inactividad
              </h2>
              <p class="text-xs text-[var(--text-muted)] leading-relaxed">
                Para proteger la integridad de los datos institucionales, tu sesión se cerrará automáticamente tras {{ idleState.timeoutMinutes }} minutos sin actividad.
              </p>
            </div>
          </div>

          <div class="rounded-xl bg-[var(--bg-alt)] border border-[var(--border-color)] p-4 flex items-center justify-between">
            <span class="text-xs font-medium text-[var(--text-muted)]">Tiempo restante de sesión</span>
            <span
              data-testid="idle-timeout-countdown"
              class="text-2xl font-bold font-mono tabular-nums text-[var(--primary)]"
            >
              00:{{ String(idleState.remainingSeconds).padStart(2, '0') }}
            </span>
          </div>

          <div class="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
            <button
              type="button"
              data-testid="idle-logout-now-btn"
              @click="logoutNow"
              class="btn-secondary px-4 py-2.5 text-xs rounded-xl justify-center"
            >
              Cerrar sesión ahora
            </button>
            <button
              type="button"
              data-testid="idle-keep-alive-btn"
              @click="keepAlive"
              class="btn-primary px-5 py-2.5 text-xs rounded-xl justify-center"
            >
              Seguir trabajando
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
const idleState = useState('idle_timeout_state', () => ({
  warningOpen: false,
  remainingSeconds: 45,
  timeoutMinutes: 5
}))

const keepAlive = () => {
  if (import.meta.client && typeof (window as any).__slIdleKeepAlive === 'function') {
    ;(window as any).__slIdleKeepAlive()
  }
}

const logoutNow = () => {
  if (import.meta.client && typeof (window as any).__slIdleLogoutNow === 'function') {
    ;(window as any).__slIdleLogoutNow()
  }
}
</script>
