<template>
  <div class="space-y-6">
    <ui-page-header
      :title="t('auditLogsTitle')"
      :subtitle="t('auditLogsSubtitle')"
    >
      <template #actions>
        <button type="button" class="btn-secondary" @click="fetchLogs" :disabled="loading">
          <ui-icon name="refresh" size="sm" :class="{ 'animate-spin': loading }" />
          <span>{{ t('refresh') }}</span>
        </button>
      </template>
    </ui-page-header>

    <!-- Filters -->
    <div class="surface-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
      <ui-form-input v-model="search" placeholder="Buscar por nota, tabla o correo..." />
      <ui-select
        v-model="filterTable"
        placeholder="Todas las tablas"
        :options="[
          { value: 'exam_results', label: 'Calificaciones (exam_results)' },
          { value: 'payments', label: 'Pagos (payments)' },
          { value: 'students', label: 'Estudiantes (students)' },
          { value: 'report_cards', label: 'Boletas (report_cards)' },
          { value: 'academic_years', label: 'Años escolares' },
          { value: 'disciplinary_incidents', label: 'Convivencia escolar' },
          { value: 'ALL', label: 'Respaldos / Sistema' }
        ]"
      />
      <ui-select
        v-model="filterAction"
        placeholder="Todas las acciones"
        :options="[
          { value: 'CREATE', label: 'CREATE' },
          { value: 'UPDATE', label: 'UPDATE' },
          { value: 'DELETE', label: 'DELETE' },
          { value: 'DATABASE_RESTORED', label: 'DATABASE_RESTORED' }
        ]"
      />
    </div>

    <!-- Audit Table -->
    <div class="surface-card overflow-hidden">
      <div v-if="loading" class="p-8 text-center text-sm text-slate-500">Consultando registros de auditoría...</div>

      <ui-empty-state
        v-else-if="logs.length === 0"
        icon="audit"
        title="Sin registros que coincidan"
        message="Ajusta los filtros o realiza operaciones en el sistema para ver la trazabilidad aquí."
      />

      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead>
            <tr class="text-xs text-slate-500 dark:text-slate-400">
              <th class="py-3 px-4 font-medium">Fecha y hora</th>
              <th class="py-3 px-4 font-medium">Usuario</th>
              <th class="py-3 px-4 font-medium">Acción</th>
              <th class="py-3 px-4 font-medium">Tabla</th>
              <th class="py-3 px-4 font-medium">Detalle</th>
              <th class="py-3 px-4 font-medium text-right">Datos</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 dark:divide-slate-800">
            <tr v-for="log in logs" :key="log.id">
              <td class="py-3 px-4 tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                {{ formatDateTime(log.occurred_at) }}
              </td>
              <td class="py-3 px-4 text-xs">
                <p class="font-medium text-slate-900 dark:text-slate-100">{{ log.user_username || 'Sistema' }}</p>
                <p class="text-slate-500">{{ log.user_email || '' }}</p>
              </td>
              <td class="py-3 px-4">
                <span class="px-2 py-0.5 rounded-md text-xs font-mono font-medium" :class="actionClass(log.action)">
                  {{ log.action }}
                </span>
              </td>
              <td class="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                {{ log.table_name }}<span v-if="log.record_id" class="text-slate-400">#{{ log.record_id }}</span>
              </td>
              <td class="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 max-w-md truncate">
                {{ log.notes || '—' }}
              </td>
              <td class="py-3 px-4 text-right">
                <button
                  v-if="log.old_values || log.new_values"
                  type="button"
                  class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline cursor-pointer"
                  @click="selectedLog = log"
                >
                  Inspeccionar
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <div v-if="total > limit" class="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
        <span class="tabular-nums">Mostrando {{ skip + 1 }}–{{ Math.min(skip + logs.length, total) }} de {{ total }}</span>
        <div class="flex items-center gap-2">
          <button type="button" class="btn-secondary py-1 px-2.5 text-xs" :disabled="skip === 0" @click="prevPage">Anterior</button>
          <button type="button" class="btn-secondary py-1 px-2.5 text-xs" :disabled="skip + limit >= total" @click="nextPage">Siguiente</button>
        </div>
      </div>
    </div>

    <!-- Diff Modal -->
    <ui-modal :show="Boolean(selectedLog)" :title="`Detalle de auditoría #${selectedLog?.id || ''}`" size="xl" @close="selectedLog = null">
      <div v-if="selectedLog" class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <p class="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">Valor anterior</p>
          <pre class="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs overflow-x-auto max-h-80">{{ formatJson(selectedLog.old_values) }}</pre>
        </div>
        <div>
          <p class="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">Valor nuevo</p>
          <pre class="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs overflow-x-auto max-h-80">{{ formatJson(selectedLog.new_values) }}</pre>
        </div>
      </div>
    </ui-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import { useApi } from '~/composables/useApi'

import { useLanguage } from '~/composables/useLanguage'

const { t } = useLanguage()
const api = useApi()
const logs = ref<any[]>([])
const total = ref(0)
const limit = 25
const skip = ref(0)
const loading = ref(true)
const search = ref('')
const filterTable = ref('')
const filterAction = ref('')
const selectedLog = ref<any>(null)

const actionClass = (action: string) => {
  if (action === 'CREATE') return 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
  if (action === 'DELETE') return 'bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300'
  return 'bg-blue-100 dark:bg-blue-500/15 text-blue-900 dark:text-blue-300'
}

const formatDateTime = (iso?: string) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return isNaN(d.getTime()) ? iso : d.toLocaleString('es-VE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const formatJson = (val: any) => {
  if (!val) return 'Sin datos previos'
  if (typeof val === 'string') {
    try { return JSON.stringify(JSON.parse(val), null, 2) } catch (_) { return val }
  }
  return JSON.stringify(val, null, 2)
}

const fetchLogs = async () => {
  loading.value = true
  try {
    const query: Record<string, any> = { $limit: limit, $skip: skip.value }
    if (search.value.trim()) query.search = search.value.trim()
    if (filterTable.value) query.table_name = filterTable.value
    if (filterAction.value) query.action = filterAction.value

    const res: any = await api.service('audit-logs').find(query)
    logs.value = res?.data || []
    total.value = res?.total || 0
  } finally {
    loading.value = false
  }
}

const prevPage = () => { skip.value = Math.max(0, skip.value - limit); fetchLogs() }
const nextPage = () => { if (skip.value + limit < total.value) { skip.value += limit; fetchLogs() } }

watch([filterTable, filterAction], () => { skip.value = 0; fetchLogs() })

let searchTimer: any = null
watch(search, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => { skip.value = 0; fetchLogs() }, 300)
})

onMounted(fetchLogs)
</script>
