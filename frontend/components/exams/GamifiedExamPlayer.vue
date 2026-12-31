<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[110] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-3xl max-h-[95vh] flex flex-col overflow-hidden">
        <!-- Top Header -->
        <div class="flex-shrink-0 px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300">
                {{ isPreview ? 'Vista Previa Docente' : 'Evaluación Interactiva' }}
              </span>
              <span v-if="questions.length > 0 && stage === 'playing'" class="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Pregunta {{ currentIndex + 1 }} de {{ questions.length }}
              </span>
            </div>
            <h2 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate mt-0.5">
              {{ exam?.title || 'Evaluación' }}
            </h2>
          </div>

          <div class="flex items-center gap-2 flex-shrink-0">
            <div
              v-if="stage === 'playing' && !answerFeedback"
              :class="[
                remainingSeconds <= 10 ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 animate-pulse' :
                remainingSeconds <= 20 ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300' :
                'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
              ]"
              class="px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums inline-flex items-center gap-1"
            >
              <ui-icon name="clock" size="xs" />
              <span>{{ remainingSeconds }}s</span>
            </div>
            <button
              @click="confirmClose"
              type="button"
              class="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Salir"
            >
              <ui-icon name="close" size="sm" />
            </button>
          </div>
        </div>

        <!-- Timer Progress Bar -->
        <div v-if="stage === 'playing'" class="h-1.5 w-full bg-slate-100 dark:bg-slate-800 flex-shrink-0 overflow-hidden">
          <div
            :class="[
              progressPercent <= 20 ? 'bg-rose-500' :
              progressPercent <= 45 ? 'bg-amber-500' :
              'bg-emerald-500'
            ]"
            class="h-full transition-all duration-300"
            :style="{ width: `${progressPercent}%` }"
          />
        </div>

        <!-- Body -->
        <div class="flex-1 overflow-y-auto p-4 sm:p-6">
          <!-- Loading -->
          <div v-if="stage === 'loading'" class="py-16 text-center space-y-3">
            <ui-icon name="loader" size="lg" class="animate-spin text-brand-primary mx-auto" />
            <p class="text-sm text-slate-500 dark:text-slate-400">Preparando evaluación interactiva...</p>
          </div>

          <!-- Error -->
          <div v-else-if="stage === 'error'" class="py-12 text-center space-y-3">
            <p class="text-sm font-semibold text-rose-600 dark:text-rose-400">{{ errorMessage }}</p>
            <button @click="$emit('close')" type="button" class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer">
              Cerrar
            </button>
          </div>

          <!-- Playing -->
          <div v-else-if="stage === 'playing' && currentQuestion" class="space-y-5">
            <!-- Question Meta -->
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span class="px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {{ questionTypeLabel(currentQuestion.question_type) }}
              </span>
              <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Valor: <strong class="text-slate-900 dark:text-white">{{ currentQuestion.marks }} pts</strong>
              </span>
            </div>

            <!-- Question Statement -->
            <div class="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80">
              <p v-if="currentQuestion.question_type !== 'completa_frase'" class="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-relaxed">
                {{ currentQuestion.question_text }}
              </p>

              <!-- Completa la frase interactive slots -->
              <div v-else class="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-loose flex flex-wrap items-center gap-1.5">
                <template v-for="(part, pIdx) in sentenceParts" :key="pIdx">
                  <span>{{ part }}</span>
                  <button
                    v-if="pIdx < sentenceParts.length - 1"
                    type="button"
                    :disabled="Boolean(answerFeedback)"
                    @click="clearBlank(pIdx)"
                    :class="[
                      selectedBlanks[pIdx]
                        ? 'bg-indigo-100 dark:bg-indigo-500/25 border-indigo-400 text-indigo-800 dark:text-indigo-200'
                        : 'bg-white dark:bg-slate-900 border-dashed border-slate-400 text-slate-400'
                    ]"
                    class="min-w-[110px] px-3 py-1 rounded-lg border-2 text-sm font-bold text-center cursor-pointer transition-colors"
                  >
                    {{ selectedBlanks[pIdx] || `Espacio ${pIdx + 1}` }}
                  </button>
                </template>
              </div>
            </div>

            <!-- Type 1: Selección Simple (A/B/C/D color cards) -->
            <div v-if="currentQuestion.question_type === 'seleccion_simple'" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                v-for="(opt, idx) in displayOptions"
                :key="idx"
                type="button"
                :disabled="Boolean(answerFeedback) || submitting"
                @click="submitSimpleAnswer(opt)"
                :class="getOptionButtonClass(idx, opt)"
                class="p-4 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center gap-3 disabled:cursor-default"
              >
                <span class="w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs text-white flex-shrink-0" :class="optionBadgeColor(idx)">
                  {{ String.fromCharCode(65 + idx) }}
                </span>
                <span class="text-sm font-semibold leading-snug flex-1">{{ opt }}</span>
              </button>
            </div>

            <!-- Type 2: Verdadero / Falso (2 large tactile buttons) -->
            <div v-else-if="currentQuestion.question_type === 'verdadero_falso'" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                :disabled="Boolean(answerFeedback) || submitting"
                @click="submitSimpleAnswer('Verdadero')"
                :class="getTfButtonClass('Verdadero')"
                class="py-8 px-6 rounded-2xl border-2 text-lg font-black transition-all cursor-pointer flex flex-col items-center justify-center gap-2 disabled:cursor-default"
              >
                <ui-icon name="check" size="lg" />
                <span>Verdadero</span>
              </button>
              <button
                type="button"
                :disabled="Boolean(answerFeedback) || submitting"
                @click="submitSimpleAnswer('Falso')"
                :class="getTfButtonClass('Falso')"
                class="py-8 px-6 rounded-2xl border-2 text-lg font-black transition-all cursor-pointer flex flex-col items-center justify-center gap-2 disabled:cursor-default"
              >
                <ui-icon name="close" size="lg" />
                <span>Falso</span>
              </button>
            </div>

            <!-- Type 3: Selección Múltiple -->
            <div v-else-if="currentQuestion.question_type === 'seleccion_multiple'" class="space-y-3">
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Selecciona <strong>todas las opciones correctas</strong> y presiona confirmar.
              </p>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  v-for="(opt, idx) in displayOptions"
                  :key="idx"
                  type="button"
                  :disabled="Boolean(answerFeedback) || submitting"
                  @click="toggleMultiOption(opt)"
                  :class="[
                    selectedMulti.includes(opt)
                      ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-900 dark:text-indigo-200'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 text-slate-800 dark:text-slate-200 hover:border-slate-300'
                  ]"
                  class="p-4 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center gap-3 disabled:cursor-default"
                >
                  <span
                    :class="selectedMulti.includes(opt) ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-300 dark:border-slate-600'"
                    class="w-6 h-6 rounded-md border-2 flex items-center justify-center flex-shrink-0"
                  >
                    <ui-icon v-if="selectedMulti.includes(opt)" name="check" size="xs" />
                  </span>
                  <span class="text-sm font-semibold leading-snug flex-1">{{ opt }}</span>
                </button>
              </div>
              <div v-if="!answerFeedback" class="flex justify-end pt-1">
                <button
                  type="button"
                  :disabled="selectedMulti.length === 0 || submitting"
                  @click="submitMultiAnswer"
                  class="px-5 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary/90 disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer"
                >
                  Confirmar Selección ({{ selectedMulti.length }})
                </button>
              </div>
            </div>

            <!-- Type 4: Completa la frase (Word bank) -->
            <div v-else-if="currentQuestion.question_type === 'completa_frase'" class="space-y-4">
              <div>
                <p class="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  Banco de palabras (toca una palabra para colocarla en el siguiente espacio):
                </p>
                <div class="flex flex-wrap gap-2">
                  <button
                    v-for="(word, wIdx) in wordBank"
                    :key="wIdx"
                    type="button"
                    :disabled="Boolean(answerFeedback) || selectedBlanks.includes(word)"
                    @click="pickWordForBlank(word)"
                    :class="selectedBlanks.includes(word) ? 'opacity-40 line-through bg-slate-100 dark:bg-slate-800' : 'bg-white dark:bg-slate-800 hover:border-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-300'"
                    class="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-100 cursor-pointer transition-colors"
                  >
                    {{ word }}
                  </button>
                </div>
              </div>
              <div v-if="!answerFeedback" class="flex justify-end">
                <button
                  type="button"
                  :disabled="selectedBlanks.filter(Boolean).length === 0 || submitting"
                  @click="submitFillBlanksAnswer"
                  class="px-5 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary/90 disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer"
                >
                  Verificar Respuesta
                </button>
              </div>
            </div>

            <!-- Type 5: Encuentra Palabras (Sopa de Letras 12x12) -->
            <div v-else-if="currentQuestion.question_type === 'sopa_letras'" class="space-y-4">
              <div class="flex flex-wrap gap-1.5">
                <span
                  v-for="word in wordSearchWords"
                  :key="word"
                  :class="foundWords.includes(word.toLowerCase()) ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 line-through border-emerald-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'"
                  class="px-2.5 py-1 rounded-lg border text-xs font-bold uppercase tracking-wide"
                >
                  {{ foundWords.includes(word.toLowerCase()) ? '✓ ' : '' }}{{ word }}
                </span>
              </div>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">
                Toca la <strong>primera letra</strong> y luego la <strong>última letra</strong> de cada palabra en la cuadrícula.
              </p>
              <div class="grid grid-cols-12 gap-0.5 max-w-md mx-auto select-none bg-slate-200 dark:bg-slate-700 p-1 rounded-xl">
                <button
                  v-for="cell in wordSearchGrid"
                  :key="`${cell.r}-${cell.c}`"
                  type="button"
                  :disabled="Boolean(answerFeedback)"
                  @click="onWordSearchCellClick(cell)"
                  :class="wordSearchCellClass(cell)"
                  class="aspect-square flex items-center justify-center text-[11px] sm:text-xs font-black rounded cursor-pointer transition-colors"
                >
                  {{ cell.ch }}
                </button>
              </div>
              <div v-if="!answerFeedback" class="flex justify-end">
                <button
                  type="button"
                  :disabled="submitting"
                  @click="submitWordSearchAnswer"
                  class="px-5 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary/90 text-white text-xs sm:text-sm font-bold cursor-pointer"
                >
                  Verificar Palabras ({{ foundWords.length }} / {{ wordSearchWords.length }})
                </button>
              </div>
            </div>

            <!-- Type 6: Relacionar con Imagen / Conceptos (Columna A <-> Columna B) -->
            <div v-else-if="currentQuestion.question_type === 'relacionar_imagen'" class="space-y-4">
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Toca un elemento de la <strong>Columna A</strong> y luego toca su pareja en la <strong>Columna B</strong>.
              </p>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div class="space-y-2">
                  <p class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Columna A</p>
                  <button
                    v-for="(item, idx) in matchLeftItems"
                    :key="item.id"
                    type="button"
                    :disabled="Boolean(answerFeedback)"
                    @click="selectMatchLeft(item.id)"
                    :class="matchLeftClass(item.id, idx)"
                    class="w-full p-3 rounded-xl border-2 text-left text-xs sm:text-sm font-semibold flex items-center gap-2.5 cursor-pointer transition-all"
                  >
                    <span class="w-6 h-6 rounded-md bg-slate-200 dark:bg-slate-700 text-[11px] font-black flex items-center justify-center flex-shrink-0">
                      {{ idx + 1 }}
                    </span>
                    <img v-if="item.image" :src="item.image" class="w-8 h-8 rounded object-cover flex-shrink-0" />
                    <span class="flex-1">{{ item.label }}</span>
                    <span v-if="matchesMap[item.id]" class="text-[10px] font-bold opacity-80 truncate max-w-[90px]">→ {{ matchesMap[item.id] }}</span>
                  </button>
                </div>
                <div class="space-y-2">
                  <p class="text-[11px] font-bold uppercase tracking-wider text-slate-500">Columna B</p>
                  <button
                    v-for="item in matchRightItems"
                    :key="item.id"
                    type="button"
                    :disabled="Boolean(answerFeedback)"
                    @click="selectMatchRight(item.id)"
                    :class="matchRightClass(item.id)"
                    class="w-full p-3 rounded-xl border-2 text-left text-xs sm:text-sm font-semibold flex items-center gap-2.5 cursor-pointer transition-all"
                  >
                    <img v-if="item.image" :src="item.image" class="w-8 h-8 rounded object-cover flex-shrink-0" />
                    <span class="flex-1">{{ item.label }}</span>
                  </button>
                </div>
              </div>
              <div v-if="!answerFeedback" class="flex justify-end">
                <button
                  type="button"
                  :disabled="Object.keys(matchesMap).length === 0 || submitting"
                  @click="submitMatchingAnswer"
                  class="px-5 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary/90 disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer"
                >
                  Verificar Parejas ({{ Object.keys(matchesMap).length }} / {{ matchLeftItems.length }})
                </button>
              </div>
            </div>

            <!-- Type 7: Ordenar Elementos (Drag & Drop + flechas móviles) -->
            <div v-else-if="currentQuestion.question_type === 'ordenar_elementos'" class="space-y-3">
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Ordena las tarjetas usando los botones <strong>↑ / ↓</strong> en la secuencia correcta.
              </p>
              <div class="space-y-2">
                <div
                  v-for="(item, idx) in orderDraft"
                  :key="item.id || idx"
                  class="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 flex items-center gap-3"
                >
                  <span class="w-7 h-7 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-black flex items-center justify-center flex-shrink-0">
                    {{ idx + 1 }}
                  </span>
                  <img v-if="item.image" :src="item.image" class="w-9 h-9 rounded object-cover flex-shrink-0" />
                  <span class="text-sm font-semibold text-slate-900 dark:text-white flex-1">{{ item.label }}</span>
                  <div v-if="!answerFeedback" class="flex items-center gap-1">
                    <button type="button" :disabled="idx === 0" @click="moveOrderItem(idx, -1)" class="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-600 text-xs font-bold disabled:opacity-30 cursor-pointer">↑</button>
                    <button type="button" :disabled="idx === orderDraft.length - 1" @click="moveOrderItem(idx, 1)" class="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-600 text-xs font-bold disabled:opacity-30 cursor-pointer">↓</button>
                  </div>
                </div>
              </div>
              <div v-if="!answerFeedback" class="flex justify-end pt-1">
                <button
                  type="button"
                  :disabled="submitting"
                  @click="submitOrderingAnswer"
                  class="px-5 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary/90 text-white text-xs sm:text-sm font-bold cursor-pointer"
                >
                  Verificar Orden
                </button>
              </div>
            </div>

            <!-- Type 8: Memoria de Conceptos (Memory Cards) -->
            <div v-else-if="currentQuestion.question_type === 'memoria_conceptos'" class="space-y-4">
              <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Encuentra las parejas iguales volteando dos cartas.</span>
                <span class="font-bold text-slate-800 dark:text-slate-200">
                  Parejas: {{ matchedPairIds.length }} / {{ memoryPairsCount }} · Intentos: {{ memoryAttempts }}
                </span>
              </div>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  v-for="card in memoryCards"
                  :key="card.card_id"
                  type="button"
                  :disabled="Boolean(answerFeedback) || isCardMatched(card) || isCardFlipped(card)"
                  @click="flipMemoryCard(card)"
                  :class="[
                    isCardMatched(card)
                      ? 'bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border-emerald-500 text-emerald-900 dark:text-emerald-200'
                      : isCardFlipped(card)
                        ? 'bg-gradient-to-br from-indigo-500/15 to-violet-500/15 border-indigo-500 text-indigo-900 dark:text-indigo-100'
                        : 'bg-gradient-to-br from-slate-800 to-slate-700 dark:from-slate-800 dark:to-slate-900 border-slate-600 text-white hover:scale-[1.02]'
                  ]"
                  class="min-h-[84px] p-2.5 rounded-xl border-2 text-xs font-bold flex items-center justify-center text-center transition-all cursor-pointer"
                >
                  <span v-if="isCardMatched(card) || isCardFlipped(card)">{{ card.label }}</span>
                  <span v-else class="text-lg opacity-80">?</span>
                </button>
              </div>
              <div v-if="!answerFeedback" class="flex justify-end">
                <button
                  type="button"
                  :disabled="submitting"
                  @click="submitMemoryAnswer"
                  class="px-5 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary/90 text-white text-xs sm:text-sm font-bold cursor-pointer"
                >
                  Finalizar Memoria ({{ matchedPairIds.length }} / {{ memoryPairsCount }})
                </button>
              </div>
            </div>

            <!-- Type 9: Ahorcado Pedagógico (con pistas y banco de letras) -->
            <div v-else-if="currentQuestion.question_type === 'ahorcado_pedagogico'" class="space-y-4">
              <div v-if="hangmanHint" class="p-3 rounded-xl bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-400/40 text-xs text-amber-900 dark:text-amber-200">
                <strong>💡 Pista:</strong> {{ hangmanHint }}
              </div>
              <div class="flex flex-wrap items-center justify-center gap-1.5 py-2">
                <button
                  v-for="(slot, sIdx) in hangmanSlots"
                  :key="sIdx"
                  type="button"
                  :disabled="Boolean(answerFeedback)"
                  @click="clearHangmanSlot(sIdx)"
                  :class="slot ? 'bg-indigo-100 dark:bg-indigo-500/20 border-indigo-500 text-indigo-900 dark:text-indigo-100' : 'bg-white dark:bg-slate-900 border-dashed border-slate-400 text-slate-400'"
                  class="w-9 h-11 sm:w-10 sm:h-12 rounded-lg border-2 text-base font-black flex items-center justify-center cursor-pointer"
                >
                  {{ slot || '' }}
                </button>
              </div>
              <div class="flex flex-wrap justify-center gap-1.5">
                <button
                  v-for="(ltr, lIdx) in hangmanLetterBank"
                  :key="lIdx"
                  type="button"
                  :disabled="Boolean(answerFeedback) || usedBankIndices.includes(lIdx)"
                  @click="pickHangmanLetter(ltr, lIdx)"
                  :class="usedBankIndices.includes(lIdx) ? 'opacity-30' : 'bg-white dark:bg-slate-800 hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-slate-700'"
                  class="w-9 h-10 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-black text-slate-800 dark:text-slate-100 cursor-pointer transition-colors"
                >
                  {{ ltr }}
                </button>
              </div>
              <div v-if="!answerFeedback" class="flex justify-end">
                <button
                  type="button"
                  :disabled="hangmanSlots.filter(Boolean).length === 0 || submitting"
                  @click="submitHangmanAnswer"
                  class="px-5 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary/90 disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer"
                >
                  Verificar Palabra
                </button>
              </div>
            </div>

            <!-- Collapsible Pedagogical Feedback -->
            <div
              v-if="answerFeedback"
              :class="[
                answerFeedback.status === 'correct'
                  ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
                  : answerFeedback.status === 'timeout'
                    ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                    : 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-900 dark:text-rose-200'
              ]"
              class="rounded-2xl border p-4 space-y-2"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="text-sm font-bold">
                  {{
                    answerFeedback.status === 'correct' ? '¡Correcto! Excelente trabajo' :
                    answerFeedback.status === 'timeout' ? 'Se agotó el tiempo' :
                    'Respuesta incorrecta'
                  }}
                </span>
                <span class="text-xs font-bold">+{{ answerFeedback.points_earned }} pts</span>
              </div>
              <p v-if="answerFeedback.correct_answer && answerFeedback.status !== 'correct'" class="text-xs opacity-90">
                <strong>Respuesta esperada:</strong> {{ answerFeedback.correct_answer }}
              </p>
              <p v-if="answerFeedback.explanation" class="text-xs leading-relaxed border-t border-current/15 pt-2">
                <strong>Retroalimentación pedagógica:</strong> {{ answerFeedback.explanation }}
              </p>
            </div>
          </div>

          <!-- Completed Summary (Inclusive Gamification) -->
          <div v-else-if="stage === 'finished'" class="py-6 text-center space-y-5">
            <div class="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 flex items-center justify-center mx-auto">
              <ui-icon name="check" size="lg" />
            </div>
            <div>
              <h3 class="text-xl font-black text-slate-900 dark:text-white">
                {{ isPreview ? 'Vista previa completada' : '¡Evaluación completada!' }}
              </h3>
              <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                ¡Todos ganamos aprendiendo! Gracias por completar tu evaluación.
              </p>
            </div>

            <div v-if="finalSummary" class="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-xl mx-auto">
              <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <p class="text-[10px] uppercase font-bold text-slate-500">Nota Final</p>
                <p class="text-xl font-black text-slate-900 dark:text-white mt-0.5">
                  {{ finalSummary.scaled_score }}/{{ finalSummary.total_marks }}
                </p>
              </div>
              <div class="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30">
                <p class="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-300">Correctas</p>
                <p class="text-xl font-black text-emerald-700 dark:text-emerald-300 mt-0.5">{{ finalSummary.correct_count }}</p>
              </div>
              <div class="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30">
                <p class="text-[10px] uppercase font-bold text-rose-700 dark:text-rose-300">A reforzar</p>
                <p class="text-xl font-black text-rose-700 dark:text-rose-300 mt-0.5">{{ finalSummary.wrong_count }}</p>
              </div>
              <div class="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <p class="text-[10px] uppercase font-bold text-slate-500">Sin responder</p>
                <p class="text-xl font-black text-slate-700 dark:text-slate-300 mt-0.5">{{ finalSummary.timeout_count }}</p>
              </div>
            </div>

            <div class="pt-2">
              <button
                @click="$emit('close')"
                type="button"
                class="px-6 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary/90 text-white text-sm font-bold cursor-pointer"
              >
                Volver a Exámenes
              </button>
            </div>
          </div>
        </div>

        <!-- Footer Next Button -->
        <div
          v-if="stage === 'playing' && answerFeedback"
          class="flex-shrink-0 px-4 sm:px-6 py-3.5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end"
        >
          <button
            @click="nextQuestion"
            type="button"
            class="px-6 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primary/90 text-white text-sm font-bold cursor-pointer inline-flex items-center gap-2"
          >
            <span>{{ currentIndex + 1 < questions.length ? 'Siguiente Pregunta' : 'Ver Resultado Final' }}</span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useApi } from '~/composables/useApi'

