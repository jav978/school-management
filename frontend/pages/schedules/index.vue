<template>
  <div class="space-y-5 pb-10">
    <!-- Top Header -->
    <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div class="flex items-start gap-3">
        <ui-icon name="calendar" size="lg" class="text-slate-700 dark:text-slate-300 mt-0.5 shrink-0" />
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h1 class="text-2xl font-bold font-display text-slate-900 dark:text-white tracking-tight">
              {{ pageTitle }}
            </h1>
            <span
              v-if="!canManage"
              class="px-2 py-0.5 rounded-md text-[11px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              Consulta Exclusiva · Solo Lectura
            </span>
          </div>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            U.E. Colegio "Santa Luisa" · Bloques académicos de 45 min · Año Escolar {{ academicYear }}
          </p>
        </div>
      </div>

      <!-- Actions -->
      <div class="flex flex-wrap items-center gap-2">
        <ui-help-video-button module-key="schedules" />

        <button
          type="button"
          data-testid="preview-schedule-pdf-btn"
          @click="openScheduleStudio"
          class="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon name="eye" size="xs" />
          <span>Preview / Imprimir PDF</span>
        </button>

        <button
          type="button"
          data-testid="download-schedule-pdf-btn"
          :disabled="downloadingKey !== null"
          @click="handleDownloadActivePdf"
          class="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon :name="downloadingKey === 'active' ? 'loader' : 'download'" size="xs" :class="downloadingKey === 'active' ? 'animate-spin' : ''" />
          <span>{{ downloadingKey === 'active' ? 'Generando PDF...' : 'Descargar PDF' }}</span>
        </button>

        <button
          v-if="!isParentOrStudent"
          type="button"
          data-testid="download-blank-media-btn"
          :disabled="downloadingKey !== null"
          @click="handleDownloadBlankPdf('blank_media')"
          title="Imprime plantilla en blanco para anotar disponibilidad docente a lápiz (Media General)"
          class="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon name="document" size="xs" />
          <span>Borrador Media</span>
        </button>

        <button
          v-if="!isParentOrStudent"
          type="button"
          data-testid="download-blank-primaria-btn"
          :disabled="downloadingKey !== null"
          @click="handleDownloadBlankPdf('blank_primaria')"
          title="Imprime plantilla en blanco para anotar disponibilidad docente a lápiz (Inicial y Primaria)"
          class="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon name="document" size="xs" />
          <span>Borrador Primaria</span>
        </button>

        <button
          v-if="canManage"
          type="button"
          data-testid="create-schedule-btn"
          @click="openCreateModal()"
          class="px-4 py-2 text-xs font-semibold rounded-lg bg-brand-primary hover:bg-brand-primary/90 text-white inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon name="plus" size="xs" />
          <span>Nuevo Bloque</span>
        </button>
      </div>
    </div>

    <!-- Error Notice -->
    <div
      v-if="loadError || pdfError"
      role="alert"
      class="px-4 py-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs sm:text-sm flex items-center justify-between gap-3"
    >
      <span>{{ loadError || pdfError }}</span>
      <button type="button" @click="loadError = null; pdfError = null" class="text-xs font-semibold underline cursor-pointer">Cerrar</button>
    </div>

    <!-- Clean Parent / Student Card: ONLY Active Student & Homeroom Teacher -->
    <div
      v-if="isParentOrStudent"
      data-testid="parent-schedule-homeroom-card"
      class="surface-card rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div class="space-y-0.5 min-w-0">
        <span class="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Profesor Guía</span>
        <p class="text-base sm:text-lg font-bold font-display text-[var(--text-heading)] truncate">
          {{ activeStudent?.homeroom_teacher || homeroomClass?.homeroom_teacher_name || 'Por asignar' }}
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2 text-xs">
        <span class="px-3 py-1 rounded-lg bg-[var(--bg-alt)] border border-[var(--border-color)] font-semibold text-[var(--text-heading)]">
          {{ activeStudent?.full_name || 'Estudiante' }}
        </span>
        <span class="px-3 py-1 rounded-lg bg-[var(--primary-soft)] border border-[var(--border-color)] font-semibold text-[var(--primary)]">
          {{ activeStudent?.class_name || activeStudent?.grade || 'Sección activa' }}
        </span>
      </div>
    </div>

    <!-- Compact Workload Summary Strip (Staff / Teachers ONLY) -->
    <div v-else class="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4">
        <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
          <span class="text-[11px] font-semibold uppercase tracking-wider">Carga Media General</span>
          <ui-icon name="clock" size="sm" />
        </div>
        <p class="text-2xl font-bold font-display text-slate-900 dark:text-white mt-1 tabular-nums">
          {{ summary.media_hours }} <span class="text-xs font-normal text-slate-500">h académicas</span>
        </p>
      </div>

      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4">
        <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
          <span class="text-[11px] font-semibold uppercase tracking-wider">Inicial y Primaria</span>
          <ui-icon name="subjects" size="sm" />
        </div>
        <p class="text-2xl font-bold font-display text-slate-900 dark:text-white mt-1 tabular-nums">
          {{ summary.primaria_hours }} <span class="text-xs font-normal text-slate-500">h académicas</span>
        </p>
      </div>

      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4">
        <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
          <span class="text-[11px] font-semibold uppercase tracking-wider">Bloques Vista Actual</span>
          <ui-icon name="calendar" size="sm" />
        </div>
        <p class="text-2xl font-bold font-display text-slate-900 dark:text-white mt-1 tabular-nums">
          {{ schedules.length }} <span class="text-xs font-normal text-slate-500">bloques (45m)</span>
        </p>
      </div>

      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4">
        <div class="flex items-center justify-between text-slate-500 dark:text-slate-400">
          <span class="text-[11px] font-semibold uppercase tracking-wider">Profesor Guía</span>
          <ui-icon name="grades" size="sm" />
        </div>
        <p class="text-sm sm:text-base font-bold font-display text-slate-900 dark:text-white mt-2 truncate">
          {{ homeroomClass ? `${homeroomClass.name}` : (canManage ? 'Control de Estudios' : 'Sin jefatura asignada') }}
        </p>
      </div>
    </div>

    <!-- View Mode Selector + Admin Filters -->
    <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 space-y-3">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <!-- Tabs -->
        <div class="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 self-start">
          <button
            v-for="tab in availableTabs"
            :key="tab.id"
            type="button"
            :data-testid="`schedule-tab-${tab.id}`"
            @click="switchView(tab.id)"
            :class="[
              activeView === tab.id
                ? 'bg-brand-primary text-white font-semibold shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white',
              'px-3.5 py-1.5 rounded-md text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer'
            ]"
          >
            <span>{{ tab.label }}</span>
            <span
              v-if="tab.badge"
              :class="activeView === tab.id ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'"
              class="px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums"
            >
              {{ tab.badge }}
            </span>
          </button>
        </div>

        <!-- Admin / Control de Estudios Selectors (NEVER rendered for Teachers/Students/Parents) -->
        <div v-if="canManage" class="flex flex-wrap items-center gap-2.5">
          <div v-if="activeView !== 'homeroom'" class="flex items-center gap-2">
            <label for="sched-teacher-select" class="text-xs font-semibold text-slate-500 dark:text-slate-400">Docente:</label>
            <select
              id="sched-teacher-select"
              v-model="selectedTeacherId"
              @change="fetchSchedules"
              class="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 cursor-pointer"
            >
              <option value="">Todos los docentes</option>
              <option v-for="t in teachersList" :key="t.id" :value="t.id">
                {{ t.first_name }} {{ t.last_name }}
              </option>
            </select>
          </div>

          <div v-else class="flex items-center gap-2">
            <label for="sched-class-select" class="text-xs font-semibold text-slate-500 dark:text-slate-400">Grado / Sección:</label>
            <select
              id="sched-class-select"
              v-model="selectedClassId"
              @change="fetchSchedules"
              class="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 cursor-pointer"
            >
              <option v-for="c in classesList" :key="c.id" :value="c.id">
                {{ c.name }} ({{ c.section }})
              </option>
            </select>
          </div>
        </div>

        <!-- Context Banner for Teacher -->
        <div v-else class="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
          <ui-icon name="shield" size="xs" class="text-slate-500" />
          <span v-if="activeView === 'homeroom' && homeroomClass">
            Profesor Orientador / Guía: <strong>{{ homeroomClass.name }}</strong> · {{ summary.academic_hours }}h Académicas + {{ summary.ed_fe_hours }}h Edc. de la Fe = <strong>{{ summary.view_total_hours }}h Totales</strong>
          </span>
          <span v-else>
            Vista privada del docente: <strong>{{ meta.teacher_name || authStore.user?.username }}</strong>
          </span>
        </div>
      </div>
    </div>

    <!-- Weekly Schedule Matrix -->
    <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden">
      <div v-if="loading" class="p-14 text-center">
        <ui-icon name="loader" size="lg" class="animate-spin text-slate-400 mx-auto" />
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-2">Cargando matriz de horario...</p>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[780px] border-collapse text-xs">
          <thead>
            <tr class="bg-slate-900 dark:bg-slate-950 text-white">
              <th class="w-28 py-3 px-3 text-center font-semibold uppercase tracking-wider border-r border-slate-700">
                Hora
              </th>
              <th
                v-for="day in DAYS"
                :key="day"
                class="py-3 px-3 text-center font-semibold uppercase tracking-wider border-r border-slate-700 last:border-r-0"
              >
                {{ day }}
              </th>
            </tr>
          </thead>

          <tbody>
            <template v-for="slot in activeSlots" :key="`${slot.start}-${slot.end}`">
              <!-- Break / Recess / Lunch Row -->
              <tr
                v-if="slot.type === 'break'"
                :class="slot.isLunch
                  ? 'bg-amber-50/80 dark:bg-amber-950/30 border-b border-amber-200/80 dark:border-amber-900/60'
                  : 'bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700'"
              >
                <td class="py-2 px-3 text-center font-semibold text-slate-700 dark:text-slate-200 tabular-nums border-r border-slate-200 dark:border-slate-700 whitespace-nowrap">
                  {{ slot.start }} – {{ slot.end }}
                </td>
                <td
                  colspan="5"
                  :class="slot.isLunch ? 'text-amber-900 dark:text-amber-200' : 'text-slate-500 dark:text-slate-400'"
                  class="py-2 px-4 text-center text-[11px] font-bold tracking-[0.18em] uppercase"
                >
                  {{ slot.label }}
                </td>
              </tr>

              <!-- Teaching Block Row -->
              <tr
                v-else
                class="border-b border-slate-200/80 dark:border-slate-800 hover:bg-slate-50/40 dark:hover:bg-slate-800/20"
              >
                <td class="py-3 px-2.5 text-center font-semibold text-slate-700 dark:text-slate-300 bg-slate-50/80 dark:bg-slate-900/60 tabular-nums border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                  <span v-if="slot.num" class="inline-block mr-1.5 px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-400">{{ slot.num }}</span>
                  <span>{{ slot.start }} – {{ slot.end }}</span>
                </td>

                <td
                  v-for="day in DAYS"
                  :key="`${day}-${slot.start}`"
                  class="p-1.5 align-top border-r border-slate-200/80 dark:border-slate-800 last:border-r-0 min-h-[62px] w-[17%]"
                >
                  <div v-if="getSlotEntries(day, slot.start).length > 0" class="space-y-1">
                    <div
                      v-for="item in getSlotEntries(day, slot.start)"
                      :key="item.id"
                      class="group relative rounded-lg p-2 border transition-colors"
                      :class="blockCardClass(item)"
                    >
                      <div class="flex items-start justify-between gap-1">
                        <p class="font-bold text-[11px] leading-snug text-slate-900 dark:text-white">
                          {{ item.display_label || item.subject_name }}
                        </p>
                        <span
                          v-if="item.group_code && item.group_code !== 'ALL'"
                          class="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 shrink-0"
                        >
                          {{ item.group_code }}
                        </span>
                      </div>

                      <div class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                        <span v-if="item.classroom_id">{{ item.classroom_id }}</span>
                        <span v-if="activeView === 'homeroom' && item.teacher_name" class="truncate">
                          · {{ item.teacher_name }}
                        </span>
                        <span v-else-if="item.block_type === 'administrative'">· Gestión Adm.</span>
                        <span v-else-if="item.block_type === 'orientation'">· Orientación</span>
                        <span v-else-if="item.block_type === 'ed_fe'">· Edc. de la Fe</span>
                      </div>

                      <!-- Admin Quick Edit / Delete -->
                      <div
                        v-if="canManage"
                        class="mt-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-end gap-2 opacity-80 group-hover:opacity-100"
                      >
                        <button
                          type="button"
                          @click="openEditModal(item)"
                          class="text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          @click="handleDeleteBlock(item)"
                          class="text-[10px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  </div>

                  <!-- Empty Slot (clickable for Admin to create directly) -->
                  <button
                    v-else-if="canManage"
                    type="button"
                    @click="openCreateModal(day, slot)"
                    class="w-full h-full min-h-[52px] rounded-lg border border-dashed border-transparent hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
                    title="Agregar bloque en este horario"
                  >
                    <ui-icon name="plus" size="xs" />
                  </button>
                  <div v-else class="min-h-[52px]" />
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>

      <!-- Matrix Legend & Official Workflow Footnote -->
      <div class="px-4 py-3 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span><strong>Rotación G1 / G2:</strong> Bloques paralelos permitidos (Computación ↔ Ed. Física)</span>
          <span><strong>Detector de Colisiones:</strong> Valida docente, sección y aula en tiempo real</span>
        </div>
        <span class="tabular-nums font-medium">
          Código DEA: S0098D0101 · RIF: J-31562801-5
        </span>
      </div>
    </div>

    <!-- Admin Create / Edit Schedule Block Modal with Live Collision Validator -->
    <div
      v-if="showModal && canManage"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      @click.self="closeModal"
    >
      <div class="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 class="text-base font-bold font-display text-slate-900 dark:text-white">
              {{ editingId ? 'Editar Bloque de Horario' : 'Nuevo Bloque de Horario' }}
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Control de Estudios valida automáticamente colisiones entre Media General y Primaria.
            </p>
          </div>
          <button type="button" @click="closeModal" class="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
            <ui-icon name="close" size="sm" />
          </button>
        </div>

        <form @submit.prevent="handleSaveBlock" class="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Nivel Educativo</label>
              <select
                v-model="form.education_level"
                class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              >
                <option value="media_general">Educación Media General</option>
                <option value="primaria">Educación Inicial / Primaria</option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tipo de Bloque</label>
              <select
                v-model="form.block_type"
                class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              >
                <option value="class">Clase Académica</option>
                <option value="orientation">Orientación / Jefatura</option>
                <option value="administrative">Hora Administrativa</option>
                <option value="ed_fe">Educación de la Fe</option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Docente</label>
              <select
                v-model="form.teacher_id"
                required
                class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              >
                <option value="" disabled>Seleccione docente</option>
                <option v-for="t in teachersList" :key="t.id" :value="t.id">
                  {{ t.first_name }} {{ t.last_name }}
                </option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Asignatura</label>
              <select
                v-model="form.subject_id"
                required
                class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              >
                <option value="" disabled>Seleccione asignatura</option>
                <option v-for="s in subjectsList" :key="s.id" :value="s.id">
                  {{ s.name }}
                </option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Grado / Sección (Opcional)</label>
              <select
                v-model="form.class_id"
                @change="syncGradeFromClass"
                class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              >
                <option value="">Sin clase fija (Ej. Preescolar / Adm.)</option>
                <option v-for="c in classesList" :key="c.id" :value="c.id">
                  {{ c.name }} ({{ c.section }})
                </option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Grupo de Rotación</label>
              <select
                v-model="form.group_code"
                class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              >
                <option value="ALL">Sección Completa (ALL)</option>
                <option value="G1">Grupo 1 (G1 — paralelo con G2)</option>
                <option value="G2">Grupo 2 (G2 — paralelo con G1)</option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Día</label>
              <select
                v-model="form.day_of_week"
                required
                class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              >
                <option v-for="d in DAYS" :key="d" :value="d">{{ d }}</option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Aula / Laboratorio</label>
              <input
                v-model="form.classroom_id"
                type="text"
                placeholder="Ej. LAB-COMP, AULA-3A, CANCHA"
                class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Hora Inicio</label>
              <input
                v-model="form.start_time"
                type="time"
                required
                class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Hora Fin</label>
              <input
                v-model="form.end_time"
                type="time"
                required
                class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
            </div>

            <div class="sm:col-span-2">
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Etiqueta visible en cuadrícula y PDF</label>
              <input
                v-model="form.display_label"
                type="text"
                placeholder="Ej. 3ER Computación G1, MATEMÁTICAS, Administrativo"
                class="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <!-- Collision Validation Panel -->
          <div class="pt-1 space-y-2">
            <div class="flex items-center justify-between">
              <button
                type="button"
                @click="runCollisionCheck"
                :disabled="validating"
                class="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ui-icon :name="validating ? 'loader' : 'shield'" size="xs" :class="validating ? 'animate-spin' : ''" />
                <span>{{ validating ? 'Verificando...' : 'Verificar Colisiones' }}</span>
              </button>

              <span
                v-if="validationResult && validationResult.valid"
                class="text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1"
              >
                <ui-icon name="check" size="xs" /> Sin colisiones detectadas
              </span>
            </div>

            <div
              v-if="validationResult && !validationResult.valid"
              class="p-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 space-y-1.5"
            >
              <p class="text-xs font-bold text-rose-700 dark:text-rose-300">
                Colisiones detectadas ({{ validationResult.conflicts.length }}):
              </p>
              <ul class="list-disc pl-4 space-y-1 text-[11px] text-rose-700 dark:text-rose-300">
                <li v-for="(c, i) in validationResult.conflicts" :key="i">
                  <strong>[{{ c.type }}]</strong> {{ c.message }}
                </li>
              </ul>
            </div>

            <p v-if="modalError" class="text-xs text-rose-600 dark:text-rose-400 font-medium">{{ modalError }}</p>
          </div>

          <div class="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              @click="closeModal"
              class="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              :disabled="saving"
              class="px-4 py-2 text-xs font-semibold rounded-lg bg-brand-primary hover:bg-brand-primary/90 text-white disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ui-icon :name="saving ? 'loader' : 'check'" size="xs" :class="saving ? 'animate-spin' : ''" />
              <span>{{ saving ? 'Guardando...' : (editingId ? 'Guardar Cambios' : 'Guardar Bloque') }}</span>
            </button>
          </div>
        </form>
      </div>
    </div>

    <ui-pdf-studio-modal
      :open="scheduleStudioOpen"
      :config="scheduleStudioConfig"
      @close="scheduleStudioOpen = false"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '~/stores/auth'
