<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 print:hidden">
      <div class="flex items-center gap-2.5">
        <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300">
          <ui-icon name="planning" size="lg" />
        </div>
        <div>
          <h1 class="text-2xl font-bold font-display text-slate-900 dark:text-white tracking-tight">
            Planificación Académica
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Cronogramas semanales, ponderaciones 1–20 (Media General) e indicadores C / P / I (Primaria).
          </p>
        </div>
      </div>

      <div class="flex items-center gap-2.5 w-full sm:w-auto">
        <button
          data-testid="create-planning-btn"
          @click="openModal()"
          type="button"
          class="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 bg-brand-primary hover:bg-brand-primary/90 text-white font-semibold py-2.5 px-4 rounded-xl text-xs sm:text-sm transition-colors cursor-pointer"
        >
          <ui-icon name="plus" size="sm" />
          <span>Nueva Planificación</span>
        </button>
      </div>
    </div>

    <!-- KPI Cards -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
        <div>
          <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Planes</p>
          <p class="text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">{{ stats.total }}</p>
        </div>
        <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400">
          <ui-icon name="fileText" size="md" />
        </div>
      </div>

      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
        <div>
          <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Aprobadas</p>
          <p class="text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">{{ stats.aprobadas }}</p>
        </div>
        <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400">
          <ui-icon name="checkCircle" size="md" />
        </div>
      </div>

      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
        <div>
          <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Finalizadas</p>
          <p class="text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">{{ stats.finalizadas }}</p>
        </div>
        <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400">
          <ui-icon name="clock" size="md" />
        </div>
      </div>

      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
        <div>
          <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">En Borrador</p>
          <p class="text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">{{ stats.borrador }}</p>
        </div>
        <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400">
          <ui-icon name="edit" size="md" />
        </div>
      </div>
    </div>

    <!-- Filters Bar -->
    <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 print:hidden">
      <div class="flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center">
        <div class="flex-1 relative min-w-[240px]">
          <span class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <ui-icon name="search" size="sm" />
          </span>
          <input
            data-testid="planning-search-input"
            v-model="searchQuery"
            type="text"
            placeholder="Buscar por materia, tema indispensable, proyecto o grado..."
            class="w-full pl-9 pr-4 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
          />
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <select
            v-model="selectedPeriod"
            class="text-xs px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value="">Todos los Lapsos</option>
            <option value="1er lapso">1er Lapso</option>
            <option value="2do lapso">2do Lapso</option>
            <option value="3er lapso">3er Lapso</option>
          </select>

          <select
            v-model="selectedStatus"
            class="text-xs px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value="">Todos los Estados</option>
            <option value="aprobada">Aprobada</option>
            <option value="finalizada">Finalizada</option>
            <option value="borrador">En Borrador</option>
          </select>

          <select
            v-model="selectedGrade"
            class="text-xs px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value="">Todos los Grados</option>
            <option v-for="g in gradesList" :key="g" :value="g">{{ g }}</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Loading / Empty -->
    <div v-if="loading" class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-12 text-center print:hidden">
      <ui-icon name="loader" size="lg" class="animate-spin text-slate-400 mx-auto" />
      <p class="text-xs text-slate-500 dark:text-slate-400 mt-3">Cargando planificaciones curriculares...</p>
    </div>

    <div v-else-if="filteredPlannings.length === 0" class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-12 text-center print:hidden">
      <div class="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-slate-500 dark:text-slate-400 mb-3">
        <ui-icon name="planning" size="lg" />
      </div>
      <h3 class="text-sm font-bold text-slate-900 dark:text-white">No hay planificaciones registradas</h3>
      <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
        Crea una planificación por lapso vinculada a tu cátedra y sección con el botón superior.
      </p>
    </div>

    <!-- Planning Cards Grid -->
    <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-5 print:hidden">
      <div
        v-for="plan in filteredPlannings"
        :key="plan.id"
        class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
      >
        <div>
          <!-- Card Header -->
          <div class="p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
            <div class="flex items-start justify-between gap-3">
              <div>
                <h3 class="font-bold text-base text-slate-900 dark:text-white leading-snug">
                  {{ plan.subject_name || getSubjectName(plan.subject_id) }}
                </h3>
                <p class="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                  {{ plan.grade }} {{ plan.section ? `• Sección ${plan.section}` : '' }}
                </p>
              </div>
              <div class="flex items-center gap-1.5 flex-wrap justify-end">
                <span class="px-2 py-0.5 rounded-md text-[10px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300">
                  {{ isQualitativeGrade(plan.grade) ? 'Cualitativa · C/P/I' : 'Cuantitativa · 1–20' }}
                </span>
                <span :class="getStatusBadgeClass(plan.status)" class="px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize border">
                  {{ plan.status }}
                </span>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  {{ plan.period }}
                </span>
              </div>
            </div>
          </div>

          <!-- Card Body -->
          <div class="p-5 space-y-3.5">
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
              <div class="inline-flex items-center gap-1.5">
                <ui-icon name="user" size="xs" class="text-slate-400" />
                <span class="font-medium text-slate-800 dark:text-slate-200">{{ plan.teacher_name || getTeacherName(plan.teacher_id) }}</span>
              </div>
              <div class="inline-flex items-center gap-1.5">
                <ui-icon name="calendar" size="xs" class="text-slate-400" />
                <span>{{ plan.academic_year || '2025-2026' }}</span>
              </div>
              <div v-if="plan.group_schedule" class="inline-flex items-center gap-1.5">
                <ui-icon name="clock" size="xs" class="text-slate-400" />
                <span>{{ plan.group_schedule }}</span>
              </div>
            </div>

            <!-- Weight Progress Bar (Quantitative) or Qualitative Indicator Summary -->
            <div v-if="!isQualitativeGrade(plan.grade)" class="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70">
              <div class="flex items-center justify-between text-[11px] font-semibold mb-1.5">
                <span class="text-slate-600 dark:text-slate-300">Ponderación del Lapso (Escala 1–20)</span>
                <span :class="getPlanWeight(plan) === 100 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'">
                  {{ getPlanWeight(plan) }}% / 100%
                </span>
              </div>
              <div class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  class="h-full rounded-full transition-all"
                  :class="getPlanWeight(plan) === 100 ? 'bg-emerald-500' : 'bg-brand-primary'"
                  :style="{ width: `${Math.min(100, getPlanWeight(plan))}%` }"
                ></div>
              </div>
            </div>
            <div v-else class="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-2 text-[11px]">
              <span class="font-semibold text-slate-700 dark:text-slate-300">Evaluación Cualitativa MPPE</span>
              <span class="text-slate-500 dark:text-slate-400">Indicadores C (Consolidado) · P (En Proceso) · I (Iniciado)</span>
            </div>

            <!-- Indispensable Theme -->
            <div class="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200/70 dark:border-slate-800">
              <p class="text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-0.5">Tema Indispensable</p>
              <p class="text-xs font-semibold text-slate-800 dark:text-slate-100 uppercase">
                {{ plan.indispensable_theme || 'DEFENSA Y PRESERVACIÓN DE LA VIDA' }}
              </p>
            </div>

            <div v-if="plan.project_theme" class="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200/70 dark:border-slate-800">
              <p class="text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-0.5">Proyecto Pedagógico</p>
              <p class="text-xs font-semibold text-slate-800 dark:text-slate-200 uppercase">{{ plan.project_theme }}</p>
            </div>
          </div>
        </div>

        <!-- Expanded Detail -->
        <div v-if="expandedId === plan.id" class="px-5 pb-5 space-y-4 border-t border-slate-100 dark:border-slate-800 pt-4">
          <div v-if="getArray(plan.weekly_planning).length > 0">
            <h4 class="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1.5">
              <ui-icon name="calendar" size="xs" />
              <span>Cronograma Semanal</span>
            </h4>
            <div class="space-y-2 max-h-60 overflow-y-auto pr-1">
              <div
                v-for="(w, idx) in getArray(plan.weekly_planning)"
                :key="idx"
                class="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200/80 dark:border-slate-700 text-xs"
              >
                <div class="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  <span>Semana {{ w.week || idx + 1 }} {{ w.dates ? `(${w.dates})` : '' }}</span>
                  <span v-if="w.delivery_date" class="text-[10px] text-slate-400 font-normal">Entrega: {{ w.delivery_date }}</span>
                </div>
                <p v-if="w.generator_theme" class="font-semibold text-slate-900 dark:text-white">{{ w.generator_theme }}</p>
                <p v-if="w.theoretical_referent" class="text-slate-600 dark:text-slate-300 text-[11px] mt-0.5"><strong>Ref. Teórico:</strong> {{ w.theoretical_referent }}</p>
                <p v-if="w.content" class="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5"><strong>Contenido:</strong> {{ w.content }}</p>
              </div>
            </div>
          </div>

          <div v-if="getArray(plan.evaluation_plan).length > 0">
            <h4 class="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1.5">
              <ui-icon name="listChecks" size="xs" />
              <span>{{ isQualitativeGrade(plan.grade) ? 'Indicadores de Evaluación (C / P / I)' : 'Plan de Evaluación (100%)' }}</span>
            </h4>
            <div class="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-lg">
              <table class="w-full text-left text-xs">
                <thead class="bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold text-[10px] uppercase border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th class="p-2.5">{{ isQualitativeGrade(plan.grade) ? 'Indicador / Estrategia' : 'Estrategia / Evaluación' }}</th>
                    <th class="p-2.5">Fecha</th>
                    <th v-if="!isQualitativeGrade(plan.grade)" class="p-2.5 text-center">Pts</th>
                    <th v-if="!isQualitativeGrade(plan.grade)" class="p-2.5 text-right">Peso (%)</th>
                    <th v-else class="p-2.5 text-right">Escala</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr v-for="(ev, idx) in getArray(plan.evaluation_plan)" :key="idx">
                    <td class="p-2.5 font-medium text-slate-800 dark:text-slate-100">{{ ev.description || ev.evaluation || `Evaluación ${idx + 1}` }}</td>
                    <td class="p-2.5 text-slate-500 dark:text-slate-400">{{ ev.date || '-' }}</td>
                    <td v-if="!isQualitativeGrade(plan.grade)" class="p-2.5 text-center font-semibold text-slate-700 dark:text-slate-300">{{ ev.points || '-' }}</td>
                    <td v-if="!isQualitativeGrade(plan.grade)" class="p-2.5 text-right font-bold text-slate-900 dark:text-white">{{ ev.weight || ev.percentage || 0 }}%</td>
                    <td v-else class="p-2.5 text-right font-semibold text-slate-600 dark:text-slate-300">C / P / I</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Workflow Quick Links -->
          <div class="flex flex-wrap items-center gap-2 pt-2">
            <NuxtLink
              to="/assignments"
              class="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1.5"
            >
              <ui-icon name="assignments" size="xs" />
              <span>Crear Tarea</span>
            </NuxtLink>
            <NuxtLink
              to="/exams"
              class="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1.5"
            >
              <ui-icon name="exams" size="xs" />
              <span>Crear Examen</span>
            </NuxtLink>
            <NuxtLink
              to="/grades"
              class="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1.5"
            >
              <ui-icon name="grades" size="xs" />
              <span>Cargar Notas</span>
            </NuxtLink>
          </div>
        </div>

        <!-- Card Footer -->
        <div class="px-5 py-3 bg-slate-50/70 dark:bg-slate-800/30 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{{ getArray(plan.weekly_planning).length }} semanas</span>
            <span>•</span>
            <span>{{ getArray(plan.evaluation_plan).length }} evaluaciones</span>
          </div>

          <div class="flex items-center gap-1">
            <button
              @click="openPdfModal(plan)"
              type="button"
              class="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
              title="Imprimir / Exportar PDF"
            >
              <ui-icon name="print" size="sm" />
            </button>
            <button
              @click="toggleDetails(plan.id)"
              type="button"
              class="px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-lg inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{{ expandedId === plan.id ? 'Ocultar' : 'Detalle' }}</span>
              <ui-icon :name="expandedId === plan.id ? 'chevronUp' : 'chevronDown'" size="xs" />
            </button>
            <button
              data-testid="edit-planning-btn"
              @click="editPlan(plan)"
              type="button"
              class="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
              title="Editar planificación"
            >
              <ui-icon name="edit" size="sm" />
            </button>
            <button
              data-testid="delete-planning-btn"
              @click="openDeleteModal(plan)"
              type="button"
              class="p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
              title="Eliminar planificación"
            >
              <ui-icon name="trash" size="sm" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- CREATE / EDIT PLANNING MODAL -->
    <Teleport to="body">
      <div
        v-if="isModalOpen"
        class="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-xs overflow-y-auto print:hidden"
        @click.self="closeModal"
      >
        <div
          data-testid="planning-modal"
          class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden"
        >
          <!-- Header -->
          <div class="flex-shrink-0 px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300">
                <ui-icon name="planning" size="md" />
              </div>
              <div>
                <h2 class="text-base font-bold font-display text-slate-900 dark:text-white">
                  {{ isEditing ? 'Editar Planificación Académica' : 'Nueva Planificación Académica' }}
                </h2>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  {{ formIsQualitative ? 'Nivel Primaria / Inicial · Evaluación Cualitativa (C / P / I)' : 'Nivel Media General · Evaluación Cuantitativa Ponderada (1–20)' }}
                </p>
              </div>
            </div>
            <button @click="closeModal" type="button" class="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              <ui-icon name="close" size="sm" />
            </button>
          </div>

          <!-- Tabs -->
          <div class="flex-shrink-0 px-6 pt-2 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 overflow-x-auto">
            <button
              type="button"
              @click="activeTab = 'general'"
              :class="[activeTab === 'general' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-b-2 border-brand-primary font-semibold' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200', 'px-3.5 py-2.5 rounded-t-lg text-xs inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer']"
            >
              <ui-icon name="fileText" size="xs" />
              <span>General</span>
            </button>
            <button
              type="button"
              @click="activeTab = 'weekly'"
              :class="[activeTab === 'weekly' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-b-2 border-brand-primary font-semibold' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200', 'px-3.5 py-2.5 rounded-t-lg text-xs inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer']"
            >
              <ui-icon name="calendar" size="xs" />
              <span>Cronograma ({{ form.weekly_planning.length }})</span>
            </button>
            <button
              type="button"
              @click="activeTab = 'evaluation'"
              :class="[activeTab === 'evaluation' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-b-2 border-brand-primary font-semibold' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200', 'px-3.5 py-2.5 rounded-t-lg text-xs inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer']"
            >
              <ui-icon name="listChecks" size="xs" />
              <span>{{ formIsQualitative ? 'Indicadores C/P/I' : 'Evaluación' }} ({{ form.evaluation_plan.length }})</span>
            </button>
            <button
              type="button"
              @click="activeTab = 'students'"
              :class="[activeTab === 'students' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-b-2 border-brand-primary font-semibold' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200', 'px-3.5 py-2.5 rounded-t-lg text-xs inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer']"
            >
              <ui-icon name="students" size="xs" />
              <span>Estudiantes ({{ filteredStudentsForModal.length }})</span>
            </button>
          </div>

          <form @submit.prevent="savePlan" class="flex-1 flex flex-col min-h-0">
            <div class="flex-1 overflow-y-auto min-h-0 p-6 space-y-5">
              <!-- TAB 1: GENERAL -->
              <div v-show="activeTab === 'general'" class="space-y-4">
                <!-- Cátedra / Sección Selector (auto-fills subject, grade, section, scale) -->
                <div v-if="classSubjectsList.length > 0">
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Cátedra y Sección Asignada
                  </label>
                  <select
                    v-model="selectedClassSubjectId"
                    @change="onSelectClassSubject"
                    class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 cursor-pointer"
                  >
                    <option value="">Seleccionar cátedra / sección...</option>
                    <option v-for="cs in classSubjectsList" :key="cs.id" :value="cs.id">
                      {{ cs.subject_name }} — {{ cs.class_name || `${cs.grade_name || ''} ${cs.section || ''}`.trim() }} ({{ cs.grading_mode === 'qualitative' ? 'Primaria · C/P/I' : 'Media · 1–20' }})
                    </option>
                  </select>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div v-if="!isTeacher">
                    <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Docente Titular *</label>
                    <select
                      v-model="form.teacher_id"
                      class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      <option v-for="t in teachersList" :key="t.id" :value="t.id">
                        {{ t.first_name ? `${t.first_name} ${t.last_name}` : t.name }}
                      </option>
                    </select>
                  </div>

                  <div :class="isTeacher ? 'sm:col-span-2' : ''">
                    <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Materia / Asignatura *</label>
                    <select
                      v-model="form.subject_id"
                      class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      <option v-for="s in subjectsList" :key="s.id" :value="s.id">
                        {{ s.name }} ({{ s.code }})
                      </option>
                    </select>
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Año Escolar *</label>
                    <input
                      data-testid="planning-academic-year-input"
                      v-model="form.academic_year"
                      type="text"
                      placeholder="2025-2026"
                      class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-mono"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Lapso *</label>
                    <select
                      data-testid="planning-period-select"
                      v-model="form.period"
                      class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      <option value="1er lapso">1er Lapso</option>
                      <option value="2do lapso">2do Lapso</option>
                      <option value="3er lapso">3er Lapso</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Grado / Año *</label>
                    <select
                      data-testid="planning-grade-select"
                      v-model="form.grade"
                      class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      <option v-for="g in gradesList" :key="g" :value="g">{{ g }}</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Sección</label>
                    <select
                      data-testid="planning-section-select"
                      v-model="form.section"
                      class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      <option value="A">Sección A</option>
                      <option value="B">Sección B</option>
                      <option value="U">Sección U (Única)</option>
                      <option value="General">General</option>
                    </select>
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Horario del Grupo</label>
                    <input
                      v-model="form.group_schedule"
                      type="text"
                      placeholder="Ej: Martes 8:00am - 9:30am"
                      class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Estado del Plan</label>
                    <select
                      v-model="form.status"
                      class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      <option value="borrador">En Borrador</option>
                      <option value="aprobada">Aprobada</option>
                      <option value="finalizada">Finalizada</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tema Indispensable *</label>
                  <input
                    data-testid="planning-indispensable-theme-input"
                    v-model="form.indispensable_theme"
                    type="text"
                    placeholder="Ej: DEFENSA Y PRESERVACIÓN DE LA VIDA"
                    class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 uppercase font-medium"
                  />
                  <p v-if="formErrors.indispensable_theme" class="text-rose-500 text-[11px] font-semibold mt-1">{{ formErrors.indispensable_theme }}</p>
                </div>

                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tema del Proyecto</label>
                  <input
                    data-testid="planning-project-theme-input"
                    v-model="form.project_theme"
                    type="text"
                    placeholder="Ej: SOMOS DEFENSORES DE VIDA"
                    class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 uppercase"
                  />
                </div>

                <div class="space-y-2">
                  <div class="flex items-center justify-between">
                    <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300">Objetivos Generales</label>
                    <button
                      type="button"
                      @click="addObjective"
                      class="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-lg inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ui-icon name="plus" size="xs" />
                      <span>Agregar</span>
                    </button>
                  </div>
                  <div v-for="(obj, idx) in form.general_objectives" :key="idx" class="flex items-center gap-2">
                    <span class="w-5 text-center text-xs font-mono text-slate-400">{{ idx + 1 }}.</span>
                    <input
                      v-model="form.general_objectives[idx]"
                      type="text"
                      placeholder="Objetivo pedagógico..."
                      class="flex-1 px-3 py-1.5 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      @click="removeObjective(idx)"
                      class="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                      title="Eliminar objetivo"
                    >
                      <ui-icon name="trash" size="sm" />
                    </button>
                  </div>
                </div>
              </div>

              <!-- TAB 2: WEEKLY PLANNING -->
              <div v-show="activeTab === 'weekly'" class="space-y-4">
                <div class="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <h3 class="text-sm font-bold text-slate-900 dark:text-white">Cronograma Semanal</h3>
                    <p class="text-xs text-slate-500">Temas generadores, referentes teóricos y estrategias por semana</p>
                  </div>
                  <button
                    type="button"
                    @click="addWeek"
                    class="px-3 py-1.5 bg-brand-primary hover:bg-brand-primary/90 text-white font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ui-icon name="plus" size="xs" />
                    <span>Agregar Semana</span>
                  </button>
                </div>

                <div v-if="form.weekly_planning.length === 0" class="p-8 text-center bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500">
                  No hay semanas registradas aún.
                </div>

                <div v-else class="space-y-3">
                  <div v-for="(w, idx) in form.weekly_planning" :key="idx" class="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                    <div class="flex items-center justify-between">
                      <span class="px-2.5 py-0.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs rounded-md">
                        Semana {{ w.week || idx + 1 }}
                      </span>
                      <button type="button" @click="removeWeek(idx)" class="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer" title="Eliminar semana">
                        <ui-icon name="trash" size="sm" />
                      </button>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input v-model="w.dates" type="text" placeholder="Fechas (Ej: 07/10 al 11/10)" class="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
                      <input v-model="w.generator_theme" type="text" placeholder="Tema Generador" class="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
                    </div>
                    <input v-model="w.theoretical_referent" type="text" placeholder="Referente Teórico-Práctico" class="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
                    <textarea v-model="w.content" rows="2" placeholder="Contenidos curriculares..." class="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 resize-none"></textarea>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input v-model="w.evaluative_activity" type="text" placeholder="Actividad evaluativa" class="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
                      <input v-model="w.evaluation_instrument" type="text" placeholder="Instrumento (Rúbrica / Lista de cotejo)" class="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
                      <input v-model="w.delivery_date" type="date" class="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
                    </div>
                  </div>
                </div>
              </div>

              <!-- TAB 3: EVALUATION PLAN (DUAL MPPE: 1-20 WEIGHTED vs C/P/I QUALITATIVE) -->
              <div v-show="activeTab === 'evaluation'" class="space-y-4">
                <div class="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800 flex-wrap gap-2">
                  <div>
                    <h3 class="text-sm font-bold text-slate-900 dark:text-white">
                      {{ formIsQualitative ? 'Plan de Indicadores Cualitativos (Primaria / Inicial)' : 'Plan de Evaluación Ponderado (Media General · 1–20)' }}
                    </h3>
                    <p class="text-xs text-slate-500">
                      {{ formIsQualitative
                        ? 'Cada actividad se valora mediante indicadores C (Consolidado), P (En Proceso) o I (Iniciado).'
                        : 'La suma de las ponderaciones del lapso debe alcanzar el 100% (equivalente a 20 puntos).'
                      }}
                    </p>
                  </div>
                  <button
                    type="button"
                    @click="addEvaluation"
                    class="px-3 py-1.5 bg-brand-primary hover:bg-brand-primary/90 text-white font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ui-icon name="plus" size="xs" />
                    <span>{{ formIsQualitative ? 'Agregar Indicador' : 'Agregar Evaluación' }}</span>
                  </button>
                </div>

                <!-- Live Weight Bar for Media General -->
                <div v-if="!formIsQualitative" class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <div class="flex items-center justify-between text-xs font-semibold mb-1.5">
                    <span class="text-slate-700 dark:text-slate-200">Progreso de Ponderación Acumulada</span>
                    <span :class="totalEvaluationWeight === 100 ? 'text-emerald-600 dark:text-emerald-400' : (totalEvaluationWeight > 100 ? 'text-rose-600' : 'text-amber-600')">
                      {{ totalEvaluationWeight }}% / 100% ({{ ((totalEvaluationWeight / 100) * 20).toFixed(1) }} pts)
                    </span>
                  </div>
                  <div class="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      class="h-full rounded-full transition-all"
                      :class="totalEvaluationWeight === 100 ? 'bg-emerald-500' : (totalEvaluationWeight > 100 ? 'bg-rose-500' : 'bg-brand-primary')"
                      :style="{ width: `${Math.min(100, totalEvaluationWeight)}%` }"
                    ></div>
                  </div>
                </div>

                <div v-if="form.evaluation_plan.length === 0" class="p-8 text-center bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500">
                  No hay evaluaciones configuradas.
                </div>

                <div v-else class="space-y-3">
                  <div v-for="(ev, idx) in form.evaluation_plan" :key="idx" class="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                    <div class="flex items-center justify-between">
                      <span class="px-2.5 py-0.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs rounded-md">
                        {{ formIsQualitative ? `Indicador ${idx + 1}` : `Evaluación ${idx + 1}` }}
                      </span>
                      <button type="button" @click="removeEvaluation(idx)" class="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer" title="Eliminar">
                        <ui-icon name="trash" size="sm" />
                      </button>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Fecha</label>
                        <input v-model="ev.date" type="date" class="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
                      </div>
                      <template v-if="!formIsQualitative">
                        <div>
                          <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Ponderación (%)</label>
                          <input
                            v-model.number="ev.weight"
                            @input="ev.points = Number(((ev.weight || 0) * 0.2).toFixed(1))"
                            type="number"
                            min="1"
                            max="100"
                            class="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 font-semibold"
                          />
                        </div>
                        <div>
                          <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Equivalente (1–20 pts)</label>
                          <input v-model.number="ev.points" type="number" step="0.5" min="0.5" max="20" class="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100" />
                        </div>
                      </template>
                      <div v-else class="sm:col-span-2">
                        <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Escala de Logro</label>
                        <div class="px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300">
                          C (Consolidado) · P (En Proceso) · I (Iniciado)
                        </div>
                      </div>
                    </div>

                    <div>
                      <label class="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        {{ formIsQualitative ? 'Indicador de Logro / Actividad Pedagógica' : 'Descripción / Estrategia Evaluativa' }}
                      </label>
                      <input
                        v-model="ev.description"
                        type="text"
                        placeholder="Describe la evaluación o indicador..."
                        class="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <!-- TAB 4: STUDENTS -->
              <div v-show="activeTab === 'students'" class="space-y-4">
                <div class="relative">
                  <span class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <ui-icon name="search" size="xs" />
                  </span>
                  <input
                    v-model="studentSearchInModal"
                    type="text"
                    placeholder="Filtrar estudiantes por nombre o cédula..."
                    class="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div class="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden max-h-72 overflow-y-auto">
                  <table class="w-full text-left text-xs">
                    <thead class="bg-slate-50 dark:bg-slate-800 text-slate-500 font-bold text-[10px] uppercase border-b border-slate-200 dark:border-slate-700 sticky top-0">
                      <tr>
                        <th class="p-3">Estudiante</th>
                        <th class="p-3">Identificación</th>
                        <th class="p-3 text-right">Grado</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                      <tr v-for="std in filteredStudentsForModal" :key="std.id">
                        <td class="p-3 font-medium text-slate-800 dark:text-slate-200">
                          {{ std.first_name ? `${std.first_name} ${std.last_name}` : std.name }}
                        </td>
                        <td class="p-3 font-mono text-slate-500">{{ std.id_document || std.student_id || '-' }}</td>
                        <td class="p-3 text-right text-slate-600 dark:text-slate-300">{{ std.grade || form.grade }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <!-- Modal Footer -->
            <div class="flex-shrink-0 px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <button
                  v-if="isEditing && currentPlan"
                  type="button"
                  @click="openPdfModal(currentPlan)"
                  class="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ui-icon name="print" size="xs" />
                  <span>Imprimir PDF</span>
                </button>
              </div>
              <div class="flex items-center gap-2.5">
                <button
                  type="button"
                  @click="closeModal"
                  class="px-4 py-2 text-xs sm:text-sm font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  data-testid="planning-submit-btn"
                  type="submit"
                  :disabled="saving"
                  class="inline-flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-semibold bg-brand-primary hover:bg-brand-primary/90 text-white rounded-xl disabled:opacity-50 cursor-pointer"
                >
                  <ui-icon name="check" size="sm" />
                  <span>{{ saving ? 'Guardando...' : (isEditing ? 'Actualizar Planificación' : 'Guardar Planificación') }}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- PRINTABLE PDF MODAL -->
    <Teleport to="body">
      <div
        v-if="isPdfModalOpen"
        class="fixed inset-0 z-[120] flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto"
        @click.self="isPdfModalOpen = false"
      >
        <div class="bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[94vh] flex flex-col overflow-hidden">
          <div class="p-4 bg-slate-100 border-b border-slate-200 flex items-center justify-between print:hidden">
            <div class="flex items-center gap-2">
              <ui-icon name="fileText" size="md" class="text-slate-600" />
              <span class="font-bold text-sm text-slate-800">Vista Previa de Planificación Curricular</span>
            </div>
            <div class="flex items-center gap-2">
              <button
                @click="triggerPrint"
                type="button"
                class="px-4 py-2 bg-brand-primary hover:bg-brand-primary/90 text-white font-semibold text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ui-icon name="print" size="xs" />
                <span>Imprimir / PDF</span>
              </button>
              <button
                @click="isPdfModalOpen = false"
                type="button"
                class="px-3 py-2 text-slate-600 hover:bg-slate-200 font-semibold text-xs rounded-xl inline-flex items-center gap-1 cursor-pointer"
              >
                <ui-icon name="close" size="xs" />
                <span>Cerrar</span>
              </button>
            </div>
          </div>

          <div class="flex-1 overflow-y-auto p-6 sm:p-10 print:p-0 bg-white" id="printable-planning-sheet">
            <div class="flex items-center justify-between border-b-2 border-slate-900 pb-4 mb-6">
              <div class="flex items-center gap-4">
                <img src="/logocolegio.png" alt="U.E Santa Luisa" class="w-16 h-16 object-contain" />
                <div>
                  <h4 class="text-[10px] uppercase font-bold tracking-widest text-slate-600">República Bolivariana de Venezuela</h4>
                  <h4 class="text-[10px] uppercase font-bold tracking-widest text-slate-600">Ministerio del Poder Popular para la Educación</h4>
                  <h2 class="text-base sm:text-lg font-black tracking-tight text-slate-900 font-display">UNIDAD EDUCATIVA COLEGIO SANTA LUISA</h2>
                  <p class="text-[10px] font-semibold text-slate-500 uppercase">Caracas • Distrito Capital • Código DEA: S3423D0104</p>
                </div>
              </div>
              <div class="text-right">
                <span class="px-3 py-1 bg-slate-100 rounded-lg text-xs font-bold font-mono border border-slate-300">
                  {{ selectedPlanForPdf?.academic_year || '2025-2026' }}
                </span>
                <p class="text-[10px] font-bold uppercase text-slate-500 mt-1">{{ selectedPlanForPdf?.period }}</p>
              </div>
            </div>

            <div class="text-center my-4">
              <h1 class="text-lg font-black uppercase tracking-wider text-slate-900 underline decoration-2 underline-offset-4">
                PLANIFICACIÓN ACADÉMICA Y CURRICULAR
              </h1>
            </div>

            <div class="border border-slate-400 rounded-lg overflow-hidden text-xs mb-6">
              <div class="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y divide-slate-300 bg-slate-50">
                <div class="p-2.5">
                  <span class="text-[10px] font-bold text-slate-500 uppercase block">Docente Titular:</span>
                  <span class="font-bold text-slate-900">{{ selectedPlanForPdf?.teacher_name || getTeacherName(selectedPlanForPdf?.teacher_id) }}</span>
                </div>
                <div class="p-2.5">
                  <span class="text-[10px] font-bold text-slate-500 uppercase block">Asignatura:</span>
                  <span class="font-bold text-slate-900">{{ selectedPlanForPdf?.subject_name || getSubjectName(selectedPlanForPdf?.subject_id) }}</span>
                </div>
                <div class="p-2.5">
                  <span class="text-[10px] font-bold text-slate-500 uppercase block">Grado / Nivel:</span>
                  <span class="font-bold text-slate-900">{{ selectedPlanForPdf?.grade }} {{ selectedPlanForPdf?.section ? `(Secc. ${selectedPlanForPdf?.section})` : '' }}</span>
                </div>
                <div class="p-2.5">
                  <span class="text-[10px] font-bold text-slate-500 uppercase block">Escala MPPE:</span>
                  <span class="font-bold text-slate-900">{{ isQualitativeGrade(selectedPlanForPdf?.grade) ? 'Cualitativa (C/P/I)' : 'Cuantitativa (1–20)' }}</span>
                </div>
              </div>
              <div class="p-3 border-t border-slate-300 bg-white">
                <p class="text-[10px] font-bold uppercase text-slate-500">Tema Indispensable:</p>
                <p class="font-bold text-slate-900 uppercase text-xs">{{ selectedPlanForPdf?.indispensable_theme }}</p>
              </div>
              <div v-if="selectedPlanForPdf?.project_theme" class="p-3 border-t border-slate-300 bg-slate-50/50">
                <p class="text-[10px] font-bold uppercase text-slate-500">Proyecto Pedagógico:</p>
                <p class="font-bold text-slate-900 uppercase text-xs">{{ selectedPlanForPdf?.project_theme }}</p>
              </div>
            </div>

            <div class="mb-6">
              <h3 class="text-xs font-black uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">Cronograma Semanal</h3>
              <table class="w-full text-left text-[11px] border border-slate-400">
                <thead class="bg-slate-100 font-bold uppercase text-[10px] border-b border-slate-400">
                  <tr>
                    <th class="p-2 border-r border-slate-400 w-16 text-center">Sem.</th>
                    <th class="p-2 border-r border-slate-400 w-28">Fechas</th>
                    <th class="p-2 border-r border-slate-400">Tema Generador</th>
                    <th class="p-2 border-r border-slate-400">Contenidos</th>
                    <th class="p-2 w-32">Actividad</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-300">
                  <tr v-for="(w, i) in getArray(selectedPlanForPdf?.weekly_planning)" :key="i">
                    <td class="p-2 border-r border-slate-300 font-bold text-center">Sem. {{ w.week || i + 1 }}</td>
                    <td class="p-2 border-r border-slate-300 font-mono text-[10px]">{{ w.dates || '-' }}</td>
                    <td class="p-2 border-r border-slate-300">{{ w.generator_theme }}</td>
                    <td class="p-2 border-r border-slate-300">{{ w.content }}</td>
                    <td class="p-2">{{ w.evaluative_activity || '-' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="mb-8">
              <h3 class="text-xs font-black uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
                {{ isQualitativeGrade(selectedPlanForPdf?.grade) ? 'Indicadores Cualitativos (C / P / I)' : 'Plan de Evaluación Acumulado (100%)' }}
              </h3>
              <table class="w-full text-left text-[11px] border border-slate-400">
                <thead class="bg-slate-100 font-bold uppercase text-[10px] border-b border-slate-400">
                  <tr>
                    <th class="p-2 border-r border-slate-400 w-14 text-center">N°</th>
                    <th class="p-2 border-r border-slate-400 w-28">Fecha</th>
                    <th class="p-2 border-r border-slate-400">Descripción / Estrategia</th>
                    <th v-if="!isQualitativeGrade(selectedPlanForPdf?.grade)" class="p-2 border-r border-slate-400 w-20 text-center">Puntos</th>
                    <th class="p-2 w-24 text-right">{{ isQualitativeGrade(selectedPlanForPdf?.grade) ? 'Escala' : 'Peso (%)' }}</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-300">
                  <tr v-for="(ev, i) in getArray(selectedPlanForPdf?.evaluation_plan)" :key="i">
                    <td class="p-2 border-r border-slate-300 font-bold text-center">#{{ i + 1 }}</td>
                    <td class="p-2 border-r border-slate-300 font-mono text-[10px]">{{ ev.date || '-' }}</td>
                    <td class="p-2 border-r border-slate-300">{{ ev.description || ev.evaluation }}</td>
                    <td v-if="!isQualitativeGrade(selectedPlanForPdf?.grade)" class="p-2 border-r border-slate-300 text-center font-bold">{{ ev.points || '-' }}</td>
                    <td class="p-2 text-right font-bold">{{ isQualitativeGrade(selectedPlanForPdf?.grade) ? 'C / P / I' : `${ev.weight || ev.percentage || 0}%` }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="grid grid-cols-3 gap-6 pt-10 text-center text-xs">
              <div class="border-t border-slate-400 pt-2">
                <p class="font-bold text-slate-900">{{ selectedPlanForPdf?.teacher_name || getTeacherName(selectedPlanForPdf?.teacher_id) }}</p>
                <p class="text-[10px] text-slate-500 uppercase">Docente Titular</p>
              </div>
              <div class="border-t border-slate-400 pt-2">
                <p class="font-bold text-slate-900">Coordinación Pedagógica</p>
                <p class="text-[10px] text-slate-500 uppercase">Control y Evaluación</p>
              </div>
              <div class="border-t border-slate-400 pt-2">
                <p class="font-bold text-slate-900">Dirección General</p>
                <p class="text-[10px] text-slate-500 uppercase">Sello y Firma del Plantel</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- DELETE CONFIRMATION MODAL -->
    <Teleport to="body">
      <div
        v-if="isDeleteModalOpen"
        class="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs print:hidden"
        @click.self="isDeleteModalOpen = false"
      >
        <div data-testid="planning-delete-modal" class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 text-center">
          <div class="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center mx-auto mb-4">
            <ui-icon name="alert" size="lg" />
          </div>
          <h3 class="text-base font-bold font-display text-slate-900 dark:text-white">¿Eliminar Planificación?</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Se eliminará la planificación <strong class="text-slate-900 dark:text-white">{{ planToDelete?.indispensable_theme }}</strong> ({{ planToDelete?.grade }} - {{ planToDelete?.period }}).
          </p>
          <div class="flex items-center justify-center gap-2.5 mt-6">
            <button @click="isDeleteModalOpen = false" type="button" class="px-4 py-2 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl cursor-pointer">
              Cancelar
            </button>
            <button data-testid="confirm-delete-planning-btn" @click="confirmDeletePlan" type="button" class="px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-xl cursor-pointer">
              Confirmar Eliminación
            </button>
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
import { useToast } from '~/composables/useToast'

const api = useApi()
const authStore = useAuthStore()
const toast = useToast()

const currentRole = computed(() => authStore.userRole || authStore.user?.role || 'admin')
const isTeacher = computed(() => currentRole.value === 'teacher')

const plannings = ref([])
const classSubjectsList = ref([])
const teachersList = ref([])
const subjectsList = ref([])
const studentsList = ref([])

const loading = ref(true)
const saving = ref(false)
const searchQuery = ref('')
const selectedPeriod = ref('')
const selectedStatus = ref('')
const selectedGrade = ref('')
const expandedId = ref(null)

const activeTab = ref('general')
const isModalOpen = ref(false)
const isEditing = ref(false)
const currentId = ref(null)
const currentPlan = ref(null)
const selectedClassSubjectId = ref('')

const isDeleteModalOpen = ref(false)
const planToDelete = ref(null)
const isPdfModalOpen = ref(false)
const selectedPlanForPdf = ref(null)
const studentSearchInModal = ref('')

const gradesList = [
  'Educación Inicial',
  '1er Grado',
  '2do Grado',
  '3er Grado',
  '4to Grado',
  '5to Grado',
  '6to Grado',
  '1er Año',
  '2do Año',
  '3er Año',
  '4to Año',
  '5to Año'
]

const isQualitativeGrade = (gradeStr) => {
  const g = String(gradeStr || '').toLowerCase()
  return g.includes('grado') || g.includes('primaria') || g.includes('inicial') || g.includes('preescolar')
}

const form = ref({
  teacher_id: null,
  subject_id: null,
  academic_year: '2025-2026',
  period: '1er lapso',
  grade: '1er Año',
  section: 'U',
  group_schedule: '',
  indispensable_theme: '',
  project_theme: '',
  general_objectives: [''],
  weekly_planning: [],
  evaluation_plan: [],
  status: 'borrador'
})

const formErrors = ref({})
const formIsQualitative = computed(() => isQualitativeGrade(form.value.grade))

const totalEvaluationWeight = computed(() => {
  if (!Array.isArray(form.value.evaluation_plan)) return 0
  return form.value.evaluation_plan.reduce((sum, item) => sum + (Number(item.weight) || Number(item.percentage) || 0), 0)
})

const getPlanWeight = (plan) => {
  const arr = getArray(plan.evaluation_plan)
  return arr.reduce((sum, item) => sum + (Number(item.weight) || Number(item.percentage) || 0), 0)
}

const filteredStudentsForModal = computed(() => {
  const q = studentSearchInModal.value.toLowerCase().trim()
  return studentsList.value.filter(s => {
    const full = `${s.first_name || ''} ${s.last_name || ''} ${s.name || ''}`.toLowerCase()
    const doc = (s.id_document || s.student_id || '').toLowerCase()
    return !q || full.includes(q) || doc.includes(q)
  })
})

const onSelectClassSubject = () => {
  const cs = classSubjectsList.value.find(c => String(c.id) === String(selectedClassSubjectId.value))
  if (!cs) return
  form.value.subject_id = cs.subject_id
  if (cs.teacher_id) form.value.teacher_id = cs.teacher_id
  if (cs.grade_name) form.value.grade = cs.grade_name
  if (cs.section) form.value.section = cs.section
}

const validateForm = () => {
  const errors = {}
  if (!form.value.academic_year?.trim()) errors.academic_year = 'El año escolar es obligatorio'
  if (!form.value.grade?.trim()) errors.grade = 'El grado es obligatorio'
  if (!form.value.indispensable_theme?.trim()) errors.indispensable_theme = 'El tema indispensable es obligatorio'
  formErrors.value = errors
  return Object.keys(errors).length === 0
}

const addObjective = () => form.value.general_objectives.push('')
const removeObjective = (idx) => form.value.general_objectives.splice(idx, 1)

const addWeek = () => {
  form.value.weekly_planning.push({
    week: form.value.weekly_planning.length + 1,
    dates: '',
    generator_theme: '',
    theoretical_referent: '',
    content: '',
    evaluative_activity: '',
    evaluation_instrument: '',
    delivery_date: ''
  })
}
const removeWeek = (idx) => form.value.weekly_planning.splice(idx, 1)

const addEvaluation = () => {
  const nextNum = form.value.evaluation_plan.length + 1
  form.value.evaluation_plan.push({
    evaluation: formIsQualitative.value ? `Indicador ${nextNum}` : `Evaluación ${nextNum}`,
    date: '',
    weight: formIsQualitative.value ? 0 : 25,
    points: formIsQualitative.value ? 0 : 5,
    description: ''
  })
}
const removeEvaluation = (idx) => form.value.evaluation_plan.splice(idx, 1)

const getSubjectName = (subjectId) => {
  const sub = subjectsList.value.find(s => String(s.id) === String(subjectId))
  return sub ? sub.name : 'Asignatura'
}

const getTeacherName = (teacherId) => {
  if (isTeacher.value && authStore.user) {
    return `${authStore.user.first_name || ''} ${authStore.user.last_name || ''}`.trim() || authStore.user.email
  }
  const tch = teachersList.value.find(t => String(t.id) === String(teacherId))
  if (!tch) return 'Docente Titular'
  return tch.first_name ? `${tch.first_name} ${tch.last_name}` : tch.name
}

const fetchAuxiliaryData = async () => {
  try {
    const requests = [
      api.get('class-subjects').catch(() => ({ data: [] })),
      api.get('subjects').catch(() => ({ data: [] })),
      api.get('students').catch(() => ({ data: [] }))
    ]
    if (!isTeacher.value) {
      requests.push(api.get('teachers').catch(() => ({ data: [] })))
    }
    const results = await Promise.all(requests)
    classSubjectsList.value = results[0]?.data || results[0] || []
    subjectsList.value = results[1]?.data || results[1] || []
    studentsList.value = results[2]?.data || results[2] || []
    if (!isTeacher.value && results[3]) {
      teachersList.value = results[3]?.data || results[3] || []
    }
  } catch (err) {
    console.error('Error fetching auxiliary data:', err)
  }
}

const fetchPlannings = async () => {
  loading.value = true
  try {
    const res = await api.get('academic-plannings')
    plannings.value = res?.data || res || []
  } catch (err) {
    console.warn('Error fetching plannings:', err)
    plannings.value = []
  } finally {
    loading.value = false
  }
}

const stats = computed(() => ({
  total: plannings.value.length,
  aprobadas: plannings.value.filter(p => p.status === 'aprobada').length,
  finalizadas: plannings.value.filter(p => p.status === 'finalizada').length,
  borrador: plannings.value.filter(p => p.status === 'borrador').length
}))

const filteredPlannings = computed(() => {
  return plannings.value.filter(p => {
    const term = searchQuery.value.toLowerCase().trim()
    const subjName = (p.subject_name || getSubjectName(p.subject_id)).toLowerCase()
    const tchName = (p.teacher_name || getTeacherName(p.teacher_id)).toLowerCase()
    const matchesSearch = !term ||
      (p.indispensable_theme?.toLowerCase().includes(term) ||
        p.project_theme?.toLowerCase().includes(term) ||
        p.grade?.toLowerCase().includes(term) ||
        subjName.includes(term) ||
        tchName.includes(term))
    const matchesPeriod = !selectedPeriod.value || p.period === selectedPeriod.value
    const matchesStatus = !selectedStatus.value || p.status === selectedStatus.value
    const matchesGrade = !selectedGrade.value || p.grade === selectedGrade.value
    return matchesSearch && matchesPeriod && matchesStatus && matchesGrade
  })
})

const getArray = (val) => {
  if (!val) return []
  if (Array.isArray(val)) return val
  try { return JSON.parse(val) } catch { return [] }
}

const toggleDetails = (id) => {
  expandedId.value = expandedId.value === id ? null : id
}

const getStatusBadgeClass = (status) => {
  switch (status) {
    case 'aprobada': return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
    case 'finalizada': return 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20'
    case 'borrador': return 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20'
    default: return 'bg-slate-100 text-slate-600 border-slate-200'
  }
}

const openModal = () => {
  isEditing.value = false
  currentId.value = null
  currentPlan.value = null
  activeTab.value = 'general'
  formErrors.value = {}
  const defaultCs = classSubjectsList.value[0]
  selectedClassSubjectId.value = defaultCs ? defaultCs.id : ''
  form.value = {
    teacher_id: defaultCs?.teacher_id || teachersList.value[0]?.id || 1,
    subject_id: defaultCs?.subject_id || subjectsList.value[0]?.id || 1,
    academic_year: '2025-2026',
    period: '1er lapso',
    grade: defaultCs?.grade_name || '1er Año',
    section: defaultCs?.section || 'U',
    group_schedule: '',
    indispensable_theme: '',
    project_theme: '',
    general_objectives: [''],
    weekly_planning: [{ week: 1, dates: '', generator_theme: '', theoretical_referent: '', content: '', evaluative_activity: '', evaluation_instrument: '', delivery_date: '' }],
    evaluation_plan: [{ evaluation: 'Evaluación 1', date: '', weight: defaultCs?.grading_mode === 'qualitative' ? 0 : 25, points: defaultCs?.grading_mode === 'qualitative' ? 0 : 5, description: '' }],
    status: 'borrador'
  }
  isModalOpen.value = true
}

const editPlan = (plan) => {
  isEditing.value = true
  currentId.value = plan.id
  currentPlan.value = plan
  activeTab.value = 'general'
  formErrors.value = {}
  selectedClassSubjectId.value = ''
  form.value = {
    ...plan,
    general_objectives: getArray(plan.general_objectives).length > 0 ? getArray(plan.general_objectives) : [''],
    weekly_planning: getArray(plan.weekly_planning),
    evaluation_plan: getArray(plan.evaluation_plan)
  }
  isModalOpen.value = true
}

const closeModal = () => {
  isModalOpen.value = false
  formErrors.value = {}
}

const savePlan = async () => {
  if (!validateForm()) {
    activeTab.value = 'general'
    toast.warning('Completa los campos obligatorios (*) en General.')
    return
  }
  saving.value = true
  try {
    const payload = {
      teacher_id: Number(form.value.teacher_id) || undefined,
      subject_id: Number(form.value.subject_id) || 1,
      academic_year: form.value.academic_year || '2025-2026',
      period: form.value.period || '1er lapso',
      grade: form.value.grade || '1er Año',
      section: form.value.section || 'U',
      group_schedule: form.value.group_schedule || '',
      indispensable_theme: form.value.indispensable_theme || '',
      project_theme: form.value.project_theme || '',
      weekly_planning: JSON.stringify(form.value.weekly_planning || []),
      general_objectives: JSON.stringify(form.value.general_objectives?.filter(Boolean) || []),
      evaluation_plan: JSON.stringify(form.value.evaluation_plan || []),
      status: form.value.status || 'borrador'
    }
    if (isEditing.value) {
      await api.patch(`academic-plannings/${currentId.value}`, payload)
      await fetchPlannings()
      toast.success('Planificación actualizada.')
    } else {
      await api.post('academic-plannings', payload)
      await fetchPlannings()
      toast.success('Planificación registrada.')
    }
    isModalOpen.value = false
  } catch (err) {
    toast.error(err?.data?.message || err?.message || 'Error al guardar la planificación.')
  } finally {
    saving.value = false
  }
}

const openDeleteModal = (plan) => {
  planToDelete.value = plan
  isDeleteModalOpen.value = true
}

const confirmDeletePlan = async () => {
  if (!planToDelete.value) return
  try {
    await api.remove(`academic-plannings/${planToDelete.value.id}`)
    plannings.value = plannings.value.filter(p => p.id !== planToDelete.value.id)
    toast.warning('Planificación eliminada.')
    isDeleteModalOpen.value = false
    planToDelete.value = null
  } catch (err) {
    toast.error('Error al eliminar la planificación.')
  }
}

const openPdfModal = (plan) => {
  selectedPlanForPdf.value = plan
  isPdfModalOpen.value = true
}

const triggerPrint = () => window.print()

onMounted(async () => {
  await fetchAuxiliaryData()
  await fetchPlannings()
})
</script>

<style>
@media print {
  body * { visibility: hidden; }
  #printable-planning-sheet, #printable-planning-sheet * { visibility: visible; }
  #printable-planning-sheet {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    margin: 0;
    padding: 20px;
    background: white !important;
    color: black !important;
  }
}
</style>