const props = defineProps({
  exam: { type: Object, required: true },
  isPreview: { type: Boolean, default: false }
})

const emit = defineEmits(['close', 'completed'])
const api = useApi()

const stage = ref('loading')
const errorMessage = ref('')
const session = ref(null)
const participant = ref(null)
const questions = ref([])
const currentIndex = ref(0)
const submitting = ref(false)
const answerFeedback = ref(null)
const finalSummary = ref(null)

const selectedSimple = ref('')
const selectedMulti = ref([])
const selectedBlanks = ref([])

// Phase 3 game states
const wordSearchGrid = ref([])
const wordSearchStart = ref(null)
const foundWords = ref([])
const foundCellKeys = ref(new Set())
const activeMatchLeft = ref(null)
const matchesMap = ref({})
const orderDraft = ref([])

// Phase 4 game states
const memoryCards = ref([])
const flippedMemory = ref([])
const matchedPairIds = ref([])
const memoryAttempts = ref(0)
const hangmanSlots = ref([])
const usedBankIndices = ref([])
const bankIndexPerSlot = ref([])

const remainingSeconds = ref(60)
const questionStartedAt = ref(Date.now())
let timerId = null

const currentQuestion = computed(() => questions.value[currentIndex.value] || null)

const totalSecondsForCurrent = computed(() => Math.max(10, Number(currentQuestion.value?.time_limit_seconds || 60)))
const progressPercent = computed(() => Math.max(0, Math.min(100, (remainingSeconds.value / totalSecondsForCurrent.value) * 100)))

