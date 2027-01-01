export interface HeroHighlight {
  icon: string
  title: string
  description: string
}

export interface InstitutionSettings {
  dea_code?: string
  system_subtitle?: string
  statistical_code?: string
  educational_zone?: string
  dependency?: string
  primary_color?: string
  secondary_color?: string
  accent_color?: string
  city_label?: string
  academic_year_label?: string
  hero_badge?: string
  hero_title?: string
  hero_description?: string
  hero_highlights?: HeroHighlight[]
  footer_text?: string
  video_exams_enabled?: boolean
  multilingual_enabled?: boolean
  favicon_url?: string | null
  [key: string]: any
}

export interface InstitutionData {
  id: number
  name: string
  legal_name?: string
  principal_name?: string
  tax_id: string
  rif: string
  logo_url: string | null
  favicon_url?: string | null
  website?: string | null
  email: string
  phone_primary: string
  phone_secondary?: string | null
  address_line1: string
  accreditation_no?: string
  dea_code: string
  system_subtitle: string
  statistical_code: string
  educational_zone: string
  dependency: string
  official_seal_url?: string | null
  federation_logo_url?: string | null
  federation_name?: string
  primary_color: string
  secondary_color: string
  accent_color: string
  city_label: string
  academic_year_label: string
  hero_badge: string
  hero_title: string
  hero_description: string
  hero_highlights: HeroHighlight[]
  footer_text: string
  video_exams_enabled?: boolean
  multilingual_enabled?: boolean
  signatures?: any[]
  settings?: InstitutionSettings
}

function hexToRgbTriplet(hex: string, fallback = '30 58 138') {
  const clean = String(hex || '').replace('#', '').trim()
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return `${r} ${g} ${b}`
}

export function applyInstitutionThemeToDom(inst: Partial<InstitutionData>) {
  if (!import.meta.client || typeof document === 'undefined' || !inst) return
  const root = document.documentElement
  const secondary = inst.secondary_color || inst.settings?.secondary_color || '#181818'
  const accent = inst.accent_color || inst.settings?.accent_color || '#FF4500'

  // Keep institutional secondary/accent tokens available without clobbering the user's active Theme Preset (--primary)
  root.style.setProperty('--brand-secondary', secondary)
  root.style.setProperty('--brand-accent', accent)

  // Dynamically update favicon if institution uploaded a custom logo/favicon
  const iconHref = inst.favicon_url || inst.logo_url
  if (iconHref) {
    const link = document.querySelector("link[rel*='icon']") as HTMLLinkElement | null
    if (link) link.href = iconHref
  }
}

