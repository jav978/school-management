<template>
  <div class="min-h-screen pb-16 font-sans bg-slate-100/70 dark:bg-[#0B1120] transition-colors print:bg-white print:p-0">

    <!-- ============================================================ -->
    <!-- SCREEN ONLY: Editorial Control Bar (Hidden on Print)         -->
    <!-- ============================================================ -->
    <div class="print:hidden max-w-[1080px] mx-auto px-3.5 sm:px-4 pt-5 space-y-3.5 mb-6">
      <div class="p-4 sm:p-5 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs space-y-4">
        <!-- Row 1: Back + Title + Enrollment Mode Toggle -->
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div class="flex items-center gap-3 min-w-0">
            <NuxtLink
              to="/students"
              class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center justify-center flex-shrink-0 transition-colors cursor-pointer"
              title="Volver a Estudiantes"
            >
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </NuxtLink>
            <div class="min-w-0">
              <h1 class="text-lg sm:text-xl font-semibold font-display text-slate-900 dark:text-white tracking-tight truncate">
                Planilla Oficial de Inscripción y Matrícula
              </h1>
              <p class="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {{ institution.name || 'Institución Educativa' }} · Año Escolar {{ institution.academic_year_label || '2026–2027' }} ·
                {{ isFirstTime ? 'Expediente Completo Nuevo Ingreso (4 páginas)' : 'Actualización Alumno Regular (2 páginas)' }}
              </p>
            </div>
          </div>

          <!-- Modalidad Toggle: Nuevo Ingreso vs Regular -->
          <div class="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start lg:self-auto">
            <button
              type="button"
              @click="form.enrollment_type = 'nuevo_ingreso'"
              :class="[
                isFirstTime
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs font-semibold border border-slate-200/80 dark:border-slate-700'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 border border-transparent',
                'px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer whitespace-nowrap'
              ]"
            >
              Nuevo Ingreso (1ra vez · 4 pág.)
            </button>
            <button
              type="button"
              @click="form.enrollment_type = 'regular'"
              :class="[
                !isFirstTime
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs font-semibold border border-slate-200/80 dark:border-slate-700'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 border border-transparent',
                'px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer whitespace-nowrap'
              ]"
            >
              Alumno Regular (2 pág.)
            </button>
          </div>
        </div>

        <!-- Row 2: Existing Student Selector + Export & Save Controls -->
        <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
          <div v-if="registeredStudents.length > 0" class="w-full sm:w-auto sm:min-w-[260px]">
            <select
              v-model="selectedStudentId"
              @change="loadStudentData(selectedStudentId)"
              class="w-full px-3 py-2 text-xs font-medium rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="">-- Cargar expediente existente para transcribir o actualizar --</option>
              <option v-for="s in registeredStudents" :key="s.id" :value="s.id">
                {{ s.student_id || ('EST-' + s.id) }} — {{ s.last_name }}, {{ s.first_name }}
              </option>
            </select>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <!-- Blank PDF for Manual Filling -->
            <button
              type="button"
              @click="downloadPdf(true)"
              :disabled="isGeneratingPdf"
              class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer disabled:opacity-50"
              title="Descargar PDF oficial en blanco listo para imprimir y llenar a bolígrafo"
            >
              <span v-if="isGeneratingPdf" class="animate-spin w-3 h-3 border-2 border-slate-500 border-t-transparent rounded-full" />
              <ui-icon v-else name="fileText" size="xs" />
              <span>PDF en Blanco (Manual)</span>
            </button>

            <!-- Filled Digital PDF -->
            <button
              type="button"
              @click="downloadPdf(false)"
              :disabled="isGeneratingPdf"
              class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 transition-colors cursor-pointer disabled:opacity-50"
              title="Descargar PDF oficial con todos los datos y fotos incrustadas"
            >
              <span v-if="isGeneratingPdf" class="animate-spin w-3 h-3 border-2 border-current border-t-transparent rounded-full" />
              <ui-icon v-else name="download" size="xs" />
              <span>Descargar PDF (Con Datos)</span>
            </button>

            <!-- Print -->
            <button
              type="button"
              @click="printClean"
              class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              <ui-icon name="print" size="xs" />
              <span>Imprimir</span>
            </button>

            <!-- Save to Database -->
            <button
              type="button"
              @click="saveEnrollment"
              :disabled="isSaving"
              class="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl cursor-pointer disabled:opacity-50"
            >
              <span v-if="isSaving" class="animate-spin inline-block w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full" />
              <ui-icon v-else name="check" size="xs" />
              <span>{{ isSaving ? 'Guardando...' : 'Guardar en Sistema' }}</span>
            </button>

            <button
              type="button"
              @click="resetForm"
              class="px-2.5 py-2 text-xs font-medium rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Limpiar
            </button>
          </div>
        </div>
      </div>

      <!-- Workflow Guidance Strip -->
      <div class="px-4 py-3 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2.5">
        <ui-icon name="info" size="sm" class="text-slate-500 flex-shrink-0 mt-0.5" />
        <p class="leading-relaxed">
          <strong class="text-slate-800 dark:text-slate-100">Flujo Dual Digital + Manual:</strong>
          Entregue el <strong>PDF en Blanco</strong> a representantes sin computadora (incluye recuadros 3×4 cm para fotos físicas y casillas de marcado a mano) y luego transcriba aquí los datos y adjunte las fotos digitales del estudiante, padres y persona autorizada de retiro.
        </p>
      </div>
    </div>

    <!-- ============================================================ -->
    <!-- MASTER PRINTABLE DOCUMENT (2 Pages Regular / 4 Pages Nuevo)  -->
    <!-- ============================================================ -->
    <div id="printable-enrollment-document" class="max-w-[1080px] mx-auto px-3.5 sm:px-4 print:p-0 print:m-0 print:max-w-none space-y-8 print:space-y-0">

      <!-- ############################################################ -->
      <!-- PÁGINA 1: ANVERSO — ALUMNO, PADRES, RETIRO Y DOMICILIO       -->
      <!-- ############################################################ -->
      <div class="page-sheet bg-white text-slate-900 shadow-sm print:shadow-none rounded-2xl print:rounded-none p-5 sm:p-8 border border-slate-200 print:border-none">

        <!-- INSTITUTIONAL WHITE-LABEL HEADER -->
        <div class="border-b-2 border-slate-900 pb-3 mb-4">
          <div class="flex items-center justify-between gap-3">
            <div class="w-18 h-18 sm:w-20 sm:h-20 flex-shrink-0 flex items-center justify-center p-1 border border-slate-300 print:border-black rounded-xl">
              <img :src="resolvePhotoUrl(institution.logo_url) || '/logocolegio.png'" :alt="institution.name || 'Logo Institucional'" class="w-full h-full object-contain" />
            </div>

            <div class="flex-1 text-center leading-tight min-w-0">
              <p class="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-700 print:text-black">
                REPÚBLICA BOLIVARIANA DE VENEZUELA<br />
                MINISTERIO DEL PODER POPULAR PARA LA EDUCACIÓN
              </p>
              <h2 class="text-sm sm:text-lg font-black font-display text-slate-900 print:text-black mt-0.5 tracking-wide uppercase">
                {{ institution.legal_name || institution.name || 'U.E. COLEGIO "SANTA LUISA"' }}
              </h2>
              <p class="text-[9px] font-semibold text-slate-700 print:text-black mb-1">
                R.I.F. {{ institution.rif || 'J-12345678-9' }} • Código DEA: {{ institution.dea_code || 'S0000D0101' }}
              </p>
              <div class="inline-block mt-0.5 px-3 py-0.5 rounded-full bg-slate-100 print:bg-transparent border border-slate-300 print:border-black">
                <span class="text-[9.5px] font-black uppercase tracking-wider text-slate-900 print:text-black">
                  PLANILLA OFICIAL DE INSCRIPCIÓN — {{ isFirstTime ? 'NUEVO INGRESO (1RA VEZ)' : 'ALUMNO REGULAR' }} (PÁG. 1/{{ totalPages }})
                </span>
              </div>
            </div>

            <!-- Student 3x4 Photo Frame -->
            <div class="w-22 h-28 sm:w-24 sm:h-32 flex-shrink-0 border-2 border-dashed border-slate-400 print:border-black rounded-lg flex flex-col items-center justify-center text-center p-1 bg-slate-50 print:bg-white relative overflow-hidden">
              <img
                v-if="form.student.photo_url"
                :src="resolvePreview(form.student.photo_url)"
                alt="Foto del Estudiante"
                class="w-full h-full object-cover rounded"
              />
              <div v-else class="text-[8px] font-bold text-slate-500 print:text-black uppercase leading-tight">
                <span>FOTO CARNET</span>
                <span class="block text-[7px] font-normal mt-0.5">ESTUDIANTE (3×4 cm)</span>
              </div>
            </div>
          </div>

          <div class="flex flex-wrap justify-between items-center gap-2 text-[9px] font-bold uppercase text-slate-700 print:text-black mt-2 pt-1.5 border-t border-slate-200 print:border-black">
            <div>GESTIÓN ESCOLAR: <span class="font-black text-slate-900">{{ institution.academic_year_label || '2026–2027' }}</span></div>
            <div>FECHA DE REGISTRO: <span class="font-black text-slate-900 tabular-nums">{{ currentDateFormatted }}</span></div>
            <div>NOTA: <span class="font-semibold">TODAS LAS PREGUNTAS SON IMPORTANTES — NO DEJAR LÍNEAS EN BLANCO</span></div>
          </div>
        </div>

        <!-- Student Photo Upload (Screen Only) -->
        <div class="print:hidden mb-4 p-3 bg-slate-50 rounded-xl border border-slate-200">
          <UiAvatarUpload
            v-model="form.student.photo_url"
            v-model:stage="form.student.photo_stage"
            label="Foto Carnet Digital del Estudiante (3×4 cm — se incrusta automáticamente en el PDF)"
            :show-stage-selector="true"
            :force-light="true"
          />
        </div>

        <!-- SECCIÓN A: DATOS DEL ALUMNO -->
        <div class="mb-3.5 border border-slate-300 print:border-black rounded-xl overflow-hidden">
          <div class="bg-slate-900 text-white px-3 py-1.5 flex justify-between items-center">
            <span class="text-[10px] font-bold uppercase tracking-wider">A. Datos del Alumno</span>
            <span class="text-[9px] text-slate-300 font-mono">C.I. / C.E.: {{ form.student.national_id || 'S/N' }}</span>
          </div>

          <div class="p-3 grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
            <div class="sm:col-span-2">
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">1. Apellidos (Según C.I. / Partida) *</label>
              <input v-model="form.student.last_name" type="text" placeholder="Ej: VASQUEZ MADRID" class="w-full border border-slate-300 rounded font-semibold uppercase" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">2. Nombres (Según C.I. / Partida) *</label>
              <input v-model="form.student.first_name" type="text" placeholder="Ej: JOSE ALEJANDRO" class="w-full border border-slate-300 rounded font-semibold uppercase" />
            </div>

            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">3. Lugar de Nacimiento</label>
              <input v-model="form.student.birth_place" type="text" placeholder="Ciudad" class="w-full border border-slate-300 rounded uppercase" />
            </div>
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Parroquia</label>
              <input v-model="form.student.birth_parish" type="text" placeholder="Ej: Santa Rosalía" class="w-full border border-slate-300 rounded uppercase" />
            </div>
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Municipio</label>
              <input v-model="form.student.birth_municipality" type="text" placeholder="Ej: Libertador" class="w-full border border-slate-300 rounded uppercase" />
            </div>
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">4. Estado / 5. País</label>
              <div class="grid grid-cols-2 gap-1">
                <input v-model="form.student.birth_state" type="text" placeholder="Estado" class="w-full border border-slate-300 rounded uppercase" />
                <input v-model="form.student.birth_country" type="text" placeholder="VENEZUELA" class="w-full border border-slate-300 rounded uppercase" />
              </div>
            </div>

            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">6. Fecha de Nacimiento *</label>
              <input v-model="form.student.date_of_birth" type="date" class="w-full border border-slate-300 rounded tabular-nums" />
            </div>
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Edad (Calculada · Solo vista)</label>
              <div class="px-2.5 py-1.5 border border-slate-200 bg-slate-100 rounded text-[11px] font-bold text-slate-800 tabular-nums select-none">
                {{ studentAgeLabel }}
              </div>
            </div>
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Sexo *</label>
              <select v-model="form.student.gender" class="w-full border border-slate-300 rounded cursor-pointer font-semibold">
                <option value="" disabled>Seleccione...</option>
                <option value="female">Femenino</option>
                <option value="male">Masculino</option>
              </select>
            </div>
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Pasaporte Nº (si aplica)</label>
              <input v-model="form.student.passport_number" type="text" placeholder="Opcional" class="w-full border border-slate-300 rounded font-mono uppercase" />
            </div>

            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">7. Cédula / C.E. (V / E / P)</label>
              <div class="flex items-center gap-1">
                <div class="flex gap-0.5 print:hidden">
                  <button v-for="dt in ['V', 'E', 'P']" :key="dt" type="button" @click="form.student.doc_type = dt" :class="['w-5 h-5 rounded text-[9px] font-bold border cursor-pointer', form.student.doc_type === dt ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-300']">{{ dt }}</button>
                </div>
                <input v-model="form.student.national_id" @input="form.student.national_id = digitsOnly(form.student.national_id, 15)" type="text" inputmode="numeric" placeholder="Solo dígitos" class="flex-1 border border-slate-300 rounded font-mono font-bold tabular-nums" />
              </div>
            </div>
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">8. Grado / Año a Inscribir *</label>
              <select v-model="form.student.grade" class="w-full border border-slate-300 rounded font-bold cursor-pointer">
                <option value="" disabled>Seleccione grado...</option>
                <option v-for="g in canonicalGrades" :key="g" :value="g">{{ g }}</option>
              </select>
            </div>
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Sección</label>
              <select v-model="form.student.section" class="w-full border border-slate-300 rounded cursor-pointer">
                <option value="U">Única</option>
                <option value="A">Sección A</option>
                <option value="B">Sección B</option>
                <option value="C">Sección C</option>
              </select>
            </div>
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Código Matrícula (ID)</label>
              <input v-model="form.student.student_id" type="text" placeholder="SL-2627-001" class="w-full border border-slate-300 rounded font-mono font-bold uppercase" />
            </div>

            <div class="sm:col-span-2">
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">9. Apellidos y Nombres del Responsable Económico</label>
              <input v-model="form.student.economic_responsible_name" type="text" placeholder="Nombre completo" class="w-full border border-slate-300 rounded uppercase" />
            </div>
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">10. Ocupación</label>
              <input v-model="form.student.economic_responsible_occupation" type="text" placeholder="Ocupación / Cargo" class="w-full border border-slate-300 rounded uppercase" />
            </div>
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">11. Nivel de Estudio</label>
              <select v-model="form.student.economic_responsible_education" class="w-full border border-slate-300 rounded cursor-pointer">
                <option value="">Seleccione...</option>
                <option value="Primaria">Primaria</option>
                <option value="Bachiller">Bachiller</option>
                <option value="TSU">TSU</option>
                <option value="Universitario">Universitario</option>
                <option value="Postgrado">Postgrado</option>
              </select>
            </div>

            <div class="sm:col-span-4">
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">12. Apellidos y Nombres de Hermanos en este Plantel y Grado a Cursar (Control Administrativo)</label>
              <input v-model="form.student.siblings_in_school" type="text" placeholder="Ej: SANTIAGO VASQUEZ — 3er Grado (o 'Ninguno')" class="w-full border border-slate-300 rounded uppercase" />
            </div>
          </div>
        </div>

        <!-- SECCIÓN B: DATOS DE LOS PADRES Y TERCERO AUTORIZADO (CON FOTOS 3x4) -->
        <div class="mb-3.5 border border-slate-300 print:border-black rounded-xl overflow-hidden">
          <div class="bg-slate-900 text-white px-3 py-1.5 flex justify-between items-center">
            <span class="text-[10px] font-bold uppercase tracking-wider">B. Datos de los Padres y Control Biométrico de Retiro</span>
            <span class="text-[9px] text-slate-300 uppercase">Verificación Facial en Portería</span>
          </div>

          <div class="p-3 space-y-3 text-xs">
            <!-- PADRE -->
            <div class="p-2.5 border border-slate-200 rounded-xl bg-slate-50/50 print:bg-transparent">
              <div class="flex flex-col sm:flex-row gap-3 items-start">
                <div class="flex-shrink-0 flex flex-col items-center">
                  <div class="w-20 h-24 border border-dashed border-slate-400 print:border-black rounded-lg flex items-center justify-center bg-white overflow-hidden text-center p-0.5">
                    <img v-if="form.father.photo_url" :src="resolvePreview(form.father.photo_url)" alt="Foto Padre" class="w-full h-full object-cover" />
                    <div v-else class="text-[7px] font-bold text-slate-400 uppercase leading-tight">FOTO CARNET<br />PADRE<br />(3×4)</div>
                  </div>
                  <span class="text-[8px] font-black uppercase mt-1 text-slate-700">PADRE</span>
                </div>

                <div class="flex-1 grid grid-cols-1 sm:grid-cols-4 gap-2 w-full">
                  <div class="sm:col-span-2">
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">1. Apellidos y Nombres del Padre</label>
                    <input v-model="form.father.full_name" type="text" placeholder="Nombre completo del padre" class="w-full border border-slate-300 rounded uppercase font-semibold" />
                  </div>
                  <div>
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">2. Cédula (V / E / P)</label>
                    <div class="flex items-center gap-1">
                      <select v-model="form.father.doc_type" class="w-12 border border-slate-300 rounded font-bold cursor-pointer">
                        <option value="V">V</option>
                        <option value="E">E</option>
                        <option value="P">P</option>
                      </select>
                      <input v-model="form.father.national_id" @input="form.father.national_id = digitsOnly(form.father.national_id, 15)" type="text" inputmode="numeric" placeholder="Solo dígitos" class="flex-1 border border-slate-300 rounded font-mono font-bold tabular-nums" />
                    </div>
                  </div>
                  <div>
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">3. Fecha Nac. / Edad</label>
                    <div class="flex items-center gap-1">
                      <input v-model="form.father.date_of_birth" type="date" class="flex-1 border border-slate-300 rounded tabular-nums" />
                      <span class="px-1.5 py-1 bg-slate-100 border border-slate-200 rounded text-[10px] font-bold tabular-nums whitespace-nowrap">{{ fatherAgeLabel }}</span>
                    </div>
                  </div>

                  <div>
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">4. Nacionalidad</label>
                    <input v-model="form.father.nationality" type="text" placeholder="VENEZOLANO" class="w-full border border-slate-300 rounded uppercase" />
                  </div>
                  <div>
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">5. Ocupación</label>
                    <input v-model="form.father.occupation" type="text" placeholder="Ocupación" class="w-full border border-slate-300 rounded uppercase" />
                  </div>
                  <div>
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">6. Nivel de Estudio</label>
                    <select v-model="form.father.education_level" class="w-full border border-slate-300 rounded cursor-pointer">
                      <option value="">Seleccione...</option>
                      <option value="Primaria">Primaria</option>
                      <option value="Bachiller">Bachiller</option>
                      <option value="TSU">TSU</option>
                      <option value="Universitario">Universitario</option>
                      <option value="Postgrado">Postgrado</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">7. Celular (Solo dígitos)</label>
                    <input v-model="form.father.phone_mobile" @input="form.father.phone_mobile = digitsOnly(form.father.phone_mobile, 15)" type="tel" inputmode="numeric" placeholder="04141234567" class="w-full border border-slate-300 rounded font-mono font-bold tabular-nums" />
                  </div>

                  <div class="sm:col-span-2">
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">8. E-mail</label>
                    <input v-model="form.father.email" type="email" placeholder="correo@ejemplo.com" class="w-full border border-slate-300 rounded" />
                  </div>
                  <div class="sm:col-span-2">
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">9. Empresa y Dirección donde trabaja</label>
                    <input v-model="form.father.employer" type="text" placeholder="Nombre y dirección laboral" class="w-full border border-slate-300 rounded uppercase" />
                  </div>
                </div>
              </div>
              <div class="print:hidden mt-2 pt-2 border-t border-slate-200">
                <UiAvatarUpload v-model="form.father.photo_url" label="Foto Carnet Digital del Padre (Máx. 3MB)" :force-light="true" />
              </div>
            </div>

            <!-- MADRE -->
            <div class="p-2.5 border border-slate-200 rounded-xl bg-slate-50/50 print:bg-transparent">
              <div class="flex flex-col sm:flex-row gap-3 items-start">
                <div class="flex-shrink-0 flex flex-col items-center">
                  <div class="w-20 h-24 border border-dashed border-slate-400 print:border-black rounded-lg flex items-center justify-center bg-white overflow-hidden text-center p-0.5">
                    <img v-if="form.mother.photo_url" :src="resolvePreview(form.mother.photo_url)" alt="Foto Madre" class="w-full h-full object-cover" />
                    <div v-else class="text-[7px] font-bold text-slate-400 uppercase leading-tight">FOTO CARNET<br />MADRE<br />(3×4)</div>
                  </div>
                  <span class="text-[8px] font-black uppercase mt-1 text-slate-700">MADRE</span>
                </div>

                <div class="flex-1 grid grid-cols-1 sm:grid-cols-4 gap-2 w-full">
                  <div class="sm:col-span-2">
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">10. Apellidos y Nombres de la Madre</label>
                    <input v-model="form.mother.full_name" type="text" placeholder="Nombre completo de la madre" class="w-full border border-slate-300 rounded uppercase font-semibold" />
                  </div>
                  <div>
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">11. Cédula (V / E / P)</label>
                    <div class="flex items-center gap-1">
                      <select v-model="form.mother.doc_type" class="w-12 border border-slate-300 rounded font-bold cursor-pointer">
                        <option value="V">V</option>
                        <option value="E">E</option>
                        <option value="P">P</option>
                      </select>
                      <input v-model="form.mother.national_id" @input="form.mother.national_id = digitsOnly(form.mother.national_id, 15)" type="text" inputmode="numeric" placeholder="Solo dígitos" class="flex-1 border border-slate-300 rounded font-mono font-bold tabular-nums" />
                    </div>
                  </div>
                  <div>
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">12. Fecha Nac. / Edad</label>
                    <div class="flex items-center gap-1">
                      <input v-model="form.mother.date_of_birth" type="date" class="flex-1 border border-slate-300 rounded tabular-nums" />
                      <span class="px-1.5 py-1 bg-slate-100 border border-slate-200 rounded text-[10px] font-bold tabular-nums whitespace-nowrap">{{ motherAgeLabel }}</span>
                    </div>
                  </div>

                  <div>
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">13. Nacionalidad</label>
                    <input v-model="form.mother.nationality" type="text" placeholder="VENEZOLANA" class="w-full border border-slate-300 rounded uppercase" />
                  </div>
                  <div>
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">14. Ocupación</label>
                    <input v-model="form.mother.occupation" type="text" placeholder="Ocupación" class="w-full border border-slate-300 rounded uppercase" />
                  </div>
                  <div>
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">15. Nivel de Estudio</label>
                    <select v-model="form.mother.education_level" class="w-full border border-slate-300 rounded cursor-pointer">
                      <option value="">Seleccione...</option>
                      <option value="Primaria">Primaria</option>
                      <option value="Bachiller">Bachiller</option>
                      <option value="TSU">TSU</option>
                      <option value="Universitario">Universitario</option>
                      <option value="Postgrado">Postgrado</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">16. Celular (Solo dígitos)</label>
                    <input v-model="form.mother.phone_mobile" @input="form.mother.phone_mobile = digitsOnly(form.mother.phone_mobile, 15)" type="tel" inputmode="numeric" placeholder="04241234567" class="w-full border border-slate-300 rounded font-mono font-bold tabular-nums" />
                  </div>

                  <div class="sm:col-span-2">
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">17. E-mail</label>
                    <input v-model="form.mother.email" type="email" placeholder="correo@ejemplo.com" class="w-full border border-slate-300 rounded" />
                  </div>
                  <div class="sm:col-span-2">
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">18. Empresa y Dirección donde trabaja</label>
                    <input v-model="form.mother.employer" type="text" placeholder="Nombre y dirección laboral" class="w-full border border-slate-300 rounded uppercase" />
                  </div>
                </div>
              </div>
              <div class="print:hidden mt-2 pt-2 border-t border-slate-200">
                <UiAvatarUpload v-model="form.mother.photo_url" label="Foto Carnet Digital de la Madre (Máx. 3MB)" :force-light="true" />
              </div>
            </div>

            <!-- TERCERO AUTORIZADO A RETIRAR -->
            <div class="p-2.5 border border-slate-200 rounded-xl bg-slate-50/30 print:bg-transparent">
              <div class="flex flex-col sm:flex-row gap-3 items-start">
                <div class="flex-shrink-0 flex flex-col items-center">
                  <div class="w-20 h-24 border border-dashed border-slate-400 print:border-black rounded-lg flex items-center justify-center bg-white overflow-hidden text-center p-0.5">
                    <img v-if="form.authorized_pickup.photo_url" :src="resolvePreview(form.authorized_pickup.photo_url)" alt="Foto Autorizado" class="w-full h-full object-cover" />
                    <div v-else class="text-[7px] font-bold text-slate-400 uppercase leading-tight">FOTO CARNET<br />AUTORIZADO<br />(3×4)</div>
                  </div>
                  <span class="text-[7.5px] font-black uppercase mt-1 text-slate-700">AUTORIZADO</span>
                </div>

                <div class="flex-1 grid grid-cols-1 sm:grid-cols-4 gap-2 w-full">
                  <div class="sm:col-span-2">
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Tercero Autorizado para Retirar (Nombres y Apellidos)</label>
                    <input v-model="form.authorized_pickup.full_name" type="text" placeholder="Ej: Abuela materna / Familiar autorizado" class="w-full border border-slate-300 rounded uppercase" />
                  </div>
                  <div>
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Cédula</label>
                    <input v-model="form.authorized_pickup.national_id" @input="form.authorized_pickup.national_id = digitsOnly(form.authorized_pickup.national_id, 15)" type="text" inputmode="numeric" placeholder="Solo dígitos" class="w-full border border-slate-300 rounded font-mono tabular-nums" />
                  </div>
                  <div>
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Parentesco</label>
                    <select v-model="form.authorized_pickup.relationship" class="w-full border border-slate-300 rounded cursor-pointer">
                      <option value="">Seleccione...</option>
                      <option value="Abuelo/a">Abuelo(a)</option>
                      <option value="Tío/a">Tío(a)</option>
                      <option value="Hermano/a Mayor">Hermano(a) Mayor</option>
                      <option value="Transporte Escolar">Transporte Escolar</option>
                      <option value="Otro Autorizado">Otro Autorizado</option>
                    </select>
                  </div>
                  <div class="sm:col-span-2">
                    <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Teléfono Celular</label>
                    <input v-model="form.authorized_pickup.phone_mobile" @input="form.authorized_pickup.phone_mobile = digitsOnly(form.authorized_pickup.phone_mobile, 15)" type="tel" inputmode="numeric" placeholder="04161234567" class="w-full border border-slate-300 rounded font-mono tabular-nums" />
                  </div>
                  <div class="sm:col-span-2 flex items-center gap-2 pt-3">
                    <input v-model="form.authorized_pickup.authorized" type="checkbox" id="auth_chk" class="w-4 h-4 rounded border-slate-300 cursor-pointer" />
                    <label for="auth_chk" class="text-[9.5px] font-bold uppercase text-slate-800 cursor-pointer">
                      Autorizado formalmente para retirar al estudiante
                    </label>
                  </div>
                </div>
              </div>
              <div class="print:hidden mt-2 pt-2 border-t border-slate-200">
                <UiAvatarUpload v-model="form.authorized_pickup.photo_url" label="Foto Carnet Digital del Tercero Autorizado (Máx. 3MB)" :force-light="true" />
              </div>
            </div>
          </div>
        </div>

        <!-- SECCIÓN C: DIRECCIÓN COMPLETA Y CONTACTOS DE EMERGENCIA / CUADRO VIRAL -->
        <div class="mb-3.5 border border-slate-300 print:border-black rounded-xl overflow-hidden">
          <div class="bg-slate-900 text-white px-3 py-1.5">
            <span class="text-[10px] font-bold uppercase tracking-wider">C. Dirección Completa del Domicilio y Contactos de Emergencia</span>
          </div>

          <div class="p-3 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
            <div class="sm:col-span-4">
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">1. Dirección Exacta de Habitación *</label>
              <input v-model="form.student.address" type="text" placeholder="Calle, avenida, casa/edificio, urbanización, parroquia, ciudad" class="w-full border border-slate-300 rounded uppercase" />
            </div>

            <div class="sm:col-span-2">
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">2. Teléfono Habitación</label>
              <input v-model="form.student.phone_home" @input="form.student.phone_home = digitsOnly(form.student.phone_home, 15)" type="tel" inputmode="numeric" placeholder="02120000000" class="w-full border border-slate-300 rounded font-mono tabular-nums" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">3. Teléfono de Otro Familiar o Vecino</label>
              <input v-model="form.student.phone_relative_neighbor" @input="form.student.phone_relative_neighbor = digitsOnly(form.student.phone_relative_neighbor, 15)" type="tel" inputmode="numeric" placeholder="04160000000" class="w-full border border-slate-300 rounded font-mono tabular-nums" />
            </div>

            <div class="sm:col-span-2 grid grid-cols-3 gap-1.5">
              <div>
                <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">4. Tel. Trabajo Papá</label>
                <input v-model="form.student.work_phone_father" @input="form.student.work_phone_father = digitsOnly(form.student.work_phone_father, 15)" type="tel" inputmode="numeric" placeholder="0212..." class="w-full border border-slate-300 rounded font-mono tabular-nums" />
              </div>
              <div>
                <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Ext.</label>
                <input v-model="form.student.work_phone_father_ext" type="text" placeholder="Ext." class="w-full border border-slate-300 rounded" />
              </div>
              <div>
                <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Departamento</label>
                <input v-model="form.student.work_dept_father" type="text" placeholder="Dpto." class="w-full border border-slate-300 rounded uppercase" />
              </div>
            </div>

            <div class="sm:col-span-2 grid grid-cols-3 gap-1.5">
              <div>
                <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">5. Tel. Trabajo Mamá</label>
                <input v-model="form.student.work_phone_mother" @input="form.student.work_phone_mother = digitsOnly(form.student.work_phone_mother, 15)" type="tel" inputmode="numeric" placeholder="0212..." class="w-full border border-slate-300 rounded font-mono tabular-nums" />
              </div>
              <div>
                <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Ext.</label>
                <input v-model="form.student.work_phone_mother_ext" type="text" placeholder="Ext." class="w-full border border-slate-300 rounded" />
              </div>
              <div>
                <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Departamento</label>
                <input v-model="form.student.work_dept_mother" type="text" placeholder="Dpto." class="w-full border border-slate-300 rounded uppercase" />
              </div>
            </div>

            <div class="sm:col-span-4 p-2.5 bg-amber-50/50 print:bg-transparent rounded-lg border border-amber-300 print:border-black grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div class="sm:col-span-3 text-[9px] font-bold uppercase text-amber-900 print:text-black">
                6. Teléfonos de Ubicación Inmediata en Caso de Emergencia o Cuadro Viral *
              </div>
              <div>
                <label class="block text-[8.5px] font-bold uppercase text-slate-700 mb-0.5">Teléfono Emergencia 1 *</label>
                <input v-model="form.student.emergency_viral_phone1" @input="form.student.emergency_viral_phone1 = digitsOnly(form.student.emergency_viral_phone1, 15)" type="tel" inputmode="numeric" placeholder="04240000000" class="w-full border border-slate-300 rounded font-mono font-bold tabular-nums" />
              </div>
              <div>
                <label class="block text-[8.5px] font-bold uppercase text-slate-700 mb-0.5">Teléfono Emergencia 2 / Médico</label>
                <input v-model="form.student.emergency_viral_phone2" @input="form.student.emergency_viral_phone2 = digitsOnly(form.student.emergency_viral_phone2, 15)" type="tel" inputmode="numeric" placeholder="04120000000" class="w-full border border-slate-300 rounded font-mono tabular-nums" />
              </div>
              <div>
                <label class="block text-[8.5px] font-bold uppercase text-slate-700 mb-0.5">Preguntar por (Contacto) *</label>
                <input v-model="form.student.emergency_contact_ask_for" type="text" placeholder="Nombre del contacto" class="w-full border border-slate-300 rounded font-bold uppercase" />
              </div>
            </div>
          </div>
        </div>

        <!-- SECCIÓN D: PLANTELES DONDE ESTUDIÓ EL ALUMNO (INICIAL A 5TO AÑO) -->
        <div class="border border-slate-300 print:border-black rounded-xl overflow-hidden">
          <div class="bg-slate-900 text-white px-3 py-1.5">
            <span class="text-[10px] font-bold uppercase tracking-wider">D. Planteles donde Estudió el Alumno (Historial Escolar Completo)</span>
          </div>

          <div class="p-2 overflow-x-auto">
            <table class="w-full text-left text-[9px] border-collapse">
              <thead>
                <tr class="border-b border-slate-300 font-bold uppercase text-slate-700 bg-slate-50">
                  <th class="py-1 px-1.5 w-28">GRADO / AÑO</th>
                  <th class="py-1 px-1.5 w-24">AÑO ESCOLAR</th>
                  <th class="py-1 px-1.5">NOMBRE DEL PLANTEL</th>
                  <th class="py-1 px-1.5 w-32">CIUDAD</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, idx) in form.previous_schools" :key="idx" class="border-b border-slate-200">
                  <td class="py-0.5 px-1.5 font-bold uppercase">{{ row.grade }}</td>
                  <td class="py-0.5 px-1.5"><input v-model="row.school_year" type="text" placeholder="2024-2025" class="w-full border-b border-slate-200 text-[9px]" /></td>
                  <td class="py-0.5 px-1.5"><input v-model="row.school_name" type="text" placeholder="Unidad Educativa..." class="w-full border-b border-slate-200 text-[9px] uppercase" /></td>
                  <td class="py-0.5 px-1.5"><input v-model="row.city" type="text" placeholder="CARACAS" class="w-full border-b border-slate-200 text-[9px] uppercase" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="mt-4 pt-2 border-t border-slate-300 flex justify-between items-center text-[9px] font-bold text-slate-600">
          <div>{{ institution.name || 'Institución Educativa' }} · {{ institution.city_label || 'Venezuela' }}</div>
          <div class="font-black text-slate-900 uppercase">PÁGINA 1 DE {{ totalPages }}</div>
        </div>
      </div>

      <!-- ############################################################ -->
      <!-- PÁGINA 2: REVERSO — SOCIOECONÓMICO, VIVIENDA, COMPROMISO     -->
      <!-- ############################################################ -->
      <div class="page-sheet page-break-before bg-white text-slate-900 shadow-sm print:shadow-none rounded-2xl print:rounded-none p-5 sm:p-8 border border-slate-200 print:border-none">

        <div class="border-b-2 border-slate-900 pb-2 mb-4 flex flex-wrap justify-between items-center gap-2">
          <div>
            <h3 class="text-sm font-black font-display uppercase tracking-wider text-slate-900">
              {{ institution.name || 'INSTITUCIÓN EDUCATIVA' }} • DATOS FAMILIARES Y COMPROMISO (PÁG. 2/{{ totalPages }})
            </h3>
            <p class="text-[9px] font-bold text-slate-600">
              ESTUDIANTE: <span class="uppercase text-slate-900">{{ form.student.last_name || '____________' }}, {{ form.student.first_name || '____________' }}</span>
              • C.I.: <span class="font-mono">{{ form.student.national_id || '____________' }}</span>
              • AÑO ESCOLAR: <strong>{{ institution.academic_year_label || '2026–2027' }}</strong>
            </p>
          </div>
          <div class="text-right text-[9px] font-black uppercase text-slate-700">EXPEDIENTE OFICIAL</div>
        </div>

        <!-- SECCIÓN E: DATOS FAMILIARES Y SOCIOECONÓMICOS -->
        <div class="mb-3.5 border border-slate-300 rounded-xl overflow-hidden">
          <div class="bg-slate-900 text-white px-3 py-1.5">
            <span class="text-[10px] font-bold uppercase tracking-wider">E. Datos Familiares, Ingresos y Núcleo Socioeconómico</span>
          </div>
          <div class="p-3 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Total Mensual Ingresos Grupo Familiar</label>
              <input v-model="form.socioeconomic.monthly_income" type="text" placeholder="Ingreso mensual estimado" class="w-full border border-slate-300 rounded" />
            </div>
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Nº Personas que Dependen del Ingreso</label>
              <input v-model.number="form.socioeconomic.dependents_count" type="number" min="1" max="20" class="w-full border border-slate-300 rounded tabular-nums" />
            </div>
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">El Ingreso Familiar lo Aporta(n)</label>
              <input v-model="form.socioeconomic.income_providers" type="text" placeholder="PAPÁ, MAMÁ, OTRO..." class="w-full border border-slate-300 rounded uppercase" />
            </div>
          </div>
        </div>

        <!-- SECCIÓN F & G: ANTROPOMETRÍA / SALUD BÁSICA Y VIVIENDA -->
        <div class="mb-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div class="border border-slate-300 rounded-xl p-3 space-y-2">
            <div class="font-bold text-[10px] uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1">
              F. Antropometría, Grupo Sanguíneo, Seguros y Tecnología
            </div>
            <div class="grid grid-cols-3 gap-1.5">
              <div>
                <label class="block text-[8px] font-bold uppercase text-slate-600 mb-0.5">Talla</label>
                <input v-model="form.socioeconomic.height" type="text" placeholder="Ej: M / 1.35m" class="w-full border border-slate-300 rounded uppercase font-bold" />
              </div>
              <div>
                <label class="block text-[8px] font-bold uppercase text-slate-600 mb-0.5">Peso (Kg)</label>
                <input v-model="form.socioeconomic.weight" type="text" placeholder="Ej: 32 kg" class="w-full border border-slate-300 rounded" />
              </div>
              <div>
                <label class="block text-[8px] font-bold uppercase text-slate-600 mb-0.5">Tipo de Sangre</label>
                <select v-model="form.student.blood_type" class="w-full border border-slate-300 rounded font-mono cursor-pointer">
                  <option value="unknown">Por evaluar</option>
                  <option value="O+">O+</option><option value="O-">O-</option>
                  <option value="A+">A+</option><option value="A-">A-</option>
                  <option value="B+">B+</option><option value="B-">B-</option>
                  <option value="AB+">AB+</option><option value="AB-">AB-</option>
                </select>
              </div>
            </div>

            <div class="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-200">
              <div>
                <label class="block text-[8px] font-bold uppercase text-slate-600 mb-0.5">¿Tiene Canaima?</label>
                <select v-model="form.socioeconomic.has_canaima" class="w-full border border-slate-300 rounded cursor-pointer font-bold">
                  <option value="no">NO</option>
                  <option value="si">SÍ</option>
                </select>
              </div>
              <div>
                <label class="block text-[8px] font-bold uppercase text-slate-600 mb-0.5">Serial Equipo</label>
                <input v-model="form.socioeconomic.canaima_serial" type="text" placeholder="Serial o N/A" class="w-full border border-slate-300 rounded uppercase" />
              </div>
              <div>
                <label class="block text-[8px] font-bold uppercase text-slate-600 mb-0.5">Estado Equipo</label>
                <input v-model="form.socioeconomic.canaima_condition" type="text" placeholder="Bueno / Regular" class="w-full border border-slate-300 rounded" />
              </div>
            </div>

            <div class="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-200">
              <div>
                <label class="block text-[8px] font-bold uppercase text-slate-600 mb-0.5">Seguro Personal (HCM)</label>
                <input v-model="form.socioeconomic.hcm_insurance_name" type="text" placeholder="Compañía o 'No'" class="w-full border border-slate-300 rounded uppercase" />
              </div>
              <div class="flex items-center gap-3 pt-2">
                <label class="flex items-center gap-1 text-[8.5px] font-bold uppercase cursor-pointer">
                  <input v-model="form.socioeconomic.has_school_insurance" type="checkbox" class="w-3.5 h-3.5" />
                  <span>Seguro Escolar</span>
                </label>
                <label class="flex items-center gap-1 text-[8.5px] font-bold uppercase cursor-pointer">
                  <input v-model="form.socioeconomic.has_scholarship" type="checkbox" class="w-3.5 h-3.5" />
                  <span>Beca</span>
                </label>
              </div>
            </div>
          </div>

          <div class="border border-slate-300 rounded-xl p-3 space-y-2">
            <div class="font-bold text-[10px] uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1">
              G. Caracterización de la Vivienda y Convivencia
            </div>
            <div class="grid grid-cols-2 gap-1.5">
              <div>
                <label class="block text-[8px] font-bold uppercase text-slate-600 mb-0.5">Su Vivienda es:</label>
                <select v-model="form.socioeconomic.housing_tenure" class="w-full border border-slate-300 rounded cursor-pointer">
                  <option value="propia">1. Propia</option>
                  <option value="pagandola">2. Propia pagándola</option>
                  <option value="alquilada">3. Alquilada</option>
                  <option value="compartida">4. Compartida con otra familia</option>
                  <option value="prestada">5. Prestada</option>
                  <option value="otra">6. Otra</option>
                </select>
              </div>
              <div>
                <label class="block text-[8px] font-bold uppercase text-slate-600 mb-0.5">Tipo de Vivienda:</label>
                <select v-model="form.socioeconomic.housing_type" class="w-full border border-slate-300 rounded cursor-pointer">
                  <option value="apto_ph">1. Apto. Propiedad Horizontal</option>
                  <option value="apto_alquiler">2. Apto. Alquiler</option>
                  <option value="casa_familiar">3. Casa familiar (no quinta)</option>
                  <option value="quinta_lujosa">4. Quinta lujosa</option>
                  <option value="pieza">5. Pieza o habitación</option>
                  <option value="casita_bloques">6. Casita de bloques</option>
                  <option value="quinta_pequena">7. Quinta pequeña</option>
                  <option value="otra">8. Otra</option>
                </select>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-200">
              <div>
                <label class="block text-[8px] font-bold uppercase text-slate-600 mb-0.5">Nº Habitaciones</label>
                <input v-model.number="form.socioeconomic.rooms_count" type="number" min="1" max="15" class="w-full border border-slate-300 rounded tabular-nums" />
              </div>
              <div>
                <label class="block text-[8px] font-bold uppercase text-slate-600 mb-0.5">Pago Mensual Vivienda</label>
                <input v-model="form.socioeconomic.housing_monthly_payment" type="text" placeholder="Monto o 0" class="w-full border border-slate-300 rounded" />
              </div>
            </div>

            <div class="pt-1 border-t border-slate-200">
              <label class="block text-[8px] font-bold uppercase text-slate-600 mb-1">Con el Alumno Viven:</label>
              <div class="flex flex-wrap items-center gap-2.5 text-[9.5px]">
                <label class="flex items-center gap-1 cursor-pointer font-bold">
                  <input v-model="form.socioeconomic.lives_with_mother" type="checkbox" class="w-3.5 h-3.5" />
                  <span>Mamá</span>
                </label>
                <label class="flex items-center gap-1 cursor-pointer font-bold">
                  <input v-model="form.socioeconomic.lives_with_father" type="checkbox" class="w-3.5 h-3.5" />
                  <span>Papá</span>
                </label>
                <div class="flex items-center gap-1">
                  <span class="text-[8.5px] font-bold uppercase">Hermanos:</span>
                  <input v-model.number="form.socioeconomic.lives_with_siblings_count" type="number" min="0" max="10" class="w-12 border border-slate-300 rounded text-center tabular-nums" />
                </div>
              </div>
              <input v-model="form.socioeconomic.lives_with_others" type="text" placeholder="Otros: abuelos, tíos..." class="w-full mt-1 border border-slate-300 rounded uppercase" />
            </div>
          </div>
        </div>

        <!-- SECCIÓN H: COMPROMISO INSTITUCIONAL (4 CLÁUSULAS + CORRESPONSABILIDAD) -->
        <div class="mb-3.5 border border-slate-300 rounded-xl p-3 text-[9px] leading-snug">
          <div class="font-bold text-[10px] uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1 mb-1.5">
            H. Compromiso Institucional — {{ institution.name || 'Institución Educativa' }} ({{ institution.academic_year_label || '2026–2027' }})
          </div>
          <p class="font-bold text-slate-800 mb-1">
            Al formalizar la inscripción de mi representado(a) <span class="underline uppercase">{{ form.student.first_name || '____________' }} {{ form.student.last_name || '____________' }}</span> en este Plantel, manifiesto expresamente que:
          </p>
          <ol class="space-y-1 list-decimal list-inside text-slate-700 text-justify">
            <li>Acato todas las disposiciones de las <strong>Normas de Convivencia del Plantel</strong>, así como las impartidas por sus autoridades de acuerdo a sus competencias.</li>
            <li>Asumo las líneas del <strong>Ideario Educativo del Plantel</strong> y, en consecuencia, mi representado(a) participará en todas las actividades programadas para favorecer su formación integral.</li>
            <li>Me comprometo a participar en las reuniones de la Sociedad de Padres y Representantes, acudir puntualmente a las citaciones, cumplir con el uniforme reglamentario y atender los compromisos administrativos del año escolar.</li>
            <li>Estoy consciente de que la responsabilidad del Plantel con respecto a mi representado(a) se limita al ámbito y horario escolar, y no así a lo que sucede fuera del Plantel o cuando el alumno no ingrese o se ausente sin debida autorización.</li>
          </ol>
        </div>

        <!-- SECCIONES I & J: RECAUDOS Y CRONOLOGÍA ESCOLAR -->
        <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-3.5">
          <div class="sm:col-span-5 border border-slate-300 rounded-xl p-2.5 text-xs">
            <div class="font-bold text-[9.5px] uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1 mb-1.5 flex justify-between items-center">
              <span>I. Validación de Recaudos</span>
              <span class="text-[8px] text-slate-500">CONSIGNADO</span>
            </div>
            <div class="space-y-1 text-[9.5px]">
              <label v-for="req in requirementLabels" :key="req.key" class="flex items-center justify-between px-1.5 py-0.5 bg-slate-50 print:bg-transparent rounded cursor-pointer">
                <span>{{ req.label }}</span>
                <input v-model="form.requirements[req.key]" type="checkbox" class="w-3.5 h-3.5 cursor-pointer" />
              </label>
              <input v-model="form.requirements.otros" type="text" placeholder="Otros recaudos consignados..." class="w-full mt-1 border border-slate-300 rounded uppercase" />
            </div>
          </div>

          <div class="sm:col-span-7 border border-slate-300 rounded-xl p-2.5 text-xs">
            <div class="font-bold text-[9.5px] uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1 mb-1.5 flex justify-between items-center">
              <span>J. Cronología Escolar en el Plantel</span>
              <span class="text-[8px] text-slate-500">HISTORIAL DE FIRMAS</span>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-[8.5px] border-collapse">
                <thead>
                  <tr class="border-b border-slate-300 font-bold uppercase bg-slate-50">
                    <th class="py-0.5 px-1 w-24">GRADO / AÑO</th>
                    <th class="py-0.5 px-1 w-24">AÑO ESCOLAR</th>
                    <th class="py-0.5 px-1">FIRMA DEL REPRESENTANTE</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(c, idx) in form.chronology" :key="idx" class="border-b border-slate-200">
                    <td class="py-0.5 px-1 font-bold">{{ c.grade }}</td>
                    <td class="py-0.5 px-1"><input v-model="c.school_year" type="text" placeholder="2026-2027" class="w-full border-b border-slate-200 text-[8.5px]" /></td>
                    <td class="py-0.5 px-1"><div class="h-3 border-b border-dotted border-slate-400" /></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- BLOQUE DE FIRMAS + HUELLA DACTILAR -->
        <div class="border border-slate-300 print:border-black rounded-xl p-3 text-xs">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end text-center">
            <div class="flex flex-col justify-between h-24 sm:border-r border-slate-200 sm:pr-2">
              <div class="flex-1 flex items-end justify-center"><div class="w-44 border-b-2 border-slate-900" /></div>
              <div class="mt-1">
                <p class="font-bold text-[9px] uppercase text-slate-900">Firma del Representante</p>
                <p class="text-[8px] text-slate-600 truncate">Nombre: {{ form.father.full_name || form.mother.full_name || '________________________' }}</p>
                <p class="text-[8px] text-slate-600">C.I.: {{ form.father.national_id || form.mother.national_id || '________________' }}</p>
              </div>
            </div>

            <div class="flex flex-col items-center justify-between h-24 sm:border-r border-slate-200 px-1">
              <div class="w-14 h-16 border-2 border-dashed border-slate-400 rounded flex items-center justify-center text-[7px] font-bold text-slate-500 uppercase text-center p-1 bg-slate-50">
                PULGAR DERECHO
              </div>
              <p class="font-bold text-[8px] uppercase text-slate-900 mt-1">Huella Dactilar</p>
            </div>

            <div class="flex flex-col justify-between h-24 sm:pl-2">
              <div class="flex-1 flex items-end justify-center"><div class="w-44 border-b-2 border-slate-900" /></div>
              <div class="mt-1">
                <p class="font-bold text-[9px] uppercase text-slate-900">Dirección / Control de Estudios</p>
                <p class="text-[8px] text-slate-700">{{ institution.principal_name || 'Dirección del Plantel' }}</p>
                <p class="text-[8px] text-slate-500">Sello Húmedo del Plantel</p>
              </div>
            </div>
          </div>
        </div>

        <div class="mt-4 pt-2 border-t border-slate-300 flex justify-between items-center text-[9px] font-bold text-slate-600">
          <div>{{ institution.name || 'Institución Educativa' }} · {{ institution.city_label || 'Venezuela' }}</div>
          <div class="font-black text-slate-900 uppercase">PÁGINA 2 DE {{ totalPages }}</div>
        </div>
      </div>

      <!-- ############################################################ -->
      <!-- PÁGINA 3 (SOLO NUEVO INGRESO): ANTECEDENTES Y FICHA CLÍNICA  -->
      <!-- ############################################################ -->
      <div v-if="isFirstTime" class="page-sheet page-break-before bg-white text-slate-900 shadow-sm print:shadow-none rounded-2xl print:rounded-none p-5 sm:p-8 border border-slate-200 print:border-none">

        <div class="border-b-2 border-slate-900 pb-2 mb-4 flex flex-wrap justify-between items-center gap-2">
          <div>
            <h3 class="text-sm font-black font-display uppercase tracking-wider text-slate-900">
              ANEXO DE NUEVO INGRESO — ANTECEDENTES Y FICHA CLÍNICA (PÁG. 3/4)
            </h3>
            <p class="text-[9px] font-bold text-slate-600">
              ESTUDIANTE: <span class="uppercase text-slate-900">{{ form.student.last_name || '____________' }}, {{ form.student.first_name || '____________' }}</span>
              • GRADO: <strong>{{ form.student.grade || '____________' }}</strong>
            </p>
          </div>
          <span class="px-2.5 py-0.5 rounded-md bg-slate-100 border border-slate-300 text-[9px] font-bold uppercase text-slate-800">
            Exclusivo 1ra Vez
          </span>
        </div>

        <!-- SECCIÓN K: ANTECEDENTES POSTNATALES -->
        <div class="mb-4 border border-slate-300 rounded-xl overflow-hidden">
          <div class="bg-slate-900 text-white px-3 py-1.5">
            <span class="text-[10px] font-bold uppercase tracking-wider">K. Antecedentes Postnatales y Conducta Temprana</span>
          </div>
          <div class="p-3 space-y-3 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <div>
                <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">¿Lloró al nacer?</label>
                <select v-model="form.first_time_medical.cried_at_birth" class="w-full border border-slate-300 rounded cursor-pointer">
                  <option value="">Seleccione...</option>
                  <option value="SI">SÍ</option>
                  <option value="NO">NO</option>
                </select>
              </div>
              <div>
                <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">¿Cianótico (morado)?</label>
                <select v-model="form.first_time_medical.cyanotic_at_birth" class="w-full border border-slate-300 rounded cursor-pointer">
                  <option value="">Seleccione...</option>
                  <option value="NO">NO</option>
                  <option value="SI">SÍ</option>
                </select>
              </div>
              <div class="sm:col-span-2">
                <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">¿Se enfermaba con regularidad? Explique</label>
                <input v-model="form.first_time_medical.frequent_illness_details" type="text" placeholder="Indique frecuencia o 'No'" class="w-full border border-slate-300 rounded" />
              </div>
            </div>

            <!-- Early Behavior Matrix (SI / NO / AV) -->
            <div class="overflow-x-auto">
              <table class="w-full text-left text-[10px] border-collapse border border-slate-200">
                <thead>
                  <tr class="bg-slate-50 border-b border-slate-200 font-bold uppercase text-slate-700">
                    <th class="py-1.5 px-2.5">Conducta Temprana</th>
                    <th class="py-1.5 px-2 text-center w-16">SÍ</th>
                    <th class="py-1.5 px-2 text-center w-16">NO</th>
                    <th class="py-1.5 px-2 text-center w-20">A VECES</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-200">
                  <tr v-for="item in earlyBehaviorFields" :key="item.key">
                    <td class="py-1 px-2.5 font-medium">{{ item.label }}</td>
                    <td v-for="opt in ['SI', 'NO', 'AV']" :key="opt" class="py-1 px-2 text-center">
                      <input
                        type="radio"
                        :name="`eb_${item.key}`"
                        :value="opt"
                        v-model="form.first_time_medical[item.key]"
                        class="w-3.5 h-3.5 cursor-pointer"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">¿Presentó el niño(a) algún evento particular que llamara la atención?</label>
              <textarea v-model="form.first_time_medical.notable_event" rows="2" placeholder="Describa eventos relevantes en su desarrollo temprano o indique 'Ninguno'..." class="w-full border border-slate-300 rounded" />
            </div>
          </div>
        </div>

        <!-- SECCIÓN L: SALUD DETALLADA, DIVERSIDAD FUNCIONAL Y PROTOCOLO DE FIEBRE -->
        <div class="border border-slate-300 rounded-xl overflow-hidden">
          <div class="bg-slate-900 text-white px-3 py-1.5">
            <span class="text-[10px] font-bold uppercase tracking-wider">L. Salud Detallada, Diversidad Funcional y Protocolo de Fiebre</span>
          </div>
          <div class="p-3 grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
            <div class="sm:col-span-4">
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Enfermedades padecidas / diagnósticos</label>
              <input v-model="form.first_time_medical.diseases" type="text" placeholder="Ej: Asma, varicela, rinitis (o 'Ninguna')" class="w-full border border-slate-300 rounded" />
            </div>

            <div class="sm:col-span-2">
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">¿Es Alérgico(a)? Indique a qué (alimentos / medicamentos)</label>
              <input v-model="form.first_time_medical.allergies" type="text" placeholder="Ej: Penicilina, frutos secos (o 'Ninguna')" class="w-full border border-slate-300 rounded" />
            </div>
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">¿Ha estado hospitalizado(a)?</label>
              <select v-model="form.first_time_medical.hospitalized" class="w-full border border-slate-300 rounded cursor-pointer">
                <option value="">Seleccione...</option>
                <option value="NO">NO</option>
                <option value="SI">SÍ</option>
              </select>
            </div>
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">¿Por qué motivo?</label>
              <input v-model="form.first_time_medical.hospitalization_reason" type="text" placeholder="Motivo y año" class="w-full border border-slate-300 rounded" />
            </div>

            <div class="sm:col-span-2">
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">¿Qué medicamento toma regularmente?</label>
              <input v-model="form.first_time_medical.medications" type="text" placeholder="Nombre del medicamento o 'Ninguno'" class="w-full border border-slate-300 rounded" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">¿Para qué condición?</label>
              <input v-model="form.first_time_medical.medication_purpose" type="text" placeholder="Propósito / dosis" class="w-full border border-slate-300 rounded" />
            </div>

            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Diversidad Funcional: Motora</label>
              <input v-model="form.first_time_medical.diversity_motor" type="text" placeholder="No / Especificar" class="w-full border border-slate-300 rounded" />
            </div>
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Cognitiva</label>
              <input v-model="form.first_time_medical.diversity_cognitive" type="text" placeholder="No / Especificar" class="w-full border border-slate-300 rounded" />
            </div>
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Visual</label>
              <input v-model="form.first_time_medical.diversity_visual" type="text" placeholder="No / Usa lentes" class="w-full border border-slate-300 rounded" />
            </div>
            <div>
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Auditiva</label>
              <input v-model="form.first_time_medical.diversity_auditory" type="text" placeholder="No / Especificar" class="w-full border border-slate-300 rounded" />
            </div>

            <div class="sm:col-span-4">
              <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Observaciones Pediátricas / Médicas</label>
              <textarea v-model="form.first_time_medical.health_observations" rows="2" placeholder="Indicaciones adicionales para docentes o enfermería..." class="w-full border border-slate-300 rounded" />
            </div>

            <div class="sm:col-span-4 p-3 rounded-xl bg-amber-50/70 border border-amber-300 print:border-black">
              <label class="block text-[9.5px] font-black uppercase text-amber-900 print:text-black mb-1">
                Protocolo Autorizado en Caso de FIEBRE — ¿Qué medicamento y dosis se le puede suministrar?
              </label>
              <input v-model="form.first_time_medical.fever_medication" type="text" placeholder="Ej: Acetaminofén pediátrico según peso (o 'Llamar primero al representante sin medicar')" class="w-full border border-amber-300 rounded font-semibold" />
            </div>
          </div>
        </div>

        <div class="mt-4 pt-2 border-t border-slate-300 flex justify-between items-center text-[9px] font-bold text-slate-600">
          <div>{{ institution.name || 'Institución Educativa' }} · Expediente Confidencial de Nuevo Ingreso</div>
          <div class="font-black text-slate-900 uppercase">PÁGINA 3 DE 4</div>
        </div>
      </div>

      <!-- ############################################################ -->
      <!-- PÁGINA 4 (SOLO NUEVO INGRESO): HÁBITOS, EMOCIONAL Y FAMILIA  -->
      <!-- ############################################################ -->
      <div v-if="isFirstTime" class="page-sheet page-break-before bg-white text-slate-900 shadow-sm print:shadow-none rounded-2xl print:rounded-none p-5 sm:p-8 border border-slate-200 print:border-none">

        <div class="border-b-2 border-slate-900 pb-2 mb-4 flex flex-wrap justify-between items-center gap-2">
          <div>
            <h3 class="text-sm font-black font-display uppercase tracking-wider text-slate-900">
              ANEXO DE NUEVO INGRESO — HÁBITOS, DESARROLLO Y ASPECTOS FAMILIARES (PÁG. 4/4)
            </h3>
            <p class="text-[9px] font-bold text-slate-600">
              ESTUDIANTE: <span class="uppercase text-slate-900">{{ form.student.last_name || '____________' }}, {{ form.student.first_name || '____________' }}</span>
            </p>
          </div>
          <span class="px-2.5 py-0.5 rounded-md bg-slate-100 border border-slate-300 text-[9px] font-bold uppercase text-slate-800">
            Entrevista Familiar
          </span>
        </div>

        <!-- SECCIÓN M: HÁBITOS Y JUEGOS -->
        <div class="mb-3.5 border border-slate-300 rounded-xl overflow-hidden">
          <div class="bg-slate-900 text-white px-3 py-1.5">
            <span class="text-[10px] font-bold uppercase tracking-wider">M. Hábitos de Autonomía y Juegos</span>
          </div>
          <div class="p-3 space-y-3 text-xs">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div v-for="(chunk, cIdx) in [habitFields.slice(0, 8), habitFields.slice(8)]" :key="cIdx" class="overflow-x-auto">
                <table class="w-full text-left text-[9.5px] border-collapse border border-slate-200">
                  <thead>
                    <tr class="bg-slate-50 border-b border-slate-200 font-bold uppercase text-slate-700">
                      <th class="py-1 px-2">Hábito</th>
                      <th class="py-1 px-1.5 text-center w-10">SÍ</th>
                      <th class="py-1 px-1.5 text-center w-10">NO</th>
                      <th class="py-1 px-1.5 text-center w-10">AV</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-200">
                    <tr v-for="item in chunk" :key="item.key">
                      <td class="py-0.5 px-2 font-medium">{{ item.label }}</td>
                      <td v-for="opt in ['SI', 'NO', 'AV']" :key="opt" class="py-0.5 px-1.5 text-center">
                        <input type="radio" :name="`hab_${item.key}`" :value="opt" v-model="form.first_time_habits[item.key]" class="w-3 h-3 cursor-pointer" />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
              <div class="sm:col-span-2">
                <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">¿Con qué juega?</label>
                <input v-model="form.first_time_habits.plays_with" type="text" placeholder="Juguetes, bloques, deportes..." class="w-full border border-slate-300 rounded" />
              </div>
              <div class="sm:col-span-2">
                <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">¿Qué juego prefiere?</label>
                <input v-model="form.first_time_habits.favorite_game" type="text" placeholder="Juego favorito" class="w-full border border-slate-300 rounded" />
              </div>
              <div class="sm:col-span-2">
                <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">¿Con quién juega en el hogar?</label>
                <input v-model="form.first_time_habits.plays_with_whom" type="text" placeholder="Padres, hermanos, solo..." class="w-full border border-slate-300 rounded" />
              </div>
              <div>
                <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">¿Posee espacio para jugar?</label>
                <select v-model="form.first_time_habits.has_play_space" class="w-full border border-slate-300 rounded cursor-pointer">
                  <option value="">Seleccione...</option><option value="SI">SÍ</option><option value="NO">NO</option>
                </select>
              </div>
              <div>
                <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">¿Cuida los juguetes?</label>
                <select v-model="form.first_time_habits.cares_for_toys" class="w-full border border-slate-300 rounded cursor-pointer">
                  <option value="">Seleccione...</option><option value="SI">SÍ</option><option value="NO">NO</option><option value="AV">A VECES</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <!-- SECCIÓN N: DESARROLLO EMOCIONAL Y SOCIAL -->
        <div class="mb-3.5 border border-slate-300 rounded-xl overflow-hidden">
          <div class="bg-slate-900 text-white px-3 py-1.5">
            <span class="text-[10px] font-bold uppercase tracking-wider">N. Desarrollo Emocional y Social</span>
          </div>
          <div class="p-2.5 overflow-x-auto">
            <table class="w-full text-left text-[9.5px] border-collapse border border-slate-200">
              <thead>
                <tr class="bg-slate-50 border-b border-slate-200 font-bold uppercase text-slate-700">
                  <th class="py-1 px-2 w-60">Indicador</th>
                  <th class="py-1 px-1.5 text-center w-10">SÍ</th>
                  <th class="py-1 px-1.5 text-center w-10">NO</th>
                  <th class="py-1 px-1.5 text-center w-10">AV</th>
                  <th class="py-1 px-2">Observaciones</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200">
                <tr v-for="item in emotionalFields" :key="item.key">
                  <td class="py-0.5 px-2 font-medium">{{ item.label }}</td>
                  <td v-for="opt in ['SI', 'NO', 'AV']" :key="opt" class="py-0.5 px-1.5 text-center">
                    <input type="radio" :name="`emo_${item.key}`" :value="opt" v-model="form.first_time_habits[item.key]" class="w-3 h-3 cursor-pointer" />
                  </td>
                  <td class="py-0.5 px-2">
                    <input v-model="form.first_time_habits[`${item.key}_obs`]" type="text" placeholder="Observación..." class="w-full border-b border-slate-200 text-[9px]" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- SECCIÓN O: ASPECTOS FAMILIARES Y ENTREVISTA -->
        <div class="border border-slate-300 rounded-xl overflow-hidden">
          <div class="bg-slate-900 text-white px-3 py-1.5">
            <span class="text-[10px] font-bold uppercase tracking-wider">O. Aspectos Familiares y Entrevista de Nuevo Ingreso</span>
          </div>
          <div class="p-3 space-y-2.5 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">¿Vive con la Madre, el Padre o Ambos?</label>
                <select v-model="form.first_time_family.lives_with_summary" class="w-full border border-slate-300 rounded cursor-pointer">
                  <option value="">Seleccione...</option>
                  <option value="Ambos Padres">Ambos Padres</option>
                  <option value="Solo con la Madre">Solo con la Madre</option>
                  <option value="Solo con el Padre">Solo con el Padre</option>
                  <option value="Con Abuelos / Otros Familiares">Con Abuelos / Otros Familiares</option>
                </select>
              </div>
              <div>
                <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">¿Quién ejerce mayor influencia sobre el niño(a)?</label>
                <input v-model="form.first_time_family.main_influence" type="text" placeholder="Ej: Madre, Padre, Abuela..." class="w-full border border-slate-300 rounded" />
              </div>
              <div class="sm:col-span-2">
                <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">¿Qué comportamiento se le hace difícil manejar del niño(a)?</label>
                <input v-model="form.first_time_family.difficult_behavior" type="text" placeholder="Describa situaciones que requieran acompañamiento escolar" class="w-full border border-slate-300 rounded" />
              </div>
              <div class="sm:col-span-2">
                <label class="block text-[9px] font-bold uppercase text-slate-600 mb-0.5">Observaciones de la Madre / Representante</label>
                <textarea v-model="form.first_time_family.mother_observations" rows="2" placeholder="Comentarios adicionales importantes para el docente y orientación..." class="w-full border border-slate-300 rounded" />
              </div>
            </div>

            <!-- 4 Interview Signatures -->
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 text-center">
              <div v-for="sig in ['Madre', 'Padre', 'Entrevistador / Orientación', 'Docente']" :key="sig">
                <div class="border-b border-slate-900 mb-1" />
                <p class="text-[8.5px] font-bold uppercase text-slate-700">{{ sig }}</p>
              </div>
            </div>
          </div>
        </div>

        <div class="mt-4 pt-2 border-t border-slate-300 flex justify-between items-center text-[9px] font-bold text-slate-600">
          <div>{{ institution.name || 'Institución Educativa' }} · Entrevista de Ingreso</div>
          <div class="font-black text-slate-900 uppercase">PÁGINA 4 DE 4</div>
        </div>
      </div>

    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useToast } from '~/composables/useToast'