const parseOptions = (raw) => {
  if (!raw) return []
  if (Array.isArray(raw)) return raw
  try { return JSON.parse(raw) } catch { return [] }
}

const shuffle = (arr) => {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

const displayOptions = computed(() => {
  const opts = parseOptions(currentQuestion.value?.options)
  if (props.exam?.gamified_settings?.shuffle_options && !answerFeedback.value) {
    return currentQuestion.value?._shuffledOptions || opts
  }
  return currentQuestion.value?._shuffledOptions || opts
})

const sentenceParts = computed(() => {
  const txt = String(currentQuestion.value?.question_text || '')
  return txt.split('___')
})

const wordBank = computed(() => {
  return parseOptions(currentQuestion.value?.options)
})

const questionTypeLabel = (type) => {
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
    default: return 'Pregunta'
  }
}

const optionBadgeColor = (idx) => {
  const colors = ['bg-sky-500', 'bg-amber-500', 'bg-emerald-500', 'bg-rose-500', 'bg-purple-500']
  return colors[idx % colors.length]
}

const getOptionButtonClass = (idx, opt) => {
  if (!answerFeedback.value) {
    return 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-800 dark:text-slate-100 hover:border-indigo-500 hover:bg-indigo-50/40 dark:hover:bg-indigo-500/10'
  }
  const isPicked = selectedSimple.value === opt
  const isExpected = String(answerFeedback.value.correct_answer || '').trim().toLowerCase() === String(opt).trim().toLowerCase()
  if (isExpected) return 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-200'
  if (isPicked && !isExpected) return 'border-rose-500 bg-rose-50 dark:bg-rose-500/15 text-rose-900 dark:text-rose-200'
  return 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 text-slate-400'
}

