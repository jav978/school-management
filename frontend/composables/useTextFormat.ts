import { computed } from 'vue'
import { useInstitution } from '~/composables/useInstitution'

const SPANISH_LOWER_PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'da', 'do', 'dos', 'das'])

export function formatNameByMode(raw: unknown, mode: 'title_case' | 'uppercase' = 'title_case'): string {
  const cleaned = String(raw ?? '').trim().replace(/\s+/g, ' ')
  if (!cleaned) return ''
  if (mode === 'uppercase') {
    return cleaned.toUpperCase()
  }
  return cleaned
    .split(' ')
    .filter(Boolean)
    .map((word, idx) => {
      const low = word.toLowerCase()
      if (idx > 0 && SPANISH_LOWER_PARTICLES.has(low)) return low
      return low.charAt(0).toUpperCase() + low.slice(1)
    })
    .join(' ')
}

export const useTextFormat = () => {
  const { institution } = useInstitution()

  const nameFormatMode = computed<'title_case' | 'uppercase'>(() => {
    const raw = institution.value?.settings?.name_format_mode || (institution.value as any)?.name_format_mode
    return raw === 'uppercase' ? 'uppercase' : 'title_case'
  })

  const formatPersonName = (raw: unknown, overrideMode?: 'title_case' | 'uppercase') => {
    return formatNameByMode(raw, overrideMode || nameFormatMode.value)
  }

  return {
    nameFormatMode,
    formatPersonName,
    formatNameByMode
  }
}