import { useInstitution } from '~/composables/useInstitution'
import { resolvePhotoUrl } from '~/composables/usePhotoUrl'
import UiAvatarUpload from '~/components/ui/AvatarUpload.vue'

const config = useRuntimeConfig()
const toast = useToast()
const route = useRoute()
const { institution } = useInstitution()

const isSaving = ref(false)
const isGeneratingPdf = ref(false)
const selectedStudentId = ref('')
const registeredStudents = ref([])

const canonicalGrades = [
  'Educación Inicial',
  '1er Grado', '2do Grado', '3er Grado',
  '4to Grado', '5to Grado', '6to Grado',
  '1er Año', '2do Año', '3er Año', '4to Año', '5to Año'
]

const requirementLabels = [
  { key: 'carpeta_manila', label: 'Carpeta Manila Oficio' },
  { key: 'partida_nacimiento', label: 'Partida de Nacimiento' },
  { key: 'ci_alumno', label: 'C.I. del Alumno / Cédula Escolar' },
  { key: 'boleta_original', label: 'Boleta Original Anterior' },
  { key: 'boleta_promocion', label: 'Boleta de Promoción' },
  { key: 'notas_certificadas', label: 'Notas Certificadas' },
  { key: 'constancia_cedula_escolar', label: 'Constancia Cédula Escolar' },
  { key: 'ci_madre', label: 'Copia C.I. Madre' },
  { key: 'ci_padre', label: 'Copia C.I. Padre' },
  { key: 'fotos_carnet', label: 'Fotos Carnet (Alumno y Reps.)' }
]

