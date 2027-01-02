<template>
  <div class="space-y-6 pb-10">
    <!-- Header (hidden on print) -->
    <div class="print:hidden flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <div class="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-xs font-semibold mb-2">
          <ui-icon name="shieldCheck" size="sm" />
          <span>Acceso Universal · Comunidad Educativa</span>
        </div>
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          Marco Legal y Actas Escolares
        </h1>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Consulta de la CRBV, LOE, LOPNNA, derechos y deberes por actor, y plantillas oficiales de actas con código QR de verificación.
        </p>
      </div>
    </div>

    <!-- Tabs (hidden on print) -->
    <div class="print:hidden flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-700 pb-2">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        @click="activeTab = tab.id"
        class="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer"
        :class="activeTab === tab.id
          ? 'bg-blue-600 text-white shadow-sm'
          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60'"
      >
        <ui-icon :name="tab.icon" size="sm" />
        <span>{{ tab.label }}</span>
      </button>
    </div>

    <!-- TAB 1: Biblioteca Legal -->
    <section v-if="activeTab === 'leyes'" class="space-y-5 print:hidden">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <article
          v-for="law in legalDocs"
          :key="law.id"
          class="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-5 flex flex-col justify-between gap-4 shadow-sm"
        >
          <div class="space-y-2.5">
            <div class="flex items-start justify-between gap-3">
              <div>
                <span class="inline-block px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wide" :class="law.badgeClass">
                  {{ law.code }}
                </span>
                <h2 class="text-base font-bold text-slate-900 dark:text-white mt-1.5 leading-snug">
                  {{ law.title }}
                </h2>
              </div>
            </div>
            <p class="text-xs font-medium text-slate-500 dark:text-slate-400">
              {{ law.gazette }}
            </p>
            <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {{ law.summary }}
            </p>
            <div class="pt-1">
              <p class="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">Artículos de cabecera en el ámbito escolar:</p>
              <div class="flex flex-wrap gap-1.5">
                <span
                  v-for="art in law.keyArticles"
                  :key="art"
                  class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700/70 text-slate-700 dark:text-slate-200 text-xs font-medium"
                >
                  {{ art }}
                </span>
              </div>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
            <button
              type="button"
              @click="activeTab = 'derechos'"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 cursor-pointer"
            >
              <ui-icon name="book" size="xs" />
              Ver resumen por actor
            </button>
            <a
              v-if="law.url"
              :href="law.url"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600"
            >
              <ui-icon name="arrowRight" size="xs" />
              Consultar fuente oficial
            </a>
          </div>
        </article>
      </div>

      <!-- Estructura obligatoria del acta + Buenas prácticas -->
      <div class="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/30 p-5 space-y-4">
        <h3 class="text-base font-bold text-blue-950 dark:text-blue-200">
          Procedimiento y Buenas Prácticas para Blindar la Validez del Acta Escolar
        </h3>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-slate-700 dark:text-slate-300">
          <div class="rounded-lg bg-white dark:bg-slate-800 p-3.5 border border-blue-100 dark:border-slate-700">
            <p class="font-bold text-slate-900 dark:text-white mb-1">1. Objetividad absoluta</p>
            <p>Describa hechos observables y verificables (qué ocurrió, cuándo y cómo), evitando juicios personales o calificativos.</p>
          </div>
          <div class="rounded-lg bg-white dark:bg-slate-800 p-3.5 border border-blue-100 dark:border-slate-700">
            <p class="font-bold text-slate-900 dark:text-white mb-1">2. Sin espacios ni corrector</p>
            <p>No deje espacios en blanco ni use corrector líquido. Si hay error material, salve con: <em>«Valga lo testado: [x]. Vale: [y]»</em>.</p>
          </div>
          <div class="rounded-lg bg-white dark:bg-slate-800 p-3.5 border border-blue-100 dark:border-slate-700">
            <p class="font-bold text-slate-900 dark:text-white mb-1">3. Negativa a firmar</p>
            <p>Nunca fuerce la firma. Deje constancia al pie con un testigo institucional de que la parte leyó el acta y se negó a suscribirla.</p>
          </div>
          <div class="rounded-lg bg-white dark:bg-slate-800 p-3.5 border border-blue-100 dark:border-slate-700">
            <p class="font-bold text-slate-900 dark:text-white mb-1">4. Confidencialidad (Art. 65)</p>
            <p>Los originales se archivan en el expediente bajo resguardo de coordinación, respetando la intimidad del estudiante y su familia.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- TAB 2: Derechos, Deberes y Diferencias -->
    <section v-if="activeTab === 'derechos'" class="space-y-6 print:hidden">
      <!-- Actor cards -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div
          v-for="actor in actorsMatrix"
          :key="actor.id"
          class="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden shadow-sm flex flex-col"
        >
          <div class="px-5 py-3.5 text-white font-bold text-sm flex items-center justify-between" :class="actor.headerClass">
            <span>{{ actor.title }}</span>
            <span class="text-[11px] font-medium opacity-90">{{ actor.tag }}</span>
          </div>
          <div class="p-5 space-y-4 text-xs flex-1">
            <div>
              <p class="font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400 mb-1.5">Derechos que le amparan</p>
              <ul class="space-y-1.5 text-slate-700 dark:text-slate-300 list-disc pl-4">
                <li v-for="r in actor.rights" :key="r">{{ r }}</li>
              </ul>
            </div>
            <div>
              <p class="font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400 mb-1.5">Deberes y competencias exigibles</p>
              <ul class="space-y-1.5 text-slate-700 dark:text-slate-300 list-disc pl-4">
                <li v-for="d in actor.duties" :key="d">{{ d }}</li>
              </ul>
            </div>
          </div>
          <div class="px-5 py-3 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-400">
            <strong class="text-slate-800 dark:text-slate-200">Base legal:</strong> {{ actor.articles }}
          </div>
        </div>
      </div>

      <!-- Comparison Table: Anecdótico vs Incidencia vs Representante -->
      <div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden shadow-sm">
        <div class="px-5 py-3.5 border-b border-slate-200 dark:border-slate-700">
          <h3 class="text-sm font-bold text-slate-900 dark:text-white">
            Diferencias entre Registro Anecdótico, Acta de Incidencia y Acta con Representante
          </h3>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                <th class="p-3 border-b border-slate-200 dark:border-slate-700">Instrumento</th>
                <th class="p-3 border-b border-slate-200 dark:border-slate-700">Propósito principal</th>
                <th class="p-3 border-b border-slate-200 dark:border-slate-700">Participantes y firmas</th>
                <th class="p-3 border-b border-slate-200 dark:border-slate-700">Alcance administrativo</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-700 text-slate-600 dark:text-slate-300">
              <tr v-for="row in comparisonRows" :key="row.name">
                <td class="p-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">{{ row.name }}</td>
                <td class="p-3">{{ row.purpose }}</td>
                <td class="p-3">{{ row.participants }}</td>
                <td class="p-3">{{ row.scope }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- 5-Step procedure -->
      <div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-5 shadow-sm">
        <h3 class="text-sm font-bold text-slate-900 dark:text-white mb-4">
          Ruta de Atención y Seguimiento (5 Pasos Oficiales)
        </h3>
        <div class="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div
            v-for="(step, idx) in steps"
            :key="step.title"
            class="rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 p-3.5 text-xs space-y-1.5"
          >
            <span class="inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-600 text-white font-bold text-[11px]">
              {{ idx + 1 }}
            </span>
            <p class="font-bold text-slate-900 dark:text-white">{{ step.title }}</p>
            <p class="text-slate-600 dark:text-slate-400 leading-relaxed">{{ step.desc }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- TAB 3: Plantillas Oficiales de Actas (solo Docente, Coordinación, Control de Estudios y Dirección/Admin) -->
    <section v-if="activeTab === 'plantillas' && canEditActs" class="space-y-5">
      <!-- Template selector & editor (hidden on print) -->
      <div class="print:hidden grid grid-cols-1 lg:grid-cols-12 gap-5">
        <!-- Left: List of templates -->
        <div class="lg:col-span-4 space-y-2">
          <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 px-1">
            9 Modelos Oficiales (Guía MPPE 2026–2027)
          </p>
          <button
            v-for="tpl in actTemplates"
            :key="tpl.id"
            type="button"
            @click="selectTemplate(tpl)"
            class="w-full text-left rounded-xl border p-3.5 transition-all cursor-pointer"
            :class="selectedTemplateId === tpl.id
              ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 shadow-sm'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-300 dark:hover:border-slate-500'"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                {{ tpl.badge }}
              </span>
              <span v-if="!canEditActs" class="text-[10px] text-slate-400">Solo lectura</span>
            </div>
            <p class="text-sm font-bold text-slate-900 dark:text-white mt-1.5 leading-snug">{{ tpl.name }}</p>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">{{ tpl.shortDesc }}</p>
          </button>
        </div>

        <!-- Right: Form + Actions -->
        <div class="lg:col-span-8 space-y-4">
          <div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-5 space-y-4 shadow-sm">
            <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-3">
              <div>
                <h2 class="text-base font-bold text-slate-900 dark:text-white">{{ currentTemplate.name }}</h2>
                <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Completa los campos para generar el acta lista para imprimir con código QR de verificación.
                </p>
              </div>
              <button
                type="button"
                @click="printDocument"
                class="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-sm cursor-pointer"
              >
                <ui-icon name="fileText" size="sm" />
                Imprimir / PDF con QR
              </button>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
              <label class="space-y-1">
                <span class="font-semibold text-slate-700 dark:text-slate-300">N.º de Acta / Boleta</span>
                <input v-model="form.actNumber" :disabled="!canEditActs" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100" />
              </label>
              <label class="space-y-1">
                <span class="font-semibold text-slate-700 dark:text-slate-300">Fecha</span>
                <input v-model="form.date" :disabled="!canEditActs" type="date" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100" />
              </label>
              <label class="space-y-1">
                <span class="font-semibold text-slate-700 dark:text-slate-300">Hora</span>
                <input v-model="form.time" :disabled="!canEditActs" type="text" placeholder="10:20 a. m." class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100" />
              </label>
              <label class="space-y-1 sm:col-span-2">
                <span class="font-semibold text-slate-700 dark:text-slate-300">Docente / Profesor Guía</span>
                <input v-model="form.teacherName" :disabled="!canEditActs" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100" />
              </label>
              <label class="space-y-1">
                <span class="font-semibold text-slate-700 dark:text-slate-300">C.I. Docente</span>
                <input v-model="form.teacherDni" :disabled="!canEditActs" type="text" placeholder="V-..." class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100" />
              </label>
              <label class="space-y-1 sm:col-span-2">
                <span class="font-semibold text-slate-700 dark:text-slate-300">Estudiante(s)</span>
                <input v-model="form.studentName" :disabled="!canEditActs" type="text" placeholder="Nombres y Apellidos" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100" />
              </label>
              <label class="space-y-1">
                <span class="font-semibold text-slate-700 dark:text-slate-300">C.I. Estudiante / Grado</span>
                <input v-model="form.studentGrade" :disabled="!canEditActs" type="text" placeholder="3.er año, Secc. U" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100" />
              </label>
              <label class="space-y-1 sm:col-span-2">
                <span class="font-semibold text-slate-700 dark:text-slate-300">Representante Legal (si aplica)</span>
                <input v-model="form.parentName" :disabled="!canEditActs" type="text" placeholder="Nombres y Apellidos" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100" />
              </label>
              <label class="space-y-1">
                <span class="font-semibold text-slate-700 dark:text-slate-300">C.I. Representante</span>
                <input v-model="form.parentDni" :disabled="!canEditActs" type="text" placeholder="V-..." class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100" />
              </label>
              <label class="space-y-1 sm:col-span-3">
                <span class="font-semibold text-slate-700 dark:text-slate-300">Espacio / Lugar</span>
                <input v-model="form.place" :disabled="!canEditActs" type="text" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100" />
              </label>
              <label class="space-y-1 sm:col-span-3">
                <span class="font-semibold text-slate-700 dark:text-slate-300">Relato objetivo de los hechos / Asuntos tratados</span>
                <textarea v-model="form.facts" :disabled="!canEditActs" rows="4" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 resize-y"></textarea>
              </label>
              <label class="space-y-1 sm:col-span-3">
                <span class="font-semibold text-slate-700 dark:text-slate-300">Versión del estudiante / Planteamientos del representante (Art. 80 LOPNNA)</span>
                <textarea v-model="form.partyStatement" :disabled="!canEditActs" rows="3" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 resize-y"></textarea>
              </label>
              <label class="space-y-1 sm:col-span-3">
                <span class="font-semibold text-slate-700 dark:text-slate-300">Acuerdos, compromisos y medidas pedagógicas</span>
                <textarea v-model="form.commitments" :disabled="!canEditActs" rows="3" class="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 resize-y"></textarea>
              </label>
            </div>
          </div>
        </div>
      </div>

      <!-- Printable Official Document Sheet -->
      <div class="bg-white text-slate-900 rounded-xl border border-slate-300 shadow-sm p-8 sm:p-10 max-w-4xl mx-auto print:border-0 print:shadow-none print:p-0 print:max-w-none legal-print-sheet">
        <!-- Letterhead -->
        <div class="flex items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
          <img
            :src="resolvePhotoUrl(institution.logo_url) || '/logocolegio.png'"
            alt="Logo Colegio"
            class="w-16 h-16 object-contain flex-shrink-0"
          />
          <div class="text-center flex-1 leading-tight">
            <p class="text-[11px] font-semibold uppercase tracking-wide">República Bolivariana de Venezuela</p>
            <p class="text-[11px] font-semibold uppercase tracking-wide">Ministerio del Poder Popular para la Educación</p>
            <p class="text-sm font-extrabold uppercase mt-1">{{ institution.name || 'U.E. Colegio Santa Luisa' }}</p>
            <p class="text-xs font-bold uppercase text-blue-900 mt-1.5">{{ currentTemplate.docTitle }} N.º {{ form.actNumber || '___-2027' }}</p>
          </div>
          <div class="flex flex-col items-center flex-shrink-0">
            <img v-if="qrDataUrl" :src="qrDataUrl" alt="Código QR de verificación" class="w-16 h-16 border border-slate-200 rounded p-0.5" />
            <span class="text-[9px] font-mono text-slate-500 mt-0.5">{{ verificationCode }}</span>
          </div>
        </div>

        <!-- Body -->
        <div class="mt-6 space-y-5 text-[13px] leading-relaxed text-justify">
          <p>
            En <strong>Caracas</strong>, a los <strong>{{ formattedDateText }}</strong>, siendo las <strong>{{ form.time || '___:___' }}</strong>,
            encontrándonos en <strong>{{ form.place || 'las instalaciones del plantel' }}</strong>, durante el desarrollo del año escolar
            <strong>2026–2027</strong>, se levanta el presente instrumento conforme a la <strong>Constitución de la República Bolivariana de Venezuela</strong>,
            la <strong>Ley Orgánica de Educación (LOE)</strong>, la <strong>LOPNNA</strong> y los <strong>Acuerdos de Convivencia Escolar y Comunitaria</strong>.
          </p>

          <div>
            <h4 class="font-bold uppercase text-xs tracking-wide border-b border-slate-300 pb-1 mb-2">Identificación de los comparecientes</h4>
            <ul class="space-y-1 pl-4 list-disc text-xs">
              <li><strong>Docente / Profesor Guía:</strong> {{ form.teacherName || '____________________________' }} — C.I.: {{ form.teacherDni || 'V-____________' }}</li>
              <li><strong>Estudiante(s):</strong> {{ form.studentName || '____________________________' }} — Curso / Sección: {{ form.studentGrade || '________________' }}</li>
              <li v-if="currentTemplate.requiresParent">
                <strong>Representante Legal:</strong> {{ form.parentName || '____________________________' }} — C.I.: {{ form.parentDni || 'V-____________' }}
              </li>
            </ul>
          </div>

          <div>
            <h4 class="font-bold uppercase text-xs tracking-wide border-b border-slate-300 pb-1 mb-2">
              {{ currentTemplate.factsLabel }}
            </h4>
            <p class="whitespace-pre-line">{{ form.facts }}</p>
          </div>

          <div v-if="form.partyStatement">
            <h4 class="font-bold uppercase text-xs tracking-wide border-b border-slate-300 pb-1 mb-2">
              {{ currentTemplate.statementLabel }}
            </h4>
            <p class="whitespace-pre-line">{{ form.partyStatement }}</p>
          </div>

          <div>
            <h4 class="font-bold uppercase text-xs tracking-wide border-b border-slate-300 pb-1 mb-2">
              {{ currentTemplate.commitmentsLabel }}
            </h4>
            <p class="whitespace-pre-line">{{ form.commitments }}</p>
          </div>

          <p class="italic text-xs pt-2">
            En señal de lectura, conformidad y constancia de lo aquí asentado, firman al pie los comparecientes:
          </p>

          <!-- Signatures -->
          <div class="grid grid-cols-2 gap-10 pt-10 text-center text-xs">
            <div>
              <div class="border-t border-slate-800 pt-1.5 font-semibold">Docente / Profesor Guía</div>
              <div class="text-[11px] text-slate-600">C.I.: {{ form.teacherDni || 'V-____________' }}</div>
            </div>
            <div>
              <div class="border-t border-slate-800 pt-1.5 font-semibold">
                {{ currentTemplate.secondSigner }}
              </div>
              <div class="text-[11px] text-slate-600">
                C.I.: {{ currentTemplate.requiresParent ? (form.parentDni || 'V-____________') : 'V-____________' }}
              </div>
            </div>
            <div v-if="currentTemplate.thirdSigner" class="col-span-2 max-w-xs mx-auto w-full pt-4">
              <div class="border-t border-slate-800 pt-1.5 font-semibold">{{ currentTemplate.thirdSigner }}</div>
              <div class="text-[11px] text-slate-600">Sello de la Institución / C.I.: V-____________</div>
            </div>
          </div>

          <div class="pt-6 border-t border-dashed border-slate-300 flex items-center justify-between text-[10px] text-slate-500">
            <span>Custodia confidencial · Art. 65 LOPNNA · Generado en NexusAcademix</span>
            <span>Verificación QR: {{ verificationCode }}</span>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import QRCode from 'qrcode'
import { useAuthStore } from '~/stores/auth'
import { useInstitution } from '~/composables/useInstitution'
import { resolvePhotoUrl } from '~/composables/usePhotoUrl'

const authStore = useAuthStore()
const { institution, fetchInstitution } = useInstitution()

const activeTab = ref<'leyes' | 'derechos' | 'plantillas'>('leyes')

const currentRole = computed(() => authStore.userRole || authStore.user?.role || '')
const canEditActs = computed(() => ['admin', 'control_estudio', 'coordinator', 'teacher'].includes(currentRole.value))

const tabs = computed(() => {
  const base = [
    { id: 'leyes' as const, label: 'Leyes y Normativa', icon: 'book' },
    { id: 'derechos' as const, label: 'Derechos y Deberes', icon: 'shieldCheck' }
  ]
  if (canEditActs.value) {
    base.push({ id: 'plantillas' as const, label: 'Plantillas de Actas (QR)', icon: 'fileText' })
  }
  return base
})

const legalDocs = [
  {
    id: 'crbv',
    code: 'CRBV · 1999 / 2009',
    badgeClass: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-200',
    title: 'Constitución de la República Bolivariana de Venezuela',
    gazette: 'Gaceta Oficial Extraordinaria N.º 5.908 (19/02/2009, con Enmienda N.º 1)',
    summary: 'Consagra la educación como derecho humano y deber social fundamental, la corresponsabilidad familia-escuela-Estado y la estabilidad del ejercicio docente.',
    keyArticles: ['Art. 75', 'Art. 76', 'Art. 78', 'Art. 102', 'Art. 103', 'Art. 104', 'Art. 105'],
    url: 'https://www.tsj.gob.ve/'
  },
  {
    id: 'loe',
    code: 'LOE · 2009',
    badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200',
    title: 'Ley Orgánica de Educación',
    gazette: 'Gaceta Oficial Extraordinaria N.º 5.929 (15/08/2009)',
    summary: 'Establece los principios de cultura de paz, convivencia escolar, corresponsabilidad familiar y carácter pedagógico y restaurativo de las medidas disciplinarias.',
    keyArticles: ['Art. 4', 'Art. 15', 'Art. 17', 'Art. 20', 'Art. 21', 'Arts. 37–42', 'Disp. Trans. 1.ª (num. 10)'],
    url: 'https://venezuela.justia.com/federales/leyes-organicas/ley-organica-de-educacion/gdoc/'
  },
  {
    id: 'lopnna',
    code: 'LOPNNA · 2015',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200',
    title: 'Ley Orgánica para la Protección de Niños, Niñas y Adolescentes',
    gazette: 'Gaceta Oficial Extraordinaria N.º 6.185 (08/06/2015, Reforma Parcial)',
    summary: 'Eje rector para toda incidencia escolar: interés superior, disciplina garante, confidencialidad del expediente, derecho a opinar y ser oído, y responsabilidad de crianza.',
    keyArticles: ['Art. 8', 'Art. 32-A', 'Art. 53–57', 'Art. 65', 'Art. 80', 'Art. 91', 'Art. 93', 'Art. 358'],
    url: 'https://tugacetaoficial.com/'
  },
  {
    id: 'rgloe',
    code: 'RGLOE · MPPE',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200',
    title: 'Reglamento General de la LOE y Acuerdos de Convivencia',
    gazette: 'Normativa MPPE · Circular 006696 y Acuerdos del Plantel',
    summary: 'Regula la organización escolar, el régimen de asistencia, las actividades de superación pedagógica y los canales de mediación dentro de la institución.',
    keyArticles: ['Art. 108 (Literales)', 'Régimen de Asistencia', 'Circular 006696', 'Acuerdos Internos'],
    url: ''
  }
]

const actorsMatrix = [
  {
    id: 'student',
    title: 'Estudiantes',
    tag: 'Sujetos de derecho',
    headerClass: 'bg-blue-700',
    rights: [
      'Recibir educación integral, gratuita y de calidad.',
      'Opinar y ser oído antes de cualquier decisión que le afecte (Art. 80 LOPNNA).',
      'Debido proceso, defensa y trato digno (sin maltrato físico ni psicológico).',
      'Confidencialidad sobre su expediente y vida privada (Art. 65 LOPNNA).'
    ],
    duties: [
      'Estudiar y cumplir con las actividades evaluativas.',
      'Asistir con puntualidad y justificar inasistencias.',
      'Respetar a docentes, personal, compañeros y normas de convivencia.',
      'Cuidar las instalaciones, equipos y bienes del plantel.'
    ],
    articles: 'CRBV Arts. 78, 102, 103 · LOE Arts. 4, 15, 21; Disp. Trans. 1.ª (num. 10) · LOPNNA Arts. 8, 53, 55, 57, 65, 80, 93.'
  },
  {
    id: 'teacher',
    title: 'Docentes / Profesores Guía',
    tag: 'Autoridad pedagógica',
    headerClass: 'bg-indigo-700',
    rights: [
      'Estabilidad laboral, remuneración justa y seguridad social.',
      'Formación permanente, actualización y profesionalización.',
      'Respeto a su integridad moral, física y autoridad pedagógica.',
      'Libertad de cátedra dentro de los planes oficiales.'
    ],
    duties: [
      'Orientar, guiar y acompañar integralmente al estudiante.',
      'Planificar y evaluar de manera justa, continua y transparente.',
      'Garantizar la protección integral del estudiante dentro del plantel.',
      'Mantener comunicación respetuosa y levantar registros objetivos.'
    ],
    articles: 'CRBV Arts. 104, 105 · LOE Arts. 37–42 · LOPNNA Arts. 32-A, 56, 57, 91.'
  },
  {
    id: 'parent',
    title: 'Padres y Representantes',
    tag: 'Corresponsabilidad',
    headerClass: 'bg-emerald-700',
    rights: [
      'Ser informado periódicamente sobre rendimiento y conducta.',
      'Participar activamente en los Consejos Educativos y comités.',
      'Ser escuchado y atendido con respeto por docentes y directivos.',
      'Revisar y conocer las evaluaciones y actas de su representado.'
    ],
    duties: [
      'Ejercer activamente la responsabilidad de crianza y supervisión diaria.',
      'Garantizar la inscripción y asistencia regular a clases.',
      'Atender puntualmente las citaciones y convocatorias del plantel.',
      'Respetar al personal docente y cumplir los Acuerdos de Convivencia.'
    ],
    articles: 'CRBV Arts. 75, 76 · LOE Arts. 17, 20 · LOPNNA Arts. 5, 54, 55, 358, 359.'
  }
]

const comparisonRows = [
  {
    name: 'Registro Anecdótico',
    purpose: 'Observación descriptiva cotidiana de conductas, avances o eventos puntuales en clase.',
    participants: 'Uso exclusivo del docente o profesor guía. No requiere firma del estudiante ni del representante.',
    scope: 'Insumo pedagógico interno que sirve de base para redactar actas si la situación persiste.'
  },
  {
    name: 'Acta de Incidencia Escolar',
    purpose: 'Dejar constancia formal de un hecho específico de convivencia o rendimiento y recoger la versión del estudiante.',
    participants: 'Docente o autoridad educativa y estudiante(s) involucrado(s). Puede incluir testigos si aplica.',
    scope: 'Respaldo formal en el expediente del estudiante; sustenta la citación al representante.'
  },
  {
    name: 'Acta con Representante',
    purpose: 'Notificar a la familia, analizar causas, pactar compromisos corresponsables o evaluar su avance.',
    participants: 'Docente / Coordinador, representante legal y, cuando sea pertinente, el estudiante.',
    scope: 'Documento vinculante de corresponsabilidad familia-escuela; habilita derivación a Orientación o Defensoría.'
  }
]

const steps = [
  { title: 'Atención inmediata', desc: 'Intervención serena para resguardar la integridad y anotar brevemente en el registro anecdótico.' },
  { title: 'Escucha activa y acta', desc: 'Conversación privada sin coacción, versión libre del estudiante y redacción del Acta de Incidencia.' },
  { title: 'Citación formal', desc: 'Boleta formal al representante con día, hora, lugar y motivo general, dejando constancia de recepción.' },
  { title: 'Entrevista y acuerdos', desc: 'Exposición objetiva, escucha a la familia y firma de compromisos con fecha de revisión.' },
  { title: 'Seguimiento o derivación', desc: 'Verificación de avances; cierre positivo o remisión a Orientación, Coordinación o Defensoría.' }
]

interface ActTemplate {
  id: string
  badge: string
  name: string
  docTitle: string
  shortDesc: string
  requiresParent: boolean
  factsLabel: string
  statementLabel: string
  commitmentsLabel: string
  secondSigner: string
  thirdSigner?: string
  defaultFacts: string
  defaultStatement: string
  defaultCommitments: string
}

const actTemplates: ActTemplate[] = [
  {
    id: 'incidencia_equipos',
    badge: 'Modelo 1',
    name: 'Incidencia por Uso Inadecuado de Equipos',
    docTitle: 'ACTA DE INCIDENCIA ESCOLAR',
    shortDesc: 'Laboratorio de Informática o bienes tecnológicos.',
    requiresParent: false,
    factsLabel: 'Relato objetivo de los hechos',
    statementLabel: 'Versión del estudiante (Derecho a ser oído · Art. 80 LOPNNA)',
    commitmentsLabel: 'Compromisos y medidas pedagógicas',
    secondSigner: 'Estudiante',
    defaultFacts: 'Durante la ejecución de la actividad práctica guiada, el docente observó que el estudiante desconectó sin autorización el cable de red de la estación de trabajo asignada y manipuló configuraciones del sistema operativo, ocasionando la interrupción temporal de la actividad de dos compañeros cercanos.',
    defaultStatement: 'El estudiante expresó de manera libre y voluntaria su versión de lo ocurrido, reconociendo que debió avisar al docente antes de intervenir los cables o la configuración del equipo.',
    defaultCommitments: '1. Notificar de inmediato al docente ante cualquier falla técnica o incidencia en las estaciones de trabajo.\n2. Cumplir estrictamente las normas de uso y resguardo de equipos contempladas en los Acuerdos de Convivencia.\n3. Informar al representante legal para el acompañamiento formativo correspondiente (Art. 358 LOPNNA).'
  },
  {
    id: 'incidencia_inasistencia',
    badge: 'Modelo 2',
    name: 'Incidencia Académica y Asistencia',
    docTitle: 'ACTA DE INCIDENCIA ACADÉMICA Y ASISTENCIA',
    shortDesc: 'Inasistencias reiteradas y evaluaciones pendientes.',
    requiresParent: false,
    factsLabel: 'Relato objetivo de los hechos',
    statementLabel: 'Versión del estudiante (Derecho a ser oído · Art. 80 LOPNNA)',
    commitmentsLabel: 'Compromisos y medidas pedagógicas',
    secondSigner: 'Estudiante',
    defaultFacts: 'Al revisar el registro diario de asistencia y el control de evaluaciones del momento pedagógico en curso, se constató que el estudiante acumula inasistencias no justificadas y mantiene actividades evaluativas pendientes previstas en el plan de evaluación socializado al inicio del lapso.',
    defaultStatement: 'El estudiante manifestó los motivos de sus ausencias y la situación respecto a las actividades atrasadas.',
    defaultCommitments: '1. Consignar ante Coordinación y el docente los justificativos médicos o escritos emitidos por su representante legal (RGLOE).\n2. Cumplir con el cronograma especial de nivelación y entrega de las actividades pendientes.\n3. Emitir boleta de citación formal al representante legal para analizar en conjunto la regularidad de asistencia.'
  },
  {
    id: 'incidencia_convivencia',
    badge: 'Modelo 3',
    name: 'Conflicto Interpersonal / Agresión',
    docTitle: 'ACTA DE INCIDENCIA DE CONVIVENCIA ESCOLAR',
    shortDesc: 'Mediación ante conflicto o falta entre estudiantes.',
    requiresParent: false,
    factsLabel: 'Relato objetivo de los hechos',
    statementLabel: 'Versión de los estudiantes (Derecho a ser oído · Art. 80 LOPNNA)',
    commitmentsLabel: 'Acuerdos restaurativos y procedimiento',
    secondSigner: 'Coordinador(a) Pedagógico(a)',
    thirdSigner: 'Estudiantes comparecientes',
    defaultFacts: 'Durante la transición entre bloques de clase, se produjo un intercambio verbal elevado entre los estudiantes identificados, en el cual el docente de guardia intervino de inmediato para separar a las partes, verificar su integridad física y trasladarlos a Coordinación para atender la situación mediante el diálogo.',
    defaultStatement: 'Estudiante A y Estudiante B expresaron libremente sus versiones respecto al origen del conflicto.',
    defaultCommitments: '1. Reconocer que toda diferencia interpersonal debe canalizarse pacíficamente mediante la mediación docente (LOE).\n2. Ofrecer disculpas mutuas y comprometerse a abstenerse de conductas hostiles o represalias.\n3. Convocar de manera individual a los representantes legales y remitir seguimiento a Orientación.'
  },
  {
    id: 'incidencia_grupal',
    badge: 'Modelo 4',
    name: 'Incidencia Grupal en el Aula',
    docTitle: 'ACTA DE INCIDENCIA GRUPAL',
    shortDesc: 'Alteración colectiva del orden durante la clase.',
    requiresParent: false,
    factsLabel: 'Relato objetivo de los hechos',
    statementLabel: 'Versión de los estudiantes (Derecho a ser oído · Art. 80 LOPNNA)',
    commitmentsLabel: 'Compromisos grupales y acciones formativas',
    secondSigner: 'Vocero(s) del grupo',
    defaultFacts: 'Durante la explicación de los contenidos de la unidad didáctica, los estudiantes involucrados mantuvieron conversaciones en voz alta y desatendieron los llamados de atención realizados por el docente, interrumpiendo el desarrollo normal de la clase.',
    defaultStatement: 'Escuchados de forma ordenada, los estudiantes expusieron su versión reconociendo cómo afectó el ambiente de aprendizaje.',
    defaultCommitments: '1. Respetar los acuerdos internos de silencio activo, permanencia en el puesto y resguardo de teléfonos móviles.\n2. Presentar en la próxima sesión una síntesis reflexiva sobre los deberes estudiantiles.\n3. De registrarse reincidencia, se procederá a la citación formal de los representantes legales.'
  },
  {
    id: 'entrevista_representante',
    badge: 'Modelo 5',
    name: 'Entrevista Inicial con Representante',
    docTitle: 'ACTA DE ENTREVISTA CON REPRESENTANTE',
    shortDesc: 'Reunión formal y compromisos corresponsables.',
    requiresParent: true,
    factsLabel: 'Asuntos tratados',
    statementLabel: 'Planteamientos y observaciones del representante',
    commitmentsLabel: 'Acuerdos y compromisos corresponsables (Art. 17 LOE y Art. 358 LOPNNA)',
    secondSigner: 'Representante Legal',
    defaultFacts: '1. Se presentó al representante legal el informe detallado de asistencia y rendimiento académico del estudiante.\n2. Se dio lectura al Acta de Incidencia correspondiente, explicando el marco formativo previsto en los Acuerdos de Convivencia.',
    defaultStatement: 'El representante legal expresó sus observaciones y disposición para fortalecer el acompañamiento diario en el hogar.',
    defaultCommitments: '1. Revisar diariamente el cuaderno y la planificación semanal del estudiante.\n2. Consignar oportuna y formalmente los justificativos en caso de inasistencias.\n3. Cumplir el cronograma de nivelación y fijar reunión de seguimiento en la fecha acordada.'
  },
  {
    id: 'seguimiento_representante',
    badge: 'Modelo 6',
    name: 'Reunión de Seguimiento con Representante',
    docTitle: 'ACTA DE SEGUIMIENTO CON REPRESENTANTE',
    shortDesc: 'Verificación de cumplimiento de acuerdos previos.',
    requiresParent: true,
    factsLabel: 'Evaluación de los compromisos previos',
    statementLabel: 'Observaciones de la familia y del equipo docente',
    commitmentsLabel: 'Determinación y nuevos acuerdos de seguimiento',
    secondSigner: 'Representante Legal',
    thirdSigner: 'Coordinador(a) Pedagógico(a)',
    defaultFacts: '1. Asistencia y puntualidad: Se verificó la asistencia regular del estudiante durante las últimas dos semanas.\n2. Rendimiento académico: Se revisó la entrega de actividades pendientes.\n3. Convivencia escolar: Se evaluó la disposición al trabajo colaborativo y ausencia de nuevas incidencias.',
    defaultStatement: 'La familia y el equipo docente destacaron los avances observados y aspectos por reforzar.',
    defaultCommitments: '1. Se deja constancia del cumplimiento favorable (o parcial) de los acuerdos suscritos previamente.\n2. Mantener el acompañamiento diario y monitoreo ordinario a través del profesor guía.'
  },
  {
    id: 'boleta_citacion',
    badge: 'Anexo',
    name: 'Boleta de Citación Formal',
    docTitle: 'BOLETA DE CITACIÓN FORMAL AL REPRESENTANTE LEGAL',
    shortDesc: 'Convocatoria formal previa al acta con representante.',
    requiresParent: true,
    factsLabel: 'Motivo de la convocatoria',
    statementLabel: '',
    commitmentsLabel: 'Indicaciones de asistencia',
    secondSigner: 'Recibido por el Representante',
    thirdSigner: 'Coordinación / Dirección',
    defaultFacts: 'De conformidad con el artículo 17 de la Ley Orgánica de Educación, el artículo 358 de la LOPNNA y los Acuerdos de Convivencia Escolar y Comunitaria de nuestra institución, se le convoca con carácter obligatorio a una entrevista pedagógica para tratar asuntos relacionados con el seguimiento académico y de convivencia de su representado(a).',
    defaultStatement: '',
    defaultCommitments: 'Se agradece su puntual asistencia en beneficio de la formación integral del estudiante. En caso de no poder asistir en la fecha indicada, favor comunicarse previamente con Coordinación.'
  },
  {
    id: 'circular_006696',
    badge: 'Circular 006696',
    name: 'Acta de Superación Pedagógica (Circular 006696)',
    docTitle: 'ACTA DE APLICACIÓN DE LA CIRCULAR 006696 (ART. 112 RGLOE)',
    shortDesc: 'Activación cuando ≥ 30 % de la sección resulta aplazado.',
    requiresParent: false,
    factsLabel: 'Datos estadísticos y activación normativa (Regla del 30 %)',
    statementLabel: 'Estrategias de retroalimentación y superación pedagógica',
    commitmentsLabel: 'Resultados y constancia de cierre',
    secondSigner: 'Coordinador(a) de Evaluación / Pedagógico(a)',
    thirdSigner: 'Dirección del Plantel / Control de Estudios',
    defaultFacts: 'Conforme a la Circular N.º 006696 del 22 de agosto de 2012 (MPPE) y al Artículo 112 del Reglamento General de la Ley Orgánica de Educación (RGLOE), se deja constancia de que en la evaluación correspondiente al área/asignatura [Asignatura], cursada por [N.º] estudiantes de [Año/Sección], resultaron aplazados [N.º] estudiantes ([XX %] ≥ 30 %), activándose el proceso obligatorio de superación pedagógica y remediales.',
    defaultStatement: 'Se planificaron sesiones de retroalimentación y refuerzo previo a la segunda oportunidad evaluativa:\n1. Repaso guiado de competencias y contenidos teóricos-prácticos no consolidados.\n2. Taller remedial / actividad de superación pedagógica con instrumento de evaluación socializado.\n3. Aplicación de la segunda evaluación en fecha [DD/MM/2027].',
    defaultCommitments: 'Se consigna en Control de Estudios y Coordinación el cuadro de calificaciones antes y después de la aplicación de la Circular 006696, dejando constancia de los estudiantes aprobados y aquellos que requieren seguimiento adicional o derivación.'
  },
  {
    id: 'prueba_recuperacion',
    badge: 'Recuperación',
    name: 'Acta de Prueba de Recuperación / Revisión',
    docTitle: 'ACTA DE PRUEBA DE RECUPERACIÓN / REVISIÓN PEDAGÓGICA',
    shortDesc: 'Registro individual de calificación previa y nueva nota.',
    requiresParent: true,
    factsLabel: 'Motivo y situación académica previa',
    statementLabel: 'Actividades de refuerzo y versión del estudiante (Art. 80 LOPNNA)',
    commitmentsLabel: 'Calificación obtenida y acuerdos de prosecución',
    secondSigner: 'Estudiante',
    thirdSigner: 'Coordinador(a) / Control de Estudios',
    defaultFacts: 'En cumplimiento del Reglamento General de la LOE y las orientaciones del MPPE, se aplica la presente actividad / prueba de recuperación en el área [Asignatura] correspondiente al [Momento / Revisión], luego de haberse registrado una calificación previa de [XX / 20 pts].',
    defaultStatement: 'El estudiante asistió a las actividades remediales previas, recibió retroalimentación sobre los indicadores no consolidados y manifestó conformidad con las condiciones e instrumento de evaluación aplicado.',
    defaultCommitments: '1. Calificación previa: [XX / 20 pts] · Calificación obtenida en recuperación: [XX / 20 pts].\n2. La nota definitiva se asienta en el registro oficial de Control de Estudios conforme a la normativa vigente.\n3. El representante legal queda notificado para continuar el acompañamiento en el hogar.'
  }
]

const selectedTemplateId = ref(actTemplates[0].id)
const currentTemplate = computed(() => actTemplates.find(t => t.id === selectedTemplateId.value) || actTemplates[0])

const today = new Date().toISOString().slice(0, 10)
const form = ref({
  actNumber: '001-2027',
  date: today,
  time: '10:20 a. m.',
  place: 'Laboratorio de Informática / Coordinación',
  teacherName: authStore.user?.full_name || authStore.user?.name || '',
  teacherDni: '',
  studentName: '',
  studentGrade: '',
  parentName: '',
  parentDni: '',
  facts: actTemplates[0].defaultFacts,
  partyStatement: actTemplates[0].defaultStatement,
  commitments: actTemplates[0].defaultCommitments
})

function selectTemplate(tpl: ActTemplate) {
  selectedTemplateId.value = tpl.id
  form.value.facts = tpl.defaultFacts
  form.value.partyStatement = tpl.defaultStatement
  form.value.commitments = tpl.defaultCommitments
}

const formattedDateText = computed(() => {
  if (!form.value.date) return '___ de _________ de 2027'
  const [y, m, d] = form.value.date.split('-').map(Number)
  const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
  return `${d} días del mes de ${months[(m || 1) - 1]} de ${y}`
})

const verificationCode = computed(() => {
  const cleanNum = (form.value.actNumber || '001').replace(/[^A-Z0-9]/gi, '').toUpperCase()
  return `ACTA-${selectedTemplateId.value.slice(0, 3).toUpperCase()}-${cleanNum}`
})

const qrDataUrl = ref('')

async function updateQr() {
  try {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://preview-aiq6--school-management.amplify.app'
    const payload = `${origin}/marco-legal?verify=${encodeURIComponent(verificationCode.value)}&date=${encodeURIComponent(form.value.date)}`
    qrDataUrl.value = await QRCode.toDataURL(payload, { width: 140, margin: 1 })
  } catch {
    qrDataUrl.value = ''
  }
}

function printDocument() {
  if (typeof window !== 'undefined') window.print()
}

watch([verificationCode, () => form.value.date], () => {
  updateQr()
})

onMounted(() => {
  fetchInstitution()
  updateQr()
})
</script>

<style scoped>
@media print {
  .legal-print-sheet {
    page-break-inside: avoid;
    font-size: 12px;
  }
}
</style>
