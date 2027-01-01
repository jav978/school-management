<template>
  <div class="min-h-screen bg-[var(--bg-body)] text-[var(--text-main)] transition-colors">
    <!-- Top Navigation Bar -->
    <header class="sticky top-0 z-40 bg-[var(--bg-surface)]/92 backdrop-blur-sm border-b border-[var(--border-color)]">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <NuxtLink to="/landing" class="flex items-center gap-2.5 min-w-0">
          <div class="h-9 px-1.5 rounded-lg bg-white border border-slate-200 dark:border-slate-700 flex items-center justify-center flex-shrink-0">
            <img src="/nexusacademix-mark.png" alt="NexusAcademix" class="h-7 w-auto object-contain" />
          </div>
          <div class="min-w-0">
            <p class="text-sm font-bold font-display text-[var(--text-heading)] truncate leading-tight">
              NexusAcademix
            </p>
            <p class="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Plataforma Escolar SaaS
            </p>
          </div>
        </NuxtLink>

        <nav class="hidden md:flex items-center gap-6 text-xs font-semibold text-[var(--text-muted)]">
          <button type="button" @click="scrollToSection('modulos')" class="hover:text-[var(--text-heading)] transition-colors cursor-pointer">Módulos</button>
          <button type="button" @click="scrollToSection('seguridad')" class="hover:text-[var(--text-heading)] transition-colors cursor-pointer">Seguridad</button>
          <button type="button" @click="scrollToSection('planes')" class="hover:text-[var(--text-heading)] transition-colors cursor-pointer">Planes</button>
          <button type="button" @click="scrollToSection('faq')" class="hover:text-[var(--text-heading)] transition-colors cursor-pointer">Preguntas</button>
        </nav>

        <div class="flex items-center gap-2">
          <ui-theme-switcher />
          <NuxtLink
            to="/auth/login"
            class="btn-secondary px-3 sm:px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap"
          >
            Iniciar sesión
          </NuxtLink>
          <button
            type="button"
            @click="scrollToSection('demo')"
            class="hidden sm:inline-flex btn-primary px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer"
          >
            Solicitar demo
          </button>
        </div>
      </div>
    </header>

    <!-- Hero Section -->
    <section class="relative overflow-hidden border-b border-[var(--border-color)]">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <div class="lg:col-span-7 space-y-6">
          <span class="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-heading)]">
            <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
            Adaptado al MPPE Venezuela · Año Escolar 2026–2027
          </span>

          <h1 class="text-3xl sm:text-5xl font-bold font-display text-[var(--text-heading)] tracking-tight leading-[1.12]">
            Gestión escolar ágil, segura y lista para tu institución.
          </h1>

          <p class="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed max-w-2xl">
            Centraliza calificaciones (Media General 1–20 e Inicial/Primaria C/P/I), boletas PDF nativas con verificación QR, control de solvencia, asistencia y el calendario oficial MPPE en una plataforma moderna que funciona impecable en computadora y teléfono.
          </p>

          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
            <NuxtLink
              to="/auth/login"
              class="btn-primary px-6 py-3 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <span>Entrar a la demostración</span>
              <ui-icon name="arrowRight" size="sm" />
            </NuxtLink>
            <NuxtLink
              to="/verificar-boleta"
              class="btn-secondary px-6 py-3 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <ui-icon name="shield" size="sm" />
              <span>Verificar boleta con QR</span>
            </NuxtLink>
          </div>

          <div class="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-[var(--text-muted)]">
            <span class="inline-flex items-center gap-1.5"><ui-icon name="check" size="xs" class="text-emerald-600 dark:text-emerald-400" /> Marca blanca por colegio</span>
            <span class="inline-flex items-center gap-1.5"><ui-icon name="check" size="xs" class="text-emerald-600 dark:text-emerald-400" /> Verificación 2FA con Telegram</span>
            <span class="inline-flex items-center gap-1.5"><ui-icon name="check" size="xs" class="text-emerald-600 dark:text-emerald-400" /> Sin scroll horizontal en móvil</span>
          </div>
        </div>

        <!-- Product Snapshot Card -->
        <div class="lg:col-span-5">
          <div class="surface-card rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl">
            <div class="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
              <div>
                <p class="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Resumen operativo en vivo</p>
                <p class="text-sm font-bold font-display text-[var(--text-heading)]">Control de Estudios · 2026–2027</p>
              </div>
              <span class="px-2.5 py-1 rounded-md text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                En línea
              </span>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div class="p-3.5 rounded-xl bg-[var(--bg-alt)]/70 border border-[var(--border-color)]">
                <p class="text-[11px] text-[var(--text-muted)]">Fechas MPPE</p>
                <p class="text-2xl font-bold font-display text-[var(--text-heading)] tabular-nums mt-0.5">239</p>
                <p class="text-[10px] text-[var(--text-muted)] mt-0.5">Efemérides y momentos</p>
              </div>
              <div class="p-3.5 rounded-xl bg-[var(--bg-alt)]/70 border border-[var(--border-color)]">
                <p class="text-[11px] text-[var(--text-muted)]">Modelos PDF</p>
                <p class="text-2xl font-bold font-display text-[var(--text-heading)] tabular-nums mt-0.5">3</p>
                <p class="text-[10px] text-[var(--text-muted)] mt-0.5">Con código QR oficial</p>
              </div>
              <div class="p-3.5 rounded-xl bg-[var(--bg-alt)]/70 border border-[var(--border-color)]">
                <p class="text-[11px] text-[var(--text-muted)]">Roles RBAC</p>
                <p class="text-2xl font-bold font-display text-[var(--text-heading)] tabular-nums mt-0.5">6</p>
                <p class="text-[10px] text-[var(--text-muted)] mt-0.5">Permisos granulares</p>
              </div>
              <div class="p-3.5 rounded-xl bg-[var(--bg-alt)]/70 border border-[var(--border-color)]">
                <p class="text-[11px] text-[var(--text-muted)]">Temas visuales</p>
                <p class="text-2xl font-bold font-display text-[var(--text-heading)] tabular-nums mt-0.5">3 × 2</p>
                <p class="text-[10px] text-[var(--text-muted)] mt-0.5">Paletas claro y oscuro</p>
              </div>
            </div>

            <div class="rounded-xl p-3.5 border border-[var(--border-color)] bg-[var(--primary-soft)] flex items-center gap-3">
              <div class="w-9 h-9 rounded-lg bg-[var(--primary)] text-white flex items-center justify-center flex-shrink-0">
                <ui-icon name="bell" size="sm" />
              </div>
              <div class="min-w-0">
                <p class="text-xs font-semibold text-[var(--text-heading)] truncate">Alertas y efemérides diarias</p>
                <p class="text-[11px] text-[var(--text-muted)] truncate">Recordatorios automáticos integrados en la campana del sistema.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Modules Grid -->
    <section id="modulos" class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
      <div class="max-w-2xl space-y-2">
        <p class="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">Todo en una sola plataforma</p>
        <h2 class="text-2xl sm:text-3xl font-bold font-display text-[var(--text-heading)]">
          Diseñado para el ritmo real de un colegio
        </h2>
        <p class="text-sm text-[var(--text-muted)]">
          Cada rol ve exactamente lo que necesita: sin pantallas saturadas, sin duplicar trabajo en Excel y con reportes listos para imprimir.
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        <article
          v-for="mod in modules"
          :key="mod.title"
          class="surface-card rounded-2xl p-6 space-y-3 hover:border-[var(--primary)]/50 transition-colors"
        >
          <div class="w-10 h-10 rounded-xl bg-[var(--bg-alt)] border border-[var(--border-color)] flex items-center justify-center text-[var(--primary)]">
            <ui-icon :name="mod.icon" size="md" />
          </div>
          <h3 class="text-base font-bold font-display text-[var(--text-heading)]">{{ mod.title }}</h3>
          <p class="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">{{ mod.description }}</p>
        </article>
      </div>
    </section>

    <!-- Security & Multi-Tenant Section -->
    <section id="seguridad" class="border-y border-[var(--border-color)] bg-[var(--bg-surface)]/50">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div class="lg:col-span-5 space-y-3">
          <p class="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">Seguridad y Marca Blanca</p>
          <h2 class="text-2xl sm:text-3xl font-bold font-display text-[var(--text-heading)]">
            Protección real para tus datos académicos y administrativos
          </h2>
          <p class="text-sm text-[var(--text-muted)] leading-relaxed">
            Personaliza el nombre del colegio, RIF, logotipo, código DEA y paleta de colores desde el panel CRM sin tocar código.
          </p>
        </div>

        <div class="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div v-for="sec in securityFeatures" :key="sec.title" class="surface-card rounded-xl p-4 space-y-1.5">
            <div class="flex items-center gap-2 text-[var(--text-heading)]">
              <ui-icon :name="sec.icon" size="sm" class="text-[var(--primary)]" />
              <h3 class="text-sm font-bold">{{ sec.title }}</h3>
            </div>
            <p class="text-xs text-[var(--text-muted)] leading-relaxed">{{ sec.description }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- SaaS Pricing Section -->
    <section id="planes" class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
      <div class="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div class="max-w-2xl space-y-2">
          <p class="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">Planes de suscripción SaaS</p>
          <h2 class="text-2xl sm:text-3xl font-bold font-display text-[var(--text-heading)]">
            Precios claros según el tamaño de tu matrícula
          </h2>
          <p class="text-sm text-[var(--text-muted)]">
            Sin costos ocultos por usuario. Incluye actualizaciones normativas MPPE y soporte en español.
          </p>
        </div>

        <div class="inline-flex items-center p-1 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] self-start">
          <button
            type="button"
            @click="billingCycle = 'monthly'"
            :class="billingCycle === 'monthly' ? 'bg-[var(--primary)] text-white font-semibold' : 'text-[var(--text-muted)]'"
            class="px-3.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer"
          >
            Mensual
          </button>
          <button
            type="button"
            @click="billingCycle = 'annual'"
            :class="billingCycle === 'annual' ? 'bg-[var(--primary)] text-white font-semibold' : 'text-[var(--text-muted)]'"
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
          :class="plan.featured ? 'ring-2 ring-[var(--primary)] shadow-xl' : ''"
        >
          <div class="space-y-4">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-lg font-bold font-display text-[var(--text-heading)]">{{ plan.name }}</h3>
              <span
                v-if="plan.featured"
                class="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--primary)] text-white"
              >
                Recomendado
              </span>
            </div>
            <p class="text-xs text-[var(--text-muted)]">{{ plan.subtitle }}</p>

            <div class="flex items-baseline gap-1">
              <span class="text-3xl sm:text-4xl font-bold font-display text-[var(--text-heading)] tabular-nums">
                ${{ billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice }}
              </span>
              <span class="text-xs text-[var(--text-muted)]">/ mes</span>
            </div>

            <ul class="space-y-2.5 pt-2 border-t border-[var(--border-color)]">
              <li v-for="feat in plan.features" :key="feat" class="flex items-start gap-2 text-xs text-[var(--text-main)]">
                <ui-icon name="check" size="xs" class="text-emerald-600 dark:text-emerald-400 mt-0.5 flex-shrink-0" />
                <span>{{ feat }}</span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            @click="selectPlanAndScroll(plan.name)"
            :class="plan.featured ? 'btn-primary' : 'btn-secondary'"
            class="w-full py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-center cursor-pointer"
          >
            {{ plan.cta }}
          </button>
        </article>
      </div>
    </section>

    <!-- FAQ -->
    <section id="faq" class="border-t border-[var(--border-color)] bg-[var(--bg-surface)]/40">
      <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
        <div class="text-center space-y-2">
          <p class="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">Preguntas frecuentes</p>
          <h2 class="text-2xl font-bold font-display text-[var(--text-heading)]">Todo lo que necesitas saber antes de migrar</h2>
        </div>

        <div class="space-y-3">
          <div
            v-for="(item, idx) in faqs"
            :key="item.q"
            class="surface-card rounded-xl overflow-hidden"
          >
            <button
              type="button"
              @click="openFaq = openFaq === idx ? null : idx"
              class="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
            >
              <span class="text-sm font-semibold text-[var(--text-heading)]">{{ item.q }}</span>
              <ui-icon name="chevronDown" size="sm" class="text-[var(--text-muted)] flex-shrink-0 transition-transform" :class="openFaq === idx ? 'rotate-180' : ''" />
            </button>
            <p v-if="openFaq === idx" class="px-5 pb-4 text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
              {{ item.a }}
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- Demo Request Form & WhatsApp CTA -->
    <section id="demo" class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <div class="surface-card rounded-2xl p-6 sm:p-10 border-t-4 border-t-[var(--primary)] grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div class="lg:col-span-5 space-y-4">
          <p class="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">Agenda una demostración</p>
          <h2 class="text-2xl sm:text-3xl font-bold font-display text-[var(--text-heading)] leading-tight">
            ¿Listo para modernizar tu colegio?
          </h2>
          <p class="text-sm text-[var(--text-muted)] leading-relaxed">
            Completa tus datos para coordinar una demo guiada adaptada al tamaño de tu matrícula, o escríbenos directamente por WhatsApp.
          </p>

          <div class="space-y-2 pt-2 text-xs text-[var(--text-muted)]">
            <p class="flex items-center gap-2"><ui-icon name="check" size="xs" class="text-emerald-600 dark:text-emerald-400" /> Demostración en vivo sin compromiso</p>
            <p class="flex items-center gap-2"><ui-icon name="check" size="xs" class="text-emerald-600 dark:text-emerald-400" /> Migración asistida desde Excel</p>
            <p class="flex items-center gap-2"><ui-icon name="check" size="xs" class="text-emerald-600 dark:text-emerald-400" /> Soporte directo en español</p>
            <div class="pt-2 space-y-1 text-[var(--text-main)]">
              <p class="font-semibold">Contacto directo:</p>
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
              <div class="flex flex-wrap items-center gap-2 pt-1.5">
                <a
                  v-for="social in socialLinks"
                  :key="social.label"
                  :href="social.url"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
                >
                  {{ social.label }}
                </a>
              </div>
            </div>
          </div>

          <div class="flex flex-wrap gap-3 pt-2">
            <a
              :href="whatsappUrl"
              target="_blank"
              rel="noopener noreferrer"
              data-testid="landing-whatsapp-btn"
              class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition-colors"
            >
              <ui-icon name="message" size="sm" />
              <span>Escribir por WhatsApp</span>
            </a>
            <NuxtLink to="/auth/login" class="btn-secondary px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold">
              Ir al sistema
            </NuxtLink>
          </div>
        </div>

        <form @submit.prevent="submitDemoRequest" class="lg:col-span-7 space-y-4">
          <div v-if="demoSubmitted" class="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 space-y-2 text-xs">
            <p class="font-bold text-emerald-700 dark:text-emerald-300 text-sm">¡Solicitud lista para enviar!</p>
            <p class="text-[var(--text-main)] leading-relaxed">
              Gracias, <strong>{{ demoForm.fullName }}</strong>. Preparamos el resumen de <strong>{{ demoForm.schoolName }}</strong> (Plan {{ demoForm.plan }}) para coordinar tu demo al instante por WhatsApp.
            </p>
            <div class="flex flex-wrap gap-2 pt-1">
              <a
                :href="whatsappUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                <ui-icon name="message" size="xs" />
                <span>Abrir WhatsApp con mi solicitud</span>
              </a>
              <button type="button" @click="demoSubmitted = false" class="btn-secondary px-3 py-2 rounded-lg font-semibold cursor-pointer">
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
              <label for="demo-phone" class="block text-xs font-medium text-[var(--text-main)] mb-1">Teléfono / WhatsApp *</label>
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
                <option value="Profesional">Profesional (Recomendado)</option>
                <option value="Institucional">Institucional</option>
              </select>
            </div>
          </div>

          <div>
            <label for="demo-message" class="block text-xs font-medium text-[var(--text-main)] mb-1">Comentario opcional</label>
            <textarea id="demo-message" v-model="demoForm.message" rows="2" class="input-field py-2.5 text-sm resize-none" placeholder="Cuéntanos qué módulos te interesan priorizar..." />
          </div>

          <button
            type="submit"
            data-testid="landing-demo-submit-btn"
            class="w-full sm:w-auto btn-primary px-6 py-3 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Solicitar demostración</span>
            <ui-icon name="arrowRight" size="sm" />
          </button>
        </form>
      </div>
    </section>

    <!-- Floating WhatsApp Button -->
    <a
      :href="whatsappUrl"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escribir por WhatsApp"
      class="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-lg transition-transform hover:scale-105"
    >
      <ui-icon name="message" size="sm" />
      <span class="hidden sm:inline">WhatsApp</span>
    </a>

    <!-- Footer -->
    <footer class="border-t border-[var(--border-color)] py-8">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
        <div class="flex items-center gap-2.5">
          <div class="h-7 px-1 rounded-md bg-white border border-slate-200 dark:border-slate-700 flex items-center justify-center flex-shrink-0">
            <img src="/nexusacademix-mark.png" alt="NexusAcademix" class="h-5 w-auto object-contain" />
          </div>
          <p>© {{ new Date().getFullYear() }} NexusAcademix · Desarrollado por <a href="https://josevasquez-dev.vercel.app/" target="_blank" rel="noopener noreferrer" class="font-semibold text-[var(--text-heading)] hover:text-[var(--primary)]">José Vásquez</a></p>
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
import { useInstitution } from '~/composables/useInstitution'
import { resolvePhotoUrl } from '~/composables/usePhotoUrl'

definePageMeta({
  layout: false
})

useHead({
  title: 'NexusAcademix — Plataforma Escolar SaaS',
  link: [
    { rel: 'icon', type: 'image/png', href: '/nexusacademix-mark.png' }
  ]
})

// Datos comerciales de contacto — NexusAcademix
const whatsappPhone = '584269217118'
const contactEmail = 'jvasquez978@gmail.com'

const socialLinks = [
  { label: 'LinkedIn', url: 'https://www.linkedin.com/in/jose-vasquez978' },
  { label: 'GitHub', url: 'https://github.com/jav978' },
  { label: 'Instagram', url: 'https://www.instagram.com/jav_978/' },
  { label: 'X', url: 'https://x.com/JoseAntonio978' },
  { label: 'Portafolio', url: 'https://josevasquez-dev.vercel.app/' }
]

const { institution } = useInstitution()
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

const scrollToSection = (sectionId: string) => {
  const el = document.getElementById(sectionId)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const selectPlanAndScroll = (planName: string) => {
  demoForm.plan = planName
  scrollToSection('demo')
}

const submitDemoRequest = () => {
  demoSubmitted.value = true
}

const modules = [
  {
    icon: 'grades',
    title: 'Registro Lineal de Calificaciones',
    description: 'Ponderación automática 0–20 para Media General (con NP/NA y rasgos MPPE) y escala cualitativa C/P/I para Inicial y Primaria.'
  },
  {
    icon: 'fileText',
    title: 'Boletas PDF Oficiales con QR',
    description: 'Tres modelos (Moderna, Clásica y Compacta) generados en PDF nativo con verificación pública QR y bloqueo automático por solvencia.'
  },
  {
    icon: 'calendar',
    title: 'Calendario Escolar MPPE',
    description: 'Las 239 fechas oficiales 2026–2027 precargadas: momentos pedagógicos, feriados, consejos y efemérides con alertas en la campana.'
  },
  {
    icon: 'students',
    title: 'Matrícula y Expedientes Digitales',
    description: 'Ficha oficial de inscripción imprimible y digital, foto de perfil, nómina filtrada estrictamente por docente y búsqueda global.'
  },
  {
    icon: 'checkCircle',
    title: 'Asistencia y Control de Pagos',
    description: 'Pase de lista táctil y por QR. Módulo de administración y cobranzas con estados de solvencia separados de la vista docente.'
  },
  {
    icon: 'settings',
    title: 'Móvil Real Sin Overflow',
    description: 'Tarjetas adaptables en notas, estudiantes, boletas y asistencia para trabajar desde cualquier celular con fluidez.'
  }
]

const securityFeatures = [
  {
    icon: 'shield',
    title: 'Telegram 2FA configurable',
    description: 'Obligatorio o flexible por rol y por usuario desde /users, ideal para combinar máxima seguridad con demos rápidas.'
  },
  {
    icon: 'users',
    title: 'Autorización RBAC estricta',
    description: 'Permisos separados para Administrador, Control de Estudios, Coordinación, Docentes, Representantes y Estudiantes.'
  },
  {
    icon: 'clock',
    title: 'Cierre por inactividad',
    description: 'Configurable por el usuario (5, 15, 30 o 60 min) y auditoría completa con desactivación lógica sin pérdida de datos.'
  },
  {
    icon: 'download',
    title: 'Respaldos y portabilidad',
    description: 'Exportación e importación SQL, Excel y CSV para conservar el historial académico completo de tu institución.'
  }
]

const plans = [
  {
    name: 'Esencial',
    subtitle: 'Ideal para preescolares y colegios pequeños.',
    monthlyPrice: 49,
    annualPrice: 39,
    featured: false,
    cta: 'Solicitar demo Esencial',
    features: [
      'Hasta 250 estudiantes activos',
      'Calificaciones Media (1–20) y Primaria (C/P/I)',
      'Asistencia diaria y calendario MPPE 2026–2027',
      'Boletas PDF nativas con código QR',
      'Usuarios y docentes ilimitados'
    ]
  },
  {
    name: 'Profesional',
    subtitle: 'La opción completa para colegios consolidados.',
    monthlyPrice: 89,
    annualPrice: 71,
    featured: true,
    cta: 'Comenzar con Profesional',
    features: [
      'Hasta 600 estudiantes activos',
      'Todo lo incluido en Esencial',
      'Control de pagos, solvencia y bloqueo de boletas',
      'Verificación en dos pasos con Telegram por rol',
      'Boletas de especialistas y sábana PDF por grado'
    ]
  },
  {
    name: 'Institucional',
    subtitle: 'Para grandes instituciones o redes multi-sede.',
    monthlyPrice: 149,
    annualPrice: 119,
    featured: false,
    cta: 'Contactar ventas',
    features: [
      'Matrícula ilimitada y soporte multi-sede',
      'Todo lo incluido en Profesional',
      'Marca blanca completa (logo, RIF, tema y dominio)',
      'Respaldos diarios SQL / Excel / CSV',
      'Migración asistida de nómina y capacitación docente'
    ]
  }
]

const faqs = [
  {
    q: '¿Podemos migrar nuestra nómina actual de Excel?',
    a: 'Sí. El sistema admite la carga estructurada de estudiantes, representantes y calificaciones históricas desde hojas de cálculo Excel y archivos CSV.'
  },
  {
    q: '¿Los representantes ven las notas si tienen pagos pendientes?',
    a: 'No. El módulo financiero controla la solvencia por estudiante: cuando está solvente ve sus boletas y notas en línea; si tiene saldo pendiente, el sistema muestra un aviso administrativo.'
  },
  {
    q: '¿Es obligatorio usar Telegram 2FA durante las demostraciones?',
    a: 'No. El administrador puede encender o apagar el 2FA obligatorio por rol o por usuario desde /users en segundos, manteniendo su propia cuenta de administrador siempre protegida.'
  },
  {
    q: '¿Funciona igual de bien en teléfonos celulares?',
    a: 'Sí. Las vistas clave (calificaciones, estudiantes, asistencia y los 3 modelos de boletas) cuentan con tarjetas optimizadas para móvil sin desplazamiento horizontal.'
  }
]
</script>