const earlyBehaviorFields = [
  { key: 'behavior_calm', label: '¿Tranquilo(a)?' },
  { key: 'behavior_ate_well', label: '¿Comía bien?' },
  { key: 'behavior_slept_well', label: '¿Dormía mucho?' },
  { key: 'behavior_nervous', label: '¿Nervioso(a)?' },
  { key: 'behavior_happy', label: '¿Alegre?' },
  { key: 'behavior_cried_often', label: '¿Lloraba con frecuencia?' }
]

const habitFields = [
  { key: 'sleeps_alone', label: 'Duerme solo(a)' },
  { key: 'takes_nap', label: 'Hace siesta' },
  { key: 'restless_sleep', label: 'Sueño agitado' },
  { key: 'insomnia', label: 'Insomnio' },
  { key: 'sleepwalks', label: 'Sonámbulo(a)' },
  { key: 'eats_alone', label: 'Come solo(a)' },
  { key: 'nightmares', label: 'Tiene pesadillas' },
  { key: 'uses_utensils', label: 'Usa cubiertos' },
  { key: 'uses_pacifier', label: 'Usa chupón' },
  { key: 'uses_bottle', label: 'Toma tetero' },
  { key: 'uses_toilet_alone', label: 'Va al baño solo(a)' },
  { key: 'wets_clothes', label: 'Se orina la ropa' },
  { key: 'soils_clothes', label: 'Se hace pupú en la ropa' },
  { key: 'cleans_self', label: 'Se limpia solo(a)' },
  { key: 'dresses_self', label: 'Se viste solo(a)' },
  { key: 'thumb_sucking', label: 'Chupa dedo' }
]

