<template>
  <div class="space-y-5">
    <!-- 1. EXPORTAR BASE DE DATOS (SQL · EXCEL · CSV) -->
    <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
        <div>
          <h2 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ui-icon name="download" size="sm" class="text-slate-600 dark:text-slate-300" />
            <span>Exportación Directa de Datos (SQL · Excel · CSV)</span>
          </h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Descarga respaldos portables en SQL puro, libros Excel multi-hoja o CSV con codificación UTF-8.
          </p>
        </div>
      </div>

      <div class="flex flex-col sm:flex-row sm:items-end gap-3 text-xs">
        <div class="flex-1 max-w-sm">
          <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Alcance / Tabla</label>
          <select v-model="exportTable" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white">
            <option value="">Todas las tablas principales (Respaldo Completo)</option>
            <option value="students">Estudiantes (students)</option>
            <option value="parents">Representantes (parents)</option>
            <option value="teachers">Docentes (teachers)</option>
            <option value="subjects">Materias (subjects)</option>
            <option value="emg_grade_certifications">Certificaciones EMG 31059</option>
            <option value="evaluation_plan_items">Planes de Evaluación</option>
            <option value="linear_gradebook_summaries">Resumen de Calificaciones</option>
            <option value="attendance">Asistencias</option>
            <option value="payments">Pagos y Cobranzas</option>
          </select>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="btn-export-sql"
            :disabled="exporting === 'sql'"
            @click="downloadExport('sql')"
            class="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <ui-icon :name="exporting === 'sql' ? 'loader' : 'download'" size="xs" :class="exporting === 'sql' ? 'animate-spin' : ''" />
            <span>Exportar .SQL</span>
          </button>

          <button
            type="button"
            data-testid="btn-export-excel"
            :disabled="exporting === 'excel'"
            @click="downloadExport('excel')"
            class="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <ui-icon :name="exporting === 'excel' ? 'loader' : 'fileText'" size="xs" :class="exporting === 'excel' ? 'animate-spin' : ''" />
            <span>Exportar Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            data-testid="btn-export-csv"
            :disabled="exporting === 'csv'"
            @click="downloadExport('csv')"
            class="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <ui-icon :name="exporting === 'csv' ? 'loader' : 'fileText'" size="xs" :class="exporting === 'csv' ? 'animate-spin' : ''" />
            <span>Exportar CSV (.csv)</span>
          </button>
        </div>
      </div>
    </div>

    <!-- 2. IMPORTAR EXCEL / CSV COMPLEMENTARIO (SIN BORRAR EXISTENTES) -->
    <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 space-y-4">
      <div class="border-b border-slate-100 dark:border-slate-800 pb-3">
        <h2 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ui-icon name="upload" size="sm" class="text-slate-600 dark:text-slate-300" />
          <span>Importación Complementaria desde Excel / CSV (Otro Sistema)</span>
        </h2>
        <p class="text-xs text-slate-500 dark:text-slate-400">
          Analiza un archivo externo antes de escribir: cruza por Cédula o Nombre, completa únicamente los campos vacíos y crea solo los registros nuevos sin borrar historial.
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-xs">
        <div class="md:col-span-3">
          <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Entidad Destino</label>
          <select v-model="extImport.targetTable" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white">
            <option value="students">Estudiantes</option>
            <option value="parents">Representantes</option>
            <option value="teachers">Docentes</option>
          </select>
        </div>

        <div class="md:col-span-5">
          <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Archivo Excel (.xlsx) o CSV</label>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            @change="onExtFilePicked"
            class="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-200 dark:file:bg-slate-700 file:text-slate-900 dark:file:text-white cursor-pointer"
          />
        </div>

        <div class="md:col-span-4 flex flex-wrap gap-2 justify-end">
          <button
            type="button"
            :disabled="!extImport.base64 || extImport.loading"
            @click="runExternalImport(true)"
            class="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 font-semibold cursor-pointer disabled:opacity-40"
          >
            Analizar (Vista Previa)
          </button>
          <button
            type="button"
            :disabled="!extImport.preview || extImport.loading"
            @click="runExternalImport(false)"
            class="px-3.5 py-2 rounded-lg bg-brand-primary text-white font-semibold cursor-pointer disabled:opacity-40"
          >
            Aplicar Importación
          </button>
        </div>
      </div>

      <div v-if="extImport.preview" class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
        <div class="flex flex-wrap gap-4 tabular-nums">
          <span>Filas leídas: <strong>{{ extImport.preview.total_rows_read }}</strong></span>
          <span>Coincidencias existentes: <strong>{{ extImport.preview.matched_existing }}</strong></span>
          <span>Campos a complementar: <strong class="text-emerald-700 dark:text-emerald-400">{{ extImport.preview.complemented_fields }}</strong></span>
          <span>Nuevos registros: <strong>{{ extImport.preview.new_records }}</strong></span>
        </div>
        <div v-if="extImport.preview.preview?.length" class="max-h-40 overflow-y-auto divide-y divide-slate-200/60 dark:divide-slate-700/60 pt-1">
          <div v-for="(item, idx) in extImport.preview.preview" :key="idx" class="py-1 flex items-center justify-between gap-2 text-[11px]">
            <span><strong>{{ item.name }}</strong> ({{ item.ci }})</span>
            <span class="font-mono text-slate-500">{{ item.action }} · {{ item.fields?.join(', ') || 'completo' }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 3. IMPORTAR SQL SEGURO (EXCLUSIVO SUPERUSUARIO ADMIN) -->
    <div v-if="isAdmin" class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
        <div>
          <h2 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ui-icon name="shieldCheck" size="sm" class="text-slate-600 dark:text-slate-300" />
            <span>Importar Archivo SQL Protegido (Solo Superusuario)</span>
          </h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Bloquea automáticamente comandos destructivos (DROP, TRUNCATE, DELETE, ALTER) y crea un Snapshot de seguridad previo antes de ejecutar sentencias INSERT/UPDATE sobre <code>school.*</code>.
          </p>
        </div>
        <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300">
          Exclusivo Admin
        </span>
      </div>

      <div class="flex flex-col sm:flex-row sm:items-center gap-3 text-xs">
        <input
          type="file"
          accept=".sql,.txt"
          @change="onSqlFilePicked"
          class="flex-1 text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-200 dark:file:bg-slate-700 file:text-slate-900 dark:file:text-white cursor-pointer"
        />
        <div class="flex items-center gap-2">
          <button
            type="button"
            :disabled="!sqlImport.base64 || sqlImport.loading"
            @click="runSqlImport(true)"
            class="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 font-semibold cursor-pointer disabled:opacity-40"
          >
            Validar SQL (Dry-Run)
          </button>
          <button
            type="button"
            :disabled="!sqlImport.validated || sqlImport.loading"
            @click="runSqlImport(false)"
            class="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold cursor-pointer disabled:opacity-40"
          >
            Ejecutar con Snapshot
          </button>
        </div>
      </div>

      <div v-if="sqlImport.feedback" class="p-3 rounded-lg text-xs border" :class="sqlImport.error ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300' : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'">
        {{ sqlImport.feedback }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'

const emit = defineEmits(['imported'])
const authStore = useAuthStore()
const api = useApi()
const toast = useToast()

const isAdmin = computed(() => (authStore.userRole || authStore.user?.role) === 'admin')
const exportTable = ref('')
const exporting = ref<string | null>(null)

const extImport = reactive({
  targetTable: 'students',
  filename: '',
  base64: '',
  loading: false,
  preview: null as any
})

const sqlImport = reactive({
  filename: '',
  base64: '',
  loading: false,
  validated: false,
  error: false,
  feedback: ''
})

const downloadExport = async (format: 'sql' | 'excel' | 'csv') => {
  exporting.value = format
  try {
    const config = useRuntimeConfig()
    const base = String(config.public.apiBase || '/api').replace(/\/+$/, '')
    const token = authStore.token || (import.meta.client ? sessionStorage.getItem('token') : '')
    const tbl = format === 'csv' && !exportTable.value ? 'students' : exportTable.value
    const qs = tbl ? `?table=${encodeURIComponent(tbl)}` : ''
    const res = await fetch(`${base}/backups/export/${format}${qs}`, {
      headers: { Authorization: `Bearer ${token}` }
    })
    if (!res.ok) throw new Error(`Error HTTP ${res.status}`)
    const blob = await res.blob()
    const disp = res.headers.get('content-disposition') || ''
    const fnMatch = disp.match(/filename="?([^";]+)"?/i)
    const ext = format === 'excel' ? 'xlsx' : format
    const filename = fnMatch ? fnMatch[1] : `export_${tbl || 'completo'}.${ext}`
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 10000)
    toast.success(`Exportación ${format.toUpperCase()} descargada correctamente.`)
  } catch (err: any) {
    toast.error(err?.message || `No se pudo exportar en ${format.toUpperCase()}.`)
  } finally {
    exporting.value = null
  }
}