const getTfButtonClass = (val) => {
  if (!answerFeedback.value) {
    return val === 'Verdadero'
      ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:border-emerald-500'
      : 'border-rose-200 dark:border-rose-500/30 bg-rose-50/60 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:border-rose-500'
  }
  const isExpected = String(answerFeedback.value.correct_answer || '').trim().toLowerCase() === val.toLowerCase()
  if (isExpected) return 'border-emerald-500 bg-emerald-100 dark:bg-emerald-500/25 text-emerald-900 dark:text-emerald-100'
  if (selectedSimple.value === val) return 'border-rose-500 bg-rose-100 dark:bg-rose-500/25 text-rose-900 dark:text-rose-100'
  return 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 text-slate-400'
}

const stopTimer = () => {
  if (timerId) {
    clearInterval(timerId)
    timerId = null
  }
}

const wordSearchWords = computed(() => {
  const payload = currentQuestion.value?.payload || {}
  if (Array.isArray(payload.words) && payload.words.length > 0) return payload.words
  return parseOptions(currentQuestion.value?.options)
})
const matchLeftItems = computed(() => currentQuestion.value?.payload?.left_items || [])
const matchRightItems = computed(() => currentQuestion.value?.payload?.right_items || [])

const buildWordSearchGrid = (words) => {
  const size = 12
  const grid = Array.from({ length: size }, () => Array(size).fill(''))
  const dirs = [[0, 1], [1, 0], [1, 1]]
  const cleanWords = words
    .map(w => String(w || '').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-ZÑ]/g, ''))
    .filter(w => w.length >= 2 && w.length <= size)

  for (const w of cleanWords) {
    let placed = false
    for (let attempt = 0; attempt < 80 && !placed; attempt++) {
      const [dr, dc] = dirs[attempt % dirs.length]
      const r0 = Math.floor(Math.random() * size)
      const c0 = Math.floor(Math.random() * size)
      const rEnd = r0 + dr * (w.length - 1)
      const cEnd = c0 + dc * (w.length - 1)
      if (rEnd >= size || cEnd >= size) continue
      let ok = true
      for (let i = 0; i < w.length; i++) {
        const cur = grid[r0 + dr * i][c0 + dc * i]
        if (cur && cur !== w[i]) { ok = false; break }
      }
      if (!ok) continue
      for (let i = 0; i < w.length; i++) grid[r0 + dr * i][c0 + dc * i] = w[i]
      placed = true
    }
  }
  const letters = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'
  const flat = []
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      flat.push({ r, c, ch: grid[r][c] || letters[Math.floor(Math.random() * letters.length)] })
    }
  }
  return flat
}