import { useVectorPdf } from '~/composables/useVectorPdf'

definePageMeta({ middleware: 'auth' })

const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes']

const MEDIA_SLOTS = [
  { num: 1, start: '07:00', end: '07:45', type: 'slot' },
  { num: 2, start: '07:45', end: '08:30', type: 'slot' },
  { start: '08:30', end: '08:45', type: 'break', label: 'Desayuno (15 min)' },
  { num: 3, start: '08:45', end: '09:30', type: 'slot' },
  { num: 4, start: '09:30', end: '10:15', type: 'slot' },
  { num: 5, start: '10:15', end: '11:00', type: 'slot' },
  { start: '11:00', end: '11:10', type: 'break', label: 'Receso (10 min)' },
  { num: 6, start: '11:10', end: '11:55', type: 'slot' },
  { num: 7, start: '11:55', end: '12:40', type: 'slot' },
  { num: 8, start: '12:40', end: '13:25', type: 'slot' },
  { start: '13:25', end: '13:45', type: 'break', isLunch: true, label: 'Recreo / Almuerzo · Horario de la Tarde (20 min)' },
  { num: 9, start: '13:45', end: '14:30', type: 'slot' },
  { num: 10, start: '14:30', end: '15:15', type: 'slot' }
]

const HOMEROOM_SLOTS = MEDIA_SLOTS

