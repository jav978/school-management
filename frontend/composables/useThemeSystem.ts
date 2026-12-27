export type ThemeMode = 'dark' | 'light'
export type ThemePresetId = 'ember' | 'academic' | 'obsidian'
export type ThemeBgStyle = 'clean' | 'grid_arcs' | 'technical_dots'

export interface ThemePresetMeta {
  id: ThemePresetId
  name: string
  tagline: string
  darkSwatches: [string, string, string] // [bgMain, bgSurface, primary]
  lightSwatches: [string, string, string]
  metaDark: string
  metaLight: string
}

export interface ThemeBgMeta {
  id: ThemeBgStyle
  name: string
  desc: string
}

export const THEME_PRESETS: ThemePresetMeta[] = [
  {
    id: 'ember',
    name: 'Carbón Naranja',
    tagline: 'Neutro cálido · Acento técnico',
    darkSwatches: ['#131313', '#1c1b1b', '#ff4500'],
    lightSwatches: ['#f6f5f4', '#ffffff', '#ff4500'],
    metaDark: '#131313',
    metaLight: '#f6f5f4'
  },
  {
    id: 'academic',
    name: 'Académico Clásico',
    tagline: 'Azul institucional Santa Luisa',
    darkSwatches: ['#0b1120', '#111827', '#3b82f6'],
    lightSwatches: ['#f8fafc', '#ffffff', '#1e3a8a'],
    metaDark: '#0b1120',
    metaLight: '#f8fafc'
  },
  {
    id: 'obsidian',
    name: 'Obsidiana Esmeralda',
    tagline: 'Grafito profundo · Alta dirección',
    darkSwatches: ['#090d0b', '#121a16', '#10b981'],
    lightSwatches: ['#f4f7f5', '#ffffff', '#047857'],
    metaDark: '#090d0b',
    metaLight: '#f4f7f5'
  }
]

export const THEME_BG_STYLES: ThemeBgMeta[] = [
  {
    id: 'grid_arcs',
    name: 'Cuadrícula y Arcos',
    desc: 'Puntos, trama 36px y arcos SVG'
  },
  {
    id: 'technical_dots',
    name: 'Trama Técnica',
    desc: 'Cuadrícula compacta de 18px'
  },
  {
    id: 'clean',
    name: 'Fondo Limpio',
    desc: 'Superficie sólida sin textura'
  }
]

const STORAGE_MODE_KEY = 'school-theme'
const STORAGE_PRESET_KEY = 'school-theme-preset'
const STORAGE_BG_KEY = 'school-theme-bg'

function isValidMode(v: unknown): v is ThemeMode {
  return v === 'dark' || v === 'light'
}
function isValidPreset(v: unknown): v is ThemePresetId {
  return v === 'ember' || v === 'academic' || v === 'obsidian'
}
function isValidBg(v: unknown): v is ThemeBgStyle {
  return v === 'clean' || v === 'grid_arcs' || v === 'technical_dots'
}

export function applyThemeAttributesToDom(mode: ThemeMode, preset: ThemePresetId, bg: ThemeBgStyle) {
  if (typeof document === 'undefined') return
  const html = document.documentElement
  const isDark = mode === 'dark'

  html.classList.toggle('dark', isDark)
  html.classList.toggle('light', !isDark)
  html.setAttribute('data-theme', mode)
  html.setAttribute('data-preset', preset)
  html.setAttribute('data-bg', bg)
  html.style.colorScheme = mode

  const metaObj = THEME_PRESETS.find(p => p.id === preset) || THEME_PRESETS[0]
  const themeColor = isDark ? metaObj.metaDark : metaObj.metaLight
  const metaEl = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null
  if (metaEl) metaEl.setAttribute('content', themeColor)
}

export const useThemeSystem = () => {
  const colorMode = useColorMode()

  const mode = useState<ThemeMode>('theme_sys_mode', () => 'dark')
  const preset = useState<ThemePresetId>('theme_sys_preset', () => 'ember')
  const bgStyle = useState<ThemeBgStyle>('theme_sys_bg', () => 'grid_arcs')
  const hydrated = useState<boolean>('theme_sys_hydrated', () => false)

  const hydrateFromStorage = () => {
    if (!import.meta.client) return
    try {
      const savedMode = localStorage.getItem(STORAGE_MODE_KEY)
      const savedPreset = localStorage.getItem(STORAGE_PRESET_KEY)
      const savedBg = localStorage.getItem(STORAGE_BG_KEY)

      const nextMode: ThemeMode = isValidMode(savedMode)
        ? savedMode
        : (isValidMode(colorMode.value) ? colorMode.value : 'dark')
      const nextPreset: ThemePresetId = isValidPreset(savedPreset) ? savedPreset : 'ember'
      const nextBg: ThemeBgStyle = isValidBg(savedBg) ? savedBg : 'grid_arcs'

      mode.value = nextMode
      preset.value = nextPreset
      bgStyle.value = nextBg
      colorMode.preference = nextMode

      applyThemeAttributesToDom(nextMode, nextPreset, nextBg)
      hydrated.value = true
    } catch {
      applyThemeAttributesToDom(mode.value, preset.value, bgStyle.value)
    }
  }

  const setMode = (next: ThemeMode) => {
    mode.value = next
    colorMode.preference = next
    if (import.meta.client) {
      try { localStorage.setItem(STORAGE_MODE_KEY, next) } catch {}
      applyThemeAttributesToDom(next, preset.value, bgStyle.value)
    }
  }

  const toggleMode = () => {
    setMode(mode.value === 'dark' ? 'light' : 'dark')
  }

  const setPreset = (next: ThemePresetId) => {
    preset.value = next
    if (import.meta.client) {
      try { localStorage.setItem(STORAGE_PRESET_KEY, next) } catch {}
      applyThemeAttributesToDom(mode.value, next, bgStyle.value)
    }
  }

  const setBgStyle = (next: ThemeBgStyle) => {
    bgStyle.value = next
    if (import.meta.client) {
      try { localStorage.setItem(STORAGE_BG_KEY, next) } catch {}
      applyThemeAttributesToDom(mode.value, preset.value, next)
    }
  }

  const activePresetMeta = computed(
    () => THEME_PRESETS.find(p => p.id === preset.value) || THEME_PRESETS[0]
  )

  const activeSwatches = computed<[string, string, string]>(() =>
    mode.value === 'dark' ? activePresetMeta.value.darkSwatches : activePresetMeta.value.lightSwatches
  )

  return {
    mode,
    preset,
    bgStyle,
    hydrated,
    presets: THEME_PRESETS,
    bgStyles: THEME_BG_STYLES,
    activePresetMeta,
    activeSwatches,
    hydrateFromStorage,
    setMode,
    toggleMode,
    setPreset,
    setBgStyle
  }
}
