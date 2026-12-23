/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './components/**/*.{js,vue,ts}',
    './layouts/**/*.vue',
    './pages/**/*.vue',
    './plugins/**/*.{js,ts}',
    './app.vue'
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'sans-serif'],
        display: ['Outfit', 'sans-serif']
      },
      colors: {
        primary: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a'
        },
        brand: {
          primary: '#1e3a8a',
          purple: '#1e3a8a',
          secondary: '#0284c7',
          accent: '#d97706',
          gold: '#d97706',
          'gold-light': '#f59e0b',
          emerald: '#059669',
          red: '#dc2626',
          gray: '#e2e8f0',
          dark: '#0f172a',
          night: '#0b1120',
          surface: '#111827'
        }
      }
    }
  },
  plugins: []
}