const PRIMARIA_SLOTS = [
  { start: '07:00', end: '07:10', type: 'break', label: 'Acto Espiritual y Cívico' },
  { start: '07:10', end: '07:55', type: 'slot' },
  { start: '07:55', end: '08:40', type: 'slot' },
  { start: '08:40', end: '08:55', type: 'break', label: 'Desayuno' },
  { start: '08:55', end: '09:40', type: 'slot' },
  { start: '09:40', end: '10:25', type: 'slot' },
  { start: '10:25', end: '10:40', type: 'break', label: 'Receso' },
  { start: '10:40', end: '11:25', type: 'slot' },
  { start: '11:25', end: '12:10', type: 'slot' }
]

import { useAuthStore } from '~/stores/auth'
import { useActiveStudent } from '~/composables/useActiveStudent'
const authStore = useAuthStore()
const { activeStudent, activeStudentKey } = useActiveStudent()
const { $api } = useNuxtApp()
const { downloadingKey, pdfError, downloadVectorPdf } = useVectorPdf()
const scheduleStudioOpen = ref(false)
const scheduleStudioConfig = ref(null)

const academicYear = ref('2026-2027')
const activeView = ref('teacher_media')
const loading = ref(true)
const loadError = ref(null)
const schedules = ref([])
const meta = ref({})
const homeroomClass = ref(null)
const summary = ref({
  media_hours: 0,
  primaria_hours: 0,
  total_teacher_hours: 0,
  academic_hours: 0,
  ed_fe_hours: 0,
  view_total_hours: 0
})

