<template>
  <div class="min-h-screen overflow-x-clip bg-[var(--bg-body)] text-[var(--text-main)] transition-colors duration-200">
    <!-- Top Navigation Bar -->
    <header class="sticky top-0 z-40 bg-[var(--bg-surface)]/95 backdrop-blur-sm border-b border-[var(--border-color)]">
      <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <NuxtLink to="/landing" class="flex items-center gap-2.5 min-w-0 focus-visible:outline-2 focus-visible:outline-[var(--primary)] rounded-lg">
          <div class="h-9 px-1.5 rounded-lg bg-white border border-slate-200 dark:border-slate-700 flex items-center justify-center flex-shrink-0">
            <img src="/nexusacademix-mark.png" alt="NexusAcademix" class="h-7 w-auto object-contain" />
          </div>
          <div class="min-w-0">
            <p class="text-sm font-bold font-display text-[var(--text-heading)] truncate leading-tight">
              NexusAcademix
            </p>
            <p class="text-[11px] text-[var(--text-muted)] leading-tight truncate">
              Gestión escolar para Venezuela
            </p>
          </div>
        </NuxtLink>

        <nav class="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--text-muted)]">
          <a href="#herramientas" class="hover:text-[var(--text-heading)] transition-colors">Cómo ayuda</a>
          <a href="#aula-viva" class="hover:text-[var(--text-heading)] transition-colors">Aula interactiva</a>
          <a href="#planes" class="hover:text-[var(--text-heading)] transition-colors">Planes</a>
          <a href="#preguntas" class="hover:text-[var(--text-heading)] transition-colors">Preguntas</a>
        </nav>

        <div class="flex items-center gap-2">
          <ui-theme-switcher />
          <NuxtLink
            to="/auth/login"
            class="btn-secondary px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg whitespace-nowrap"
          >
            Ingresar
          </NuxtLink>
          <a
            href="#demo"
            class="hidden sm:inline-flex btn-primary px-4 py-2 text-xs sm:text-sm font-medium rounded-lg whitespace-nowrap"
          >
            Pedir una demo
          </a>
        </div>
      </div>
    </header>

    <!-- Hero Section (Fits cleanly inside 1280x800) -->
    <section class="border-b border-[var(--border-color)]">
      <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <div class="lg:col-span-7 space-y-6">
          <p class="text-sm font-medium text-[var(--primary)]">
            Hecho desde el aula para colegios de Venezuela
          </p>

          <h1 class="text-3xl sm:text-5xl font-bold font-display text-[var(--text-heading)] tracking-tight leading-[1.1] break-words min-w-0">
            Menos papeleo escolar. Más tiempo para enseñar y acompañar a cada estudiante.
          </h1>

          <p class="text-base text-[var(--text-muted)] leading-relaxed max-w-xl">
            NexusAcademix reúne notas, asistencia, tareas, exámenes interactivos, cobranzas con tasa BCV en vivo y boletas verificables con QR en un solo lugar claro para dirección, docentes, familias y estudiantes.
          </p>

          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            <NuxtLink
              to="/auth/login"
              class="btn-primary px-6 py-3 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <span>Probar el sistema</span>
            </NuxtLink>
            <NuxtLink
              to="/verificar-boleta"
              class="btn-secondary px-6 py-3 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2"
            >
              <ui-icon name="shield" size="sm" />
              <span>Verificar una boleta</span>
            </NuxtLink>
          </div>
        </div>

        <!-- Honest Real-System Snapshot (no fake metrics, only real capabilities in code) -->
        <div class="lg:col-span-5">
          <div class="surface-card rounded-2xl p-6 space-y-5">
            <div class="flex items-start justify-between gap-3 border-b border-[var(--border-color)] pb-4">
              <div>
                <p class="text-xs text-[var(--text-muted)]">Así trabaja un colegio en NexusAcademix</p>
                <p class="text-base font-bold font-display text-[var(--text-heading)] mt-0.5">Año escolar 2026–2027</p>
              </div>
              <span class="text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                v2.2 activa
              </span>
            </div>

            <dl class="grid grid-cols-2 gap-x-6 gap-y-5">
              <div>
                <dt class="text-xs text-[var(--text-muted)]">Roles con acceso propio</dt>
                <dd class="text-2xl font-bold font-display text-[var(--text-heading)] tabular-nums mt-0.5">7</dd>
                <dd class="text-[11px] text-[var(--text-muted)] mt-0.5">Dirección, CE, Coord., Docente, Admin, Familia y Alumno</dd>
              </div>
              <div>
                <dt class="text-xs text-[var(--text-muted)]">Dinámicas de evaluación</dt>
                <dd class="text-2xl font-bold font-display text-[var(--text-heading)] tabular-nums mt-0.5">9</dd>
                <dd class="text-[11px] text-[var(--text-muted)] mt-0.5">Desde selección simple hasta sopa de letras y memoria</dd>
              </div>
              <div>
                <dt class="text-xs text-[var(--text-muted)]">Fechas MPPE cargadas</dt>
                <dd class="text-2xl font-bold font-display text-[var(--text-heading)] tabular-nums mt-0.5">239</dd>
                <dd class="text-[11px] text-[var(--text-muted)] mt-0.5">Momentos, feriados y efemérides</dd>
              </div>
              <div>
                <dt class="text-xs text-[var(--text-muted)]">Modelos de boleta PDF</dt>
                <dd class="text-2xl font-bold font-display text-[var(--text-heading)] tabular-nums mt-0.5">3</dd>
                <dd class="text-[11px] text-[var(--text-muted)] mt-0.5">Con código QR público verificable</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>

    <!-- Core Modules: Clean Editorial Numbered Grid (no boxed icon-in-square slop) -->
    <section id="herramientas" class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-12">
      <div class="max-w-2xl space-y-3">
        <h2 class="text-2xl sm:text-4xl font-bold font-display text-[var(--text-heading)] tracking-tight leading-tight">
          Cada persona del colegio encuentra exactamente lo que necesita
        </h2>
        <p class="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed">
          Sin menús confusos ni hojas de cálculo regadas por WhatsApp. La dirección mantiene el control, los docentes ganan horas cada semana y las familias se sienten acompañadas.
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
        <article
          v-for="(mod, idx) in modules"
          :key="mod.title"
          class="border-t border-[var(--border-color)] pt-5 space-y-2.5"
        >
          <span class="text-xs font-mono font-semibold text-[var(--primary)] tabular-nums">
            0{{ idx + 1 }}
          </span>
          <h3 class="text-lg font-bold font-display text-[var(--text-heading)] leading-snug">
            {{ mod.title }}
          </h3>
          <p class="text-sm text-[var(--text-muted)] leading-relaxed">
            {{ mod.description }}
          </p>
        </article>
      </div>
    </section>

    <!-- Human Highlight: Interactive Classroom & Creator Note -->
    <section id="aula-viva" class="border-y border-[var(--border-color)] bg-[var(--bg-surface)]/55">
      <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        <div class="lg:col-span-6 space-y-4">
          <p class="text-sm font-medium text-[var(--primary)]">Aula interactiva y gamificación</p>
          <h2 class="text-2xl sm:text-3xl font-bold font-display text-[var(--text-heading)] leading-tight">
            Evaluaciones que motivan a participar sin perder el rigor académico
          </h2>
          <p class="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed">
            El docente puede crear tanto su prueba escrita oficial para imprimir como una evaluación interactiva en vivo con código QR de 6 dígitos, temporizador por pregunta, ruleta de clase y retroalimentación pedagógica inmediata.
          </p>
          <p class="text-sm text-[var(--text-muted)] leading-relaxed">
            Al terminar, la calificación oficial (100% basada en exactitud, no en velocidad) queda registrada y lista para las boletas del lapso.
          </p>
        </div>

        <div class="lg:col-span-6 space-y-4">
          <p class="text-sm font-medium text-[var(--primary)]">Una nota sobre por qué existe NexusAcademix</p>
          <blockquote class="border-l-2 border-[var(--primary)] pl-5 space-y-3">
            <p class="text-base sm:text-lg text-[var(--text-heading)] leading-relaxed font-medium">
              «Lo construimos trabajando día a día dentro de un colegio real: escuchando a docentes que corregían de noche, a administración conciliando pagos en dos cuentas distintas y a padres que solo quieren saber cómo va su hijo con claridad y respeto.»
            </p>
            <footer class="text-sm text-[var(--text-muted)]">
              <strong class="font-semibold text-[var(--text-heading)]">José Vásquez</strong> — Docente y desarrollador, Caracas
            </footer>
          </blockquote>

          <div class="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div class="space-y-1">
              <p class="font-semibold text-[var(--text-heading)]">Privacidad estudiantil</p>
              <p class="text-xs text-[var(--text-muted)] leading-relaxed">Los estudiantes ingresan sin Telegram 2FA y el listado de sobresalientes permanece reservado a Coordinación, Control de Estudios y Dirección.</p>
            </div>
            <div class="space-y-1">
              <p class="font-semibold text-[var(--text-heading)]">Finanzas transparentes</p>
              <p class="text-xs text-[var(--text-muted)] leading-relaxed">Tasa BCV en tiempo real, cuentas divididas (colegio y sociedad de padres), exoneraciones a hijos de trabajadores y becados.</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Security & Trust Strip (clean, restrained) -->
    <section id="seguridad" class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div v-for="sec in securityFeatures" :key="sec.title" class="space-y-1.5">
          <p class="text-sm font-bold text-[var(--text-heading)]">{{ sec.title }}</p>
          <p class="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">{{ sec.description }}</p>
        </div>
      </div>
    </section>

    <!-- SaaS Pricing Section -->
    <section id="planes" class="border-t border-[var(--border-color)] max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
      <div class="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div class="max-w-xl space-y-2">
          <h2 class="text-2xl sm:text-3xl font-bold font-display text-[var(--text-heading)]">
            Planes según el tamaño de tu matrícula
          </h2>
          <p class="text-sm text-[var(--text-muted)]">
            Sin cobros sorpresa por usuario o docente. Actualizaciones adaptadas al calendario venezolano y acompañamiento directo en español.
          </p>
        </div>

        <div class="inline-flex items-center p-1 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] self-start">
          <button
            type="button"
            @click="billingCycle = 'monthly'"
            :class="billingCycle === 'monthly' ? 'bg-[var(--primary)] text-white font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text-heading)]'"
            class="px-3.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer"
          >
            Mensual
          </button>
          <button
            type="button"
            @click="billingCycle = 'annual'"
            :class="billingCycle === 'annual' ? 'bg-[var(--primary)] text-white font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text-heading)]'"
            class="px-3.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer"
          >
            Anual (−20%)
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        <article
          v-for="plan in plans"
          :key="plan.name"
          class="surface-card rounded-2xl p-6 flex flex-col justify-between gap-6"
          :class="plan.featured ? 'ring-2 ring-[var(--primary)]' : ''"
        >
          <div class="space-y-4">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-lg font-bold font-display text-[var(--text-heading)]">{{ plan.name }}</h3>
              <span
                v-if="plan.featured"
                class="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--primary)] text-white"
              >
                Más elegido
              </span>
            </div>
            <p class="text-xs sm:text-sm text-[var(--text-muted)]">{{ plan.subtitle }}</p>

            <div class="flex items-baseline gap-1">
              <span class="text-3xl sm:text-4xl font-bold font-display text-[var(--text-heading)] tabular-nums">
                ${{ billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice }}
              </span>
              <span class="text-xs text-[var(--text-muted)]">/ mes</span>
            </div>

            <ul class="space-y-2.5 pt-3 border-t border-[var(--border-color)]">
              <li v-for="feat in plan.features" :key="feat" class="flex items-start gap-2 text-xs sm:text-sm text-[var(--text-main)]">
                <ui-icon name="check" size="xs" class="text-emerald-600 dark:text-emerald-400 mt-1 flex-shrink-0" />
                <span>{{ feat }}</span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            @click="selectPlanAndScroll(plan.name)"
            :class="plan.featured ? 'btn-primary' : 'btn-secondary'"
            class="w-full py-2.5 rounded-xl text-sm font-semibold text-center cursor-pointer"
          >
            {{ plan.cta }}
          </button>
        </article>
      </div>
    </section>

    <!-- FAQ -->
    <section id="preguntas" class="border-t border-[var(--border-color)] bg-[var(--bg-surface)]/40">
      <div class="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
        <div class="space-y-1.5">
          <h2 class="text-2xl font-bold font-display text-[var(--text-heading)]">Preguntas frecuentes</h2>
          <p class="text-sm text-[var(--text-muted)]">Respuestas directas antes de dar el paso en tu institución.</p>
        </div>

        <div class="divide-y divide-[var(--border-color)] border-y border-[var(--border-color)]">
          <div
            v-for="(item, idx) in faqs"
            :key="item.q"
          >
            <button
              type="button"
              @click="openFaq = openFaq === idx ? null : idx"
              class="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
            >
              <span class="text-sm sm:text-base font-semibold text-[var(--text-heading)]">{{ item.q }}</span>
              <ui-icon name="chevronDown" size="sm" class="text-[var(--text-muted)] flex-shrink-0 transition-transform duration-200" :class="openFaq === idx ? 'rotate-180' : ''" />
            </button>
            <p v-if="openFaq === idx" class="pb-4 text-sm text-[var(--text-muted)] leading-relaxed">
              {{ item.a }}
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- Demo Request Form & Direct Contact -->
    <section id="demo" class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
      <div class="surface-card rounded-2xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div class="lg:col-span-5 space-y-4">
          <h2 class="text-2xl sm:text-3xl font-bold font-display text-[var(--text-heading)] leading-tight">
            Conversemos sobre tu colegio
          </h2>
          <p class="text-sm text-[var(--text-muted)] leading-relaxed">
            Cuéntanos cómo trabajan hoy y te mostramos la plataforma funcionando en vivo, sin compromiso y adaptada al tamaño de tu matrícula.
          </p>

          <div class="space-y-1.5 pt-2 text-sm text-[var(--text-main)]">
            <p>
              WhatsApp:
              <a :href="whatsappUrl" target="_blank" rel="noopener noreferrer" class="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline tabular-nums">
                +58 426 921 7118
              </a>
            </p>
            <p>
              Correo:
              <a href="mailto:jvasquez978@gmail.com" class="text-[var(--primary)] font-semibold hover:underline">
                jvasquez978@gmail.com
              </a>
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2 pt-1">
            <a
              v-for="social in socialLinks"
              :key="social.label"
              :href="social.url"
              target="_blank"
              rel="noopener noreferrer"
              class="px-2.5 py-1 rounded-lg text-xs font-medium border border-[var(--border-color)] bg-[var(--bg-body)] text-[var(--text-main)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
            >
              {{ social.label }}
            </a>
          </div>

          <div class="flex flex-wrap gap-3 pt-2">
            <a
              :href="whatsappUrl"
              target="_blank"
              rel="noopener noreferrer"
              data-testid="landing-whatsapp-btn"
              class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
            >
              <ui-icon name="message" size="sm" />
              <span>Escribir por WhatsApp</span>
            </a>
            <NuxtLink to="/auth/login" class="btn-secondary px-5 py-2.5 rounded-xl text-sm font-medium">
              Ir al sistema
            </NuxtLink>
          </div>
        </div>

        <form @submit.prevent="submitDemoRequest" class="lg:col-span-7 space-y-4">
          <div v-if="demoSubmitted" class="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 space-y-2 text-sm">
            <p class="font-bold text-emerald-700 dark:text-emerald-300">¡Solicitud lista para enviar!</p>
            <p class="text-[var(--text-main)] leading-relaxed text-xs sm:text-sm">
              Gracias, <strong>{{ demoForm.fullName }}</strong>. Preparamos el resumen de <strong>{{ demoForm.schoolName }}</strong> (Plan {{ demoForm.plan }}) para coordinar tu demostración por WhatsApp.
            </p>
            <div class="flex flex-wrap gap-2 pt-1">
              <a
                :href="whatsappUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                <ui-icon name="message" size="xs" />
                <span>Abrir WhatsApp con mi solicitud</span>
              </a>
              <button type="button" @click="demoSubmitted = false" class="btn-secondary px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer">
                Editar datos
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label for="demo-name" class="block text-xs font-medium text-[var(--text-main)] mb-1">Nombre y apellido *</label>
              <input id="demo-name" v-model="demoForm.fullName" required class="input-field py-2.5 text-sm" placeholder="Ej: María Pérez" />
            </div>
            <div>
              <label for="demo-school" class="block text-xs font-medium text-[var(--text-main)] mb-1">Nombre del colegio *</label>
              <input id="demo-school" v-model="demoForm.schoolName" required class="input-field py-2.5 text-sm" placeholder="Ej: U.E. San José" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label for="demo-email" class="block text-xs font-medium text-[var(--text-main)] mb-1">Correo electrónico *</label>
              <input id="demo-email" v-model="demoForm.email" type="email" required class="input-field py-2.5 text-sm" placeholder="direccion@colegio.edu.ve" />
            </div>
            <div>
              <label for="demo-phone" class="block text-xs font-medium text-[var(--text-main)] mb-1">Teléfono o WhatsApp *</label>
              <input id="demo-phone" v-model="demoForm.phone" type="tel" required class="input-field py-2.5 text-sm" placeholder="+58 426 000 0000" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label for="demo-size" class="block text-xs font-medium text-[var(--text-main)] mb-1">Matrícula aproximada</label>
              <select id="demo-size" v-model="demoForm.studentsRange" class="input-field py-2.5 text-sm">
                <option value="Hasta 250 estudiantes">Hasta 250 estudiantes</option>
                <option value="251 – 600 estudiantes">251 – 600 estudiantes</option>
                <option value="Más de 600 / multi-sede">Más de 600 / multi-sede</option>
              </select>
            </div>
            <div>
              <label for="demo-plan" class="block text-xs font-medium text-[var(--text-main)] mb-1">Plan de interés</label>
              <select id="demo-plan" v-model="demoForm.plan" class="input-field py-2.5 text-sm">
                <option value="Esencial">Esencial</option>
                <option value="Profesional">Profesional</option>
                <option value="Institucional">Institucional</option>
              </select>
            </div>
          </div>

          <div>
            <label for="demo-message" class="block text-xs font-medium text-[var(--text-main)] mb-1">Comentario opcional</label>
            <textarea id="demo-message" v-model="demoForm.message" rows="2" class="input-field py-2.5 text-sm resize-none" placeholder="¿Qué proceso te gustaría ordenar primero en tu institución?" />
          </div>

          <button
            type="submit"
            data-testid="landing-demo-submit-btn"
            class="w-full sm:w-auto btn-primary px-6 py-3 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Solicitar demostración</span>
          </button>
        </form>
      </div>
    </section>

    <!-- Floating WhatsApp Button (subtle opacity until hover, matching user preference) -->
    <a
      :href="whatsappUrl"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escribir por WhatsApp"
      class="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-emerald-600/85 hover:bg-emerald-600 text-white text-xs font-semibold shadow-md backdrop-blur-xs transition-colors"
    >
      <ui-icon name="message" size="sm" />
      <span class="hidden sm:inline">WhatsApp</span>
    </a>

    <!-- Footer -->
    <footer class="border-t border-[var(--border-color)] py-8">
      <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--text-muted)] text-center sm:text-left">
        <div class="flex flex-col sm:flex-row items-center gap-2.5">
          <div class="h-7 px-1 rounded-md bg-white border border-slate-200 dark:border-slate-700 flex items-center justify-center flex-shrink-0">
            <img src="/nexusacademix-mark.png" alt="NexusAcademix" class="h-5 w-auto object-contain" />
          </div>
          <p class="leading-relaxed">
            © {{ new Date().getFullYear() }} NexusAcademix — Desarrollado por
            <a href="https://josevasquez-dev.vercel.app/" target="_blank" rel="noopener noreferrer" class="font-semibold text-[var(--text-heading)] hover:text-[var(--primary)] hover:underline whitespace-nowrap">José Vásquez</a>
          </p>
        </div>
        <div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          <a href="mailto:jvasquez978@gmail.com" class="hover:text-[var(--text-heading)]">jvasquez978@gmail.com</a>
          <a :href="whatsappUrl" target="_blank" rel="noopener noreferrer" class="hover:text-[var(--text-heading)] tabular-nums">+58 426 921 7118</a>
          <a
            v-for="social in socialLinks"
            :key="`ft-${social.label}`"
            :href="social.url"
            target="_blank"
            rel="noopener noreferrer"
            class="hover:text-[var(--text-heading)]"
          >
            {{ social.label }}
          </a>
          <NuxtLink to="/verificar-boleta" class="hover:text-[var(--text-heading)]">Verificación QR</NuxtLink>
          <NuxtLink to="/auth/login" class="hover:text-[var(--text-heading)]">Acceso</NuxtLink>
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed } from 'vue'

