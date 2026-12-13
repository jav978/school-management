import { defineConfig } from 'vitest/config'

/**
 * Configuración para las pruebas de integración (requieren base de datos).
 * Se ejecutan solo de forma explícita: `npm run test:integration`.
 */
export default defineConfig({
  test: {
    include: ['test/integration/**/*.test.js'],
    exclude: ['**/node_modules/**'],
    environment: 'node',
    testTimeout: 30000,
    hookTimeout: 30000
  }
})