const emotionalFields = [
  { key: 'emo_affection', label: 'Expresa afecto' },
  { key: 'emo_adults', label: 'Se comunica con adultos' },
  { key: 'emo_tantrums', label: 'Hace pataletas' },
  { key: 'emo_attention', label: 'Mantiene atención por largo tiempo' },
  { key: 'emo_self_harm', label: 'Se hace daño' },
  { key: 'emo_cries', label: 'Llora con frecuencia' },
  { key: 'emo_refuses', label: 'Se niega a hacer las cosas' },
  { key: 'emo_screens', label: 'Ve mucha televisión / pantallas' },
  { key: 'emo_helps', label: 'Colabora en el hogar' },
  { key: 'emo_autonomy', label: 'Permite Ud. que realice actividades solo(a)' },
  { key: 'emo_motor', label: 'Desarrollo motor acorde a la edad' }
]

const digitsOnly = (val, maxLen = 15) => String(val || '').replace(/\D/g, '').slice(0, maxLen)

const computeAgeStr = (dob) => {
  if (!dob) return '—'
  const match = String(dob).match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return '—'
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const now = new Date()
  let age = now.getFullYear() - y
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age--
  return age >= 0 && age <= 110 ? `${age} años` : '—'
}

const currentDateFormatted = computed(() => {
  const d = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
})

