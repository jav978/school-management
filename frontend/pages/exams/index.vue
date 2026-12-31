<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div class="flex items-center gap-2.5">
        <div class="w-10 h-10 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300">
          <ui-icon name="exams" size="lg" />
        </div>
        <div>
          <h1 class="text-2xl font-bold font-display text-slate-900 dark:text-white tracking-tight">
            {{ t('examsTitle') }}
          </h1>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {{ t('examsSubtitle') }}
          </p>
        </div>
      </div>

      <div class="flex items-center gap-2.5 w-full sm:w-auto">
        <NuxtLink
          v-if="!canEditExams"
          to="/exams/join"
          class="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-700 text-white font-semibold py-2.5 px-4 rounded-xl text-xs sm:text-sm transition-colors"
        >
          <ui-icon name="play" size="sm" />
          <span>{{ t('joinWithCode') }}</span>
        </NuxtLink>
        <button
          v-if="canEditExams"
          data-testid="create-exam-btn"
          @click="openExamModal()"
          type="button"
          class="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 bg-brand-primary hover:bg-brand-primary/90 text-white font-semibold py-2.5 px-4 rounded-xl text-xs sm:text-sm transition-colors cursor-pointer"
        >
          <ui-icon name="plus" size="sm" />
          <span>{{ t('newExam') }}</span>
        </button>
      </div>
    </div>

    <!-- KPI Cards -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
        <div>
          <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{{ t('totalExams') }}</p>
          <p class="text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">{{ exams.length }}</p>
        </div>
        <div class="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400">
          <ui-icon name="fileText" size="md" />
        </div>
      </div>

      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
        <div>
          <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{{ t('scheduledExams') }}</p>
          <p class="text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">{{ stats.programados }}</p>
        </div>
        <div class="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400">
          <ui-icon name="calendar" size="md" />
        </div>
      </div>

      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
        <div>
          <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{{ t('questionsInBank') }}</p>
          <p class="text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">{{ questions.length }}</p>
        </div>
        <div class="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400">
          <ui-icon name="listChecks" size="md" />
        </div>
      </div>

      <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between">
        <div>
          <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Escalas MPPE</p>
          <p class="text-lg font-bold font-display text-slate-900 dark:text-white mt-1">1–20 · C/P/I</p>
        </div>
        <div class="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400">
          <ui-icon name="grades" size="md" />
        </div>
      </div>
    </div>

    <!-- Main 2-Column Layout -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <!-- Left: Exams List -->
      <div class="lg:col-span-5">
        <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4">
          <div class="flex items-center justify-between mb-3">
            <h2 class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Evaluaciones Disponibles
            </h2>
            <span class="text-xs text-slate-400">{{ exams.length }} exámenes</span>
          </div>

          <div v-if="loadingExams" class="py-10 text-center">
            <ui-icon name="loader" size="md" class="animate-spin text-slate-400 mx-auto" />
          </div>

          <div v-else-if="exams.length === 0" class="py-10 text-center text-xs text-slate-500">
            No hay exámenes programados todavía.
          </div>

          <div v-else class="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
            <div
              v-for="exam in exams"
              :key="exam.id"
              @click="selectExam(exam)"
              :class="[
                selectedExam?.id === exam.id
                  ? 'border-brand-primary bg-slate-50 dark:bg-slate-800/70'
                  : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
              ]"
              class="p-4 rounded-xl border transition-colors cursor-pointer text-left"
            >
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {{ exam.subject_name || 'Materia' }}
                    </span>
                    <span class="px-2 py-0.5 rounded text-[10px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                      {{ exam.grading_mode === 'qualitative' ? 'C / P / I' : `${exam.total_marks || 20} pts` }}
                    </span>
                  </div>
                  <h3 class="text-sm font-bold text-slate-900 dark:text-white mt-1.5 leading-snug">
                    {{ exam.title }}
                  </h3>
                  <p v-if="exam.class_name" class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{{ exam.class_name }}</p>
                </div>

                <div v-if="canEditExams" class="flex items-center gap-1 flex-shrink-0">
                  <button
                    data-testid="edit-exam-btn"
                    @click.stop="openEditExamModal(exam)"
                    type="button"
                    class="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title="Editar examen"
                  >
                    <ui-icon name="edit" size="xs" />
                  </button>
                  <button
                    data-testid="delete-exam-btn"
                    @click.stop="promptDeleteExam(exam)"
                    type="button"
                    class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title="Eliminar examen"
                  >
                    <ui-icon name="trash" size="xs" />
                  </button>
                </div>
              </div>

              <div class="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <span class="inline-flex items-center gap-1">
                  <ui-icon name="calendar" size="xs" />
                  <span>{{ formatDate(exam.exam_date) }}</span>
                </span>
                <span class="inline-flex items-center gap-1">
                  <ui-icon name="clock" size="xs" />
                  <span>{{ exam.duration_minutes || 90 }} min</span>
                </span>
                <span v-if="exam.grading_mode !== 'qualitative' && exam.weight_percent" class="font-semibold text-slate-700 dark:text-slate-300">
                  Peso: {{ exam.weight_percent }}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Right: Question Builder -->
      <div class="lg:col-span-7 space-y-4">
        <div v-if="!selectedExam" class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-12 text-center">
          <div class="w-12 h-12 rounded-xl flex items-center justify-center mx-auto text-slate-500 dark:text-slate-400 mb-3">
            <ui-icon name="exams" size="lg" />
          </div>
          <h3 class="text-sm font-bold text-slate-900 dark:text-white">Selecciona un examen</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Elige una evaluación de la lista izquierda para gestionar sus preguntas o imprimirla.
          </p>
        </div>

        <div v-else class="space-y-4">
          <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row justify-between sm:items-center gap-4">
            <div>
              <div class="flex items-center gap-2 flex-wrap mb-1">
                <span class="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  {{ selectedExam.subject_name || 'Asignatura' }}
                </span>
                <span class="text-slate-300">•</span>
                <span class="text-xs text-slate-500 dark:text-slate-400">{{ selectedExam.class_name || selectedExam.grade_level || 'Sección' }}</span>
                <span class="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {{ selectedExam.grading_mode === 'qualitative' ? 'Cualitativa · C/P/I' : `Cuantitativa · ${selectedExam.total_marks || 20} pts` }}
                </span>
              </div>
              <h2 class="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                {{ selectedExam.title }}
              </h2>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <button
                v-if="canEditExams"
                @click="isRouletteOpen = true"
                type="button"
                class="px-3 py-2 bg-gradient-to-r from-indigo-600/90 to-violet-600/90 hover:from-indigo-600 hover:to-violet-600 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                title="Abrir Ruleta de Clase"
              >
                <span>🎯 Ruleta</span>
              </button>
              <button
                v-if="canEditExams && examQuestions.length > 0"
                @click="isLiveRoomOpen = true"
                type="button"
                class="px-3 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ui-icon name="users" size="xs" />
                <span>Sala en Vivo</span>
              </button>
              <button
                v-if="canEditExams"
                @click="duplicateSelectedExam"
                type="button"
                class="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                title="Duplicar evaluación"
              >
                <ui-icon name="copy" size="xs" />
                <span>Duplicar</span>
              </button>
              <button
                v-if="examQuestions.length > 0"
                data-testid="launch-interactive-exam-btn"
                @click="isPlayerOpen = true"
                type="button"
                class="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ui-icon name="play" size="xs" />
                <span>{{ canEditExams ? 'Probar Interactivo' : 'Iniciar Examen' }}</span>
              </button>
              <button
                v-if="canEditExams"
                @click="openQuestionModal()"
                type="button"
                class="px-3 py-2 bg-brand-primary hover:bg-brand-primary/90 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ui-icon name="plus" size="xs" />
                <span>Pregunta</span>
              </button>
              <button
                v-if="canEditExams && examQuestions.length > 1 && !reorderMode"
                @click="enterReorderMode"
                type="button"
                class="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ui-icon name="listChecks" size="xs" />
                <span>Reordenar</span>
              </button>
              <button
                v-if="canEditExams"
                @click="openEditExamModal(selectedExam)"
                type="button"
                class="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ui-icon name="edit" size="xs" />
                <span>Editar</span>
              </button>
              <button
                @click="printExamMode = true"
                type="button"
                class="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ui-icon name="print" size="xs" />
                <span>Imprimir</span>
              </button>
            </div>
          </div>

          <!-- Phase 1: 45-min Time Estimator & 80% Completeness Checklist -->
          <div v-if="canEditExams" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 space-y-1.5">
              <div class="flex items-center justify-between text-[11px] font-bold">
                <span class="text-slate-500 uppercase tracking-wider">Tiempo Estimado (Bloque 45 min)</span>
                <span
                  :class="timeBudgetStatus === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : timeBudgetStatus === 'warn' ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'"
                >
                  {{ formattedTotalDuration }} / 30:00
                </span>
              </div>
              <div class="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  :class="timeBudgetStatus === 'ok' ? 'bg-emerald-500' : timeBudgetStatus === 'warn' ? 'bg-amber-500' : 'bg-rose-500'"
                  class="h-full transition-all"
                  :style="{ width: `${Math.min(100, (totalSeconds / 1800) * 100)}%` }"
                />
              </div>
              <p class="text-[10px] text-slate-500 dark:text-slate-400">
                {{ timeBudgetStatus === 'ok' ? 'Ideal: deja margen para ingreso QR y cierre.' : timeBudgetStatus === 'warn' ? 'Al límite: deja solo 5 min para acceso.' : 'Excede los 30 min recomendados por bloque.' }}
              </p>
            </div>

            <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 space-y-1.5">
              <div class="flex items-center justify-between text-[11px] font-bold">
                <span class="text-slate-500 uppercase tracking-wider">Completitud (Meta 80%)</span>
                <span :class="completenessPercent >= 80 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'">
                  {{ completenessPercent }}%
                </span>
              </div>
              <div class="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  :class="completenessPercent >= 80 ? 'bg-emerald-500' : 'bg-amber-500'"
                  class="h-full transition-all"
                  :style="{ width: `${completenessPercent}%` }"
                />
              </div>
              <div class="flex flex-wrap gap-1.5 text-[10px]">
                <span v-for="item in completenessChecklist" :key="item.label" :class="item.done ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'">
                  {{ item.done ? '✓' : '○' }} {{ item.label }}
                </span>
              </div>
            </div>
          </div>

          <!-- Questions List -->
          <div class="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-4 border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 class="text-sm font-bold text-slate-800 dark:text-slate-200">
                {{ reorderMode ? 'Arrastre para reordenar los recursos' : `Preguntas Configuradas (${examQuestions.length})` }}
              </h3>
              <div v-if="reorderMode" class="flex items-center gap-2">
                <button @click="cancelReorder" type="button" class="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
                  Deshacer
                </button>
                <button @click="saveReorder" type="button" class="px-3 py-1.5 rounded-lg bg-brand-primary text-white text-xs font-semibold cursor-pointer">
                  Aceptar
                </button>
              </div>
              <span v-else-if="selectedExam.grading_mode !== 'qualitative'" class="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Puntaje Acumulado: <strong class="text-slate-900 dark:text-white">{{ totalPoints }} / {{ selectedExam.total_marks || 20 }} pts</strong>
              </span>
              <span v-else class="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Valoración Cualitativa: C / P / I
              </span>
            </div>

            <div v-if="examQuestions.length === 0" class="text-center py-8">
              <p class="text-slate-500 text-xs">Este examen aún no tiene preguntas configuradas.</p>
              <button v-if="canEditExams" @click="openQuestionModal()" type="button" class="mt-2 text-xs font-semibold text-brand-primary dark:text-slate-200 hover:underline cursor-pointer">
                + Agregar la primera pregunta
              </button>
            </div>

            <!-- Drag & Drop Reorder Mode -->
            <div v-else-if="reorderMode" class="space-y-2">
              <div
                v-for="(q, idx) in reorderDraft"
                :key="q.id"
                draggable="true"
                @dragstart="onDragStart(idx)"
                @dragover.prevent
                @drop="onDrop(idx)"
                class="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-dashed border-indigo-400/70 flex items-center gap-3 cursor-move select-none"
              >
                <span class="text-slate-400 font-bold text-sm">⋮⋮</span>
                <span class="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center justify-center flex-shrink-0">
                  {{ idx + 1 }}
                </span>
                <div class="min-w-0 flex-1">
                  <p class="text-xs font-bold text-slate-900 dark:text-white truncate">{{ q.question_text }}</p>
                  <p class="text-[10px] text-slate-500">{{ formatQuestionType(q.question_type) }} · {{ q.time_limit_seconds || 60 }}s</p>
                </div>
                <div class="flex items-center gap-1 flex-shrink-0">
                  <button type="button" :disabled="idx === 0" @click="moveDraftItem(idx, -1)" class="px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs disabled:opacity-30 cursor-pointer">↑</button>
                  <button type="button" :disabled="idx === reorderDraft.length - 1" @click="moveDraftItem(idx, 1)" class="px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs disabled:opacity-30 cursor-pointer">↓</button>
                </div>
              </div>
            </div>

            <div v-else class="space-y-3">
              <div
                v-for="(q, idx) in examQuestions"
                :key="q.id"
                class="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/70 dark:border-slate-800 space-y-2"
              >
                <div class="flex items-start justify-between gap-2">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center justify-center">
                      {{ idx + 1 }}
                    </span>
                    <span class="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                      {{ formatQuestionType(q.question_type) }}
                    </span>
                    <span class="text-[10px] font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                      <ui-icon name="clock" size="xs" /> {{ q.time_limit_seconds || 60 }}s
                    </span>
                  </div>
                  <div class="flex items-center gap-2">
                    <span v-if="selectedExam.grading_mode !== 'qualitative'" class="text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded-md">
                      {{ q.marks || 5 }} pts
                    </span>
                    <button v-if="canEditExams" @click="openEditQuestionModal(q)" type="button" class="p-1 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer" title="Editar">
                      <ui-icon name="edit" size="xs" />
                    </button>
                    <button v-if="canEditExams" @click="promptDeleteQuestion(q)" type="button" class="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer" title="Eliminar">
                      <ui-icon name="trash" size="xs" />
                    </button>
                  </div>
                </div>

                <p class="text-sm font-semibold text-slate-900 dark:text-white pt-1">{{ q.question_text }}</p>

                <div v-if="getOptions(q.options).length > 0" class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div
                    v-for="(opt, oIdx) in getOptions(q.options)"
                    :key="oIdx"
                    :class="[
                      isCorrectOption(opt, q.correct_answer)
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    ]"
                    class="p-2 rounded-lg border text-xs flex items-center gap-2"
                  >
                    <span class="font-bold text-[10px] w-4 text-center">{{ String.fromCharCode(65 + oIdx) }})</span>
                    <span class="flex-1">{{ opt }}</span>
                    <ui-icon v-if="isCorrectOption(opt, q.correct_answer)" name="check" size="xs" />
                  </div>
                </div>

                <div v-else-if="q.correct_answer" class="text-xs text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2 rounded-lg">
                  <strong>Respuesta Clave:</strong> {{ q.correct_answer }}
                </div>

                <div v-if="q.explanation" class="text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-1.5 pt-1">
                  <ui-icon name="info" size="xs" class="mt-0.5 flex-shrink-0" />
                  <span>{{ q.explanation }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- PRINTABLE EXAM OVERLAY -->
    <Teleport to="body">
      <div v-if="printExamMode" class="fixed inset-0 z-[100] bg-white dark:bg-slate-950 overflow-y-auto p-6 sm:p-12 print:p-0">
        <div class="max-w-4xl mx-auto space-y-6">
          <div class="flex justify-between items-center print:hidden border-b border-slate-200 dark:border-slate-800 pb-4">
            <h2 class="text-lg font-bold text-slate-900 dark:text-white">Vista Previa de Impresión</h2>
            <div class="flex items-center gap-2.5">
              <button @click="windowPrint()" type="button" class="px-4 py-2 bg-brand-primary text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <ui-icon name="print" size="xs" />
                <span>Imprimir Ahora</span>
              </button>
              <button @click="printExamMode = false" type="button" class="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold cursor-pointer">
                Cerrar
              </button>
            </div>
          </div>

          <div class="bg-white text-slate-900 p-8 rounded-2xl border border-slate-200 print:border-none print:p-0">
            <div class="flex items-center justify-between border-b-2 border-slate-800 pb-4 mb-6">
              <div class="flex items-center gap-3">
                <img src="/logocolegio.png" alt="U.E. Colegio Santa Luisa" class="w-12 h-12 object-contain" />
                <div>
                  <h1 class="text-base font-black tracking-tight uppercase">U.E. Colegio "Santa Luisa"</h1>
                  <p class="text-[10px] text-slate-500 font-medium">DEA: S0098D0101 / RIF: J-31562801-5</p>
                  <p class="text-[10px] text-slate-500 font-medium">Calle Real del Prado de María, Caracas</p>
                </div>
              </div>
              <div class="text-right">
                <span class="text-xs font-mono font-bold bg-slate-100 px-3 py-1 rounded-md border text-slate-700">
                  {{ selectedExam?.grading_mode === 'qualitative' ? 'LOGRO: [ C ]  [ P ]  [ I ]' : `CALIF: _____ / ${selectedExam?.total_marks || 20}` }}
                </span>
                <p class="text-[10px] text-slate-400 mt-1">Evaluación Institucional</p>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-y-2 gap-x-6 text-xs mb-6 pb-4 border-b border-slate-200">
              <div><span class="font-bold">Estudiante:</span> ____________________________________</div>
              <div><span class="font-bold">Cédula:</span> __________________</div>
              <div><span class="font-bold">Asignatura:</span> {{ selectedExam?.subject_name || 'Sin Asignatura' }}</div>
              <div><span class="font-bold">Año / Sección:</span> {{ selectedExam?.class_name || selectedExam?.grade_level || 'General' }}</div>
              <div><span class="font-bold">Docente:</span> {{ selectedExam?.teacher_name || 'Docente Titular' }}</div>
              <div><span class="font-bold">Fecha:</span> {{ formatDate(selectedExam?.exam_date) }}</div>
            </div>

            <div v-if="selectedExam?.instructions" class="mb-6 p-3 bg-slate-50 rounded-lg text-xs italic border border-slate-200">
              <span class="font-bold not-italic">Instrucciones:</span> {{ selectedExam?.instructions }}
            </div>

            <div class="space-y-6">
              <div v-for="(q, idx) in examQuestions" :key="q.id" class="text-xs space-y-2 break-inside-avoid">
                <div class="flex items-start justify-between">
                  <p class="font-bold text-slate-900 leading-relaxed">{{ idx + 1 }}. {{ q.question_text }}</p>
                  <span v-if="selectedExam?.grading_mode !== 'qualitative'" class="font-mono text-[11px] font-bold text-slate-500 ml-2 whitespace-nowrap">
                    ({{ q.marks }} {{ q.marks === 1 ? 'pt' : 'pts' }})
                  </span>
                </div>

                <div v-if="getOptions(q.options).length" class="grid grid-cols-2 gap-2 pl-4 pt-1">
                  <div v-for="(opt, oIdx) in getOptions(q.options)" :key="oIdx" class="flex items-center gap-2">
                    <span class="w-4 h-4 rounded-full border border-slate-400 inline-block flex-shrink-0"></span>
                    <span>{{ opt }}</span>
                  </div>
                </div>

                <div v-if="['completacion', 'respuesta_corta'].includes(q.question_type)" class="pt-2 pl-4">
                  <div class="border-b border-dotted border-slate-400 h-6"></div>
                  <div class="border-b border-dotted border-slate-400 h-6 mt-1"></div>
                </div>
              </div>

              <div v-if="examQuestions.length === 0" class="py-8 text-center text-slate-400 text-xs italic">
                No hay preguntas configuradas para imprimir en este examen.
              </div>
            </div>

            <div class="mt-16 pt-8 border-t border-slate-300 grid grid-cols-2 gap-8 text-center text-xs">
              <div>
                <div class="border-b border-slate-400 w-48 mx-auto mb-2"></div>
                <p class="font-bold">Firma del Docente</p>
              </div>
              <div>
                <div class="border-b border-slate-400 w-48 mx-auto mb-2"></div>
                <p class="font-bold">Firma del Estudiante / Representante</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- CREATE / EDIT EXAM MODAL -->
    <Teleport to="body">
      <div v-if="isExamModalOpen" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto" @click.self="isExamModalOpen = false">
        <div data-testid="exam-modal" class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
          <div class="flex-shrink-0 px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300">
                <ui-icon name="exams" size="md" />
              </div>
              <div>
                <h2 class="text-base font-bold font-display text-slate-900 dark:text-white">
                  {{ isEditingExam ? 'Editar Evaluación / Examen' : 'Nueva Evaluación / Examen' }}
                </h2>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  {{ examFormIsQualitative ? 'Primaria / Inicial · Escala Cualitativa (C / P / I)' : 'Media General · Escala Cuantitativa (1–20)' }}
                </p>
              </div>
            </div>
            <button @click="isExamModalOpen = false" type="button" class="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              <ui-icon name="close" size="sm" />
            </button>
          </div>

          <form @submit.prevent="saveExam" class="flex-1 flex flex-col min-h-0">
            <div class="flex-1 overflow-y-auto min-h-0 p-6 space-y-4">
              <!-- Class Subject Selector -->
              <div v-if="classSubjectsList.length > 0">
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Cátedra y Sección *</label>
                <select
                  v-model="examForm.class_subject_id"
                  required
                  class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  <option v-for="cs in classSubjectsList" :key="cs.id" :value="cs.id">
                    {{ cs.subject_name }} — {{ cs.class_name || `${cs.grade_name || ''} ${cs.section || ''}`.trim() }} ({{ cs.grading_mode === 'qualitative' ? 'C / P / I' : '1–20' }})
                  </option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Título de la Prueba *</label>
                <input
                  data-testid="exam-title-input"
                  v-model="examForm.title"
                  required
                  placeholder="Ej: 2do Parcial: Ecuaciones de Primer Grado"
                  class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div class="grid grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Fecha *</label>
                  <input v-model="examForm.exam_date" type="date" required class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Duración (min) *</label>
                  <input v-model.number="examForm.duration_minutes" type="number" min="15" max="300" required class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100" />
                </div>
              </div>

              <div v-if="!examFormIsQualitative" class="grid grid-cols-3 gap-3">
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Puntaje Total *</label>
                  <input v-model.number="examForm.total_marks" type="number" min="1" max="20" required class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Ponderación (%) *</label>
                  <input v-model.number="examForm.weight_percent" type="number" min="1" max="100" required class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tipo *</label>
                  <select v-model="examForm.exam_type" required class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 cursor-pointer">
                    <option value="written">Escrito</option>
                    <option value="practical">Práctico</option>
                    <option value="oral">Oral</option>
                    <option value="online">En Línea / Interactivo</option>
                  </select>
                </div>
              </div>
              <div v-else class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                <ui-icon name="info" size="sm" />
                <span>Esta sección corresponde a Primaria/Inicial y se evaluará con escala cualitativa <strong>C / P / I</strong>.</span>
              </div>

              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Instrucciones *</label>
                <textarea v-model="examForm.instructions" rows="2" required placeholder="Instrucciones para los estudiantes..." class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 resize-none"></textarea>
              </div>

              <!-- Modalidad Dual: Escrito Oficial vs Interactivo Gamificado -->
              <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <label class="text-xs font-bold text-slate-700 dark:text-slate-200">Modalidad de Evaluación</label>
                  <div class="inline-flex rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-0.5 text-[11px] font-semibold">
                    <button type="button" @click="examForm.delivery_mode = 'written'" :class="examForm.delivery_mode === 'written' ? 'bg-brand-primary text-white' : 'text-slate-600 dark:text-slate-300'" class="px-2.5 py-1 rounded-md cursor-pointer">
                      Escrito Oficial
                    </button>
                    <button type="button" @click="examForm.delivery_mode = 'gamified'" :class="examForm.delivery_mode === 'gamified' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'" class="px-2.5 py-1 rounded-md cursor-pointer">
                      Interactivo
                    </button>
                  </div>
                </div>
                <div v-if="examForm.delivery_mode === 'gamified'" class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                    <input type="checkbox" v-model="examForm.gamified_settings.recovery_mode" class="rounded" />
                    <span>Recuperación de estudiantes</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                    <input type="checkbox" v-model="examForm.gamified_settings.competition_mode" class="rounded" />
                    <span>Modo competencia (timer)</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                    <input type="checkbox" v-model="examForm.gamified_settings.shuffle_options" class="rounded" />
                    <span>Opciones aleatorias</span>
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                    <input type="checkbox" v-model="examForm.gamified_settings.partial_credit_multiple" class="rounded" />
                    <span>Crédito parcial (múltiple)</span>
                  </label>
                </div>
              </div>
            </div>

            <div class="flex-shrink-0 px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
              <button type="button" @click="isExamModalOpen = false" class="px-4 py-2 text-xs sm:text-sm font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl cursor-pointer">
                Cancelar
              </button>
              <button data-testid="exam-submit-btn" type="submit" class="inline-flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-semibold bg-brand-primary hover:bg-brand-primary/90 text-white rounded-xl cursor-pointer">
                <ui-icon name="check" size="sm" />
                <span>{{ isEditingExam ? 'Guardar Cambios' : 'Crear Examen' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- DELETE EXAM MODAL -->
    <Teleport to="body">
      <div v-if="isDeleteExamModalOpen" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs" @click.self="isDeleteExamModalOpen = false; examToDelete = null">
        <div data-testid="delete-exam-modal" class="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-md w-full shadow-xl border border-slate-200 dark:border-slate-800 text-center">
          <div class="w-12 h-12 rounded-xl text-slate-600 dark:text-slate-300 flex items-center justify-center mx-auto mb-4">
            <ui-icon name="trash" size="lg" />
          </div>
          <h3 class="text-base font-bold text-slate-900 dark:text-white">¿Eliminar este examen?</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Se archivará lógicamente <strong class="text-slate-900 dark:text-white">"{{ examToDelete?.title }}"</strong> preservando la integridad histórica.
          </p>
          <div class="flex items-center justify-center gap-2.5 mt-6">
            <button type="button" @click="isDeleteExamModalOpen = false; examToDelete = null" class="px-4 py-2 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl cursor-pointer">
              Cancelar
            </button>
            <button data-testid="confirm-delete-exam-btn" type="button" @click="confirmDeleteExam" class="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold cursor-pointer">
              Sí, Eliminar
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- CREATE / EDIT QUESTION MODAL -->
    <Teleport to="body">
      <div v-if="isQuestionModalOpen" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto" @click.self="isQuestionModalOpen = false">
        <div class="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
          <div class="flex-shrink-0 px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300">
                <ui-icon name="edit" size="md" />
              </div>
              <div>
                <h2 class="text-base font-bold font-display text-slate-900 dark:text-white">
                  {{ isEditingQuestion ? 'Editar Pregunta' : 'Nueva Pregunta' }}
                </h2>
                <p class="text-xs text-slate-500 dark:text-slate-400">Banco de ítems y reactivos</p>
              </div>
            </div>
            <button @click="isQuestionModalOpen = false" type="button" class="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              <ui-icon name="close" size="sm" />
            </button>
          </div>

          <form @submit.prevent="saveQuestion" class="flex-1 flex flex-col min-h-0">
            <div class="flex-1 overflow-y-auto min-h-0 p-6 space-y-4">
              <div class="grid grid-cols-3 gap-3">
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tipo de Pregunta</label>
                  <select v-model="questionForm.question_type" class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 cursor-pointer">
                    <option value="seleccion_simple">Única Respuesta</option>
                    <option value="verdadero_falso">Verdadero / Falso</option>
                    <option value="seleccion_multiple">Múltiple Respuesta</option>
                    <option value="completa_frase">Completa la Frase</option>
                    <option value="sopa_letras">Encuentra Palabras (Sopa 12×12)</option>
                    <option value="relacionar_imagen">Relacionar Parejas (A ↔ B)</option>
                    <option value="ordenar_elementos">Ordenar Elementos</option>
                    <option value="memoria_conceptos">Memoria de Conceptos (Cartas)</option>
                    <option value="ahorcado_pedagogico">Ahorcado Pedagógico (con Pista)</option>
                    <option value="completacion">Completación (Escrita)</option>
                    <option value="respuesta_corta">Desarrollo Corto</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Puntos</label>
                  <input v-model.number="questionForm.marks" type="number" min="0.5" step="0.5" required class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Tiempo (seg)</label>
                  <select v-model.number="questionForm.time_limit_seconds" class="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 cursor-pointer">
                    <option :value="20">20 s</option>
                    <option :value="30">30 s</option>
                    <option :value="45">45 s</option>
                    <option :value="60">60 s</option>
                    <option :value="90">90 s</option>
                    <option :value="120">120 s</option>
                  </select>
                </div>
              </div>

              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Enunciado *</label>
                <textarea v-model="questionForm.question_text" required rows="3" :placeholder="questionForm.question_type === 'completa_frase' ? 'Ej: El ___ es un periférico de entrada y la ___ es de salida.' : 'Texto de la pregunta...'" class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 resize-none"></textarea>
                <p v-if="questionForm.question_type === 'completa_frase'" class="text-[10px] text-indigo-600 dark:text-indigo-400 mt-1">
                  Usa tres guiones bajos (<code>___</code>) por cada espacio en blanco. Separa las respuestas correctas con <code>|</code> en el mismo orden.
                </p>
              </div>

              <div v-if="['seleccion_simple', 'seleccion_multiple', 'completa_frase', 'sopa_letras', 'relacionar_imagen', 'ordenar_elementos', 'memoria_conceptos', 'ahorcado_pedagogico'].includes(questionForm.question_type)">
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {{
                    questionForm.question_type === 'completa_frase' ? 'Banco de palabras (separadas por coma)' :
                    questionForm.question_type === 'sopa_letras' ? 'Palabras ocultas en la sopa (separadas por coma)' :
                    questionForm.question_type === 'relacionar_imagen' || questionForm.question_type === 'memoria_conceptos' ? 'Parejas A => B (una por línea)' :
                    questionForm.question_type === 'ahorcado_pedagogico' ? 'Pista pedagógica para el estudiante' :
                    questionForm.question_type === 'ordenar_elementos' ? 'Elementos en orden correcto (separados por |)' :
                    'Opciones (separadas por coma)'
                  }}
                </label>
                <textarea v-if="questionForm.question_type === 'relacionar_imagen' || questionForm.question_type === 'memoria_conceptos'" v-model="questionForm.optionsRaw" rows="3" placeholder="Teclado => Entrada&#10;Monitor => Salida&#10;Pantalla táctil => Mixto" class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100" />
                <input v-else v-model="questionForm.optionsRaw" :placeholder="questionForm.question_type === 'ahorcado_pedagogico' ? 'Ej: Dispositivo apuntador que mueve el cursor' : questionForm.question_type === 'sopa_letras' ? 'MOUSE, TECLADO, MONITOR, IMPRESORA' : questionForm.question_type === 'ordenar_elementos' ? 'Encender PC|Iniciar sesión|Abrir navegador|Cerrar sesión' : 'Opción A, Opción B, Opción C, Opción D'" class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100" />
              </div>

              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {{ questionForm.question_type === 'completa_frase' ? 'Respuestas en orden (separadas por |)' : questionForm.question_type === 'seleccion_multiple' ? 'Respuestas correctas (separadas por coma)' : 'Respuesta Correcta *' }}
                </label>
                <input v-model="questionForm.correct_answer" required :placeholder="questionForm.question_type === 'completa_frase' ? 'mouse|impresora' : 'Respuesta clave'" class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100" />
              </div>

              <div>
                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Criterio Pedagógico</label>
                <textarea v-model="questionForm.explanation" rows="2" placeholder="Justificación opcional..." class="w-full px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 resize-none"></textarea>
              </div>
            </div>

            <div class="flex-shrink-0 px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
              <button type="button" @click="isQuestionModalOpen = false" class="px-4 py-2 text-xs sm:text-sm font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl cursor-pointer">
                Cancelar
              </button>
              <button type="submit" class="inline-flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-semibold bg-brand-primary hover:bg-brand-primary/90 text-white rounded-xl cursor-pointer">
                <ui-icon name="check" size="sm" />
                <span>{{ isEditingQuestion ? 'Actualizar Pregunta' : 'Guardar Pregunta' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- DELETE QUESTION MODAL -->
    <Teleport to="body">
      <div v-if="isDeleteQuestionModalOpen" class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs" @click.self="isDeleteQuestionModalOpen = false; questionToDelete = null">
        <div class="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-md w-full shadow-xl border border-slate-200 dark:border-slate-800 text-center">
          <div class="w-12 h-12 rounded-xl text-slate-600 dark:text-slate-300 flex items-center justify-center mx-auto mb-4">
            <ui-icon name="trash" size="lg" />
          </div>
          <h3 class="text-base font-bold text-slate-900 dark:text-white">¿Eliminar esta pregunta?</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Se removerá esta pregunta de la evaluación seleccionada.
          </p>
          <div class="flex items-center justify-center gap-2.5 mt-6">
            <button type="button" @click="isDeleteQuestionModalOpen = false; questionToDelete = null" class="px-4 py-2 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl cursor-pointer">
              Cancelar
            </button>
            <button type="button" @click="confirmDeleteQuestion" class="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold cursor-pointer">
              Sí, Eliminar
            </button>
          </div>
        </div>
      </div>
    </Teleport>
    <!-- CLASS ROULETTE MODAL (PHASE 4) -->
    <exams-class-roulette-modal
      v-if="isRouletteOpen"
      :questions="examQuestions"
      @close="isRouletteOpen = false"
    />

    <!-- LIVE ROOM HOST / PROJECTOR MODAL (PHASE 2) -->
    <exams-live-room-modal
      v-if="isLiveRoomOpen && selectedExam"
      :exam="selectedExam"
      @close="isLiveRoomOpen = false; fetchExams()"
    />

    <!-- GAMIFIED INTERACTIVE PLAYER -->
    <exams-gamified-exam-player
      v-if="isPlayerOpen && selectedExam"
      :exam="selectedExam"
      :is-preview="canEditExams"
      @close="isPlayerOpen = false"
      @completed="fetchExams"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useApi } from '~/composables/useApi'
import { useToast } from '~/composables/useToast'
import { useAuthStore } from '~/stores/auth'
import { useLanguage } from '~/composables/useLanguage'

const { t } = useLanguage()

const api = useApi()
const toast = useToast()
const authStore = useAuthStore()
const canEditExams = computed(() => ['admin', 'control_estudio', 'coordinator', 'teacher'].includes(authStore.user?.role))

const isPlayerOpen = ref(false)
const isLiveRoomOpen = ref(false)
const isRouletteOpen = ref(false)
const reorderMode = ref(false)
const reorderDraft = ref([])
const dragSourceIndex = ref(null)

const exams = ref([])
const questions = ref([])
const classSubjectsList = ref([])
const loadingExams = ref(true)
const selectedExam = ref(null)
const printExamMode = ref(false)

const isExamModalOpen = ref(false)
const isEditingExam = ref(false)
const editingExamId = ref(null)
const isDeleteExamModalOpen = ref(false)
const examToDelete = ref(null)

const isQuestionModalOpen = ref(false)
const isEditingQuestion = ref(false)
const editingQuestionId = ref(null)
const isDeleteQuestionModalOpen = ref(false)
const questionToDelete = ref(null)

const examForm = ref({
  title: '',
  class_subject_id: 1,
  term_id: 1,
  exam_date: new Date().toISOString().split('T')[0],
  duration_minutes: 30,
  total_marks: 20,
  weight_percent: 25,
  exam_type: 'written',
  delivery_mode: 'written',
  gamified_settings: {
    recovery_mode: false,
    competition_mode: true,
    shuffle_options: true,
    partial_credit_multiple: true,
    max_duration_budget_minutes: 30
  },
  instructions: ''
})

const questionForm = ref({
  question_type: 'seleccion_simple',
  question_text: '',
  optionsRaw: 'Opción 1, Opción 2, Opción 3, Opción 4',
  correct_answer: '',
  marks: 5,
  time_limit_seconds: 60,
  explanation: ''
})

const selectedClassSubjectForForm = computed(() => {
  return classSubjectsList.value.find(cs => String(cs.id) === String(examForm.value.class_subject_id)) || null
})

const examFormIsQualitative = computed(() => selectedClassSubjectForForm.value?.grading_mode === 'qualitative')

const fetchClassSubjects = async () => {
  try {
    const res = await api.get('class-subjects')
    classSubjectsList.value = res?.data || res || []
  } catch (err) {
    console.error('Error fetching class-subjects:', err)
  }
}

const fetchExams = async () => {
  loadingExams.value = true
  try {
    const res = await api.get('exams')
    const list = res?.data || res || []
    exams.value = list.filter(e => !e.is_deleted)
    if (exams.value.length > 0 && !selectedExam.value) {
      selectExam(exams.value[0])
    }
  } catch (err) {
    console.error('Error fetching exams:', err)
  } finally {
    loadingExams.value = false
  }
}

const fetchQuestions = async () => {
  try {
    const res = await api.get('exam-questions')
    const list = res?.data || res || []
    questions.value = list.filter(q => !q.is_deleted)
  } catch (err) {
    console.error('Error fetching questions:', err)
  }
}

const selectExam = (exam) => {
  selectedExam.value = exam
}

const examQuestions = computed(() => {
  if (!selectedExam.value) return []
  return questions.value
    .filter(q => q.exam_id === selectedExam.value.id)
    .sort((a, b) => (Number(a.order_num || 0) - Number(b.order_num || 0)) || (a.id - b.id))
})

const totalSeconds = computed(() => examQuestions.value.reduce((acc, q) => acc + (Number(q.time_limit_seconds) || 60), 0))
const formattedTotalDuration = computed(() => {
  const m = Math.floor(totalSeconds.value / 60)
  const s = totalSeconds.value % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
})
const timeBudgetStatus = computed(() => totalSeconds.value <= 1500 ? 'ok' : totalSeconds.value <= 1800 ? 'warn' : 'over')

const completenessChecklist = computed(() => {
  const ex = selectedExam.value
  const fbCount = examQuestions.value.filter(q => String(q.explanation || '').trim().length > 0).length
  return [
    { label: 'Título', done: Boolean(ex?.title?.trim()) },
    { label: 'Instrucciones', done: Boolean(ex?.instructions?.trim()) },
    { label: '≥4 preguntas', done: examQuestions.value.length >= 4 },
    { label: 'Idioma', done: Boolean(ex?.language || 'es') },
    { label: '≥4 feedback', done: fbCount >= 4 }
  ]
})
const completenessPercent = computed(() => {
  const items = completenessChecklist.value
  const done = items.filter(i => i.done).length
  return Math.round((done / items.length) * 100)
})

const enterReorderMode = () => {
  reorderDraft.value = [...examQuestions.value]
  reorderMode.value = true
}
const cancelReorder = () => {
  reorderMode.value = false
  reorderDraft.value = []
}
const onDragStart = (idx) => { dragSourceIndex.value = idx }
const onDrop = (targetIdx) => {
  const src = dragSourceIndex.value
  if (src === null || src === targetIdx) return
  const list = [...reorderDraft.value]
  const [moved] = list.splice(src, 1)
  list.splice(targetIdx, 0, moved)
  reorderDraft.value = list
  dragSourceIndex.value = null
}
const moveDraftItem = (idx, delta) => {
  const target = idx + delta
  if (target < 0 || target >= reorderDraft.value.length) return
  const list = [...reorderDraft.value]
  const [moved] = list.splice(idx, 1)
  list.splice(target, 0, moved)
  reorderDraft.value = list
}
const saveReorder = async () => {
  if (!selectedExam.value) return
  try {
    await api.patch('exam-questions/reorder', {
      exam_id: selectedExam.value.id,
      ordered_ids: reorderDraft.value.map(q => q.id)
    })
    toast.success('Orden de preguntas actualizado.')
    reorderMode.value = false
    await fetchQuestions()
  } catch (err) {
    toast.error('No se pudo guardar el orden.')
  }
}

const totalPoints = computed(() => {
  return examQuestions.value.reduce((acc, q) => acc + (parseFloat(q.marks) || 0), 0)
})

const stats = computed(() => ({
  programados: exams.value.filter(e => !e.status || e.status === 'programado').length
}))

const formatDate = (dateStr) => {
  if (!dateStr) return '-'
  return new Date(dateStr).toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' })
}

const formatQuestionType = (type) => {
  switch (type) {
    case 'seleccion_simple': return 'Única Respuesta'
    case 'seleccion_multiple': return 'Múltiple Respuesta'
    case 'verdadero_falso': return 'Verdadero / Falso'
    case 'completa_frase': return 'Completa la Frase'
    case 'sopa_letras': return 'Encuentra Palabras'
    case 'relacionar_imagen': return 'Relacionar Parejas'
    case 'ordenar_elementos': return 'Ordenar Elementos'
    case 'memoria_conceptos': return 'Memoria de Conceptos'
    case 'ahorcado_pedagogico': return 'Ahorcado Pedagógico'
    case 'completacion': return 'Completación'
    case 'respuesta_corta': return 'Desarrollo Corto'
    default: return type || 'Pregunta'
  }
}

const getOptions = (options) => {
  if (!options) return []
  if (Array.isArray(options)) return options
  try { return JSON.parse(options) } catch { return [] }
}

const isCorrectOption = (opt, correct) => {
  if (!correct) return false
  return opt.toLowerCase().trim() === correct.toLowerCase().trim() ||
    correct.toLowerCase().includes(opt.toLowerCase().trim())
}

const openExamModal = () => {
  isEditingExam.value = false
  editingExamId.value = null
  const defaultCs = classSubjectsList.value[0]
  examForm.value = {
    title: '',
    class_subject_id: defaultCs?.id || 1,
    term_id: 1,
    exam_date: new Date().toISOString().split('T')[0],
    duration_minutes: 90,
    total_marks: 20,
    weight_percent: 25,
    exam_type: 'written',
    delivery_mode: 'written',
    gamified_settings: {
      recovery_mode: false,
      competition_mode: true,
      shuffle_options: true,
      partial_credit_multiple: true,
      max_duration_budget_minutes: 30
    },
    instructions: 'Lea atentamente cada enunciado antes de responder.'
  }
  isExamModalOpen.value = true
}

const openEditExamModal = (exam) => {
  isEditingExam.value = true
  editingExamId.value = exam.id
  examForm.value = {
    title: exam.title || '',
    class_subject_id: exam.class_subject_id || classSubjectsList.value[0]?.id || 1,
    term_id: exam.term_id || 1,
    exam_date: exam.exam_date ? exam.exam_date.split('T')[0] : new Date().toISOString().split('T')[0],
    duration_minutes: exam.duration_minutes || 90,
    total_marks: exam.total_marks || 20,
    weight_percent: exam.weight_percent || 25,
    exam_type: exam.exam_type || 'written',
    delivery_mode: exam.delivery_mode || 'written',
    gamified_settings: (() => {
      const defaults = { recovery_mode: false, competition_mode: true, shuffle_options: true, partial_credit_multiple: true, max_duration_budget_minutes: 30 }
      if (!exam.gamified_settings) return defaults
      if (typeof exam.gamified_settings === 'object') return { ...defaults, ...exam.gamified_settings }
      try { return { ...defaults, ...JSON.parse(exam.gamified_settings) } } catch { return defaults }
    })(),
    instructions: exam.instructions || ''
  }
  isExamModalOpen.value = true
}

const promptDeleteExam = (exam) => {
  examToDelete.value = exam
  isDeleteExamModalOpen.value = true
}

const duplicateSelectedExam = async () => {
  if (!selectedExam.value) return
  try {
    const cloned = await api.post('exams', { action: 'duplicate', source_exam_id: selectedExam.value.id })
    toast.success('Examen duplicado correctamente.')
    await fetchExams()
    await fetchQuestions()
    if (cloned?.id) {
      const found = exams.value.find(e => e.id === cloned.id)
      if (found) selectExam(found)
    }
  } catch (err) {
    toast.error('No se pudo duplicar el examen.')
  }
}

const confirmDeleteExam = async () => {
  if (!examToDelete.value) return
  const id = examToDelete.value.id
  try {
    await api.patch(`exams/${id}`, { is_deleted: true })
    toast.success('Examen eliminado correctamente.')
    isDeleteExamModalOpen.value = false
    examToDelete.value = null
    await fetchExams()
    if (selectedExam.value?.id === id) selectedExam.value = exams.value[0] || null
  } catch (err) {
    toast.error('Error al eliminar examen: ' + (err?.data?.message || err?.message))
  }
}

const saveExam = async () => {
  const title = String(examForm.value.title || '').trim()
  const instructions = String(examForm.value.instructions || '').trim()
  const missing = []
  if (!examForm.value.class_subject_id) missing.push('Cátedra y Sección')
  if (!title) missing.push('Título de la Prueba')
  if (!examForm.value.exam_date) missing.push('Fecha')
  if (!examForm.value.duration_minutes || Number(examForm.value.duration_minutes) < 15) missing.push('Duración (mín. 15 min)')
  if (!examFormIsQualitative.value) {
    if (!examForm.value.total_marks || Number(examForm.value.total_marks) < 1) missing.push('Puntaje Total')
    if (!examForm.value.weight_percent || Number(examForm.value.weight_percent) < 1) missing.push('Ponderación (%)')
    if (!examForm.value.exam_type) missing.push('Tipo de Examen')
  }
  if (!instructions) missing.push('Instrucciones')

  if (missing.length > 0) {
    toast.warning(`Campos requeridos: ${missing.join(', ')}.`)
    return
  }

  const payload = {
    ...examForm.value,
    title,
    instructions
  }
  try {
    if (isEditingExam.value && editingExamId.value) {
      await api.patch(`exams/${editingExamId.value}`, payload)
      toast.success('Evaluación actualizada.')
      isExamModalOpen.value = false
      await fetchExams()
      const updated = exams.value.find(e => e.id === editingExamId.value)
      if (updated) selectExam(updated)
    } else {
      const created = await api.post('exams', payload)
      toast.success('Evaluación creada.')
      isExamModalOpen.value = false
      await fetchExams()
      if (created) selectExam(created)
    }
  } catch (err) {
    toast.error('Error al procesar examen: ' + (err?.data?.message || err?.message))
  }
}

const openQuestionModal = () => {
  isEditingQuestion.value = false
  editingQuestionId.value = null
  questionForm.value = {
    question_type: 'seleccion_simple',
    question_text: '',
    optionsRaw: 'Opción 1, Opción 2, Opción 3, Opción 4',
    correct_answer: '',
    marks: 5,
    time_limit_seconds: 60,
    explanation: ''
  }
  isQuestionModalOpen.value = true
}

const openEditQuestionModal = (q) => {
  isEditingQuestion.value = true
  editingQuestionId.value = q.id
  const parsed = getOptions(q.options)
  questionForm.value = {
    question_type: q.question_type || 'seleccion_simple',
    question_text: q.question_text || '',
    optionsRaw: parsed.join(', '),
    correct_answer: q.correct_answer || '',
    marks: q.marks || 5,
    time_limit_seconds: Number(q.time_limit_seconds || 60),
    explanation: q.explanation || ''
  }
  isQuestionModalOpen.value = true
}

const promptDeleteQuestion = (q) => {
  questionToDelete.value = q
  isDeleteQuestionModalOpen.value = true
}

const confirmDeleteQuestion = async () => {
  if (!questionToDelete.value) return
  try {
    await api.patch(`exam-questions/${questionToDelete.value.id}`, { is_deleted: true })
    toast.info('Pregunta eliminada.')
    isDeleteQuestionModalOpen.value = false
    questionToDelete.value = null
    await fetchQuestions()
  } catch (err) {
    toast.error('Error al eliminar pregunta.')
  }
}

const saveQuestion = async () => {
  if (!selectedExam.value) return
  const qType = questionForm.value.question_type
  let options = []
  let customPayload = {}

  if (qType === 'verdadero_falso') {
    options = ['Verdadero', 'Falso']
  } else if (qType === 'sopa_letras') {
    options = questionForm.value.optionsRaw.split(',').map(s => s.trim()).filter(Boolean)
    customPayload = { words: options }
  } else if (qType === 'relacionar_imagen' || qType === 'memoria_conceptos') {
    const lines = questionForm.value.optionsRaw.split('\n').map(s => s.trim()).filter(Boolean)
    const pairs = lines.map((line, i) => {
      const [left, right] = line.split('=>').map(s => (s || '').trim())
      return { id: `P${i + 1}`, left, right }
    }).filter(p => p.left && p.right)
    options = pairs.map(p => `${p.left} => ${p.right}`)
    customPayload = { pairs }
  } else if (qType === 'ahorcado_pedagogico') {
    options = []
    customPayload = {
      word: questionForm.value.correct_answer.trim(),
      hint: questionForm.value.optionsRaw.trim()
    }
  } else if (qType === 'ordenar_elementos') {
    const items = questionForm.value.optionsRaw.split('|').map(s => s.trim()).filter(Boolean)
    options = items
    customPayload = { items: items.map(label => ({ id: label, label })), correct_order: items }
  } else {
    options = questionForm.value.optionsRaw.split(',').map(s => s.trim()).filter(Boolean)
    if (qType === 'completa_frase') {
      customPayload = { blanks: questionForm.value.correct_answer.split('|').map(s => s.trim()).filter(Boolean) }
    }
  }

  const payload = {
    exam_id: selectedExam.value.id,
    question_type: qType,
    question_text: questionForm.value.question_text,
    options: JSON.stringify(options),
    correct_answer: questionForm.value.correct_answer,
    marks: questionForm.value.marks,
    time_limit_seconds: Number(questionForm.value.time_limit_seconds || 60),
    order_num: isEditingQuestion.value ? undefined : examQuestions.value.length + 1,
    explanation: questionForm.value.explanation,
    payload: customPayload,
    is_deleted: false,
    version: 1
  }

  try {
    if (isEditingQuestion.value && editingQuestionId.value) {
      await api.patch(`exam-questions/${editingQuestionId.value}`, payload)
      toast.success('Pregunta actualizada.')
    } else {
      await api.post('exam-questions', payload)
      toast.success('Pregunta agregada.')
    }
    isQuestionModalOpen.value = false
    await fetchQuestions()
  } catch (err) {
    toast.error('Error al guardar pregunta.')
  }
}

const windowPrint = () => window.print()

onMounted(async () => {
  await Promise.all([fetchClassSubjects(), fetchExams(), fetchQuestions()])
})
</script>
