<template>
  <div class="space-y-6">
    <ui-page-header
      :title="t('tasksTitle')"
      :subtitle="isFamilyView
        ? 'Consulta tus asignaciones, el contador de días restantes y confirma recepción'
        : 'Asigna actividades ponderadas, revisa confirmaciones tipo WhatsApp y califica en escala 1–20 o C / P / I'"
    >
      <template #actions>
        <button v-if="canManage" type="button" class="btn-primary" @click="openCreateModal">
          <ui-icon name="plus" size="sm" />
          <span>{{ t('newTask') }}</span>
        </button>
      </template>
    </ui-page-header>

    <!-- Active child indicator for parent -->
    <div
      v-if="authStore.userRole === 'parent' && activeStudent"
      class="surface-card p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
    >
      <div class="flex items-center gap-2 text-slate-700 dark:text-slate-200">
        <ui-icon name="students" size="sm" class="text-[var(--primary)]" />
        <span>
          Mostrando asignaciones de <strong>{{ activeStudent.full_name || activeStudent.first_name }}</strong>
          <span v-if="activeStudent.class_name" class="text-slate-500 dark:text-slate-400"> · {{ activeStudent.class_name }}</span>
        </span>
      </div>
      <span class="text-[11px] text-slate-500 dark:text-slate-400">
        Cambia de representado en la barra superior
      </span>
    </div>

    <!-- Filters -->
    <div class="surface-card p-4 flex flex-col sm:flex-row gap-3">
      <div class="flex-1">
        <ui-form-input v-model="search" label="Buscar actividad" placeholder="Título, materia o sección" />
      </div>
      <div class="w-full sm:w-52">
        <ui-select
          v-model="filterType"
          label="Tipo"
          placeholder="Todos los tipos"
          :options="typeOptions"
        />
      </div>
    </div>

    <!-- Assignments List (Mobile Cards + Desktop Table) -->
    <div class="surface-card overflow-hidden">
      <div v-if="loading" class="p-8 text-center text-sm text-slate-500">Cargando tareas...</div>

      <ui-empty-state
        v-else-if="filteredAssignments.length === 0"
        icon="assignments"
        title="No hay tareas registradas"
        :message="isFamilyView
          ? 'Cuando tu profesor publique una asignación aparecerá aquí y en la campana de alertas.'
          : 'Crea la primera actividad evaluativa vinculada a tus materias asignadas.'"
      />

      <template v-else>
        <!-- Mobile Card View -->
        <div class="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
          <div v-for="a in filteredAssignments" :key="`m-${a.id}`" class="p-4 space-y-3">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="font-semibold text-sm text-slate-900 dark:text-slate-100 leading-snug">{{ a.title }}</p>
                <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {{ a.subject_name || 'General' }}
                  <span v-if="a.class_name"> · {{ a.class_name }}</span>
                </p>
              </div>
              <span
                class="flex-shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums"
                :class="countdownBadge(a.due_date).cls"
              >
                {{ countdownBadge(a.due_date).label }}
              </span>
            </div>

            <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span class="px-2 py-0.5 rounded-md font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {{ typeLabel(a.assignment_type) }}
              </span>
              <span class="px-2 py-0.5 rounded-md font-medium bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-300">
                {{ a.grading_mode === 'qualitative' ? 'C / P / I' : `${a.total_marks} pts (${a.weight_percent}%)` }}
              </span>
              <span
                class="px-2 py-0.5 rounded-md font-semibold"
                :class="a.approval_status === 'approved'
                  ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'"
              >
                {{ a.approval_status === 'approved' ? 'Avalado Control de Estudios' : 'Pendiente visto bueno' }}
              </span>
              <span class="text-slate-500 dark:text-slate-400 tabular-nums">
                Tope: {{ formatDate(a.due_date) }}
              </span>
            </div>

            <!-- WhatsApp-style receipt indicator -->
            <div class="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/70">
              <div v-if="isFamilyView" class="inline-flex items-center gap-1.5 text-xs font-medium" :class="receiptMeta(a.my_receipt?.status).cls">
                <span class="font-bold tracking-tighter">{{ receiptMeta(a.my_receipt?.status).ticks }}</span>
                <span>{{ receiptMeta(a.my_receipt?.status).label }}</span>
              </div>
              <div v-else class="inline-flex items-center gap-2 text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                <span title="Vistas">
                  <span class="font-bold text-slate-400">✓✓</span>
                  {{ (a.receipt_summary?.viewed_count || 0) + (a.receipt_summary?.accepted_count || 0) }}/{{ a.receipt_summary?.total_students || 0 }}
                </span>
                <span title="Aceptadas">
                  <span class="font-bold text-sky-500">✓✓</span>
                  {{ a.receipt_summary?.accepted_count || 0 }} acept.
                </span>
              </div>

              <div class="flex items-center gap-2">
                <button
                  v-if="isFamilyView"
                  type="button"
                  class="btn-primary py-1.5 px-3 text-xs"
                  @click="openAssignmentDetail(a)"
                >
                  {{ a.my_receipt?.status === 'accepted' ? 'Ver detalle' : 'Ver y aceptar' }}
                </button>
                <template v-else>
                  <button type="button" class="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer" @click="openReceiptsModal(a)">
                    Confirmaciones
                  </button>
                  <button type="button" class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline cursor-pointer" @click="openSubmissions(a)">
                    Entregas
                  </button>
                </template>
              </div>
            </div>
          </div>
        </div>

        <!-- Desktop Table View -->
        <div class="hidden md:block overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead>
              <tr class="text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <th class="py-3 px-4 font-medium">Actividad y materia</th>
                <th class="py-3 px-4 font-medium">Tipo y escala</th>
                <th class="py-3 px-4 font-medium">Fecha límite y contador</th>
                <th class="py-3 px-4 font-medium text-right">Ponderación</th>
                <th class="py-3 px-4 font-medium">{{ isFamilyView ? 'Confirmación' : 'Recepción (WhatsApp)' }}</th>
                <th class="py-3 px-4 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200 dark:divide-slate-800">
              <tr v-for="a in filteredAssignments" :key="a.id">
                <td class="py-3 px-4">
                  <p class="font-medium text-slate-900 dark:text-slate-100">{{ a.title }}</p>
                  <p class="text-xs text-slate-500 dark:text-slate-400">
                    {{ a.subject_name || 'General' }}
                    <span v-if="a.class_name">· {{ a.class_name }}</span>
                  </p>
                </td>
                <td class="py-3 px-4">
                  <div class="flex flex-wrap gap-1.5">
                    <span class="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {{ typeLabel(a.assignment_type) }}
                    </span>
                    <span class="px-2 py-0.5 rounded-md text-xs font-medium bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-300">
                      {{ a.grading_mode === 'qualitative' ? 'C / P / I' : '1–20' }}
                    </span>
                    <span
                      class="px-2 py-0.5 rounded-md text-[11px] font-semibold"
                      :class="a.approval_status === 'approved'
                        ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'"
                    >
                      {{ a.approval_status === 'approved' ? 'Avalado CE' : 'Pendiente CE' }}
                    </span>
                  </div>
                </td>
                <td class="py-3 px-4">
                  <p class="tabular-nums text-xs text-slate-700 dark:text-slate-200 font-medium">{{ formatDate(a.due_date) }}</p>
                  <span
                    class="mt-1 inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums"
                    :class="countdownBadge(a.due_date).cls"
                  >
                    {{ countdownBadge(a.due_date).label }}
                  </span>
                </td>
                <td class="py-3 px-4 text-right tabular-nums font-medium">
                  <span v-if="a.grading_mode === 'qualitative'">Cualitativa</span>
                  <span v-else>{{ a.total_marks }} pts ({{ a.weight_percent }}%)</span>
                </td>
                <td class="py-3 px-4">
                  <div v-if="isFamilyView" class="inline-flex items-center gap-1.5 text-xs font-medium" :class="receiptMeta(a.my_receipt?.status).cls">
                    <span class="font-bold tracking-tighter text-sm">{{ receiptMeta(a.my_receipt?.status).ticks }}</span>
                    <span>{{ receiptMeta(a.my_receipt?.status).label }}</span>
                  </div>
                  <div v-else class="space-y-0.5 text-xs tabular-nums">
                    <div class="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                      <span class="font-bold tracking-tighter text-slate-400">✓✓</span>
                      <span>{{ (a.receipt_summary?.viewed_count || 0) + (a.receipt_summary?.accepted_count || 0) }} / {{ a.receipt_summary?.total_students || 0 }} vistas</span>
                    </div>
                    <div class="flex items-center gap-1.5 text-sky-600 dark:text-sky-400 font-medium">
                      <span class="font-bold tracking-tighter text-sky-500">✓✓</span>
                      <span>{{ a.receipt_summary?.accepted_count || 0 }} aceptadas</span>
                    </div>
                  </div>
                </td>
                <td class="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                  <button
                    v-if="isFamilyView"
                    type="button"
                    class="btn-primary py-1.5 px-3 text-xs"
                    @click="openAssignmentDetail(a)"
                  >
                    {{ a.my_receipt?.status === 'accepted' ? 'Ver detalle' : 'Ver y aceptar' }}
                  </button>
                  <template v-else>
                    <button
                      v-if="canApprove && a.approval_status !== 'approved'"
                      type="button"
                      class="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                      @click="approveAssignment(a)"
                    >
                      Dar visto bueno
                    </button>
                    <button type="button" class="text-xs font-medium text-slate-700 dark:text-slate-300 hover:underline cursor-pointer" @click="openAssignmentDetail(a)">
                      Ver guía
                    </button>
                    <button type="button" class="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer" @click="openReceiptsModal(a)">
                      Confirmaciones
                    </button>
                    <button type="button" class="text-xs font-medium text-blue-900 dark:text-blue-400 hover:underline cursor-pointer" @click="openSubmissions(a)">
                      Entregas ({{ a.submissions_count || 0 }})
                    </button>
                    <button v-if="canManage" type="button" class="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer" @click="deleteTarget = a">
                      Eliminar
                    </button>
                  </template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </div>

    <!-- Modal: Assignment Detail & Acceptance (Student / Parent) -->
    <ui-modal
      :show="Boolean(detailAssignment)"
      :title="detailAssignment?.title || 'Detalle de asignación'"
      size="lg"
      @close="detailAssignment = null"
    >
      <div v-if="detailAssignment" class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div class="text-xs text-slate-600 dark:text-slate-300">
            <span class="font-semibold text-slate-900 dark:text-white">{{ detailAssignment.subject_name }}</span>
            <span v-if="detailAssignment.class_name"> · {{ detailAssignment.class_name }}</span>
            <span v-if="detailAssignment.teacher_first_name"> · Prof. {{ detailAssignment.teacher_first_name }} {{ detailAssignment.teacher_last_name || '' }}</span>
          </div>
          <span
            class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold tabular-nums"
            :class="countdownBadge(detailAssignment.due_date).cls"
          >
            {{ countdownBadge(detailAssignment.due_date).label }}
          </span>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
          <div class="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <p class="text-slate-500 dark:text-slate-400">Fecha tope</p>
            <p class="font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">{{ formatDate(detailAssignment.due_date) }}</p>
          </div>
          <div class="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <p class="text-slate-500 dark:text-slate-400">Valor / Ponderación</p>
            <p class="font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">
              {{ detailAssignment.grading_mode === 'qualitative' ? 'Cualitativa' : `${detailAssignment.total_marks} pts (${detailAssignment.weight_percent}%)` }}
            </p>
          </div>
          <div class="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 col-span-2 sm:col-span-1">
            <p class="text-slate-500 dark:text-slate-400">Estado de lectura</p>
            <p class="font-semibold mt-0.5 inline-flex items-center gap-1" :class="receiptMeta(detailAssignment.my_receipt?.status).cls">
              <span class="font-bold tracking-tighter">{{ receiptMeta(detailAssignment.my_receipt?.status).ticks }}</span>
              <span>{{ receiptMeta(detailAssignment.my_receipt?.status).label }}</span>
            </p>
          </div>
        </div>

        <div class="space-y-2">
          <div class="flex items-center justify-between gap-2">
            <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Descripción</p>
            <span
              class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold"
              :class="detailAssignment.approval_status === 'approved'
                ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'"
            >
              {{ detailAssignment.approval_status === 'approved' ? 'Avalado por Control de Estudios' : 'Pendiente de visto bueno CE' }}
            </span>
          </div>
          <p class="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed">
            {{ detailAssignment.description || 'Sin descripción adicional.' }}
          </p>
        </div>

        <!-- Required Formats -->
        <div v-if="parseArray(detailAssignment.required_formats).length > 0" class="space-y-2">
          <p class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Formatos de entrega exigidos</p>
          <div class="flex flex-wrap gap-2">
            <span
              v-for="(fmt, idx) in parseArray(detailAssignment.required_formats)"
              :key="`fmt-${idx}`"
              class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200"
            >
              <ui-icon name="file" size="xs" class="text-[var(--primary)]" />
              {{ fmt }}
            </span>
          </div>
        </div>

        <!-- Grading Rubric (Escala de estimación) -->
        <div v-if="parseArray(detailAssignment.rubric).length > 0" class="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div class="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-100">
            <span>Escala de estimación y ponderación</span>
            <span class="tabular-nums text-[var(--primary)]">Total: {{ detailAssignment.total_marks }} pts</span>
          </div>
          <div class="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            <div
              v-for="(row, rIdx) in parseArray(detailAssignment.rubric)"
              :key="`rub-${rIdx}`"
              class="px-3.5 py-2 flex items-center justify-between gap-3"
            >
              <span class="text-slate-700 dark:text-slate-200">{{ row.criterion }}</span>
              <span class="flex-shrink-0 font-semibold tabular-nums text-slate-900 dark:text-white">
                {{ row.points }} pts <span v-if="row.percent" class="text-slate-400 font-normal">({{ row.percent }}%)</span>
              </span>
            </div>
          </div>
        </div>

        <div v-if="detailAssignment.instructions" class="p-4 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-900/50 space-y-1.5 max-h-80 overflow-y-auto">
          <p class="text-xs font-semibold uppercase tracking-wider text-blue-900 dark:text-blue-300">Instrucciones, cuestionario y entregables</p>
          <p class="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed">
            {{ detailAssignment.instructions }}
          </p>
        </div>
      </div>

      <template #footer>
        <button type="button" class="btn-secondary" @click="detailAssignment = null">Cerrar</button>
        <button
          v-if="canApprove && detailAssignment && detailAssignment.approval_status !== 'approved'"
          type="button"
          class="btn-primary"
          @click="approveAssignment(detailAssignment)"
        >
          <ui-icon name="check" size="sm" />
          <span>Dar visto bueno (CE)</span>
        </button>
        <button
          v-else-if="isFamilyView && detailAssignment && detailAssignment.my_receipt?.status !== 'accepted'"
          type="button"
          class="btn-primary"
          :disabled="accepting"
          @click="acceptAssignment(detailAssignment)"
        >
          <ui-icon name="check" size="sm" />
          <span>{{ accepting ? 'Confirmando...' : 'Aceptar asignación' }}</span>
        </button>
        <span v-else-if="isFamilyView" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-xs font-semibold">
          <span class="font-bold tracking-tighter">✓✓</span>
          Asignación aceptada y notificada
        </span>
      </template>
    </ui-modal>

    <!-- Modal: WhatsApp-style Receipts Viewer (Teacher / Coordination) -->
    <ui-modal
      :show="Boolean(receiptsAssignment)"
      :title="`Confirmaciones de lectura — ${receiptsAssignment?.title || ''}`"
      size="lg"
      @close="receiptsAssignment = null"
    >
      <div v-if="loadingReceipts" class="py-6 text-center text-sm text-slate-500">Cargando estado de recepción...</div>
      <ui-empty-state
        v-else-if="receiptsList.length === 0"
        icon="check"
        title="Sin registros de recepción"
        message="Cuando se publique la tarea se inicializará el seguimiento por estudiante."
      />
      <div v-else class="space-y-3">
        <div class="flex flex-wrap items-center gap-3 text-xs pb-2 border-b border-slate-200 dark:border-slate-800">
          <span class="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
            <span class="font-bold">✓</span> Enviada: {{ receiptsList.filter(r => r.status === 'sent').length }}
          </span>
          <span class="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
            <span class="font-bold text-slate-400">✓✓</span> Vista: {{ receiptsList.filter(r => r.status === 'viewed').length }}
          </span>
          <span class="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 font-semibold">
            <span class="font-bold text-sky-500">✓✓</span> Aceptada: {{ receiptsList.filter(r => r.status === 'accepted').length }}
          </span>
        </div>

        <div class="max-h-96 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
          <div
            v-for="r in receiptsList"
            :key="r.id"
            class="py-2.5 flex items-center justify-between gap-3 text-xs"
          >
            <div class="min-w-0">
              <p class="font-medium text-slate-900 dark:text-slate-100 truncate">
                {{ r.student_first_name }} {{ r.student_last_name }}
                <span class="text-slate-400 font-mono">({{ r.student_code }})</span>
              </p>
              <p class="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                <span v-if="r.accepted_at">Aceptada: {{ formatDateTime(r.accepted_at) }}</span>
                <span v-else-if="r.viewed_at">Vista: {{ formatDateTime(r.viewed_at) }}</span>
                <span v-else>Pendiente de lectura</span>
              </p>
            </div>
            <span class="flex-shrink-0 inline-flex items-center gap-1 font-semibold" :class="receiptMeta(r.status).cls">
              <span class="font-bold tracking-tighter text-sm">{{ receiptMeta(r.status).ticks }}</span>
              <span>{{ receiptMeta(r.status).label }}</span>
            </span>
          </div>
        </div>
      </div>
    </ui-modal>

    <!-- Modal: Create Assignment -->
    <ui-modal :show="showCreateModal" title="Nueva tarea o actividad" size="lg" @close="showCreateModal = false">
      <form id="assignment-form" @submit.prevent="submitAssignment" class="space-y-4">
        <div class="space-y-1.5">
          <label for="assignment-cs" class="block text-sm font-medium text-slate-700 dark:text-slate-200">
            Materia y sección asignada
          </label>
          <select id="assignment-cs" v-model.number="selectedClassSubjectId" class="input-field min-h-[42px]" required>
            <option :value="null" disabled>Selecciona una materia asignada</option>
            <option v-for="cs in classSubjects" :key="cs.id" :value="cs.id">
              {{ cs.subject_name }} · {{ cs.class_name }} ({{ cs.grading_mode === 'qualitative' ? 'Primaria · C/P/I' : 'Media · 1–20' }})
            </option>
          </select>
        </div>

        <ui-form-input v-model="form.values.title" label="Título de la actividad" placeholder="Ej. Guía de ejercicios o taller de lectura" required :error="form.errors.title" />

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ui-select v-model="form.values.assignment_type" label="Tipo de actividad" :options="typeOptions" required />
          <ui-form-input v-model="form.values.due_date" type="date" label="Fecha límite de entrega" required :error="form.errors.due_date" />
        </div>

        <div v-if="selectedCsMode === 'qualitative'" class="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
          Esta sección pertenece a <strong>Educación Primaria / Inicial</strong>: las entregas se calificarán en escala cualitativa (<strong>C · Consolidado</strong>, <strong>P · En Proceso</strong>, <strong>I · Iniciado</strong>) con observación pedagógica.
        </div>

        <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ui-form-input v-model="form.values.total_marks" type="number" min="1" max="20" label="Escala máxima (1–20)" required :error="form.errors.total_marks" />
          <ui-form-input v-model="form.values.weight_percent" type="number" min="0" max="100" label="Ponderación en lapso (%)" required :error="form.errors.weight_percent" />
        </div>

        <ui-form-textarea v-model="form.values.description" label="Instrucciones e indicadores de evaluación" placeholder="Describe objetivos, criterios de evaluación y formato de entrega" :rows="4" />
        <p class="text-[11px] text-slate-500 dark:text-slate-400">
          Al publicar, se enviará automáticamente una alerta a la campana de todos los estudiantes y representantes de la sección.
        </p>
        <p v-if="form.formError.value" role="alert" class="text-xs text-rose-600">{{ form.formError.value }}</p>
      </form>
      <template #footer>
        <button type="button" class="btn-secondary" @click="showCreateModal = false">Cancelar</button>
        <button type="submit" form="assignment-form" class="btn-primary" :disabled="form.isSubmitting.value">
          {{ form.isSubmitting.value ? 'Guardando...' : 'Publicar tarea' }}
        </button>
      </template>
    </ui-modal>

    <!-- Modal: Submissions Viewer & Dual Grading -->
    <ui-modal :show="Boolean(activeAssignment)" :title="`Entregas — ${activeAssignment?.title || ''}`" size="lg" @close="activeAssignment = null">
      <div v-if="loadingSubs" class="py-6 text-center text-sm text-slate-500">Cargando entregas...</div>
      <ui-empty-state
        v-else-if="submissions.length === 0"
        icon="assignments"
        title="Sin entregas todavía"
        message="Cuando los estudiantes registren sus entregas aparecerán aquí para calificación."
      />
      <div v-else class="divide-y divide-slate-200 dark:divide-slate-800">
        <div v-for="sub in submissions" :key="sub.id" class="py-3.5 space-y-2.5">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p class="font-medium text-slate-900 dark:text-slate-100">
                {{ sub.student_first_name }} {{ sub.student_last_name }}
                <span class="text-xs text-slate-400 font-mono">({{ sub.student_code }})</span>
              </p>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{{ sub.content_text || sub.text_content || 'Sin comentario adjunto' }}</p>
            </div>

            <div v-if="canManage && activeAssignment?.grading_mode === 'qualitative'" class="flex flex-wrap items-center gap-2">
              <div class="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                <button
                  v-for="opt in cpiOptions"
                  :key="opt.code"
                  type="button"
                  @click="sub.qualitative_code = opt.code"
                  class="px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors"
                  :class="sub.qualitative_code === opt.code
                    ? 'bg-blue-900 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'"
                >
                  {{ opt.code }} · {{ opt.short }}
                </button>
              </div>
              <button type="button" class="btn-primary py-1.5 text-xs" @click="gradeSubmission(sub)">Guardar</button>
            </div>

            <div v-else-if="canManage" class="flex items-center gap-2">
              <input
                v-model.number="sub.marks_obtained"
                type="number"
                min="0"
                :max="activeAssignment?.total_marks || 20"
                class="input-field w-24 py-1.5 text-sm tabular-nums"
                aria-label="Calificación numérica"
              />
              <button type="button" class="btn-primary py-1.5 text-xs" @click="gradeSubmission(sub)">Calificar</button>
            </div>

            <span v-else class="font-semibold tabular-nums text-xs">
              <template v-if="sub.grading_mode === 'qualitative' && sub.qualitative_code">
                {{ formatQualitative(sub.qualitative_code) }}
              </template>
              <template v-else>
                {{ sub.marks_obtained != null ? `${sub.marks_obtained} / ${activeAssignment?.total_marks}` : 'Pendiente' }}
              </template>
            </span>
          </div>

          <div v-if="canManage && activeAssignment?.grading_mode === 'qualitative'">
            <input
              v-model="sub.pedagogical_observation"
              type="text"
              placeholder="Observación pedagógica breve (opcional)"
              aria-label="Observación pedagógica"
              class="input-field py-1.5 text-xs"
            />
          </div>
        </div>
      </div>
    </ui-modal>

    <ui-confirm-dialog
      :show="Boolean(deleteTarget)"
      title="Eliminar tarea"
      :message="`¿Deseas eliminar la actividad '${deleteTarget?.title || ''}'?`"
      confirm-text="Eliminar"
      confirm-class="btn-danger"
      @cancel="deleteTarget = null"
      @confirm="confirmDelete"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { z } from 'zod'
