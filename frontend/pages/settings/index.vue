<template>
  <div class="space-y-6">
    <ui-page-header 
      :title="t('institutionalSettings', 'Configuración Institucional')" 
      :subtitle="t('settingsSubtitle', 'Administra la identidad del plantel, registros oficiales MPPE, datos fiscales SENIAT y seguridad del sistema')" 
    />

    <ui-tabs :tabs="tabs">
      <!-- Tab 1: General -->
      <template #general>
        <div class="space-y-6">
          <!-- Card 1: Identidad Institucional y Logotipo -->
          <ui-card :title="t('institutionalIdentity', 'Identidad Institucional y Logotipo')">
            <div class="space-y-6">
              <!-- Live Preview Simulator Banner -->
              <div class="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-brand-primary/10 via-brand-purple/10 to-transparent border border-brand-primary/20 dark:border-white/10">
                <div class="flex items-center justify-between mb-3">
                  <div class="flex items-center gap-2">
                    <span class="inline-flex items-center justify-center w-6 h-6 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300"><ui-icon name="sparkles" size="sm" /></span>
                    <span class="text-xs font-black uppercase tracking-wider text-brand-primary dark:text-brand-gold">
                      {{ t('liveSimulator', 'Simulador de Barra Lateral / Banner') }}
                    </span>
                  </div>
                  <span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    {{ t('realTime', 'En Tiempo Real') }}
                  </span>
                </div>

                <!-- Mini Sidebar Header Mockup -->
                <div class="p-3.5 bg-white dark:bg-[#0F172A] rounded-xl border border-slate-200 dark:border-white/10 shadow-xs flex items-center gap-3">
                  <div class="w-12 h-12 rounded-xl bg-white dark:bg-[var(--bg-surface)] p-1 border border-[var(--border-color)] shadow-xs flex items-center justify-center overflow-hidden flex-shrink-0">
                    <img
                      :src="resolvePhotoUrl(form.logo_url) || '/logocolegio.png'"
                      alt="Logo preview"
                      class="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div class="min-w-0 flex-1">
                    <h4 class="font-display font-black text-sm text-slate-850 dark:text-white truncate">
                      {{ form.name || 'U.E Colegio "Santa Luisa"' }}
                    </h4>
                    <p class="text-xs font-bold text-brand-primary dark:text-brand-gold uppercase tracking-wider truncate">
                      {{ form.system_subtitle || 'Gestión Escolar' }}
                    </p>
                  </div>
                </div>
              </div>

              <!-- Logo controls -->
              <div class="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-slate-50 dark:bg-[#0F172A] border border-slate-200/80 dark:border-white/10 rounded-2xl gap-4">
                <div class="flex items-center gap-4">
                  <div class="w-16 h-16 rounded-2xl bg-white dark:bg-[var(--bg-surface)] p-1.5 border border-[var(--border-color)] shadow-xs flex items-center justify-center overflow-hidden flex-shrink-0">
                    <img
                      :src="resolvePhotoUrl(form.logo_url) || '/logocolegio.png'"
                      alt="Logo de la Institución"
                      class="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div>
                    <h5 class="text-sm font-bold text-slate-850 dark:text-white">Insignia / Logotipo Oficial</h5>
                    <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-md">
                      Formatos admitidos: PNG, JPG, WEBP o SVG. Tamaño recomendado 512x512px. Máximo 3MB.
                    </p>
                  </div>
                </div>

                <div class="flex items-center gap-2 flex-wrap">
                  <input
                    ref="logoFileInput"
                    type="file"
                    accept="image/png, image/jpeg, image/webp, image/svg+xml"
                    class="hidden"
                    @change="onLogoSelected"
                  />
                  <button
                    type="button"
                    @click="triggerLogoUpload"
                    :disabled="isUploadingLogo"
                    data-testid="btn-upload-logo"
                    class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-brand-primary hover:bg-brand-purple text-white transition-all cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    <span><ui-icon name="qrCode" size="sm" /></span>
                    <span>{{ isUploadingLogo ? t('saving', 'Cargando...') : t('changeLogo', 'Cambiar Logo') }}</span>
                  </button>
                  <button
                    type="button"
                    @click="restoreDefaultLogo"
                    data-testid="btn-restore-logo"
                    class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 transition-all cursor-pointer"
                  >
                    <span>↺</span>
                    <span>{{ t('restoreDefault', 'Restaurar Predeterminado') }}</span>
                  </button>
                </div>
              </div>

              <!-- Optional Secondary Federation / Network Logo (e.g. AVEC) for Multi-School CRM -->
              <div class="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-slate-50 dark:bg-[#0F172A] border border-slate-200/80 dark:border-white/10 rounded-2xl gap-4">
                <div class="flex items-center gap-4 min-w-0">
                  <div class="w-16 h-16 rounded-2xl bg-white dark:bg-[var(--bg-surface)] p-1.5 border border-[var(--border-color)] shadow-xs flex items-center justify-center overflow-hidden flex-shrink-0">
                    <img
                      v-if="form.federation_logo_url"
                      :src="resolvePhotoUrl(form.federation_logo_url)"
                      alt="Logo Federación / Red Educativa"
                      class="max-h-full max-w-full object-contain"
                    />
                    <ui-icon v-else name="building" size="lg" class="text-slate-400" />
                  </div>
                  <div class="min-w-0 flex-1 space-y-1.5">
                    <h5 class="text-sm font-bold text-slate-850 dark:text-white">Logo Secundario de Federación / Red Educativa (Opcional)</h5>
                    <p class="text-xs text-slate-500 dark:text-slate-400">
                      Ej. AVEC, Fe y Alegría o red institucional. Aparece en el membrete derecho de las Carpetas Pedagógicas y Planificaciones PDF (déjalo vacío si el plantel no pertenece a una federación).
                    </p>
                    <input
                      v-model="form.federation_name"
                      type="text"
                      placeholder="Nombre opcional (ej. AVEC — Asociación Venezolana de Educación Católica)"
                      class="w-full max-w-md px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-lg text-slate-850 dark:text-white"
                    />
                  </div>
                </div>

                <div class="flex items-center gap-2 flex-wrap flex-shrink-0">
                  <input
                    ref="fedLogoFileInput"
                    type="file"
                    accept="image/png, image/jpeg, image/webp"
                    class="hidden"
                    @change="onFedLogoSelected"
                  />
                  <button
                    type="button"
                    @click="triggerFedLogoUpload"
                    :disabled="isUploadingFedLogo"
                    class="btn-primary px-3.5 py-2 text-xs"
                  >
                    <ui-icon name="upload" size="xs" />
                    <span>{{ isUploadingFedLogo ? 'Cargando...' : (form.federation_logo_url ? 'Cambiar Logo' : 'Subir Logo') }}</span>
                  </button>
                  <button
                    v-if="form.federation_logo_url"
                    type="button"
                    @click="form.federation_logo_url = null"
                    class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 transition-all cursor-pointer"
                  >
                    <span>Quitar</span>
                  </button>
                </div>
              </div>

              <!-- Name & Subtitle inputs -->
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    {{ t('schoolName', 'Nombre Oficial del Colegio') }} *
                  </label>
                  <input
                    v-model="form.name"
                    data-testid="settings-school-name"
                    type="text"
                    placeholder="Ej. U.E Colegio Santa Luisa"
                    class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 rounded-xl text-slate-850 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-brand-purple/30 focus:border-brand-purple transition-all font-medium"
                  />
                </div>

                <div>
                  <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    {{ t('systemSubtitle', 'Subtítulo del Sistema / Texto del Banner') }}
                  </label>
                  <input
                    v-model="form.system_subtitle"
                    data-testid="settings-system-subtitle"
                    type="text"
                    placeholder="Ej. Gestión Escolar, Campus Virtual..."
                    class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 rounded-xl text-slate-850 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-brand-purple/30 focus:border-brand-purple transition-all font-medium"
                  />
                </div>
              </div>
            </div>
          </ui-card>

          <!-- Card 2: Registro Oficial MPPE y Datos Fiscales -->
          <ui-card :title="t('mppeOfficialData', 'Registro Oficial MPPE y Datos Fiscales')">
            <div class="space-y-5">
              <!-- Notice box -->
              <div class="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3">
                <span class="text-base flex-shrink-0"><ui-icon name="building" size="sm" /></span>
                <div>
                  <p class="font-bold">{{ t('mppeNotice', 'Normativa del MPPE y SENIAT (Venezuela)') }}</p>
                  <p class="mt-0.5 text-amber-800/85 dark:text-amber-300/85">
                    {{ t('mppeNoticeDesc', 'Estos identificadores son requeridos obligatoriamente para la emisión de títulos, boletines de calificaciones, constancias de estudio y documentación tributaria oficial.') }}
                  </p>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <!-- RIF -->
                <div>
                  <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    {{ t('rif', 'RIF Institucional (SENIAT)') }} *
                  </label>
                  <input
                    v-model="form.rif"
                    data-testid="settings-school-rif"
                    type="text"
                    placeholder="Ej. J-315628015"
                    class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 rounded-xl text-slate-850 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-brand-purple/30 focus:border-brand-purple transition-all font-semibold uppercase"
                  />
                </div>

                <!-- Codigo DEA -->
                <div>
                  <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    {{ t('deaCode', 'Código DEA del Plantel') }} *
                  </label>
                  <input
                    v-model="form.dea_code"
                    data-testid="settings-school-dea"
                    type="text"
                    placeholder="Ej. S0098D0101"
                    class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 rounded-xl text-slate-850 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-brand-purple/30 focus:border-brand-purple transition-all font-semibold uppercase"
                  />
                </div>

                <!-- Codigo Estadistico -->
                <div>
                  <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    {{ t('statisticalCode', 'Código Estadístico MPPE') }}
                  </label>
                  <input
                    v-model="form.statistical_code"
                    data-testid="settings-school-stats-code"
                    type="text"
                    placeholder="Ej. 10845"
                    class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 rounded-xl text-slate-850 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-brand-purple/30 focus:border-brand-purple transition-all font-medium"
                  />
                </div>

                <!-- Zona Educativa -->
                <div>
                  <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    {{ t('educationalZone', 'Zona Educativa') }}
                  </label>
                  <input
                    v-model="form.educational_zone"
                    data-testid="settings-school-zone"
                    type="text"
                    placeholder="Ej. DISTRITO CAPITAL"
                    class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 rounded-xl text-slate-850 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-brand-purple/30 focus:border-brand-purple transition-all font-medium uppercase"
                  />
                </div>

                <!-- Dependencia -->
                <div class="sm:col-span-2">
                  <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    {{ t('dependency', 'Tipo de Dependencia Educativa') }}
                  </label>
                  <input
                    v-model="form.dependency"
                    data-testid="settings-school-dependency"
                    type="text"
                    placeholder="Ej. Privada Subvencionada por MPPE"
                    class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 rounded-xl text-slate-850 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-brand-purple/30 focus:border-brand-purple transition-all font-medium"
                  />
                </div>
              </div>
            </div>
          </ui-card>

          <!-- Card 3: Canales de Contacto y Ubicación -->
          <ui-card :title="t('contactChannels', 'Canales de Contacto y Ubicación')">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  {{ t('email', 'Correo Electrónico Institucional') }}
                </label>
                <input
                  v-model="form.email"
                  data-testid="settings-school-email"
                  type="email"
                  placeholder="contacto@santaluisa.edu.ve"
                  class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 rounded-xl text-slate-850 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-brand-purple/30 focus:border-brand-purple transition-all font-medium"
                />
              </div>

              <div>
                <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  {{ t('phone', 'Teléfono Principal') }}
                </label>
                <input
                  v-model="form.phone_primary"
                  data-testid="settings-school-phone"
                  type="text"
                  placeholder="+58 212 123 4567"
                  class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 rounded-xl text-slate-850 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-brand-purple/30 focus:border-brand-purple transition-all font-medium"
                />
              </div>

              <div class="md:col-span-2">
                <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  {{ t('address', 'Dirección Fiscal y Sede') }}
                </label>
                <input
                  v-model="form.address_line1"
                  data-testid="settings-school-address"
                  type="text"
                  placeholder="Calle Real del Prado de María, Caracas, Venezuela"
                  class="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-white/10 rounded-xl text-slate-850 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-brand-purple/30 focus:border-brand-purple transition-all font-medium"
                />
              </div>
            </div>
          </ui-card>

          <!-- Card 3: Marca Blanca SaaS (Paleta de Colores y Narrativa Multi-Colegio) -->
          <ui-card title="Marca Blanca SaaS — Paleta de Colores y Narrativa del Portal">
            <div class="space-y-5">
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Personaliza la razón social, paleta cromática y narrativa comercial para adaptar la plataforma a cualquier institución educativa sin modificar código.
              </p>

              <!-- One-click Institutional Presets -->
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">Paletas rápidas:</span>
                <button
                  v-for="preset in brandPresets"
                  :key="preset.name"
                  type="button"
                  @click="applyBrandPreset(preset)"
                  class="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                >
                  <span class="w-3 h-3 rounded-full border border-black/10" :style="{ backgroundColor: preset.primary }" />
                  <span class="w-3 h-3 rounded-full border border-black/10" :style="{ backgroundColor: preset.accent }" />
                  <span>{{ preset.name }}</span>
                </button>
              </div>

              <!-- Color Pickers -->
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Color Primario (Botones y Marca)</label>
                  <div class="flex items-center gap-2">
                    <input v-model="form.primary_color" type="color" class="h-10 w-12 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent" />
                    <input v-model="form.primary_color" type="text" maxlength="7" class="input-field font-mono text-xs uppercase" />
                  </div>
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Color Secundario (Panel Login)</label>
                  <div class="flex items-center gap-2">
                    <input v-model="form.secondary_color" type="color" class="h-10 w-12 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent" />
                    <input v-model="form.secondary_color" type="text" maxlength="7" class="input-field font-mono text-xs uppercase" />
                  </div>
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Color de Acento (Detalles)</label>
                  <div class="flex items-center gap-2">
                    <input v-model="form.accent_color" type="color" class="h-10 w-12 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent" />
                    <input v-model="form.accent_color" type="text" maxlength="7" class="input-field font-mono text-xs uppercase" />
                  </div>
                </div>
              </div>

              <!-- Legal Name, Principal, City, Academic Year -->
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Razón Social</label>
                  <input v-model="form.legal_name" type="text" placeholder="Ej. Asociación Civil Educativa..." class="input-field text-xs sm:text-sm" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Directora / Director</label>
                  <input v-model="form.principal_name" type="text" placeholder="Ej. Dra. Yolanda Zambrano" class="input-field text-xs sm:text-sm" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Ciudad y País</label>
                  <input v-model="form.city_label" type="text" placeholder="Ej. Caracas, Venezuela" class="input-field text-xs sm:text-sm" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Año Escolar Visible</label>
                  <input v-model="form.academic_year_label" type="text" placeholder="2026–2027" class="input-field text-xs sm:text-sm" />
                </div>
              </div>

              <!-- Narrative Copy -->
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Etiqueta Superior del Portal</label>
                  <input v-model="form.hero_badge" type="text" placeholder="Plataforma Académica y Administrativa" class="input-field text-xs sm:text-sm" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Pie de Página Institucional</label>
                  <input v-model="form.footer_text" type="text" placeholder="© 2026 Nombre del Colegio — Ciudad" class="input-field text-xs sm:text-sm" />
                </div>
                <div class="md:col-span-2">
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Titular de Bienvenida (Login)</label>
                  <input v-model="form.hero_title" type="text" class="input-field text-xs sm:text-sm" />
                </div>
                <div class="md:col-span-2">
                  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Narrativa / Descripción del Plantel</label>
                  <textarea v-model="form.hero_description" rows="2" class="input-field text-xs sm:text-sm" />
                </div>
              </div>
            </div>
          </ui-card>

          <!-- Card 4: Módulos Opcionales del CRM (Feature Flags) -->
          <ui-card title="Módulos Opcionales del CRM">
            <div class="space-y-4">
              <p class="text-xs text-[var(--text-muted)]">
                Activa o desactiva módulos avanzados de la plataforma para toda la comunidad educativa. Los módulos desactivados se ocultan del menú, accesos rápidos y rutas del servidor.
              </p>

              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-[var(--bg-alt)] border border-[var(--border-color)]">
                <div class="flex items-start gap-3">
                  <div class="w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-color)] flex items-center justify-center text-[var(--text-muted)] flex-shrink-0">
                    <ui-icon name="video" size="sm" />
                  </div>
                  <div>
                    <div class="flex items-center gap-2 flex-wrap">
                      <p class="text-sm font-semibold text-[var(--text-heading)]">Módulo de Videoexámenes</p>
                      <span
                        class="px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider border"
                        :class="form.video_exams_enabled
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                          : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-color)]'"
                      >
                        {{ form.video_exams_enabled ? 'Habilitado' : 'Deshabilitado' }}
                      </span>
                    </div>
                    <p class="text-xs text-[var(--text-muted)] mt-1 max-w-2xl">
                      Permite evaluaciones grabadas en video por estudiantes y docentes. Desactivado por defecto para mantener un flujo académico más ágil; puede habilitarse en cualquier momento.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  :aria-checked="form.video_exams_enabled"
                  data-testid="toggle-video-exams-switch"
                  @click="form.video_exams_enabled = !form.video_exams_enabled"
                  :style="form.video_exams_enabled ? { backgroundColor: 'var(--primary)' } : {}"
                  :class="form.video_exams_enabled ? '' : 'bg-slate-300 dark:bg-slate-700'"
                  class="relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors cursor-pointer"
                >
                  <span
                    :class="form.video_exams_enabled ? 'translate-x-6' : 'translate-x-1'"
                    class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-xs"
                  />
                </button>
              </div>

              <!-- Name Formatting Flag (Title Case vs UPPERCASE) -->
              <div class="pt-4 border-t border-[var(--border-color)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="space-y-1 min-w-0">
                  <p class="text-sm font-semibold text-[var(--text-heading)]">Formato de nombres de estudiantes</p>
                  <p class="text-xs text-[var(--text-muted)]">
                    Define cómo se muestran y exportan los nombres en nóminas, calificaciones y plantillas Excel.
                  </p>
                  <p class="text-[11px] font-mono text-[var(--text-muted)]">
                    Vista previa:
                    <strong class="text-[var(--text-heading)]">
                      {{ form.name_format_mode === 'uppercase' ? 'MARÍA ALEJANDRA PÉREZ DE GÓMEZ' : 'María Alejandra Pérez de Gómez' }}
                    </strong>
                  </p>
                </div>
                <div class="inline-flex items-center p-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-alt)] flex-shrink-0 self-start sm:self-center">
                  <button
                    type="button"
                    data-testid="name-format-title-btn"
                    @click="form.name_format_mode = 'title_case'"
                    :class="form.name_format_mode !== 'uppercase' ? 'bg-[var(--primary)] text-white font-semibold' : 'text-[var(--text-muted)]'"
                    class="px-3 py-1.5 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Tipo Título
                  </button>
                  <button
                    type="button"
                    data-testid="name-format-upper-btn"
                    @click="form.name_format_mode = 'uppercase'"
                    :class="form.name_format_mode === 'uppercase' ? 'bg-[var(--primary)] text-white font-semibold' : 'text-[var(--text-muted)]'"
                    class="px-3 py-1.5 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap"
                  >
                    MAYÚSCULAS
                  </button>
                </div>
              </div>

              <!-- Optional International Wallets Flag (PayPal / Binance / Zinli — OFF by default) -->
              <div class="pt-4 border-t border-[var(--border-color)] flex items-center justify-between gap-4">
                <div class="space-y-0.5 min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <p class="text-sm font-semibold text-[var(--text-heading)]">Billeteras internacionales (PayPal, Binance, Zinli)</p>
                    <span
                      :class="form.international_wallets_enabled
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'"
                      class="px-2 py-0.5 rounded-md text-[10px] font-semibold border"
                    >
                      {{ form.international_wallets_enabled ? 'Habilitado' : 'Deshabilitado' }}
                    </span>
                  </div>
                  <p class="text-xs text-[var(--text-muted)]">
                    Desactivado por defecto. Si se activa, aparecen PayPal, Binance Pay / USDT y Zinli en el registro de pagos de Finanzas.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  :aria-checked="form.international_wallets_enabled"
                  data-testid="toggle-intl-wallets-switch"
                  @click="form.international_wallets_enabled = !form.international_wallets_enabled"
                  :style="form.international_wallets_enabled ? { backgroundColor: 'var(--primary)' } : {}"
                  :class="form.international_wallets_enabled ? '' : 'bg-slate-300 dark:bg-slate-700'"
                  class="relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors cursor-pointer"
                >
                  <span
                    :class="form.international_wallets_enabled ? 'translate-x-6' : 'translate-x-1'"
                    class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-xs"
                  />
                </button>
              </div>

              <!-- Optional Help Videos Flag (OFF by default — Admin controls visibility) -->
              <div class="pt-4 border-t border-[var(--border-color)] flex items-center justify-between gap-4">
                <div class="space-y-0.5 min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <p class="text-sm font-semibold text-[var(--text-heading)]">Videos de ayuda en los módulos</p>
                    <span
                      :class="form.help_videos_enabled
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'"
                      class="px-2 py-0.5 rounded-md text-[10px] font-semibold border"
                    >
                      {{ form.help_videos_enabled ? 'Habilitado' : 'Deshabilitado' }}
                    </span>
                  </div>
                  <p class="text-xs text-[var(--text-muted)]">
                    Deshabilitado por defecto. Solo cuando el administrador lo active aparecerá el botón de video guía en los módulos.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  :aria-checked="form.help_videos_enabled"
                  data-testid="toggle-help-videos-switch"
                  @click="form.help_videos_enabled = !form.help_videos_enabled"
                  :style="form.help_videos_enabled ? { backgroundColor: 'var(--primary)' } : {}"
                  :class="form.help_videos_enabled ? '' : 'bg-slate-300 dark:bg-slate-700'"
                  class="relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors cursor-pointer"
                >
                  <span
                    :class="form.help_videos_enabled ? 'translate-x-6' : 'translate-x-1'"
                    class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-xs"
                  />
                </button>
              </div>

              <!-- Optional Multilingual Flag (OFF by default — General Admin ONLY) -->
              <div class="pt-4 border-t border-[var(--border-color)] flex items-center justify-between gap-4">
                <div class="space-y-0.5 min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <p class="text-sm font-semibold text-[var(--text-heading)]">Sistema multilenguaje (Español / Inglés)</p>
                    <span
                      :class="form.multilingual_enabled
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'"
                      class="px-2 py-0.5 rounded-md text-[10px] font-semibold border"
                    >
                      {{ form.multilingual_enabled ? 'Habilitado' : 'Solo Español' }}
                    </span>
                  </div>
                  <p class="text-xs text-[var(--text-muted)]">
                    Control exclusivo del Administrador General. Al activarlo, se muestra el selector con banderas 🇻🇪 ES / 🇺🇸 EN desde el inicio de sesión.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  :aria-checked="form.multilingual_enabled"
                  data-testid="toggle-multilingual-switch"
                  @click="form.multilingual_enabled = !form.multilingual_enabled"
                  :style="form.multilingual_enabled ? { backgroundColor: 'var(--primary)' } : {}"
                  :class="form.multilingual_enabled ? '' : 'bg-slate-300 dark:bg-slate-700'"
                  class="relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors cursor-pointer"
                >
                  <span
                    :class="form.multilingual_enabled ? 'translate-x-6' : 'translate-x-1'"
                    class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-xs"
                  />
                </button>
              </div>
            </div>
          </ui-card>

          <!-- Action bar -->
          <div class="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              @click="saveSettings"
              :disabled="isSaving || isUploadingLogo"
              data-testid="settings-save-button"
              class="btn-primary inline-flex items-center gap-2 cursor-pointer shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span v-if="isSaving" class="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
              <span v-else><ui-icon name="check" size="sm" /></span>
              <span>{{ isSaving ? t('saving', 'Guardando...') : t('saveGeneralSettings', 'Guardar Configuración General') }}</span>
            </button>
          </div>
        </div>
      </template>

      <!-- Tab: Signatures & Seals -->
      <template #signatures>
        <SignaturesAndSealsTab
          :initial-seal-url="form.official_seal_url"
          :initial-seal-style="form.seal_style"
          :initial-signatures="form.signatures"
          @saved="onSignaturesSaved"
        />
      </template>

      <!-- Tab 2: Notifications -->
      <template #notifications>
        <ui-card :title="t('notificationSettings', 'Configuración de Notificaciones')">
          <div class="space-y-4">
            <div class="flex items-center justify-between p-4 bg-slate-50 dark:bg-[#0F172A] border border-slate-200/80 dark:border-white/10 rounded-2xl">
              <div>
                <p class="font-bold text-slate-800 dark:text-white text-sm">{{ t('emailNotifications', 'Notificaciones por Email') }}</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">Recibir notificaciones por correo electrónico</p>
              </div>
              <button
                @click="notificationSettings.emailNotifications = !notificationSettings.emailNotifications"
                :class="notificationSettings.emailNotifications ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'"
                class="relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer"
              >
                <span
                  :class="notificationSettings.emailNotifications ? 'translate-x-6' : 'translate-x-1'"
                  class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform"
                />
              </button>
            </div>
            <div class="flex items-center justify-between p-4 bg-slate-50 dark:bg-[#0F172A] border border-slate-200/80 dark:border-white/10 rounded-2xl">
              <div>
                <p class="font-bold text-slate-800 dark:text-white text-sm">{{ t('pushNotifications', 'Notificaciones Push') }}</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">Recibir notificaciones en el navegador</p>
              </div>
              <button
                @click="notificationSettings.pushNotifications = !notificationSettings.pushNotifications"
                :class="notificationSettings.pushNotifications ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'"
                class="relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer"
              >
                <span
                  :class="notificationSettings.pushNotifications ? 'translate-x-6' : 'translate-x-1'"
                  class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform"
                />
              </button>
            </div>
          </div>
        </ui-card>
      </template>

      <!-- Tab 3: Security -->
      <template #security>
        <ui-card :title="t('securitySettings', 'Seguridad y Protección de Cuenta')">
          <div class="space-y-5">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between p-5 bg-slate-50 dark:bg-[#0F172A] border border-slate-200/80 dark:border-white/10 rounded-2xl gap-4">
              <div class="flex items-start gap-3.5">
                <div class="w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-lg flex-shrink-0 text-slate-600 dark:text-slate-300">
                  <ui-icon name="shieldCheck" size="sm" />
                </div>
                <div>
                  <div class="flex items-center gap-2">
                    <p class="font-bold text-slate-850 dark:text-white text-sm">{{ t('twoFactorAuth', 'Autenticación en Dos Pasos (2FA / TOTP)') }}</p>
                    <span 
                      :class="is2FAEnabled ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700' : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300 border-slate-300'"
                      class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border"
                    >
                      {{ is2FAEnabled ? 'Activado' : 'Desactivado' }}
                    </span>
                  </div>
                  <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xl">
                    Protege tu cuenta escolar con códigos temporales generados por aplicaciones libres como Google Authenticator, Microsoft Authenticator o Aegis.
                  </p>
                </div>
              </div>

              <button
                type="button"
                @click="open2FAModal"
                class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer flex-shrink-0 shadow-xs active:scale-[0.98]"
                :class="is2FAEnabled ? 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-600' : 'bg-orange-600 hover:bg-orange-700 text-white shadow-orange-500/20'"
              >
                <span>{{ is2FAEnabled ? 'Gestionar 2FA': 'Configurar 2FA'}}</span>
              </button>
            </div>

            <!-- Global Route & Password Policies Note -->
            <div class="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/40 text-xs text-blue-800 dark:text-blue-300 flex items-start gap-3">
              <span class="text-base"><ui-icon name="info" size="sm" /></span>
              <div>
                <p class="font-bold">Protección Activa de Rutas y Sesión</p>
                <p class="mt-0.5 text-blue-700/80 dark:text-blue-300/80">
                  Todas las rutas del sistema escolar están monitoreadas por el middleware de seguridad institucional con protección contra ataques de fuerza bruta y límites de concurrencia.
                </p>
              </div>
            </div>
          </div>
        </ui-card>

        <!-- Interactive 2FA Modal -->
        <TwoFactorSetupModal
          :is-open="is2FAModalOpen"
          :is-configured="is2FAEnabled"
          @close="is2FAModalOpen = false"
          @status-changed="on2FAStatusChanged"
        />
      </template>
    </ui-tabs>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import TwoFactorSetupModal from '~/components/settings/TwoFactorSetupModal.vue'
import SignaturesAndSealsTab from '~/components/settings/SignaturesAndSealsTab.vue'
import { useInstitution } from '~/composables/useInstitution'
import { useToast } from '~/composables/useToast'
import { useApi } from '~/composables/useApi'
import { resolvePhotoUrl } from '~/composables/usePhotoUrl'
import { useLanguage } from '~/composables/useLanguage'

const nuxtApp = useNuxtApp()
const toast = useToast()
const api = useApi()
const { t } = useLanguage()
const { institution, fetchInstitution, updateInstitution } = useInstitution()

const tabs = computed(() => [
  { id: 'general', label: t('general', 'General') },
  { id: 'signatures', label: t('signaturesAndSeals', 'Firmas y Sellos') },
  { id: 'notifications', label: t('notifications', 'Notificaciones') },
  { id: 'security', label: t('security', 'Seguridad') }
])

// Form State
const form = ref({
  name: '',
  system_subtitle: 'Gestión Escolar',
  rif: '',
  dea_code: '',
  statistical_code: '',
  educational_zone: '',
  dependency: '',
  email: '',
  phone_primary: '',
  address_line1: '',
  logo_url: null,
  official_seal_url: null,
  federation_logo_url: null,
  federation_name: '',
  seal_style: 'golden_ceremonial',
  signatures: [],
  legal_name: '',
  principal_name: '',
  city_label: 'Caracas, Venezuela',
  academic_year_label: '2026–2027',
  primary_color: '#1E3A8A',
  secondary_color: '#0F1E46',
  accent_color: '#D97706',
  hero_badge: 'Plataforma Académica y Administrativa',
  hero_title: '',
  hero_description: '',
  footer_text: '',
  video_exams_enabled: false,
  name_format_mode: 'title_case',
  international_wallets_enabled: false,
  help_videos_enabled: false,
  multilingual_enabled: false
})

const brandPresets = [
  { name: 'Azul Académico', primary: '#1E3A8A', secondary: '#0F1E46', accent: '#D97706' },
  { name: 'Esmeralda', primary: '#047857', secondary: '#064E3B', accent: '#D97706' },
  { name: 'Borgoña Clásico', primary: '#881337', secondary: '#4C0519', accent: '#CA8A04' },
  { name: 'Pizarra Ejecutiva', primary: '#1E293B', secondary: '#0F172A', accent: '#0284C7' }
]

const applyBrandPreset = (preset) => {
  form.value.primary_color = preset.primary
  form.value.secondary_color = preset.secondary
  form.value.accent_color = preset.accent
}

const logoFileInput = ref(null)
const isUploadingLogo = ref(false)
const fedLogoFileInput = ref(null)
const isUploadingFedLogo = ref(false)
const isSaving = ref(false)

// Notifications State
const notificationSettings = ref({
  emailNotifications: true,
  pushNotifications: true
})

// 2FA State
const is2FAModalOpen = ref(false)
const is2FAEnabled = ref(false)

const open2FAModal = () => {
  is2FAModalOpen.value = true
}

const on2FAStatusChanged = (status) => {
  is2FAEnabled.value = status
}

const syncFormWithInstitution = () => {
  if (institution.value) {
    const inst = institution.value
    const st = inst.settings || {}
    form.value = {
      name: inst.name || 'U.E Colegio "Santa Luisa"',
      system_subtitle: inst.system_subtitle || st.system_subtitle || 'Gestión Escolar',
      rif: inst.rif || inst.tax_id || '',
      dea_code: inst.dea_code || inst.accreditation_no || st.dea_code || '',
      statistical_code: inst.statistical_code || st.statistical_code || '',
      educational_zone: inst.educational_zone || st.educational_zone || '',
      dependency: inst.dependency || st.dependency || '',
      email: inst.email || '',
      phone_primary: inst.phone_primary || '',
      address_line1: inst.address_line1 || '',
      logo_url: inst.logo_url || null,
      official_seal_url: inst.official_seal_url || st.official_seal_url || null,
      federation_logo_url: inst.federation_logo_url || st.federation_logo_url || null,
      federation_name: inst.federation_name || st.federation_name || '',
      seal_style: st.seal_style || 'golden_ceremonial',
      legal_name: inst.legal_name || inst.name || '',
      principal_name: inst.principal_name || '',
      city_label: inst.city_label || st.city_label || 'Caracas, Venezuela',
      academic_year_label: inst.academic_year_label || st.academic_year_label || '2026–2027',
      primary_color: inst.primary_color || st.primary_color || '#1E3A8A',
      secondary_color: inst.secondary_color || st.secondary_color || '#0F1E46',
      accent_color: inst.accent_color || st.accent_color || '#D97706',
      hero_badge: inst.hero_badge || st.hero_badge || 'Plataforma Académica y Administrativa',
      hero_title: inst.hero_title || st.hero_title || '',
      hero_description: inst.hero_description || st.hero_description || '',
      footer_text: inst.footer_text || st.footer_text || '',
      video_exams_enabled: Boolean(inst.video_exams_enabled === true || st.video_exams_enabled === true),
      name_format_mode: st.name_format_mode === 'uppercase' ? 'uppercase' : 'title_case',
      international_wallets_enabled: Boolean(st.international_wallets_enabled === true),
      help_videos_enabled: Boolean(st.help_videos_enabled === true),
      multilingual_enabled: Boolean(st.multilingual_enabled === true),
      signatures: Array.isArray(inst.signatures) && inst.signatures.length > 0 ? inst.signatures : (st.signatures || [
        { role: 'Directora', name: 'Sor María Dolores Amaya', title: 'Directora General', id_card: 'V-6.241.890', signature_url: null },
        { role: 'Control de Estudios', name: 'Prof. Elena Vargas', title: 'Control de Estudios', id_card: 'V-11.458.789', signature_url: null },
        { role: 'Docente Guía', name: 'Prof. Carlos Mendoza', title: 'Docente Guía', id_card: 'V-14.890.123', signature_url: null }
      ])
    }
  }
}

const onSignaturesSaved = async (payload) => {
  try {
    await updateInstitution(payload)
    toast.success('Firmas y sellos oficiales actualizados correctamente.', 'Guardado Exitoso')
    await fetchInstitution(true)
    syncFormWithInstitution()
  } catch (err) {
    toast.error('No se pudieron guardar las firmas y sellos: ' + (err.message || err), 'Error')
  }
}

const triggerLogoUpload = () => {
  logoFileInput.value?.click()
}

const onLogoSelected = async (event) => {
  const target = event.target
  const file = target?.files?.[0]
  if (!file) return

  if (!file.type.startsWith('image/')) {
    toast.error('Por favor seleccione un archivo de imagen válido (PNG, JPG, WEBP, SVG).', 'Formato Inválido')
    return
  }

  if (file.size > 3 * 1024 * 1024) {
    toast.error('La imagen no debe superar los 3MB.', 'Archivo muy grande')
    return
  }

  isUploadingLogo.value = true
  try {
    const reader = new FileReader()
    reader.onload = async (e) => {
      const base64Data = e.target?.result
      try {
        const res = await api.post('uploads/avatar', {
          image: base64Data,
          filename: `logo_${Date.now()}_${file.name}`
        })
        if (res && res.url) {
          form.value.logo_url = res.url
        } else {
          form.value.logo_url = base64Data
        }
        toast.success('Logotipo cargado en la vista previa. Haga clic en Guardar para aplicar cambios.', 'Logotipo Preparado')
      } catch (err) {
        console.warn('Fallback to base64 for logo:', err)
        form.value.logo_url = base64Data
        toast.info('Logotipo cargado en vista previa local. Haga clic en Guardar para confirmar.', 'Vista Previa')
      } finally {
        isUploadingLogo.value = false
        if (target) target.value = ''
      }
    }
    reader.readAsDataURL(file)
  } catch (err) {
    isUploadingLogo.value = false
    toast.error('Ocurrió un error al procesar la imagen.', 'Error de carga')
  }
}

const restoreDefaultLogo = () => {
  form.value.logo_url = null
  toast.info('Se ha restablecido la vista previa al logotipo predeterminado. Haga clic en Guardar para confirmar.', 'Logo Restablecido')
}

const triggerFedLogoUpload = () => {
  fedLogoFileInput.value?.click()
}

const onFedLogoSelected = async (event) => {
  const target = event.target
  const file = target?.files?.[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    toast.error('Seleccione una imagen válida (PNG, JPG, WEBP).', 'Formato Inválido')
    return
  }
  if (file.size > 3 * 1024 * 1024) {
    toast.error('La imagen no debe superar los 3MB.', 'Archivo muy grande')
    return
  }
  isUploadingFedLogo.value = true
  try {
    const reader = new FileReader()
    reader.onload = async (e) => {
      const base64Data = e.target?.result
      try {
        const res = await api.post('uploads/avatar', {
          image: base64Data,
          filename: `fed_logo_${Date.now()}_${file.name}`
        })
        form.value.federation_logo_url = res?.url || base64Data
        toast.success('Logo de federación cargado. Haz clic en Guardar para aplicar.', 'Listo')
      } catch (_) {
        form.value.federation_logo_url = base64Data
        toast.info('Logo preparado en vista previa. Haz clic en Guardar.', 'Vista Previa')
      } finally {
        isUploadingFedLogo.value = false
        if (target) target.value = ''
      }
    }
    reader.readAsDataURL(file)
  } catch (_) {
    isUploadingFedLogo.value = false
  }
}

const saveSettings = async () => {
  isSaving.value = true
  try {
    await updateInstitution({
      name: form.value.name,
      system_subtitle: form.value.system_subtitle,
      rif: form.value.rif,
      tax_id: form.value.rif,
      dea_code: form.value.dea_code,
      accreditation_no: form.value.dea_code,
      statistical_code: form.value.statistical_code,
      educational_zone: form.value.educational_zone,
      dependency: form.value.dependency,
      email: form.value.email,
      phone_primary: form.value.phone_primary,
      address_line1: form.value.address_line1,
      logo_url: form.value.logo_url,
      federation_logo_url: form.value.federation_logo_url,
      federation_name: form.value.federation_name,
      legal_name: form.value.legal_name,
      principal_name: form.value.principal_name,
      city_label: form.value.city_label,
      academic_year_label: form.value.academic_year_label,
      primary_color: form.value.primary_color,
      secondary_color: form.value.secondary_color,
      accent_color: form.value.accent_color,
      hero_badge: form.value.hero_badge,
      hero_title: form.value.hero_title,
      hero_description: form.value.hero_description,
      footer_text: form.value.footer_text,
      video_exams_enabled: Boolean(form.value.video_exams_enabled),
      name_format_mode: form.value.name_format_mode === 'uppercase' ? 'uppercase' : 'title_case',
      international_wallets_enabled: Boolean(form.value.international_wallets_enabled),
      help_videos_enabled: Boolean(form.value.help_videos_enabled),
      multilingual_enabled: Boolean(form.value.multilingual_enabled),
    })
    toast.success('La configuración institucional y el banner han sido actualizados con éxito.', 'Configuración Guardada')
  } catch (err) {
    console.error('Error saving institution settings:', err)
    toast.error(err?.message || 'No se pudo guardar la configuración institucional.', 'Error al Guardar')
  } finally {
    isSaving.value = false
  }
}

const fetch2FAStatus = async () => {
  try {
    const res = await nuxtApp.$api.service('two-factor').find()
    if (res && typeof res.two_factor_enabled === 'boolean') {
      is2FAEnabled.value = res.two_factor_enabled
    }
  } catch (err) {
    // Non-blocking fallback
  }
}

onMounted(async () => {
  await fetchInstitution(true)
  syncFormWithInstitution()
  fetch2FAStatus()
})
</script>