definePageMeta({
  layout: false
})

useHead({
  title: 'NexusAcademix — Gestión escolar hecha desde el aula',
  link: [
    { rel: 'icon', type: 'image/png', href: '/nexusacademix-mark.png' }
  ]
})

const whatsappPhone = '584269217118'

const socialLinks = [
  { label: 'LinkedIn', url: 'https://www.linkedin.com/in/jose-vasquez978' },
  { label: 'GitHub', url: 'https://github.com/jav978' },
  { label: 'Instagram', url: 'https://www.instagram.com/jav_978/' },
  { label: 'X', url: 'https://x.com/JoseAntonio978' },
  { label: 'Portafolio', url: 'https://josevasquez-dev.vercel.app/' }
]

const billingCycle = ref<'monthly' | 'annual'>('monthly')
const openFaq = ref<number | null>(0)
const demoSubmitted = ref(false)

const demoForm = reactive({
  fullName: '',
  schoolName: '',
  email: '',
  phone: '',
  studentsRange: '251 – 600 estudiantes',
  plan: 'Profesional',
  message: ''
})

const whatsappUrl = computed(() => {
  const lines = [
    `Hola, deseo solicitar una demostración de NexusAcademix.`,
    demoForm.fullName ? `Nombre: ${demoForm.fullName}` : '',
    demoForm.schoolName ? `Colegio: ${demoForm.schoolName}` : '',
    demoForm.email ? `Correo: ${demoForm.email}` : '',
    demoForm.phone ? `Teléfono: ${demoForm.phone}` : '',
    `Matrícula: ${demoForm.studentsRange}`,
    `Plan de interés: ${demoForm.plan}`,
    demoForm.message ? `Nota: ${demoForm.message}` : ''
  ].filter(Boolean)
  return `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(lines.join('\n'))}`
})

