module.exports = {
  root: true,
  env: {
    browser: true,
    node: true,
    es2021: true
  },
  extends: [
    'eslint:recommended',
    'plugin:vue/vue3-recommended',
    'plugin:nuxt/recommended',
    'prettier'
  ],
  plugins: ['@typescript-eslint'],
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module'
  },
  rules: {
    'vue/multi-word-component-names': 'off',
    'vue/no-v-html': 'off',
    'no-console': 'warn',
    'no-debugger': 'warn',
    // Deuda heredada: se reporta como warning para no bloquear el gate,
    // pero queda visible en el informe de lint.
    'no-unused-vars': 'warn',
    '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    'no-empty': 'warn'
  },
  overrides: [
    {
      // TypeScript en cualquier carpeta (frontend, tests, scripts).
      files: ['**/*.ts'],
      parser: '@typescript-eslint/parser',
      parserOptions: { ecmaVersion: 2022, sourceType: 'module' },
      rules: {
        'no-undef': 'off',
        'no-unused-vars': 'off',
        '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }]
      }
    },
    {
      // Backend: Node puro, sin auto-imports -> no-undef se mantiene como error.
      files: ['backend/**/*.js'],
      env: { node: true },
      parserOptions: { ecmaVersion: 2022, sourceType: 'script' },
      rules: {
        'no-console': 'off'
      }
    },
    {
      // Frontend Nuxt: composables y helpers son auto-importados, por lo que
      // no-undef produce falsos positivos -> se degrada a warning.
      files: ['frontend/**/*.vue', 'frontend/**/*.js'],
      rules: {
        'no-undef': 'warn'
      }
    },
    {
      files: ['tests/**/*.ts'],
      rules: {
        'no-undef': 'off'
      }
    },
    {
      files: ['tests/**/*.js'],
      env: { node: true }
    },
    {
      // Tests y configs de vitest: ESM dentro del backend CommonJS.
      files: ['backend/test/**/*.js', 'backend/vitest.config.js', 'backend/vitest.integration.config.js'],
      parserOptions: { ecmaVersion: 2022, sourceType: 'module' },
      rules: {
        'no-undef': 'off'
      }
    }
  ]
}