const onWordSearchCellClick = (cell) => {
  if (!wordSearchStart.value) {
    wordSearchStart.value = cell
    return
  }
  const s = wordSearchStart.value
  const dr = Math.sign(cell.r - s.r)
  const dc = Math.sign(cell.c - s.c)
  const len = Math.max(Math.abs(cell.r - s.r), Math.abs(cell.c - s.c)) + 1
  if (!(Math.abs(cell.r - s.r) === 0 || Math.abs(cell.c - s.c) === 0 || Math.abs(cell.r - s.r) === Math.abs(cell.c - s.c))) {
    wordSearchStart.value = cell
    return
  }
  const picked = []
  for (let i = 0; i < len; i++) {
    const r = s.r + dr * i
    const c = s.c + dc * i
    const found = wordSearchGrid.value.find(x => x.r === r && x.c === c)
    if (found) picked.push(found)
  }
  const str = picked.map(x => x.ch).join('').toLowerCase()
  const rev = str.split('').reverse().join('')
  const match = wordSearchWords.value.find(w => {
    const nw = String(w).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zñ]/g, '')
    return nw === str || nw === rev
  })
  if (match && !foundWords.value.includes(match.toLowerCase())) {
    foundWords.value = [...foundWords.value, match.toLowerCase()]
    const nextKeys = new Set(foundCellKeys.value)
    for (const p of picked) nextKeys.add(`${p.r}-${p.c}`)
    foundCellKeys.value = nextKeys
  }
  wordSearchStart.value = null
}