// Admin-only filter catalogs
const teachersList = ref([])
const classesList = ref([])
const subjectsList = ref([])
const selectedTeacherId = ref('')
const selectedClassId = ref('')

// Modal state
const showModal = ref(false)
const editingId = ref(null)
const saving = ref(false)
const validating = ref(false)
const validationResult = ref(null)
const modalError = ref(null)
const form = ref({
  education_level: 'media_general',
  block_type: 'class',
  teacher_id: '',
  subject_id: '',
  class_id: '',
  grade: '3er Año',
  section: 'U',
  group_code: 'ALL',
  day_of_week: 'Lunes',
  start_time: '07:00',
  end_time: '07:45',
  classroom_id: 'LAB-COMP',
  display_label: ''
})

const userRole = computed(() => authStore.user?.role || 'student')
const canManage = computed(() => ['admin', 'control_estudio', 'coordinator'].includes(userRole.value))
const isTeacher = computed(() => userRole.value === 'teacher')
const isParentOrStudent = computed(() => ['parent', 'student'].includes(userRole.value))

const pageTitle = computed(() => {
  if (isTeacher.value) return 'Mi Horario Académico'
  if (canManage.value) return 'Gestión de Horarios y Colisiones'
  return 'Horario de Clases'
})

const availableTabs = computed(() => {
  if (userRole.value === 'student' || userRole.value === 'parent') {
    return [{ id: 'homeroom', label: 'Horario de Sección', badge: `${schedules.value.length}h` }]
  }
  const tabs = [
    { id: 'teacher_media', label: 'Educación Media General', badge: `${summary.value.media_hours}h` },
    { id: 'teacher_primaria', label: 'Inicial y Primaria', badge: `${summary.value.primaria_hours}h` }
  ]
  if (canManage.value) {
    tabs.push({ id: 'homeroom', label: 'Horario por Grado', badge: null })
  } else if (homeroomClass.value) {
    tabs.push({
      id: 'homeroom',
      label: `Grado Guía · ${homeroomClass.value.name}`,
      badge: 'Guía'
    })
  }
  return tabs
})