import { useApi } from '~/composables/useApi'
import { useAuthStore } from '~/stores/auth'
import { useLanguage } from '~/composables/useLanguage'

const { t } = useLanguage()
import { useToast } from '~/composables/useToast'
import { useZodForm } from '~/composables/useZodForm'
import { useActiveStudent } from '~/composables/useActiveStudent'

const api = useApi()
const authStore = useAuthStore()
const toast = useToast()
const { activeStudent } = useActiveStudent()

const assignments = ref<any[]>([])
const classSubjects = ref<any[]>([])
const submissions = ref<any[]>([])
const receiptsList = ref<any[]>([])
const activeAssignment = ref<any>(null)
const detailAssignment = ref<any>(null)
const receiptsAssignment = ref<any>(null)
const deleteTarget = ref<any>(null)
const selectedClassSubjectId = ref<number | null>(null)
const loading = ref(true)
const loadingSubs = ref(false)
const loadingReceipts = ref(false)
const accepting = ref(false)
const showCreateModal = ref(false)
const search = ref('')
const filterType = ref('')

const canManage = computed(() => ['admin', 'coordinator', 'control_estudio', 'teacher'].includes(authStore.userRole || ''))
const canApprove = computed(() => ['admin', 'coordinator', 'control_estudio'].includes(authStore.userRole || ''))
const isFamilyView = computed(() => ['student', 'parent'].includes(authStore.userRole || ''))

