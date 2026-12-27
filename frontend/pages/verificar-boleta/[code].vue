<template>
  <div class="app-canvas min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] flex flex-col justify-between">
    <ui-app-canvas-bg />
    <!-- Top Bar -->
    <header class="border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm">
      <div class="max-w-4xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
        <div class="flex items-center gap-3 min-w-0">
          <img src="/logocolegio.png" alt="Escudo U.E. Colegio Santa Luisa" class="w-10 h-10 object-contain shrink-0" />
          <div class="min-w-0">
            <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
              República Bolivariana de Venezuela · MPPE
            </p>
            <h1 class="text-sm sm:text-base font-bold font-display text-slate-900 dark:text-white truncate">
              U.E. Colegio "Santa Luisa"
            </h1>
          </div>
        </div>

        <NuxtLink
          to="/auth/login"
          class="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 shrink-0"
        >
          <ui-icon name="arrowLeft" size="xs" />
          <span>Volver al Acceso</span>
        </NuxtLink>
      </div>
    </header>

    <!-- Main Content -->
    <main class="flex-1 flex items-start justify-center px-4 py-8 sm:py-12">
      <div class="w-full max-w-2xl space-y-6">
        <!-- Title + Search Card -->
        <section class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs space-y-5">
          <div class="space-y-1.5">
            <div class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <ui-icon name="shield" size="sm" />
              <span>Portal Público de Autenticidad Documental</span>
            </div>
            <h2 class="text-xl sm:text-2xl font-bold font-display text-slate-900 dark:text-white tracking-tight">
              Verificación de Documentos Escolares
            </h2>
            <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Valida al instante si una boleta de calificaciones, diploma de honor, sábana, horario, carnet o reporte oficial PDF fue emitido legalmente por la institución.
            </p>
          </div>

          <form @submit.prevent="submitSearch" class="flex flex-col sm:flex-row gap-2.5">
            <div class="relative flex-1">
              <label for="verify-code-input" class="sr-only">Código de verificación del documento</label>
              <input
                id="verify-code-input"
                v-model="searchInput"
                data-testid="public-verify-input"
                type="text"
                autocomplete="off"
                placeholder="Ingresa el código impreso bajo el QR (Ej. SL-BOL-2026-001)"
                class="w-full px-3.5 py-2.5 text-sm font-mono uppercase bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:normal-case placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-primary/40"
              />
            </div>
            <button
              type="submit"
              data-testid="public-verify-submit"
              :disabled="loading || !searchInput.trim()"
              class="px-5 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary/90 text-white text-xs sm:text-sm font-semibold disabled:opacity-45 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <ui-icon :name="loading ? 'loader' : 'search'" size="sm" :class="loading ? 'animate-spin' : ''" />
              <span>{{ loading ? 'Consultando...' : 'Verificar' }}</span>
            </button>
          </form>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
            <div class="flex items-start gap-2">
              <ui-icon name="document" size="xs" class="mt-0.5 shrink-0 text-slate-500" />
              <span><strong>Boletas y Sábanas:</strong> Códigos <code class="font-mono">SL-BOL-...</code> y <code class="font-mono">SL-SAB-...</code></span>
            </div>
            <div class="flex items-start gap-2">
              <ui-icon name="certificates" size="xs" class="mt-0.5 shrink-0 text-slate-500" />
              <span><strong>Diplomas y Carnets:</strong> Códigos <code class="font-mono">SL-DIP-...</code> y <code class="font-mono">CERT-...</code></span>
            </div>
            <div class="flex items-start gap-2">
              <ui-icon name="calendar" size="xs" class="mt-0.5 shrink-0 text-slate-500" />
              <span><strong>Horarios y Reportes:</strong> Códigos <code class="font-mono">SL-HOR-...</code> y <code class="font-mono">SL-REP-...</code></span>
            </div>
          </div>
        </section>

        <!-- Result Card (Only shown after a real lookup) -->
        <section
          v-if="hasQueried"
          class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs"
        >
          <div v-if="loading" class="py-10 text-center space-y-2">
            <ui-icon name="loader" size="lg" class="animate-spin text-slate-400 mx-auto" />
            <p class="text-xs text-slate-500 dark:text-slate-400">Consultando registro oficial de firmas digitales...</p>
          </div>

          <!-- AUTHENTIC & VALID -->
          <div v-else-if="result && result.found && result.document" class="space-y-5">
            <div
              :class="result.document.status === 'anulado'
                ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200'
                : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200'"
              class="rounded-xl border p-4 flex items-start gap-3"
            >
              <ui-icon :name="result.document.status === 'anulado' ? 'alert' : 'check'" size="md" class="mt-0.5 shrink-0" />
              <div>
                <h3 class="text-sm font-bold uppercase tracking-wide">
                  {{ result.document.status === 'anulado' ? 'Documento Registrado pero Anulado / Revocado' : 'Documento Auténtico y Verificado' }}
                </h3>
                <p class="text-xs opacity-90 mt-0.5">
                  {{ result.document.status === 'anulado'
                    ? 'Este código existió en el registro pero fue anulado por Control de Estudios.'
                    : 'Confirmado en el registro criptográfico oficial de la U.E. Colegio "Santa Luisa".' }}
                </p>
              </div>
            </div>

            <dl class="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
              <div class="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt class="text-slate-500 dark:text-slate-400 font-medium">Código de Verificación</dt>
                <dd class="font-mono font-bold text-slate-900 dark:text-white">{{ result.document.code }}</dd>
              </div>
              <div class="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt class="text-slate-500 dark:text-slate-400 font-medium">Tipo de Documento</dt>
                <dd class="font-semibold text-slate-900 dark:text-white">{{ result.document.doc_type }}</dd>
              </div>
              <div class="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt class="text-slate-500 dark:text-slate-400 font-medium">Título Oficial</dt>
                <dd class="font-semibold text-slate-900 dark:text-white sm:text-right">{{ result.document.title }}</dd>
              </div>
              <div class="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt class="text-slate-500 dark:text-slate-400 font-medium">Titular / Referencia</dt>
                <dd class="font-semibold text-slate-900 dark:text-white sm:text-right">{{ result.document.recipient }}</dd>
              </div>
              <div v-if="result.document.details" class="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt class="text-slate-500 dark:text-slate-400 font-medium">Detalle Académico</dt>
                <dd class="text-slate-700 dark:text-slate-300 sm:text-right">{{ result.document.details }}</dd>
              </div>
              <div class="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt class="text-slate-500 dark:text-slate-400 font-medium">Fecha de Emisión</dt>
                <dd class="text-slate-700 dark:text-slate-300 tabular-nums">{{ formatIssuedAt(result.document.issued_at) }}</dd>
              </div>
              <div class="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt class="text-slate-500 dark:text-slate-400 font-medium">Emitido Por</dt>
                <dd class="text-slate-700 dark:text-slate-300">{{ result.document.issued_by }}</dd>
              </div>
              <div v-if="result.document.sha256_short" class="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt class="text-slate-500 dark:text-slate-400 font-medium">Huella Digital (SHA-256)</dt>
                <dd class="font-mono text-xs text-slate-600 dark:text-slate-400">{{ result.document.sha256_short }}</dd>
              </div>
            </dl>

            <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span>{{ result.institution?.name || 'U.E. Colegio "Santa Luisa"' }}</span>
              <span class="font-mono">DEA: {{ result.institution?.dea || 'S0098D0101' }} · RIF: {{ result.institution?.rif || 'J-31562801-5' }}</span>
            </div>
          </div>

          <!-- NOT FOUND -->
          <div v-else class="py-6 text-center space-y-3">
            <ui-icon name="alert" size="lg" class="text-slate-500 dark:text-slate-400 mx-auto" />
            <div class="space-y-1">
              <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Código No Encontrado en el Registro Oficial
              </h3>
              <p class="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                El código <strong class="font-mono text-slate-800 dark:text-slate-200">{{ queriedCode }}</strong> no corresponde a un documento registrado. Verifica los guiones y letras impresas debajo del QR o consulta en Control de Estudios.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>

    <!-- Institutional Footer -->
    <footer class="border-t border-slate-200/80 dark:border-slate-800 py-4 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
      U.E. Colegio "Santa Luisa" · Código DEA: S0098D0101 · RIF: J-31562801-5 · Caracas, Venezuela
    </footer>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'

