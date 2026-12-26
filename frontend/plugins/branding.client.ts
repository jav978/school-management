import { watch } from 'vue'
import { useInstitution, applyInstitutionThemeToDom } from '~/composables/useInstitution'

/**
 * White-Label SaaS Branding & Dynamic SEO Plugin.
 * Hydrates institution identity, color palette CSS variables, document title,
 * Open Graph meta tags, and Schema.org EducationalOrganization structured data.
 */
export default defineNuxtPlugin(() => {
  const { institution, fetchInstitution } = useInstitution()

  const applySeoAndBranding = (inst: any) => {
    if (!inst) return
    applyInstitutionThemeToDom(inst)
    if (typeof document === 'undefined') return

    const schoolName = inst.name || 'Plataforma de Gestión Escolar'
    const subtitle = inst.system_subtitle || 'Gestión Escolar'
    document.title = `${schoolName} — ${subtitle}`

    const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
      if (!content) return
      let el = document.querySelector(selector) as HTMLMetaElement | null
      if (!el) {
        el = document.createElement('meta')
        el.setAttribute(attr, key)
        document.head.appendChild(el)
      }
      el.setAttribute('content', content)
    }

    const desc = inst.hero_description || `${schoolName}: plataforma integral de gestión académica, administrativa y verificación oficial de boletas.`
    setMeta('meta[name="description"]', 'name', 'description', desc)
    setMeta('meta[name="theme-color"]', 'name', 'theme-color', inst.primary_color || '#1E3A8A')
    setMeta('meta[property="og:title"]', 'property', 'og:title', `${schoolName} — ${subtitle}`)
    setMeta('meta[property="og:description"]', 'property', 'og:description', desc)

    // Schema.org EducationalOrganization JSON-LD for public discoverability
    const ldId = 'institution-jsonld'
    let scriptEl = document.getElementById(ldId) as HTMLScriptElement | null
    if (!scriptEl) {
      scriptEl = document.createElement('script')
      scriptEl.id = ldId
      scriptEl.type = 'application/ld+json'
      document.head.appendChild(scriptEl)
    }
    scriptEl.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'EducationalOrganization',
      name: schoolName,
      legalName: inst.legal_name || schoolName,
      description: desc,
      email: inst.email || undefined,
      telephone: inst.phone_primary || undefined,
      address: inst.address_line1 || inst.city_label || undefined
    })
  }

  watch(institution, (val) => applySeoAndBranding(val), { deep: true, immediate: true })
  fetchInstitution().then((inst) => applySeoAndBranding(inst)).catch(() => {})
})
