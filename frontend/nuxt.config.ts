// https://nuxt.com/docs/api/configuration/nuxt-config
import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: process.env.NODE_ENV !== 'production' },
  vite: {
    build: {
      rollupOptions: {
        maxParallelFileOps: 12
      }
    },
    resolve: {
      alias: {
        scule: fileURLToPath(import.meta.resolve('scule')),
        'perfect-debounce': fileURLToPath(import.meta.resolve('perfect-debounce')),
        birpc: fileURLToPath(import.meta.resolve('birpc'))
      }
    }
  },
  nitro: {
    preset: '@aws-amplifygen3/adapter-nuxt/nitro.config'
  },
  modules: [
    '@nuxt/ui',
    '@pinia/nuxt',
    '@vueuse/nuxt'
  ],
  css: [
    '~/assets/css/main.css'
  ],
  tailwindcss: {
    cssPath: '~/assets/css/main.css',
    configPath: 'tailwind.config.js'
  },
  colorMode: {
    preference: 'dark',
    fallback: 'dark',
    classPrefix: '',
    classSuffix: '',
    dataValue: 'theme',
    storageKey: 'school-theme'
  },
  app: {
    head: {
      htmlAttrs: {
        lang: 'es'
      },
      title: 'U.E Santa Luisa - Sistema de Gestión Escolar',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' }
      ],
      link: [
        { rel: 'icon', type: 'image/png', href: '/logocolegio.png' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap' }
      ]
    }
  },
  devServer: {
    port: 3001
  },
  runtimeConfig: {
    public: {
      apiBase: process.env.NODE_ENV === 'production' || process.env.USE_API_PROXY === 'true'
        ? '/api'
        : (process.env.NUXT_PUBLIC_API_BASE || 'http://localhost:3031')
    }
  }
})