const wordSearchCellClass = (cell) => {
  const key = `${cell.r}-${cell.c}`
  if (foundCellKeys.value.has(key)) return 'bg-emerald-500 text-white'
  if (wordSearchStart.value && wordSearchStart.value.r === cell.r && wordSearchStart.value.c === cell.c) return 'bg-indigo-600 text-white'
  return 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-indigo-50 dark:hover:bg-slate-800'
}

const selectMatchLeft = (leftId) => {
  activeMatchLeft.value = activeMatchLeft.value === leftId ? null : leftId
}
const selectMatchRight = (rightId) => {
  if (!activeMatchLeft.value) return
  matchesMap.value = { ...matchesMap.value, [activeMatchLeft.value]: rightId }
  activeMatchLeft.value = null
}
const matchLeftClass = (leftId) => {
  if (activeMatchLeft.value === leftId) return 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/20 text-indigo-900 dark:text-indigo-100'
  if (matchesMap.value[leftId]) return 'border-emerald-400 bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
  return 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50'
}
const matchRightClass = (rightId) => {
  if (Object.values(matchesMap.value).includes(rightId)) return 'border-emerald-400 bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
  return 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 hover:border-indigo-400'
}

const moveOrderItem = (idx, delta) => {
  const target = idx + delta
  if (target < 0 || target >= orderDraft.value.length) return
  const list = [...orderDraft.value]
  const [moved] = list.splice(idx, 1)
  list.splice(target, 0, moved)
  orderDraft.value = list
}