export const useInstitution = () => {
  const api = useApi()

  const institution = useState<InstitutionData>('institution_data', () => ({
    id: 1,
    name: 'U.E. Colegio "Santa Luisa"',
    legal_name: 'U.E. Colegio Santa Luisa',
    principal_name: 'Dra. Yolanda Zambrano',
    tax_id: 'J-31562801-5',
    rif: 'J-31562801-5',
    logo_url: null,
    favicon_url: null,
    official_seal_url: null,
    federation_logo_url: null,
    federation_name: '',
    primary_color: '#1E3A8A',
    secondary_color: '#0F1E46',
    accent_color: '#D97706',
    city_label: 'Caracas, Venezuela',
    academic_year_label: '2026–2027',
    hero_badge: 'Plataforma Académica y Administrativa',
    hero_title: 'Gestión escolar ágil, trazable y en tiempo real para toda la comunidad educativa',
    hero_description: 'Centraliza matrícula, planificación, calificaciones en escala dual MPPE, asistencia diaria, control de solvencia y emisión oficial de boletas con verificación QR.',
    hero_highlights: [
      { icon: 'grades', title: 'Control de Estudios', description: 'Escala vigesimal (1–20) y cualitativa (C/P/I) con cálculo determinístico.' },
      { icon: 'finance', title: 'Cobranzas y BCV', description: 'Conciliación bimoneda y desbloqueo automático de solvencia.' },
      { icon: 'reports', title: 'Reportes PDF + QR', description: 'Indicadores en vivo, alertas tempranas y documentos verificables.' }
    ],
    footer_text: '© 2026 U.E. Colegio "Santa Luisa" — Caracas, Venezuela',
    video_exams_enabled: false,
    signatures: [],
    website: null,
    email: 'contacto@santaluisa.edu.ve',
    phone_primary: '+58 212 999 8877',
    address_line1: 'Calle Real, Prado de María, N.º 76, Caracas',
    accreditation_no: 'S0098D0101',
    dea_code: 'S0098D0101',
    system_subtitle: 'Gestión Escolar',
    statistical_code: '10845',
    educational_zone: 'DISTRITO CAPITAL',
    dependency: 'Privada Subvencionada por MPPE',
    settings: {}
  }))

  const loading = useState<boolean>('institution_loading', () => false)
  const isLoaded = useState<boolean>('institution_is_loaded', () => false)

  const mergeInstitution = (res: any) => {
    const st = res?.settings || {}
    institution.value = {
      ...institution.value,
      ...res,
      rif: res.rif || res.tax_id || institution.value.rif,
      dea_code: res.dea_code || res.accreditation_no || institution.value.dea_code,
      system_subtitle: res.system_subtitle || st.system_subtitle || institution.value.system_subtitle,
      federation_logo_url: res.federation_logo_url !== undefined ? res.federation_logo_url : (st.federation_logo_url ?? institution.value.federation_logo_url),
      federation_name: res.federation_name !== undefined ? res.federation_name : (st.federation_name ?? institution.value.federation_name),
      primary_color: res.primary_color || st.primary_color || institution.value.primary_color,
      secondary_color: res.secondary_color || st.secondary_color || institution.value.secondary_color,
      accent_color: res.accent_color || st.accent_color || institution.value.accent_color,
      city_label: res.city_label || st.city_label || institution.value.city_label,
      academic_year_label: res.academic_year_label || st.academic_year_label || institution.value.academic_year_label,
      hero_badge: res.hero_badge || st.hero_badge || institution.value.hero_badge,
      hero_title: res.hero_title || st.hero_title || institution.value.hero_title,
      hero_description: res.hero_description || st.hero_description || institution.value.hero_description,
      hero_highlights: Array.isArray(res.hero_highlights) && res.hero_highlights.length === 3
        ? res.hero_highlights
        : institution.value.hero_highlights,
      footer_text: res.footer_text || st.footer_text || `© ${new Date().getFullYear()} ${res.name || institution.value.name} — ${res.city_label || st.city_label || institution.value.city_label}`,
      video_exams_enabled: Boolean(res.video_exams_enabled === true || st.video_exams_enabled === true),
      settings: {
        ...st,
        video_exams_enabled: Boolean(res.video_exams_enabled === true || st.video_exams_enabled === true)
      }
    }
    applyInstitutionThemeToDom(institution.value)
  }

  const fetchInstitution = async (force = false) => {
    if (isLoaded.value && !force) {
      applyInstitutionThemeToDom(institution.value)
      return institution.value
    }
    loading.value = true
    try {
      const res = await api.get('institutions/1', force ? { _nocache: '1' } : {}, force ? { bypassCache: true } : {})
      if (res && res.id) {
        mergeInstitution(res)
        isLoaded.value = true
      }
    } catch (err) {
      applyInstitutionThemeToDom(institution.value)
      console.warn('Silent fallback loading institution data:', err)
    } finally {
      loading.value = false
    }
    return institution.value
  }

  const updateInstitution = async (payload: Partial<InstitutionData>) => {
    loading.value = true
    try {
      const updated = await api.patch('institutions/1', payload)
      if (updated && updated.id) {
        mergeInstitution(updated)
      }
      return institution.value
    } finally {
      loading.value = false
    }
  }

  const videoExamsEnabled = computed(() => Boolean(institution.value?.video_exams_enabled === true || institution.value?.settings?.video_exams_enabled === true))

  return {
    institution,
    videoExamsEnabled,
    loading,
    fetchInstitution,
    updateInstitution,
    applyBrandTheme: applyInstitutionThemeToDom
  }
}