const onExtFilePicked = (e: Event) => {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  extImport.filename = file.name
  extImport.preview = null
  const r = new FileReader()
  r.onload = () => { extImport.base64 = String(r.result || '') }
  r.readAsDataURL(file)
}

const runExternalImport = async (dryRun: boolean) => {
  extImport.loading = true
  try {
    const res: any = await api.post('backups/import-external', {
      content_base64: extImport.base64,
      filename: extImport.filename,
      target_table: extImport.targetTable,
      dry_run: dryRun
    })
    extImport.preview = res
    if (dryRun) toast.info('Análisis completado. Revisa la vista previa antes de aplicar.')
    else {
      toast.success(`Importación completada: ${res.complemented_fields} campos complementados y ${res.new_records} registros nuevos.`)
      emit('imported')
    }
  } catch (err: any) {
    toast.error(err?.data?.error || err?.message || 'Error procesando el archivo.')
  } finally {
    extImport.loading = false
  }
}

const onSqlFilePicked = (e: Event) => {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  sqlImport.filename = file.name
  sqlImport.validated = false
  sqlImport.feedback = ''
  sqlImport.error = false
  const r = new FileReader()
  r.onload = () => { sqlImport.base64 = String(r.result || '') }
  r.readAsDataURL(file)
}

const runSqlImport = async (dryRun: boolean) => {
  sqlImport.loading = true
  sqlImport.error = false
  try {
    const res: any = await api.post('backups/import-sql', {
      content_base64: sqlImport.base64,
      dry_run: dryRun
    })
    sqlImport.feedback = res?.message || 'OK'
    sqlImport.validated = dryRun
    if (!dryRun) {
      toast.success('Importación SQL segura aplicada con Snapshot previo.')
      emit('imported')
    }
  } catch (err: any) {
    sqlImport.error = true
    sqlImport.validated = false
    sqlImport.feedback = err?.data?.error || err?.message || 'Sentencias SQL rechazadas.'
  } finally {
    sqlImport.loading = false
  }
}
</script>