const createDefaultForm = () => ({
  enrollment_type: 'nuevo_ingreso',
  student: {
    id: null,
    student_id: '',
    first_name: '',
    last_name: '',
    birth_place: '',
    birth_parish: '',
    birth_municipality: '',
    birth_state: '',
    birth_country: 'VENEZUELA',
    date_of_birth: '',
    doc_type: 'V',
    national_id: '',
    passport_number: '',
    grade: '',
    section: 'U',
    school_year: '2026 - 2027',
    economic_responsible_name: '',
    economic_responsible_occupation: '',
    economic_responsible_education: '',
    siblings_in_school: '',
    blood_type: 'unknown',
    gender: '',
    photo_url: '',
    photo_stage: 'preescolar_primaria',
    address: '',
    phone_home: '',
    phone_relative_neighbor: '',
    work_phone_father: '',
    work_phone_father_ext: '',
    work_dept_father: '',
    work_phone_mother: '',
    work_phone_mother_ext: '',
    work_dept_mother: '',
    emergency_viral_phone1: '',
    emergency_viral_phone2: '',
    emergency_contact_ask_for: ''
  },
  father: {
    full_name: '',
    doc_type: 'V',
    national_id: '',
    date_of_birth: '',
    age: '',
    nationality: 'VENEZOLANO',
    occupation: '',
    education_level: '',
    phone_mobile: '',
    email: '',
    employer: '',
    photo_url: ''
  },
  mother: {
    full_name: '',
    doc_type: 'V',
    national_id: '',
    date_of_birth: '',
    age: '',
    nationality: 'VENEZOLANA',
    occupation: '',
    education_level: '',
    phone_mobile: '',
    email: '',
    employer: '',
    photo_url: ''
  },
  authorized_pickup: {
    full_name: '',
    doc_type: 'V',
    national_id: '',
    relationship: '',
    phone_mobile: '',
    occupation: '',
    authorized: true,
    photo_url: ''
  },
  socioeconomic: {
    monthly_income: '',
    dependents_count: 4,
    income_providers: '',
    housing_tenure: 'propia',
    housing_type: 'casa_familiar',
    rooms_count: 3,
    housing_monthly_payment: '',
    lives_with_mother: true,
    lives_with_father: true,
    lives_with_siblings_count: 0,
    lives_with_others: '',
    height: '',
    weight: '',
    has_canaima: 'no',
    canaima_serial: '',
    canaima_condition: '',
    hcm_insurance_name: '',
    has_school_insurance: true,
    has_scholarship: false
  },
  previous_schools: [
    { grade: 'Educ. Inicial', school_year: '', school_name: '', city: '' },
    { grade: '1er Grado', school_year: '', school_name: '', city: '' },
    { grade: '2do Grado', school_year: '', school_name: '', city: '' },
    { grade: '3er Grado', school_year: '', school_name: '', city: '' },
    { grade: '4to Grado', school_year: '', school_name: '', city: '' },
    { grade: '5to Grado', school_year: '', school_name: '', city: '' },
    { grade: '6to Grado', school_year: '', school_name: '', city: '' },
    { grade: '1er Año', school_year: '', school_name: '', city: '' },
    { grade: '2do Año', school_year: '', school_name: '', city: '' },
    { grade: '3er Año', school_year: '', school_name: '', city: '' },
    { grade: '4to Año', school_year: '', school_name: '', city: '' },
    { grade: '5to Año', school_year: '', school_name: '', city: '' }
  ],
  requirements: {
    carpeta_manila: false,
    partida_nacimiento: false,
    ci_alumno: false,
    boleta_original: false,
    boleta_promocion: false,
    notas_certificadas: false,
    constancia_cedula_escolar: false,
    ci_madre: false,
    ci_padre: false,
    fotos_carnet: false,
    otros: ''
  },
  chronology: [
    { grade: 'Educ. Inicial', school_year: '' },
    { grade: '1er Grado', school_year: '' },
    { grade: '2do Grado', school_year: '' },
    { grade: '3er Grado', school_year: '' },
    { grade: '4to Grado', school_year: '' },
    { grade: '5to Grado', school_year: '' },
    { grade: '6to Grado', school_year: '' },
    { grade: '1er Año', school_year: '' },
    { grade: '2do Año', school_year: '' },
    { grade: '3er Año', school_year: '' },
    { grade: '4to Año', school_year: '' },
    { grade: '5to Año', school_year: '' }
  ],
  first_time_medical: {
    cried_at_birth: '',
    cyanotic_at_birth: '',
    frequent_illness_details: '',
    behavior_calm: '',
    behavior_ate_well: '',
    behavior_slept_well: '',
    behavior_nervous: '',
    behavior_happy: '',
    behavior_cried_often: '',
    notable_event: '',
    diseases: '',
    allergies: '',
    hospitalized: '',
    hospitalization_reason: '',
    medications: '',
    medication_purpose: '',
    diversity_motor: '',
    diversity_cognitive: '',
    diversity_visual: '',
    diversity_auditory: '',
    health_observations: '',
    fever_medication: ''
  },
  first_time_habits: {
    sleeps_alone: '', takes_nap: '', restless_sleep: '', insomnia: '',
    sleepwalks: '', eats_alone: '', nightmares: '', uses_utensils: '',
    uses_pacifier: '', uses_bottle: '', uses_toilet_alone: '', wets_clothes: '',
    soils_clothes: '', cleans_self: '', dresses_self: '', thumb_sucking: '',
    plays_with: '', favorite_game: '', plays_with_whom: '', has_play_space: '', cares_for_toys: '',
    emo_affection: '', emo_affection_obs: '',
    emo_adults: '', emo_adults_obs: '',
    emo_tantrums: '', emo_tantrums_obs: '',
    emo_attention: '', emo_attention_obs: '',
    emo_self_harm: '', emo_self_harm_obs: '',
    emo_cries: '', emo_cries_obs: '',
    emo_refuses: '', emo_refuses_obs: '',
    emo_screens: '', emo_screens_obs: '',
    emo_helps: '', emo_helps_obs: '',
    emo_autonomy: '', emo_autonomy_obs: '',
    emo_motor: '', emo_motor_obs: ''
  },
  first_time_family: {
    lives_with_summary: '',
    main_influence: '',
    difficult_behavior: '',
    mother_observations: ''
  }
})