const activeSlots = computed(() => {
  if (activeView.value === 'teacher_primaria') return PRIMARIA_SLOTS
  if (activeView.value === 'homeroom') return HOMEROOM_SLOTS
  return MEDIA_SLOTS
})

function getSlotEntries(day, startTime) {
  const cleanStart = String(startTime).slice(0, 5)
  return schedules.value.filter(
    s => s.day_of_week === day && String(s.start_time || '').slice(0, 5) === cleanStart
  )
}

function blockCardClass(item) {
  if (item.block_type === 'administrative') {
    return 'bg-slate-100/90 dark:bg-slate-800 border-slate-300 dark:border-slate-700'
  }
  if (item.block_type === 'orientation' || item.block_type === 'ed_fe') {
    return 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/50'
  }
  return 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
}

async function fetchAdminCatalogs() {
  if (!canManage.value) return
  try {
    const [tRes, cRes, sRes] = await Promise.all([
      $api.service('teachers').find({ query: { $limit: 100 } }),
      $api.service('classes').find({ query: { $limit: 100 } }),
      $api.service('subjects').find({ query: { $limit: 100 } })
    ])
    teachersList.value = tRes.data || tRes || []
    classesList.value = cRes.data || cRes || []
    subjectsList.value = sRes.data || sRes || []
    if (!selectedTeacherId.value && teachersList.value.length > 0) {
      const jose = teachersList.value.find(t => String(t.email || '').includes('jvasquez') || Number(t.id) === 14)
      selectedTeacherId.value = jose ? jose.id : teachersList.value[0].id
    }
    if (!selectedClassId.value && classesList.value.length > 0) {
      const third = classesList.value.find(c => Number(c.id) === 5 || String(c.name || '').includes('3er'))
      selectedClassId.value = third ? third.id : classesList.value[0].id
    }
  } catch (err) {
    console.warn('Error loading schedule admin catalogs:', err)
  }
}