const parseArray = (val: any): any[] => {
  if (Array.isArray(val)) return val
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val)
      return Array.isArray(parsed) ? parsed : []
    } catch { return [] }
  }
  return []
}

const approveAssignment = async (assignment: any) => {
  try {
    const updated: any = await api.service('assignments').patch(assignment.id, { approval_status: 'approved' })
    assignment.approval_status = updated?.approval_status || 'approved'
    if (detailAssignment.value?.id === assignment.id) {
      detailAssignment.value.approval_status = 'approved'
    }
    toast.success('Visto bueno registrado por Control de Estudios')
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudo otorgar el visto bueno')
  }
}

const selectedCsMode = computed(() => {
  const cs = classSubjects.value.find(c => Number(c.id) === Number(selectedClassSubjectId.value))
  return cs?.grading_mode || 'quantitative'
})

const cpiOptions = [
  { code: 'C', short: 'Consolidado' },
  { code: 'P', short: 'En Proceso' },
  { code: 'I', short: 'Iniciado' }
]

const typeOptions = [
  { value: 'homework', label: 'Tarea / Guía' },
  { value: 'project', label: 'Proyecto' },
  { value: 'lab', label: 'Laboratorio' },
  { value: 'research', label: 'Investigación' },
  { value: 'presentation', label: 'Exposición' }
]

