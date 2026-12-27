import { useThemeSystem } from '~/composables/useThemeSystem'

export default defineNuxtPlugin(() => {
  const { hydrateFromStorage } = useThemeSystem()
  hydrateFromStorage()
})