async function fetchSchedules() {
  loading.value = true
  loadError.value = null
  try {
    const query = {
      view: activeView.value,
      academic_year: academicYear.value,
      $limit: 500
    }
    if (canManage.value) {
      if (activeView.value === 'homeroom' && selectedClassId.value) {
        query.class_id = selectedClassId.value
      } else if (activeView.value !== 'homeroom' && selectedTeacherId.value) {
        query.teacher_id = selectedTeacherId.value
      }
    } else if (isParentOrStudent.value) {
      query.view = 'homeroom'
      if (activeStudent.value?.class_id) {
        query.class_id = activeStudent.value.class_id
      }
    }

    const res = await $api.service('schedules').find({ query })
    schedules.value = res.data || []
    meta.value = res.meta || {}
    if (res.meta?.homeroom_class !== undefined) {
      homeroomClass.value = res.meta.homeroom_class
    }
    if (res.meta?.summary) {
      summary.value = res.meta.summary
    }
  } catch (err) {
    loadError.value = err?.message || 'Error al cargar el horario.'
  } finally {
    loading.value = false
  }
}

function switchView(viewId) {
  activeView.value = viewId
  fetchSchedules()
}

function openScheduleStudio() {
  const params = {
    view: activeView.value,
    academic_year: academicYear.value
  }
  if (canManage.value) {
    if (activeView.value === 'homeroom' && selectedClassId.value) params.class_id = selectedClassId.value
    else if (selectedTeacherId.value) params.teacher_id = selectedTeacherId.value
  }
  scheduleStudioConfig.value = {
    endpoint: '/reports-pdf/schedule',
    method: 'GET',
    modalTitle: `Horario · ${pageTitle.value}`,
    fallbackFilename: `Horario_${activeView.value}_${academicYear.value}.pdf`,
    allowOrientation: false,
    showSigners: false,
    observationsLabel: 'Nota personalizada al pie del horario (opcional)',
    initialDraft: {
      title: '',
      subtitle: '',
      observations: '',
      include_qr: true,
      include_mppe_logo: true
    },
    baseParams: params
  }
  scheduleStudioOpen.value = true
}

