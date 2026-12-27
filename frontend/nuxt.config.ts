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
      title: 'Plataforma de Gestión Escolar — CRM Educativo',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'description', content: 'Plataforma académica y administrativa multi-institución: matrícula, planificación, calificaciones, horarios, cobranzas y boletas PDF con verificación QR.' },
        { name: 'theme-color', content: '#131313' },
        { property: 'og:type', content: 'website' },
        { property: 'og:title', content: 'Plataforma de Gestión Escolar — CRM Educativo' },
        { property: 'og:description', content: 'Gestión académica, administrativa y verificación pública de documentos escolares en tiempo real.' }
      ],
      link: [
        { rel: 'icon', type: 'image/png', href: '/logocolegio.png' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;700;800&family=Inter:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap' }
      ],
      script: [
        {
          innerHTML: `(function(){try{var m=localStorage.getItem('school-theme');if(m!=='light'&&m!=='dark')m='dark';var p=localStorage.getItem('school-theme-preset');if(p!=='ember'&&p!=='academic'&&p!=='obsidian')p='ember';var b=localStorage.getItem('school-theme-bg');if(b!=='clean'&&b!=='grid_arcs'&&b!=='technical_dots')b='grid_arcs';var d=document.documentElement;d.classList.toggle('dark',m==='dark');d.classList.toggle('light',m==='light');d.setAttribute('data-theme',m);d.setAttribute('data-preset',p);d.setAttribute('data-bg',b);d.style.colorScheme=m;}catch(e){}})();`
        }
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