const selectPlanAndScroll = (planName: string) => {
  demoForm.plan = planName
  const el = document.getElementById('demo')
  if (el) el.scrollIntoView({ behavior: 'smooth' })
}

const submitDemoRequest = () => {
  demoSubmitted.value = true
}

const modules = [
  {
    title: 'Notas claras para Media y Primaria',
    description: 'Escala 1–20 automática para Media General y evaluación cualitativa C/P/I para Inicial y Primaria, sin recalcular fórmulas a mano.'
  },
  {
    title: 'Tareas con acuse de lectura real',
    description: 'Envía guías con fecha tope y contador de días. El docente ve quién la abrió y la aceptó, con visto bueno de Control de Estudios.'
  },
  {
    title: 'Exámenes interactivos en el aula',
    description: 'Nueve dinámicas listas (selección, V/F, completa la frase, sopa de letras, parejas, ordenar, memoria y ahorcado) más sala en vivo con QR y ruleta.'
  },
  {
    title: 'Boletas PDF oficiales con QR',
    description: 'Tres diseños listos para imprimir o compartir en digital. Cualquier persona puede verificar su autenticidad escaneando el código QR.'
  },
  {
    title: 'Cobranzas con tasa BCV en vivo',
    description: 'Pagos divididos en dos cuentas (colegio y sociedad de padres), recibos A4, exoneraciones a hijos del personal y becas escolares.'
  },
  {
    title: 'Manual paso a paso por rol',
    description: 'Cada perfil cuenta con su propia guía visual con capturas reales del sistema para aprender a usarlo en minutos.'
  }
]