function handleDownloadActivePdf() {
  const params = {
    view: activeView.value,
    academic_year: academicYear.value
  }
  if (canManage.value) {
    if (activeView.value === 'homeroom' && selectedClassId.value) params.class_id = selectedClassId.value
    else if (selectedTeacherId.value) params.teacher_id = selectedTeacherId.value
  }
  return downloadVectorPdf(
    '/reports-pdf/schedule',
    params,
    `Horario_${activeView.value}_${academicYear.value}.pdf`,
    'active'
  )
}

function handleDownloadBlankPdf(blankView) {
  return downloadVectorPdf(
    '/reports-pdf/schedule',
    { view: blankView, academic_year: academicYear.value },
    `Borrador_${blankView}_${academicYear.value}.pdf`,
    blankView
  )
}

function syncGradeFromClass() {
  const cls = classesList.value.find(c => String(c.id) === String(form.value.class_id))
  if (cls) {
    form.value.grade = cls.name
    form.value.section = cls.section || 'U'
  }
}

function openCreateModal(day = 'Lunes', slot = null) {
  editingId.value = null
  validationResult.value = null
  modalError.value = null
  form.value = {
    education_level: activeView.value === 'teacher_primaria' ? 'primaria' : 'media_general',
    block_type: 'class',
    teacher_id: selectedTeacherId.value || (teachersList.value[0]?.id || ''),
    subject_id: subjectsList.value[0]?.id || '',
    class_id: activeView.value === 'homeroom' ? selectedClassId.value : '',
    grade: '3er Año',
    section: 'U',
    group_code: 'ALL',
    day_of_week: day || 'Lunes',
    start_time: slot ? slot.start : (activeView.value === 'teacher_primaria' ? '07:10' : '07:00'),
    end_time: slot ? slot.end : (activeView.value === 'teacher_primaria' ? '07:55' : '07:45'),
    classroom_id: 'LAB-COMP',
    display_label: ''
  }
  syncGradeFromClass()
  showModal.value = true
}