const memoryPairsCount = computed(() => Number(currentQuestion.value?.payload?.pairs_count || 0))
const hangmanHint = computed(() => String(currentQuestion.value?.payload?.hint || ''))
const hangmanLetterBank = computed(() => currentQuestion.value?.payload?.letter_bank || [])

const isCardMatched = (card) => matchedPairIds.value.includes(card.pair_id)
const isCardFlipped = (card) => flippedMemory.value.some(c => c.card_id === card.card_id)

const flipMemoryCard = (card) => {
  if (flippedMemory.value.length >= 2 || isCardMatched(card) || isCardFlipped(card)) return
  flippedMemory.value = [...flippedMemory.value, card]
  if (flippedMemory.value.length === 2) {
    memoryAttempts.value += 1
    const [c1, c2] = flippedMemory.value
    if (c1.pair_id === c2.pair_id) {
      matchedPairIds.value = [...matchedPairIds.value, c1.pair_id]
      flippedMemory.value = []
      if (matchedPairIds.value.length >= memoryPairsCount.value && memoryPairsCount.value > 0) {
        submitMemoryAnswer()
      }
    } else {
      setTimeout(() => { flippedMemory.value = [] }, 700)
    }
  }
}

const submitMemoryAnswer = () => submitAnswerPayload({ matched_pair_ids: matchedPairIds.value })

const pickHangmanLetter = (ltr, idx) => {
  const emptyIdx = hangmanSlots.value.findIndex(v => !v)
  if (emptyIdx === -1) return
  const nextSlots = [...hangmanSlots.value]
  nextSlots[emptyIdx] = ltr
  hangmanSlots.value = nextSlots
  const nextMap = [...bankIndexPerSlot.value]
  nextMap[emptyIdx] = idx
  bankIndexPerSlot.value = nextMap
  usedBankIndices.value = [...usedBankIndices.value, idx]
}

const clearHangmanSlot = (slotIdx) => {
  const bankIdx = bankIndexPerSlot.value[slotIdx]
  if (bankIdx === undefined || bankIdx === null) return
  const nextSlots = [...hangmanSlots.value]
  nextSlots[slotIdx] = ''
  hangmanSlots.value = nextSlots
  const nextMap = [...bankIndexPerSlot.value]
  nextMap[slotIdx] = null
  bankIndexPerSlot.value = nextMap
  usedBankIndices.value = usedBankIndices.value.filter(i => i !== bankIdx)
}

const submitHangmanAnswer = () => submitAnswerPayload({ guessed_word: hangmanSlots.value.join('') })

const submitWordSearchAnswer = () => submitAnswerPayload({ found_words: foundWords.value })
const submitMatchingAnswer = () => submitAnswerPayload({ matches: matchesMap.value })
const submitOrderingAnswer = () => submitAnswerPayload({ order: orderDraft.value.map(i => i.label || i.id) })