const form = ref(createDefaultForm())

const isFirstTime = computed(() => form.value.enrollment_type === 'nuevo_ingreso')
const totalPages = computed(() => (isFirstTime.value ? 4 : 2))
const studentAgeLabel = computed(() => computeAgeStr(form.value.student.date_of_birth))
const fatherAgeLabel = computed(() => computeAgeStr(form.value.father.date_of_birth))
const motherAgeLabel = computed(() => computeAgeStr(form.value.mother.date_of_birth))

const resolvePreview = (url) => {
  if (!url) return ''
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url
  return `${config.public.apiBase}${url}`
}

const sessionCookie = useCookie('session_token')
const getAuthHeaders = () => {
  const headers = { 'X-Client-Time': new Date().toISOString() }
  const token =
    sessionCookie.value ||
    (import.meta.client
      ? (sessionStorage.getItem('token') ||
          sessionStorage.getItem('feathers-jwt') ||
          sessionStorage.getItem('school_jwt'))
      : null)
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

const fetchStudents = async () => {
  try {
    const res = await $fetch(`${config.public.apiBase}/students?$limit=500`, { headers: getAuthHeaders() })
    registeredStudents.value = Array.isArray(res) ? res : (res.data || [])
  } catch (_) {
    registeredStudents.value = []
  }
}

onMounted(async () => {
  await fetchStudents()
  if (route.query.student_id) {
    selectedStudentId.value = String(route.query.student_id)
    await loadStudentData(route.query.student_id)
  }
})

const loadStudentData = async (studentId) => {
  if (!studentId) return
  let s = registeredStudents.value.find(st => String(st.id) === String(studentId))
  if (!s) {
    try {
      s = await $fetch(`${config.public.apiBase}/students/${studentId}`, { headers: getAuthHeaders() })
    } catch (_) {
      return
    }
  }
  if (!s) return

  const fresh = createDefaultForm()
  const soc = (s.socioeconomic_data && typeof s.socioeconomic_data === 'object') ? s.socioeconomic_data : {}
  const medData = (s.medical_data && typeof s.medical_data === 'object') ? s.medical_data : {}
  const pickup = (s.authorized_pickup && typeof s.authorized_pickup === 'object') ? s.authorized_pickup : {}

  fresh.enrollment_type = soc.enrollment_type || 'regular'
  fresh.student = {
    ...fresh.student,
    id: s.id,
    student_id: s.student_id || '',
    first_name: s.first_name || '',
    last_name: s.last_name || '',
    birth_place: soc.birth_place || '',
    birth_parish: soc.birth_parish || '',
    birth_municipality: soc.birth_municipality || '',
    birth_state: soc.birth_state || '',
    birth_country: soc.birth_country || 'VENEZUELA',
    date_of_birth: s.date_of_birth ? String(s.date_of_birth).slice(0, 10) : '',
    national_id: digitsOnly(s.national_id, 15),
    passport_number: soc.passport_number || '',
    grade: s.grade || '',
    section: s.section || 'U',
    economic_responsible_name: soc.economic_responsible_name || '',
    economic_responsible_occupation: soc.economic_responsible_occupation || '',
    economic_responsible_education: soc.economic_responsible_education || '',
    siblings_in_school: soc.siblings_in_school || '',
    blood_type: s.blood_type || 'unknown',
    gender: ['male', 'female'].includes(String(s.gender || '').toLowerCase()) ? String(s.gender).toLowerCase() : '',
    photo_url: s.photo_url || '',
    address: s.address_line1 || '',
    phone_home: digitsOnly(soc.phone_home, 15),
    phone_relative_neighbor: digitsOnly(soc.phone_relative_neighbor, 15),
    work_phone_father: digitsOnly(soc.work_phone_father, 15),
    work_phone_father_ext: soc.work_phone_father_ext || '',
    work_dept_father: soc.work_dept_father || '',
    work_phone_mother: digitsOnly(soc.work_phone_mother, 15),
    work_phone_mother_ext: soc.work_phone_mother_ext || '',
    work_dept_mother: soc.work_dept_mother || '',
    emergency_viral_phone1: digitsOnly(s.emergency_contact_phone, 15),
    emergency_viral_phone2: digitsOnly(s.doctor_phone, 15),
    emergency_contact_ask_for: s.emergency_contact_name || ''
  }

  if (soc.father) fresh.father = { ...fresh.father, ...soc.father }
  if (soc.mother) fresh.mother = { ...fresh.mother, ...soc.mother }
  if (pickup) fresh.authorized_pickup = { ...fresh.authorized_pickup, ...pickup }
  fresh.socioeconomic = { ...fresh.socioeconomic, ...soc }
  if (Array.isArray(soc.previous_schools) && soc.previous_schools.length > 0) fresh.previous_schools = soc.previous_schools
  if (soc.requirements) fresh.requirements = { ...fresh.requirements, ...soc.requirements }
  if (Array.isArray(soc.chronology) && soc.chronology.length > 0) fresh.chronology = soc.chronology
  if (medData.first_time_medical) {
    fresh.first_time_medical = { ...fresh.first_time_medical, ...medData.first_time_medical }
  } else {
    fresh.first_time_medical.allergies = s.allergies || ''
    fresh.first_time_medical.diseases = s.medical_conditions || ''
    fresh.first_time_medical.medications = s.medications || ''
  }
  if (soc.first_time_habits) fresh.first_time_habits = { ...fresh.first_time_habits, ...soc.first_time_habits }
  if (soc.first_time_family) fresh.first_time_family = { ...fresh.first_time_family, ...soc.first_time_family }

  form.value = fresh
  toast.success(`Expediente cargado para ${s.first_name} ${s.last_name}`, 'Planilla Oficial')
}

const downloadPdf = async (isBlank = false) => {
  isGeneratingPdf.value = true
  try {
    const res = await fetch(`${config.public.apiBase}/enrollment-pdf`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({
        isBlank,
        includeFirstTimeAnnex: isFirstTime.value,
        data: isBlank ? { enrollment_type: form.value.enrollment_type } : form.value,
        student_id: isBlank ? undefined : (form.value.student.id || undefined)
      })
    })

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}))
      throw new Error(errData.error || 'No se pudo generar el documento PDF.')
    }

    const blob = await res.blob()
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url

    const cleanSlug = (str, fb) => String(str || fb).replace(/\s+/g, '_').replace(/[^A-Za-z0-9_-]/g, '') || fb
    const modeTag = isFirstTime.value ? 'NuevoIngreso_4Pag' : 'Regular_2Pag'
    link.download = isBlank
      ? `Ficha_Inscripcion_Blanco_${modeTag}_2026_2027.pdf`
      : `Ficha_Inscripcion_${cleanSlug(form.value.student.last_name, 'Alumno')}_${cleanSlug(form.value.student.first_name, 'Inscripcion')}_${modeTag}.pdf`

    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)

    toast.success(
      isBlank
        ? `Planilla en blanco (${totalPages.value} páginas) descargada para llenado manual.`
        : `Ficha oficial con datos y fotos (${totalPages.value} páginas) descargada.`,
      'Descarga Completa'
    )
  } catch (err) {
    toast.error(err.message || 'No se pudo generar el archivo PDF.', 'Error PDF')
  } finally {
    isGeneratingPdf.value = false
  }
}

