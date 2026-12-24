<template>
  <div class="space-y-6">
    <!-- Top Banner & Step Indicator -->
    <div class="surface-card p-5 space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div class="flex items-start gap-3">
          <div class="w-10 h-10 rounded-lg bg-blue-900/10 dark:bg-blue-500/15 text-blue-900 dark:text-blue-300 border border-blue-900/15 dark:border-blue-500/20 flex items-center justify-center flex-shrink-0">
            <ui-icon name="backups" size="md" />
          </div>
          <div>
            <h2 class="text-base sm:text-lg font-semibold font-display text-slate-900 dark:text-slate-50">
              Migración de Scripts SQL Multi-Motor con Validación de Integridad
            </h2>
            <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Compatible con PostgreSQL, MySQL/MariaDB y SQL Server (T-SQL). Ningún INSERT se ejecuta sin superar las 6 capas de integridad y prueba transaccional ROLLBACK.
            </p>
          </div>
        </div>

        <button
          v-if="step > 1"
          type="button"
          @click="resetWizard"
          class="btn-secondary text-xs px-3 py-2 min-h-[38px] self-start sm:self-center"
        >
          <ui-icon name="refresh" size="sm" />
          <span>Nuevo script</span>
        </button>
      </div>

      <!-- 4-Step Responsive Stepper -->
      <ol class="grid grid-cols-2 lg:grid-cols-4 gap-2.5" aria-label="Pasos de migración SQL">
        <li
          v-for="s in wizardSteps"
          :key="s.num"
          class="p-3 rounded-lg border transition-colors flex items-center gap-2.5"
          :class="step === s.num
            ? 'bg-blue-900/5 dark:bg-blue-500/10 border-blue-900/40 dark:border-blue-500/40'
            : step > s.num
              ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50'
              : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800'"
        >
          <span
            class="w-7 h-7 rounded-full text-xs font-semibold flex items-center justify-center flex-shrink-0 tabular-nums"
            :class="step === s.num
              ? 'bg-blue-900 text-white dark:bg-blue-600'
              : step > s.num
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'"
          >
            <ui-icon v-if="step > s.num" name="check" size="xs" />
            <span v-else>{{ s.num }}</span>
          </span>
          <div class="min-w-0">
            <p class="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{{ s.title }}</p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 truncate">{{ s.desc }}</p>
          </div>
        </li>
      </ol>
    </div>

    <!-- Global Error Banner -->
    <div
      v-if="errorMsg"
      role="alert"
      class="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 px-4 py-3 rounded-xl text-xs sm:text-sm flex items-start gap-2.5"
    >
      <ui-icon name="alertCircle" size="sm" class="mt-0.5 flex-shrink-0" />
      <span class="flex-1">{{ errorMsg }}</span>
      <button type="button" @click="errorMsg = ''" class="text-rose-500 hover:text-rose-800 cursor-pointer" aria-label="Cerrar error">
        <ui-icon name="x" size="sm" />
      </button>
    </div>

    <!-- ===================================================================== -->
    <!-- STEP 1: SELECT ENGINE & UPLOAD / PASTE SQL SCRIPT -->
    <!-- ===================================================================== -->
    <div v-if="step === 1" class="space-y-5">
      <!-- Engine Selector -->
      <div class="surface-card p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">
            1. Motor de base de datos origen
          </h3>
          <span class="text-xs text-slate-500 dark:text-slate-400">
            Detecta automáticamente sintaxis de `pg_dump`, MySQL y T-SQL
          </span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            v-for="eng in dialectOptions"
            :key="eng.id"
            type="button"
            @click="selectedDialect = eng.id"
            class="p-3.5 rounded-xl border text-left transition-colors cursor-pointer space-y-1 min-h-[76px]"
            :class="selectedDialect === eng.id
              ? 'bg-blue-900/5 dark:bg-blue-500/15 border-blue-900 dark:border-blue-500'
              : 'bg-white dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-semibold text-slate-900 dark:text-slate-100">{{ eng.label }}</span>
              <span
                v-if="selectedDialect === eng.id"
                class="w-4 h-4 rounded-full bg-blue-900 dark:bg-blue-500 text-white flex items-center justify-center"
              >
                <ui-icon name="check" size="xs" />
              </span>
            </div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">{{ eng.hint }}</p>
          </button>
        </div>
      </div>

      <!-- File Dropzone & Direct SQL Editor -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div class="lg:col-span-5 surface-card p-5 flex flex-col justify-between space-y-4">
          <div class="space-y-2">
            <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">
              2. Cargar archivo `.sql`
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Selecciona un respaldo o script de migración (`.sql` o `.txt`, hasta 50 MB).
            </p>
          </div>

          <label
            for="sql-file-input"
            class="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-900 dark:hover:border-blue-500 rounded-xl p-6 text-center cursor-pointer transition-colors flex flex-col items-center justify-center gap-2 bg-slate-50/70 dark:bg-slate-900/40"
          >
            <ui-icon name="fileText" size="xl" class="text-blue-900 dark:text-blue-400" />
            <span class="text-sm font-medium text-slate-800 dark:text-slate-200">
              {{ uploadedFilename || 'Seleccionar script SQL desde tu equipo' }}
            </span>
            <span class="text-xs text-slate-500 dark:text-slate-400">
              INSERT INTO · INSERT IGNORE · COPY FROM stdin · [dbo].[Tabla]
            </span>
            <input
              id="sql-file-input"
              type="file"
              accept=".sql,.txt"
              class="sr-only"
              @change="handleFileSelect"
            />
          </label>

          <!-- Instant Test Samples -->
          <div class="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <p class="text-xs font-medium text-slate-600 dark:text-slate-300">
              O cargar un script de prueba para verificar el validador:
            </p>
            <div class="flex flex-wrap gap-2">
              <button type="button" @click="loadSample('postgresql')" class="btn-secondary text-xs px-2.5 py-1.5">
                Ejemplo PostgreSQL
              </button>
              <button type="button" @click="loadSample('mysql')" class="btn-secondary text-xs px-2.5 py-1.5">
                Ejemplo MySQL
              </button>
              <button type="button" @click="loadSample('sqlserver')" class="btn-secondary text-xs px-2.5 py-1.5">
                Ejemplo SQL Server
              </button>
            </div>
          </div>
        </div>

        <div class="lg:col-span-7 surface-card p-5 flex flex-col space-y-3">
          <div class="flex items-center justify-between gap-2">
            <label for="sql-script-textarea" class="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Contenido del script SQL
            </label>
            <span class="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {{ sqlContent.length.toLocaleString('es-VE') }} caracteres
            </span>
          </div>

          <textarea
            id="sql-script-textarea"
            v-model="sqlContent"
            rows="11"
            spellcheck="false"
            placeholder="-- Pega aquí tu script SQL de PostgreSQL, MySQL o SQL Server&#10;INSERT INTO students (first_name, last_name, national_id, gender) VALUES ('Ana', 'Pérez', 'V-31000111', 'F');"
            class="input-field font-mono text-xs leading-relaxed flex-1 min-h-[240px]"
          />

          <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span class="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
              <ui-icon name="shield" size="xs" class="text-emerald-600 dark:text-emerald-400" />
              <span>Solo lectura en este paso: no modifica la base de datos</span>
            </span>

            <button
              type="button"
              @click="analyzeScript"
              :disabled="analyzing || !sqlContent.trim()"
              class="btn-primary min-h-[42px] px-5"
            >
              <ui-icon :name="analyzing ? 'loader' : 'search'" size="sm" :class="{ 'animate-spin': analyzing }" />
              <span>{{ analyzing ? 'Analizando script...' : 'Analizar script y detectar tablas' }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ===================================================================== -->
    <!-- STEP 2: TABLE SELECTION & COLUMN MAPPING -->
    <!-- ===================================================================== -->
    <div v-else-if="step === 2 && analysis" class="space-y-5">
      <!-- Analysis Summary Bar -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="surface-card p-4">
          <p class="text-xs text-slate-500 dark:text-slate-400">Motor detectado</p>
          <p class="text-lg font-semibold font-display text-slate-900 dark:text-slate-50 mt-1 uppercase">
            {{ analysis.dialect }}
          </p>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {{ analysis.dialect_signals?.[0] || 'SQL estándar' }}
          </p>
        </div>

        <div class="surface-card p-4">
          <p class="text-xs text-slate-500 dark:text-slate-400">Tablas detectadas</p>
          <p class="text-2xl font-semibold font-display text-slate-900 dark:text-slate-50 mt-1 tabular-nums">
            {{ analysis.total_tables }}
          </p>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Ordenadas por dependencia</p>
        </div>

        <div class="surface-card p-4">
          <p class="text-xs text-slate-500 dark:text-slate-400">Registros extraídos</p>
          <p class="text-2xl font-semibold font-display text-blue-900 dark:text-blue-400 mt-1 tabular-nums">
            {{ analysis.total_rows }}
          </p>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Listos para validar</p>
        </div>

        <div class="surface-card p-4">
          <p class="text-xs text-slate-500 dark:text-slate-400">Escaneo de seguridad SQL</p>
          <p
            class="text-lg font-semibold font-display mt-1"
            :class="analysis.security_issues?.length ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'"
          >
            {{ analysis.security_issues?.length ? `${analysis.security_issues.length} bloqueo(s)` : 'Seguro (aditivo)' }}
          </p>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Sin DROP / TRUNCATE / DELETE</p>
        </div>
      </div>

      <!-- Security Blockers Alert -->
      <div
        v-if="analysis.security_issues?.length"
        role="alert"
        class="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 space-y-2"
      >
        <p class="text-sm font-semibold text-rose-800 dark:text-rose-300 flex items-center gap-2">
          <ui-icon name="alert" size="sm" />
          <span>Incidencias de seguridad detectadas en el script SQL</span>
        </p>
        <ul class="space-y-1 text-xs text-rose-700 dark:text-rose-300">
          <li v-for="(iss, idx) in analysis.security_issues" :key="idx">
            • <strong>[{{ iss.code }}]</strong> {{ iss.message }}
          </li>
        </ul>
      </div>

      <!-- Empty tables notice -->
      <div v-if="editableTables.length === 0" class="surface-card p-8 text-center space-y-2">
        <ui-icon name="alertCircle" size="xl" class="text-amber-600 mx-auto" />
        <p class="text-sm font-semibold text-slate-900 dark:text-slate-100">
          No se detectaron sentencias INSERT ni bloques COPY con datos
        </p>
        <p class="text-xs text-slate-500 dark:text-slate-400">
          Verifica que tu script incluya sentencias INSERT INTO ... VALUES (...) o COPY ... FROM stdin.
        </p>
      </div>

      <!-- Per-table mapping cards -->
      <div v-for="(tbl, tIdx) in editableTables" :key="tIdx" class="surface-card p-5 space-y-4">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div class="flex items-center gap-3">
            <input
              :id="`tbl-check-${tIdx}`"
              v-model="tbl.selected"
              type="checkbox"
              class="w-4 h-4 rounded border-slate-300 text-blue-900 focus:ring-blue-900 cursor-pointer"
            />
            <label :for="`tbl-check-${tIdx}`" class="cursor-pointer">
              <span class="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
                {{ tbl.source_table }}
              </span>
              <span class="ml-2 px-2 py-0.5 rounded-md text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
                {{ tbl.row_count }} filas · {{ tbl.columns.length }} columnas
              </span>
            </label>
          </div>

          <div class="flex items-center gap-2 text-xs">
            <label :for="`tbl-entity-${tIdx}`" class="text-slate-500 dark:text-slate-400 font-medium">
              Tabla destino:
            </label>
            <select
              :id="`tbl-entity-${tIdx}`"
              v-model="tbl.target_entity"
              @change="recomputeTableMapping(tbl)"
              class="input-field py-1.5 text-xs w-56"
            >
              <option v-for="ent in entityCatalog" :key="ent.key" :value="ent.key">
                {{ ent.label }} (school.{{ ent.tableName }})
              </option>
            </select>
          </div>
        </div>

        <!-- Column Mapping Grid -->
        <div v-if="tbl.selected" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div
            v-for="field in getEntityFields(tbl.target_entity)"
            :key="field.field"
            class="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 space-y-1"
          >
            <div class="flex items-center justify-between text-xs">
              <label :for="`map-${tIdx}-${field.field}`" class="font-medium text-slate-700 dark:text-slate-200">
                {{ field.label }}
              </label>
              <span v-if="field.required" class="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                Obligatorio
              </span>
            </div>
            <select
              :id="`map-${tIdx}-${field.field}`"
              v-model="tbl.mapping[field.field]"
              class="input-field py-1 text-xs"
            >
              <option :value="null">— Sin asignar {{ field.default !== undefined ? `(defecto: ${field.default})` : '' }}</option>
              <option v-for="col in tbl.columns" :key="col" :value="col">{{ col }}</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Step 2 Actions -->
      <div class="surface-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-center gap-3 text-xs">
          <label for="dup-policy" class="font-medium text-slate-700 dark:text-slate-200">
            Política ante duplicados:
          </label>
          <select id="dup-policy" v-model="duplicatePolicy" class="input-field py-1.5 text-xs w-60">
            <option value="skip_duplicates">Omitir duplicados y migrar registros nuevos</option>
            <option value="strict_block">Bloqueo estricto (rechazar si hay cualquier duplicado)</option>
          </select>
        </div>

        <div class="flex items-center gap-2">
          <button type="button" @click="step = 1" class="btn-secondary min-h-[42px]">
            Volver
          </button>
          <button
            type="button"
            @click="runIntegrityValidation"
            :disabled="validating || selectedTablesCount === 0"
            class="btn-primary min-h-[42px] px-5"
          >
            <ui-icon :name="validating ? 'loader' : 'shield'" size="sm" :class="{ 'animate-spin': validating }" />
            <span>{{ validating ? 'Validando integridad...' : 'Ejecutar auditoría de integridad (Dry-Run)' }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- ===================================================================== -->
    <!-- STEP 3: 6-LAYER PRE-FLIGHT DATA INTEGRITY AUDIT -->
    <!-- ===================================================================== -->
    <div v-else-if="step === 3 && validationReport" class="space-y-5">
      <!-- Integrity Score & Gate Status -->
      <div class="surface-card p-5 space-y-4">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div class="flex items-center gap-4">
            <div
              class="w-16 h-16 rounded-xl border-2 flex flex-col items-center justify-center flex-shrink-0 tabular-nums"
              :class="validationReport.can_execute
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500 text-emerald-700 dark:text-emerald-400'
                : 'bg-rose-50 dark:bg-rose-950/30 border-rose-500 text-rose-700 dark:text-rose-400'"
            >
              <span class="text-xl font-bold font-display leading-none">{{ validationReport.integrity_score }}%</span>
              <span class="text-[10px] font-medium mt-0.5">Integridad</span>
            </div>

            <div>
              <span
                class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold"
                :class="validationReport.can_execute
                  ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300'"
              >
                <ui-icon :name="validationReport.can_execute ? 'check' : 'alert'" size="xs" />
                <span>{{ validationReport.can_execute ? 'APTO PARA MIGRACIÓN TRANSACCIONAL' : 'MIGRACIÓN BLOQUEADA POR INTEGRIDAD' }}</span>
              </span>
              <h3 class="text-base font-semibold font-display text-slate-900 dark:text-slate-50 mt-1">
                Resultado de las 6 capas de verificación pre-inserción
              </h3>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {{ validationReport.summary.valid_rows }} válidos ·
                {{ validationReport.summary.duplicate_rows }} duplicados ·
                {{ validationReport.summary.warning_rows }} advertencias ·
                {{ validationReport.summary.error_rows }} errores bloqueantes
              </p>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <button type="button" @click="step = 2" class="btn-secondary min-h-[42px]">
              Ajustar mapeo
            </button>
            <button
              type="button"
              @click="step = 4"
              :disabled="!validationReport.can_execute"
              class="btn-primary min-h-[42px] px-5"
            >
              <ui-icon name="arrowRight" size="sm" />
              <span>Continuar a migración</span>
            </button>
          </div>
        </div>

        <!-- 6 Integrity Checks Strip -->
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div class="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800">
            <p class="text-slate-500 text-[11px]">1. Seguridad SQL</p>
            <p class="font-semibold mt-0.5" :class="validationReport.security_issues?.length ? 'text-rose-600' : 'text-emerald-700 dark:text-emerald-400'">
              {{ validationReport.security_issues?.length ? 'Bloqueado' : 'Aprobado' }}
            </p>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800">
            <p class="text-slate-500 text-[11px]">2. Aridad / Columnas</p>
            <p class="font-semibold mt-0.5 text-slate-800 dark:text-slate-200">Verificado</p>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800">
            <p class="text-slate-500 text-[11px]">3. Dominio / Tipos</p>
            <p class="font-semibold mt-0.5" :class="validationReport.summary.error_rows > 0 ? 'text-rose-600' : 'text-emerald-700 dark:text-emerald-400'">
              {{ validationReport.summary.error_rows > 0 ? `${validationReport.summary.error_rows} error(es)` : 'Íntegro' }}
            </p>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800">
            <p class="text-slate-500 text-[11px]">4. Claves únicas</p>
            <p class="font-semibold mt-0.5 text-slate-800 dark:text-slate-200 tabular-nums">
              {{ validationReport.summary.duplicate_rows }} dup.
            </p>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800">
            <p class="text-slate-500 text-[11px]">5. Orden FK</p>
            <p class="font-semibold mt-0.5 text-emerald-700 dark:text-emerald-400">Topológico</p>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800">
            <p class="text-slate-500 text-[11px]">6. Dry-Run PG</p>
            <p
              class="font-semibold mt-0.5"
              :class="validationReport.dry_run_transaction_passed ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'"
            >
              {{ validationReport.dry_run_transaction_passed ? 'ROLLBACK OK' : 'Fallido' }}
            </p>
          </div>
        </div>

        <div
          v-if="validationReport.dry_run_db_error"
          role="alert"
          class="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-700 dark:text-rose-300"
        >
          {{ validationReport.dry_run_db_error }}
        </div>
      </div>

      <!-- Per-Table Validation Breakdown -->
      <div class="space-y-3">
        <div
          v-for="(rep, idx) in validationReport.tables"
          :key="idx"
          class="surface-card p-4 space-y-3"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">{{ rep.source_table }}</span>
              <span class="mx-2 text-slate-400">→</span>
              <span class="text-sm font-medium text-blue-900 dark:text-blue-400">{{ rep.target_label }}</span>
              <span class="ml-2 font-mono text-xs text-slate-500">({{ rep.target_table }})</span>
            </div>

            <div class="flex items-center gap-2 text-xs tabular-nums">
              <span class="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-medium">
                {{ rep.valid_count }} válidos
              </span>
              <span v-if="rep.duplicate_count > 0" class="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-medium">
                {{ rep.duplicate_count }} duplicados
              </span>
              <span v-if="rep.error_count > 0" class="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-medium">
                {{ rep.error_count }} errores
              </span>
            </div>
          </div>

          <div v-if="rep.issues?.length" class="max-h-48 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            <div
              v-for="(iss, iIdx) in rep.issues"
              :key="iIdx"
              class="px-3 py-2 flex items-start gap-2"
              :class="iss.severity === 'blocker' ? 'bg-rose-50/40 dark:bg-rose-950/15' : 'bg-amber-50/30 dark:bg-amber-950/10'"
            >
              <span class="font-mono text-[11px] text-slate-500 flex-shrink-0">Fila {{ iss.row }}</span>
              <span :class="iss.severity === 'blocker' ? 'text-rose-700 dark:text-rose-300 font-medium' : 'text-amber-800 dark:text-amber-300'">
                {{ iss.message }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ===================================================================== -->
    <!-- STEP 4: ATOMIC ACID EXECUTION & FINAL RECEIPT -->
    <!-- ===================================================================== -->
    <div v-else-if="step === 4" class="max-w-2xl mx-auto">
      <div v-if="!executionResult" class="surface-card p-6 space-y-5">
        <div class="space-y-1">
          <h3 class="text-lg font-semibold font-display text-slate-900 dark:text-slate-50">
            Confirmación de Migración Transaccional (ACID)
          </h3>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Antes de insertar los <strong class="text-slate-800 dark:text-slate-200 tabular-nums">{{ validationReport?.summary?.valid_rows || 0 }} registros verificados</strong>, el sistema generará un snapshot preventivo y ejecutará todo en una única transacción atómica.
          </p>
        </div>

        <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-3 text-xs tabular-nums">
          <div>
            <span class="text-slate-500 block">Motor SQL origen</span>
            <span class="font-semibold text-slate-900 dark:text-slate-100 uppercase">{{ analysis?.dialect }}</span>
          </div>
          <div>
            <span class="text-slate-500 block">Integridad verificada</span>
            <span class="font-semibold text-emerald-700 dark:text-emerald-400">{{ validationReport?.integrity_score }}% (Dry-Run OK)</span>
          </div>
          <div>
            <span class="text-slate-500 block">Registros a insertar</span>
            <span class="font-semibold text-blue-900 dark:text-blue-400">{{ validationReport?.summary?.valid_rows }}</span>
          </div>
          <div>
            <span class="text-slate-500 block">Duplicados omitidos</span>
            <span class="font-semibold text-slate-700 dark:text-slate-300">{{ validationReport?.summary?.duplicate_rows }}</span>
          </div>
        </div>

        <form @submit.prevent="executeMigration" class="space-y-4">
          <div class="space-y-1.5">
            <label for="sql-admin-pass" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Contraseña de Administrador para autorizar
            </label>
            <input
              id="sql-admin-pass"
              v-model="adminPassword"
              type="password"
              required
              autocomplete="current-password"
              placeholder="Ingresa tu contraseña de administrador"
              class="input-field min-h-[44px]"
            />
          </div>

          <div class="flex items-center justify-end gap-2 pt-2">
            <button type="button" @click="step = 3" :disabled="executing" class="btn-secondary min-h-[44px]">
              Volver a auditoría
            </button>
            <button
              type="submit"
              :disabled="executing || !adminPassword"
              class="btn-primary min-h-[44px] px-5"
            >
              <ui-icon :name="executing ? 'loader' : 'check'" size="sm" :class="{ 'animate-spin': executing }" />
              <span>{{ executing ? 'Migrando en transacción...' : 'Ejecutar migración verificada' }}</span>
            </button>
          </div>
        </form>
      </div>

      <!-- Final Success Receipt -->
      <div v-else class="surface-card p-6 space-y-5 text-center">
        <div class="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 mx-auto flex items-center justify-center">
          <ui-icon name="check" size="xl" />
        </div>
        <div>
          <h3 class="text-xl font-semibold font-display text-slate-900 dark:text-slate-50">
            Migración SQL completada con integridad 100%
          </h3>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Snapshot preventivo generado: <span class="font-mono font-medium text-slate-800 dark:text-slate-200">{{ executionResult.safety_snapshot }}</span>
          </p>
        </div>

        <div class="grid grid-cols-2 gap-3 text-left text-xs tabular-nums">
          <div class="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50">
            <span class="text-slate-500 block">Registros insertados</span>
            <span class="text-2xl font-semibold font-display text-emerald-700 dark:text-emerald-400">{{ executionResult.inserted_total }}</span>
          </div>
          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
            <span class="text-slate-500 block">Duplicados omitidos</span>
            <span class="text-2xl font-semibold font-display text-slate-800 dark:text-slate-200">{{ executionResult.skipped_duplicates }}</span>
          </div>
        </div>

        <div class="text-left rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          <div
            v-for="r in executionResult.results_per_table"
            :key="r.table"
            class="px-4 py-2.5 flex items-center justify-between"
          >
            <span class="font-medium text-slate-800 dark:text-slate-200">{{ r.label }} <span class="font-mono text-slate-400">({{ r.table }})</span></span>
            <span class="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">+{{ r.inserted_count }}</span>
          </div>
        </div>

        <div class="pt-2">
          <button type="button" @click="resetWizard" class="btn-primary min-h-[42px] px-5">
            Migrar otro script SQL
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useApi } from '~/composables/useApi'

const emit = defineEmits(['migrated'])
const api = useApi()

const step = ref(1)
const selectedDialect = ref<'auto' | 'postgresql' | 'mysql' | 'sqlserver'>('auto')
const uploadedFilename = ref('')
const sqlContent = ref('')
const duplicatePolicy = ref<'skip_duplicates' | 'strict_block'>('skip_duplicates')
const adminPassword = ref('')

const analyzing = ref(false)
const validating = ref(false)
const executing = ref(false)
const errorMsg = ref('')

const entityCatalog = ref<any[]>([])
const analysis = ref<any>(null)
const editableTables = ref<any[]>([])
const validationReport = ref<any>(null)
const executionResult = ref<any>(null)

const wizardSteps = [
  { num: 1, title: 'Script y Motor', desc: 'PG / MySQL / SQL Server' },
  { num: 2, title: 'Mapeo de Tablas', desc: 'Columnas y entidades' },
  { num: 3, title: 'Integridad (Dry-Run)', desc: '6 capas + ROLLBACK' },
  { num: 4, title: 'Migración ACID', desc: 'Snapshot + commit' }
]

const dialectOptions = [
  { id: 'auto' as const, label: 'Auto-detectar', hint: 'Identifica automáticamente el dialecto SQL del archivo' },
  { id: 'postgresql' as const, label: 'PostgreSQL', hint: 'Soporta INSERT, "esquema"."tabla", ::casts y COPY stdin' },
  { id: 'mysql' as const, label: 'MySQL / MariaDB', hint: 'Soporta `backticks`, INSERT IGNORE y escapes \\\' ' },
  { id: 'sqlserver' as const, label: 'SQL Server (T-SQL)', hint: 'Soporta [dbo].[Tabla], GO, N\'...\' y CAST AS Date' }
]

const selectedTablesCount = computed(() => editableTables.value.filter(t => t.selected).length)

const getEntityFields = (entityKey: string) => {
  const found = entityCatalog.value.find(e => e.key === entityKey)
  return found?.fields || []
}

const fetchEntityCatalog = async () => {
  try {
    const res: any = await api.get('data-migration/sql/entities')
    entityCatalog.value = res?.entities || []
  } catch (_) {}
}

const handleFileSelect = (ev: Event) => {
  const input = ev.target as HTMLInputElement
  const file = input?.files?.[0]
  if (!file) return
  uploadedFilename.value = file.name
  const reader = new FileReader()
  reader.onload = () => {
    sqlContent.value = String(reader.result || '')
  }
  reader.readAsText(file, 'UTF-8')
}

const loadSample = (engine: 'postgresql' | 'mysql' | 'sqlserver') => {
  selectedDialect.value = engine
  errorMsg.value = ''
  if (engine === 'postgresql') {
    uploadedFilename.value = 'ejemplo_postgresql.sql'
    sqlContent.value = `-- Respaldo PostgreSQL (Ejemplo U.E. Santa Luisa)
INSERT INTO "school"."subjects" ("code", "name", "grade_level", "hours_per_week")
VALUES
  ('BIO-PG1', 'Biología Celular', '4to Año', 4),
  ('HIS-PG1', 'Historia Contemporánea', '5to Año', 3)
ON CONFLICT DO NOTHING;

INSERT INTO "school"."students" ("first_name", "last_name", "national_id", "gender", "date_of_birth")
VALUES
  ('Valeria', 'Mendoza', 'V-33100201', 'F', '2011-04-18'::date),
  ('Sebastián', 'Rojas', 'V-33100202', 'M', '2010-09-25'::date);`
  } else if (engine === 'mysql') {
    uploadedFilename.value = 'ejemplo_mysql.sql'
    sqlContent.value = `/*!40101 SET NAMES utf8mb4 */;
INSERT IGNORE INTO \`asignaturas\` (\`codigo\`, \`materia\`, \`grado\`, \`horas\`) VALUES
  ('QUI-MY1', 'Química General', '3er Año', 4),
  ('GEO-MY1', 'Geografía Económica', '5to Año', 3);

INSERT INTO \`estudiantes\` (\`nombre\`, \`apellido\`, \`cedula\`, \`sexo\`, \`fecha_nacimiento\`) VALUES
  ('Camila', 'O\\'Connor', 'V-33200101', 'Femenino', '2012-03-11'),
  ('Matías', 'Delgado', 'V-33200102', 'Masculino', '2011-07-02');`
  } else {
    uploadedFilename.value = 'ejemplo_sqlserver.sql'
    sqlContent.value = `-- Exportación Microsoft SQL Server (T-SQL)
SET IDENTITY_INSERT [dbo].[Estudiantes] ON
GO
INSERT [dbo].[Estudiantes] ([Nombre], [Apellido], [Cedula], [Genero], [FechaNacimiento])
VALUES (N'Luciana', N'Salazar', N'V-33300101', N'F', CAST(N'2012-06-15' AS Date))
GO
INSERT [dbo].[Estudiantes] ([Nombre], [Apellido], [Cedula], [Genero], [FechaNacimiento])
VALUES (N'Gabriel', N'Navarro', N'V-33300102', N'M', CAST(N'2011-11-28' AS Date))
GO`
  }
}

const recomputeTableMapping = (tbl: any) => {
  const fields = getEntityFields(tbl.target_entity)
  const next: Record<string, string | null> = {}
  const cols = tbl.columns || []
  for (const f of fields) {
    const exact = cols.find((c: string) => c.toLowerCase() === f.field.toLowerCase())
    next[f.field] = exact || tbl.mapping?.[f.field] || null
  }
  tbl.mapping = next
}

const analyzeScript = async () => {
  analyzing.value = true
  errorMsg.value = ''
  try {
    const res: any = await api.post('data-migration/sql/analyze', {
      sql: sqlContent.value,
      dialect: selectedDialect.value,
      filename: uploadedFilename.value || 'script.sql'
    })
    analysis.value = res
    editableTables.value = (res.tables || []).map((t: any) => ({
      ...t,
      selected: true,
      mapping: { ...(t.auto_mapping || {}) }
    }))
    step.value = 2
  } catch (err: any) {
    errorMsg.value = err?.data?.error || err?.message || 'No se pudo analizar el script SQL.'
  } finally {
    analyzing.value = false
  }
}

const buildSelectedTablesPayload = () =>
  editableTables.value
    .filter(t => t.selected)
    .map(t => ({
      source_table: t.source_table,
      target_entity: t.target_entity,
      mapping: t.mapping,
      arity_mismatches: t.arity_mismatches || [],
      rows: t.rows || []
    }))

const runIntegrityValidation = async () => {
  validating.value = true
  errorMsg.value = ''
  try {
    const res: any = await api.post('data-migration/sql/validate', {
      tables: buildSelectedTablesPayload(),
      security_issues: analysis.value?.security_issues || [],
      duplicate_policy: duplicatePolicy.value
    })
    validationReport.value = res
    step.value = 3
  } catch (err: any) {
    errorMsg.value = err?.data?.error || err?.message || 'Error validando la integridad de los datos.'
  } finally {
    validating.value = false
  }
}

const executeMigration = async () => {
  executing.value = true
  errorMsg.value = ''
  try {
    const res: any = await api.post('data-migration/sql/execute', {
      tables: buildSelectedTablesPayload(),
      security_issues: analysis.value?.security_issues || [],
      duplicate_policy: duplicatePolicy.value,
      dialect: analysis.value?.dialect || selectedDialect.value,
      password: adminPassword.value
    })
    executionResult.value = res
    adminPassword.value = ''
    emit('migrated', res)
  } catch (err: any) {
    errorMsg.value = err?.data?.error || err?.message || 'Error ejecutando la migración SQL.'
  } finally {
    executing.value = false
  }
}

const resetWizard = () => {
  step.value = 1
  errorMsg.value = ''
  analysis.value = null
  editableTables.value = []
  validationReport.value = null
  executionResult.value = null
  adminPassword.value = ''
}

onMounted(fetchEntityCatalog)
</script>