function openEditModal(item) {
  editingId.value = item.id
  validationResult.value = null
  modalError.value = null
  form.value = {
    education_level: item.education_level || 'media_general',
    block_type: item.block_type || 'class',
    teacher_id: item.teacher_id || '',
    subject_id: item.subject_id || '',
    class_id: item.class_id || '',
    grade: item.grade || '',
    section: item.section || 'U',
    group_code: item.group_code || 'ALL',
    day_of_week: item.day_of_week || 'Lunes',
    start_time: String(item.start_time || '07:00').slice(0, 5),
    end_time: String(item.end_time || '07:45').slice(0, 5),
    classroom_id: item.classroom_id || '',
    display_label: item.display_label || ''
  }
  showModal.value = true
}

function closeModal() {
  showModal.value = false
  editingId.value = null
  validationResult.value = null
  modalError.value = null
}

async function runCollisionCheck() {
  validating.value = true
  modalError.value = null
  try {
    const res = await $api.service('schedules').create({
      action: 'validate',
      exclude_id: editingId.value || null,
      ...form.value,
      academic_year: academicYear.value
    })
    validationResult.value = res
  } catch (err) {
    modalError.value = err?.message || 'Error al validar colisiones.'
  } finally {
    validating.value = false
  }
}

async function handleSaveBlock() {
  saving.value = true
  modalError.value = null
  try {
    const payload = {
      ...form.value,
      academic_year: academicYear.value,
      class_id: form.value.class_id ? Number(form.value.class_id) : null
    }
    if (editingId.value) {
      await $api.service('schedules').patch(editingId.value, payload)
    } else {
      await $api.service('schedules').create(payload)
    }
    closeModal()
    await fetchSchedules()
  } catch (err) {
    if (err?.data?.conflicts) {
      validationResult.value = { valid: false, conflicts: err.data.conflicts }
    }
    modalError.value = err?.message || 'No se pudo guardar el bloque de horario.'
  } finally {
    saving.value = false
  }
}

async function handleDeleteBlock(item) {
  if (!confirm(`¿Eliminar el bloque "${item.display_label || item.subject_name}" (${item.day_of_week} ${item.start_time})?`)) return
  try {
    await $api.service('schedules').remove(item.id)
    await fetchSchedules()
  } catch (err) {
    loadError.value = err?.message || 'No se pudo eliminar el bloque.'
  }
}

watch(activeStudentKey, () => {
  if (isParentOrStudent.value) {
    activeView.value = 'homeroom'
    fetchSchedules()
  }
})

onMounted(async () => {
  if (userRole.value === 'student' || userRole.value === 'parent') {
    activeView.value = 'homeroom'
  }
  await fetchAdminCatalogs()
  await fetchSchedules()
})
</script>