const typeLabel = (t: string) => typeOptions.find(o => o.value === t)?.label || t
const formatQualitative = (c?: string) => (c === 'C' ? 'C · Consolidado' : c === 'P' ? 'P · En Proceso' : c === 'I' ? 'I · Iniciado' : 'Pendiente')

const countdownBadge = (dueIso?: string) => {
  if (!dueIso) return { label: 'Sin fecha', cls: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' }
  const due = new Date(String(dueIso).slice(0, 10) + 'T00:00:00')
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diffDays = Math.round((due.getTime() - today.getTime()) / 86400000)

  if (diffDays < 0) {
    return {
      label: `Vencida (${Math.abs(diffDays)}d)`,
      cls: 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
    }
  }
  if (diffDays === 0) {
    return {
      label: 'Vence hoy',
      cls: 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
    }
  }
  if (diffDays === 1) {
    return {
      label: 'Vence mañana',
      cls: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
    }
  }
  if (diffDays <= 7) {
    return {
      label: `Faltan ${diffDays} días`,
      cls: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
    }
  }
  return {
    label: `Faltan ${diffDays} días`,
    cls: 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
  }
}

const receiptMeta = (status?: string) => {
  if (status === 'accepted') {
    return { ticks: '✓✓', label: 'Aceptada', cls: 'text-sky-600 dark:text-sky-400' }
  }
  if (status === 'viewed') {
    return { ticks: '✓✓', label: 'Vista', cls: 'text-slate-600 dark:text-slate-300' }
  }
  return { ticks: '✓', label: 'Enviada', cls: 'text-slate-400 dark:text-slate-500' }
}

const schema = z.object({
  title: z.string().trim().min(3, 'Mínimo 3 caracteres'),
  assignment_type: z.enum(['homework', 'project', 'lab', 'research', 'presentation']).default('homework'),
  due_date: z.string().min(4, 'Fecha de entrega obligatoria'),
  total_marks: z.coerce.number().min(1).max(100).default(20),
  weight_percent: z.coerce.number().min(0).max(100).default(15),
  description: z.string().optional().default('')
})

const form = useZodForm(schema, {
  title: '',
  assignment_type: 'homework',
  due_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  total_marks: 20,
  weight_percent: 15,
  description: ''
})

const filteredAssignments = computed(() => {
  const q = search.value.trim().toLowerCase()
  return assignments.value.filter(a => {
    if (filterType.value && a.assignment_type !== filterType.value) return false
    if (q && !`${a.title} ${a.subject_name || ''} ${a.class_name || ''}`.toLowerCase().includes(q)) return false
    return true
  })
})

const formatDate = (iso?: string) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' })
}