const startQuestionTimer = () => {
  stopTimer()
  selectedSimple.value = ''
  selectedMulti.value = []
  selectedBlanks.value = []
  wordSearchStart.value = null
  foundWords.value = []
  foundCellKeys.value = new Set()
  activeMatchLeft.value = null
  matchesMap.value = {}
  orderDraft.value = []
  flippedMemory.value = []
  matchedPairIds.value = []
  memoryAttempts.value = 0
  hangmanSlots.value = []
  usedBankIndices.value = []
  bankIndexPerSlot.value = []
  answerFeedback.value = null
  const q = currentQuestion.value
  if (!q) return

  if (q.question_type === 'sopa_letras') {
    wordSearchGrid.value = buildWordSearchGrid(wordSearchWords.value)
  } else if (q.question_type === 'ordenar_elementos') {
    const items = q.payload?.items || parseOptions(q.options).map(label => ({ id: label, label }))
    orderDraft.value = [...items]
  } else if (q.question_type === 'memoria_conceptos') {
    memoryCards.value = q.payload?.cards || []
  } else if (q.question_type === 'ahorcado_pedagogico') {
    const len = Math.max(2, Number(q.payload?.word_length || 6))
    hangmanSlots.value = Array(len).fill('')
    bankIndexPerSlot.value = Array(len).fill(null)
  }

  remainingSeconds.value = Math.max(10, Number(q.time_limit_seconds || 60))
  questionStartedAt.value = Date.now()

  timerId = setInterval(() => {
    remainingSeconds.value -= 1
    if (remainingSeconds.value <= 0) {
      stopTimer()
      submitAnswerPayload({ timed_out: true })
    }
  }, 1000)
}

const toggleMultiOption = (opt) => {
  if (selectedMulti.value.includes(opt)) {
    selectedMulti.value = selectedMulti.value.filter(o => o !== opt)
  } else {
    selectedMulti.value = [...selectedMulti.value, opt]
  }
}

const pickWordForBlank = (word) => {
  const blanksCount = Math.max(1, sentenceParts.value.length - 1)
  const copy = [...selectedBlanks.value]
  while (copy.length < blanksCount) copy.push('')
  const emptyIdx = copy.findIndex(v => !v)
  if (emptyIdx !== -1) copy[emptyIdx] = word
  selectedBlanks.value = copy
}

const clearBlank = (idx) => {
  const copy = [...selectedBlanks.value]
  copy[idx] = ''
  selectedBlanks.value = copy
}

const submitSimpleAnswer = (val) => {
  selectedSimple.value = val
  submitAnswerPayload({ selected: val })
}

const submitMultiAnswer = () => {
  submitAnswerPayload({ selected: selectedMulti.value })
}

const submitFillBlanksAnswer = () => {
  submitAnswerPayload({ blanks: selectedBlanks.value })
}

const submitAnswerPayload = async (answerPayload) => {
  if (!currentQuestion.value || submitting.value || answerFeedback.value) return
  stopTimer()
  submitting.value = true
  try {
    const res = await api.post('exam-sessions', {
      action: 'submit_answer',
      session_id: session.value.id,
      participant_id: participant.value?.id || null,
      question_id: currentQuestion.value.id,
      answer_payload: answerPayload,
      response_time_ms: Date.now() - questionStartedAt.value
    })
    answerFeedback.value = res
  } catch (err) {
    answerFeedback.value = {
      status: 'wrong',
      points_earned: 0,
      explanation: err?.data?.message || err?.message || 'No se pudo validar la respuesta.'
    }
  } finally {
    submitting.value = false
  }
}

const nextQuestion = async () => {
  if (currentIndex.value + 1 < questions.value.length) {
    currentIndex.value += 1
    startQuestionTimer()
    return
  }
  stopTimer()
  try {
    const res = await api.post('exam-sessions', {
      action: 'finish',
      session_id: session.value.id,
      participant_id: participant.value?.id || null
    })
    finalSummary.value = res?.summary || null
    stage.value = 'finished'
    emit('completed', res)
  } catch (err) {
    stage.value = 'finished'
  }
}

const confirmClose = () => {
  stopTimer()
  emit('close')
}

onMounted(async () => {
  try {
    const res = await api.post('exam-sessions', {
      action: 'start',
      exam_id: props.exam.id,
      mode: 'async'
    })
    session.value = res.session
    participant.value = res.participant
    const shouldShuffle = Boolean(res?.exam?.gamified_settings?.shuffle_options)
    questions.value = (res.questions || []).map(q => ({
      ...q,
      _shuffledOptions: shouldShuffle && q.question_type !== 'verdadero_falso'
        ? shuffle(parseOptions(q.options))
        : parseOptions(q.options)
    }))
    if (questions.value.length === 0) {
      errorMessage.value = 'Este examen todavía no tiene preguntas configuradas.'
      stage.value = 'error'
      return
    }
    stage.value = 'playing'
    startQuestionTimer()
  } catch (err) {
    errorMessage.value = err?.data?.message || err?.message || 'No se pudo iniciar la evaluación.'
    stage.value = 'error'
  }
})

onBeforeUnmount(() => stopTimer())
</script>