definePageMeta({
  layout: false
})

const route = useRoute()
const router = useRouter()

const initialParam = String(route.params.code || '').trim()
const isSearchOnlyParam = !initialParam || initialParam.toLowerCase() === 'consulta'

const searchInput = ref(isSearchOnlyParam ? '' : initialParam.toUpperCase())
const queriedCode = ref('')
const hasQueried = ref(false)
const loading = ref(false)
const result = ref<any>(null)

function formatIssuedAt(val: string) {
  if (!val) return '—'
  const d = new Date(val)
  if (Number.isNaN(d.getTime())) return val
  return d.toLocaleString('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

async function runVerification(codeToCheck: string) {
  const clean = String(codeToCheck || '').trim().toUpperCase()
  if (!clean || clean === 'CONSULTA') return

  queriedCode.value = clean
  hasQueried.value = true
  loading.value = true
  result.value = null

  try {
    const config = useRuntimeConfig()
    const apiBase = String(config.public.apiBase || '/api').replace(/\/+$/, '')
    const data = await $fetch(`${apiBase}/public-verify/${encodeURIComponent(clean)}`)
    result.value = data
  } catch (err: any) {
    result.value = { found: false, code: clean }
  } finally {
    loading.value = false
  }
}

function submitSearch() {
  const clean = searchInput.value.trim().toUpperCase()
  if (!clean) return
  if (route.path !== `/verificar-boleta/${clean}`) {
    router.replace(`/verificar-boleta/${encodeURIComponent(clean)}`)
  }
  runVerification(clean)
}

onMounted(() => {
  if (!isSearchOnlyParam) {
    runVerification(initialParam)
  }
})
</script>