const formatDateTime = (iso?: string) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return isNaN(d.getTime())
    ? iso
    : d.toLocaleString('es-VE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

const fetchAssignments = async () => {
  loading.value = true
  try {
    const query: Record<string, any> = { $limit: 100 }
    if (authStore.userRole === 'parent' && activeStudent.value?.id) {
      query.student_id = activeStudent.value.id
    }
    const [assRes, csRes]: any = await Promise.all([
      api.service('assignments').find(query),
      canManage.value ? api.get('class-subjects').catch(() => ({ data: [] })) : Promise.resolve({ data: [] })
    ])
    assignments.value = Array.isArray(assRes) ? assRes : (assRes?.data || [])
    classSubjects.value = Array.isArray(csRes) ? csRes : (csRes?.data || [])
    if (!selectedClassSubjectId.value && classSubjects.value.length > 0) {
      selectedClassSubjectId.value = classSubjects.value[0].id
    }
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error cargando tareas')
  } finally {
    loading.value = false
  }
}

const openAssignmentDetail = async (assignment: any) => {
  detailAssignment.value = assignment
  if (!isFamilyView.value) return
  if (assignment.my_receipt?.status === 'sent' || !assignment.my_receipt) {
    try {
      const payload: Record<string, any> = {
        assignment_id: assignment.id,
        action: 'viewed'
      }
      if (authStore.userRole === 'parent' && activeStudent.value?.id) {
        payload.student_id = activeStudent.value.id
      }
      const saved: any = await api.service('assignment-receipts').create(payload)
      assignment.my_receipt = saved
    } catch (_) {}
  }
}

const acceptAssignment = async (assignment: any) => {
  accepting.value = true
  try {
    const payload: Record<string, any> = {
      assignment_id: assignment.id,
      action: 'accepted'
    }
    if (authStore.userRole === 'parent' && activeStudent.value?.id) {
      payload.student_id = activeStudent.value.id
    }
    const saved: any = await api.service('assignment-receipts').create(payload)
    assignment.my_receipt = saved
    if (detailAssignment.value?.id === assignment.id) {
      detailAssignment.value.my_receipt = saved
    }
    toast.success('Asignación aceptada. El docente y coordinación fueron notificados.')
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudo confirmar la asignación')
  } finally {
    accepting.value = false
  }
}

const openReceiptsModal = async (assignment: any) => {
  receiptsAssignment.value = assignment
  loadingReceipts.value = true
  try {
    const res: any = await api.service('assignment-receipts').find({ assignment_id: assignment.id })
    receiptsList.value = Array.isArray(res) ? res : (res?.data || [])
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error cargando confirmaciones')
  } finally {
    loadingReceipts.value = false
  }
}

const openCreateModal = () => {
  form.reset()
  if (!selectedClassSubjectId.value && classSubjects.value.length > 0) {
    selectedClassSubjectId.value = classSubjects.value[0].id
  }
  showCreateModal.value = true
}

const submitAssignment = () => {
  form.handleSubmit(async (payload) => {
    await api.service('assignments').create({
      ...payload,
      class_subject_id: selectedClassSubjectId.value
    })
    toast.success('Tarea publicada y notificada a estudiantes y representantes')
    showCreateModal.value = false
    await fetchAssignments()
  })
}

const openSubmissions = async (assignment: any) => {
  activeAssignment.value = assignment
  loadingSubs.value = true
  try {
    const res: any = await api.service('assignment-submissions').find({ assignment_id: assignment.id })
    submissions.value = Array.isArray(res) ? res : (res?.data || [])
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error cargando entregas')
  } finally {
    loadingSubs.value = false
  }
}

const gradeSubmission = async (sub: any) => {
  try {
    if (activeAssignment.value?.grading_mode === 'qualitative') {
      if (!sub.qualitative_code) {
        toast.warning('Selecciona C, P o I antes de guardar')
        return
      }
      await api.service('assignment-submissions').patch(sub.id, {
        grading_mode: 'qualitative',
        qualitative_code: sub.qualitative_code,
        pedagogical_observation: sub.pedagogical_observation || ''
      })
    } else {
      await api.service('assignment-submissions').patch(sub.id, {
        grading_mode: 'quantitative',
        marks_obtained: Number(sub.marks_obtained || 0),
        feedback: sub.feedback || ''
      })
    }
    toast.success('Entrega calificada correctamente')
    await fetchAssignments()
  } catch (err: any) {
    toast.error(err?.data?.message || 'Error al calificar entrega')
  }
}

const confirmDelete = async () => {
  if (!deleteTarget.value) return
  try {
    await api.service('assignments').remove(deleteTarget.value.id)
    toast.success('Tarea eliminada')
    deleteTarget.value = null
    await fetchAssignments()
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudo eliminar la tarea')
  }
}

watch(
  () => activeStudent.value?.id,
  () => {
    if (authStore.userRole === 'parent') fetchAssignments()
  }
)

onMounted(fetchAssignments)
</script>