const securityFeatures = [
  {
    title: 'Verificación 2FA con Telegram',
    description: 'Actívala por rol cuando la necesites: obligatoria para personal y opcional en demostraciones. Los estudiantes nunca usan Telegram.'
  },
  {
    title: 'Marca blanca por colegio',
    description: 'Configura logotipo, RIF, código DEA, colores y cuentas bancarias desde el panel administrativo sin tocar código.'
  },
  {
    title: 'Protección de datos históricos',
    description: 'Desactivación suave sin borrar registros, cierre automático por inactividad y bitácora completa de auditoría.'
  },
  {
    title: 'Exportación y respaldos',
    description: 'Descarga reportes en PDF, Excel, Word o CSV y guarda respaldos SQL cuando lo necesites.'
  }
]

const plans = [
  {
    name: 'Esencial',
    subtitle: 'Para preescolares y colegios pequeños que quieren orden desde el primer día.',
    monthlyPrice: 49,
    annualPrice: 39,
    featured: false,
    cta: 'Solicitar demo Esencial',
    features: [
      'Hasta 250 estudiantes activos',
      'Notas Media (1–20) y Primaria (C/P/I)',
      'Asistencia diaria y calendario MPPE 2026–2027',
      'Boletas PDF oficiales con código QR',
      'Docentes y personal ilimitados'
    ]
  },
  {
    name: 'Profesional',
    subtitle: 'La experiencia completa para colegios con primaria y media general.',
    monthlyPrice: 89,
    annualPrice: 71,
    featured: true,
    cta: 'Comenzar con Profesional',
    features: [
      'Hasta 600 estudiantes activos',
      'Todo lo incluido en Esencial',
      'Tareas con confirmación y exámenes interactivos en vivo',
      'Cobranzas, tasa BCV en vivo, becas y exoneraciones',
      '2FA con Telegram configurable por rol'
    ]
  },
  {
    name: 'Institucional',
    subtitle: 'Para instituciones grandes o redes educativas con varias sedes.',
    monthlyPrice: 149,
    annualPrice: 119,
    featured: false,
    cta: 'Hablar con el equipo',
    features: [
      'Matrícula ilimitada y soporte multi-sede',
      'Todo lo incluido en Profesional',
      'Marca blanca completa (logo, dominio y colores)',
      'Respaldos SQL, Excel y CSV programables',
      'Migración asistida y acompañamiento docente'
    ]
  }
]

const faqs = [
  {
    q: '¿Podemos traer nuestra matrícula actual desde Excel?',
    a: 'Sí. Acompañamos la importación limpia de estudiantes, representantes y secciones desde tus hojas de cálculo actuales para que no empieces de cero.'
  },
  {
    q: '¿Cómo manejan las exoneraciones de hijos de docentes y becados?',
    a: 'Administración puede marcar cada caso en el Semáforo de Solvencia (hijo de trabajador, hijo de docente, beca o caso especial) y el cobro masivo los omite automáticamente.'
  },
  {
    q: '¿Los estudiantes usan Telegram para entrar?',
    a: 'No. Por seguridad y criterio pedagógico, los estudiantes ingresan únicamente con su correo y contraseña a su espacio de consulta, tareas y evaluaciones.'
  },
  {
    q: '¿Funciona bien en teléfonos celulares?',
    a: 'Sí. Las pantallas de notas, planificación semanal, cátedras, asistencia, tareas y evaluaciones interactivas están adaptadas para leerse y usarse cómodamente desde el teléfono.'
  }
]
</script>
