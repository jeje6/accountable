import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Les tests de bout en bout choisissent d'autres ports (playwright.config.ts).
const port = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173)
const api = process.env.ACCOUNTABLE_API ?? 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [react()],
  server: {
    host: 'localhost',
    port,
    strictPort: true,
    proxy: { '/api': api },
  },
  // Un « .only » oublié ferait sauter les autres tests : c'est un échec.
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    allowOnly: false,
    // Les tests d'écrans entiers sont lents quand la machine est chargée.
    testTimeout: 15_000,
    coverage: {
      // Tout le code, même celui qu'aucun test n'importe.
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/testing/**'],
      reporter: ['text-summary', 'html'],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
})
