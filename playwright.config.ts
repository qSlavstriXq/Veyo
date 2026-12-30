import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'e2e',
  webServer: {
    reuseExistingServer: !process.env.CI,
    command: 'npm run preview -- --host 127.0.0.1 --strictPort',
    url: 'http://127.0.0.1:4173/Veyo/',
  },
  use: { channel: process.env.CI ? undefined : 'chrome' },
})
