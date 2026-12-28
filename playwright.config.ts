import { defineConfig } from '@playwright/test'
import { API_PORT, API_URL, DATABASE, WEB_PORT, WEB_URL } from './e2e/settings'

export default defineConfig({
  testDir: 'e2e',
  // Une seule base et peu de mémoire : un test à la fois.
  workers: 1,
  fullyParallel: false,
  // Un « .only » oublié ferait sauter les autres tests : c'est un échec.
  forbidOnly: true,
  // En CI, aussi un rapport HTML, envoyé par ci.yml en cas d'échec.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  use: {
    baseURL: WEB_URL,
    channel: 'chrome',
    locale: 'fr-FR',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: `uv run --directory backend uvicorn app.main:app --host 127.0.0.1 --port ${API_PORT} --log-level warning`,
      url: `${API_URL}/api/health`,
      env: { ACCOUNTABLE_DB: DATABASE },
      timeout: 60_000,
    },
    {
      command: 'npm run dev --workspace frontend',
      url: WEB_URL,
      env: { ACCOUNTABLE_WEB_PORT: String(WEB_PORT), ACCOUNTABLE_API: API_URL },
      timeout: 60_000,
    },
  ],
})