const printClean = () => window.print()

const resetForm = () => {
  selectedStudentId.value = ''
  form.value = createDefaultForm()
}

const saveEnrollment = async () => {
  const st = form.value.student
  if (!st.first_name?.trim() || !st.last_name?.trim()) {
    toast.error('Ingrese los nombres y apellidos del estudiante.', 'Validación')
    return
  }
  if (!st.date_of_birth) {
    toast.error('La fecha de nacimiento del estudiante es obligatoria.', 'Validación')
    return
  }
  if (!['male', 'female'].includes(st.gender)) {
    toast.error('Seleccione el sexo del estudiante.', 'Validación')
    return
  }
  if (!st.grade) {
    toast.error('Seleccione el grado o año escolar a inscribir.', 'Validación')
    return
  }
  if (!form.value.father.full_name?.trim() && !form.value.mother.full_name?.trim()) {
    toast.error('Ingrese los datos de al menos un representante (Padre o Madre).', 'Validación')
    return
  }

  const emergencyName = st.emergency_contact_ask_for?.trim() || form.value.mother.full_name?.trim() || form.value.father.full_name?.trim()
  const emergencyPhone = digitsOnly(st.emergency_viral_phone1 || form.value.mother.phone_mobile || form.value.father.phone_mobile, 15)
  if (!emergencyPhone || emergencyPhone.length < 10) {
    toast.error('Ingrese un teléfono de emergencia o celular de representante válido (10 a 15 dígitos numéricos).', 'Validación')
    return
  }

  isSaving.value = true
  const headers = getAuthHeaders()

  try {
    const studentPayload = {
      student_id: st.student_id?.trim() || undefined,
      first_name: st.first_name.trim(),
      last_name: st.last_name.trim(),
      national_id: st.national_id ? digitsOnly(st.national_id, 15) : null,
      blood_type: st.blood_type || 'unknown',
      date_of_birth: st.date_of_birth,
      gender: st.gender,
      grade: st.grade,
      section: st.section || 'U',
      phone_mobile: digitsOnly(form.value.mother.phone_mobile || form.value.father.phone_mobile || emergencyPhone, 15) || null,
      address_line1: st.address?.trim() || null,
      photo_url: st.photo_url || null,
      allergies: form.value.first_time_medical.allergies?.trim() || null,
      medical_conditions: form.value.first_time_medical.diseases?.trim() || null,
      medications: form.value.first_time_medical.medications?.trim() || null,
      emergency_contact_name: emergencyName,
      emergency_contact_rel: form.value.mother.full_name ? 'Madre' : (form.value.father.full_name ? 'Padre' : 'Representante'),
      emergency_contact_phone: emergencyPhone,
      doctor_phone: digitsOnly(st.emergency_viral_phone2, 15) || null,
      insurance_provider: form.value.socioeconomic.hcm_insurance_name || null,
      scholarship: Boolean(form.value.socioeconomic.has_scholarship),
      medical_data: {
        first_time_medical: form.value.first_time_medical
      },
      socioeconomic_data: {
        ...form.value.socioeconomic,
        enrollment_type: form.value.enrollment_type,
        father: form.value.father,
        mother: form.value.mother,
        previous_schools: form.value.previous_schools,
        requirements: form.value.requirements,
        chronology: form.value.chronology,
        birth_place: st.birth_place,
        birth_parish: st.birth_parish,
        birth_municipality: st.birth_municipality,
        birth_state: st.birth_state,
        birth_country: st.birth_country,
        passport_number: st.passport_number,
        school_year: institution.value.academic_year_label || '2026-2027',
        economic_responsible_name: st.economic_responsible_name,
        economic_responsible_occupation: st.economic_responsible_occupation,
        economic_responsible_education: st.economic_responsible_education,
        siblings_in_school: st.siblings_in_school,
        phone_home: st.phone_home,
        phone_relative_neighbor: st.phone_relative_neighbor,
        work_phone_father: st.work_phone_father,
        work_phone_father_ext: st.work_phone_father_ext,
        work_dept_father: st.work_dept_father,
        work_phone_mother: st.work_phone_mother,
        work_phone_mother_ext: st.work_phone_mother_ext,
        work_dept_mother: st.work_dept_mother,
        first_time_habits: form.value.first_time_habits,
        first_time_family: form.value.first_time_family
      },
      authorized_pickup: form.value.authorized_pickup,
      status: 'active'
    }

    let savedStudent
    if (st.id) {
      savedStudent = await $fetch(`${config.public.apiBase}/students/${st.id}`, {
        method: 'PATCH',
        headers,
        body: studentPayload
      })
    } else {
      savedStudent = await $fetch(`${config.public.apiBase}/students`, {
        method: 'POST',
        headers,
        body: studentPayload
      })
    }

    form.value.student.id = savedStudent?.id || st.id

    // Sync Father & Mother to school.parents (upsert without duplicates)
    for (const [roleLabel, person] of [['Padre', form.value.father], ['Madre', form.value.mother]]) {
      if (!person.full_name?.trim()) continue
      const names = person.full_name.trim().split(/\s+/)
      const parentPayload = {
        upsert: true,
        relationship: roleLabel,
        first_name: names[0] || roleLabel,
        last_name: names.slice(1).join(' ') || 'Representante',
        national_id: person.national_id ? `${person.doc_type || 'V'}-${digitsOnly(person.national_id, 15)}` : undefined,
        id_number: person.national_id ? digitsOnly(person.national_id, 15) : undefined,
        email_primary: person.email || `${roleLabel.toLowerCase()}_${Date.now()}@institucion.edu.ve`,
        phone_mobile: digitsOnly(person.phone_mobile, 15) || null,
        occupation: person.occupation || null,
        employer: person.employer || null,
        education_level: person.education_level || null,
        photo_url: person.photo_url || null,
        student_id: savedStudent?.id || st.id || undefined,
        status: 'active'
      }
      await $fetch(`${config.public.apiBase}/parents`, {
        method: 'POST',
        headers,
        body: parentPayload
      }).catch(e => console.warn(`${roleLabel} upsert warning:`, e))
    }

    // Archive PDF copy in backend silently
    try {
      await fetch(`${config.public.apiBase}/enrollment-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          isBlank: false,
          includeFirstTimeAnnex: isFirstTime.value,
          data: form.value,
          student_id: savedStudent?.id || st.id
        })
      })
    } catch (_) {}

    toast.success('Expediente oficial guardado en PostgreSQL y copia PDF archivada con éxito.', 'Inscripción Guardada')
    await fetchStudents()
  } catch (err) {
    toast.error(err.data?.message || err.message || 'No se pudo guardar el expediente.', 'Error al Guardar')
  } finally {
    isSaving.value = false
  }
}
</script>

<style scoped>
.page-sheet {
  color-scheme: light !important;
  background-color: #ffffff !important;
  color: #0f172a !important;
}

.page-sheet input[type="text"],
.page-sheet input[type="date"],
.page-sheet input[type="tel"],
.page-sheet input[type="email"],
.page-sheet input[type="number"],
.page-sheet select,
.page-sheet textarea {
  color-scheme: light !important;
  background-color: #ffffff !important;
  color: #0f172a !important;
  padding: 5px 8px !important;
  min-height: 28px;
  font-size: 11px !important;
}

.page-sheet input:focus,
.page-sheet select:focus,
.page-sheet textarea:focus {
  outline: none !important;
  border-color: #1e3a8a !important;
  box-shadow: 0 0 0 2px rgba(30, 58, 138, 0.14) !important;
}

@media print {
  body, html {
    background-color: #ffffff !important;
    color: #000000 !important;
  }

  @page {
    size: letter portrait;
    margin: 8mm 10mm;
  }

  .page-sheet {
    box-shadow: none !important;
    border: none !important;
    padding: 0 !important;
    margin: 0 !important;
    border-radius: 0 !important;
  }

  .page-break-before {
    break-before: page !important;
    page-break-before: always !important;
  }
}
</style>
