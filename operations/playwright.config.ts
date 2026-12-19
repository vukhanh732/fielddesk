import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 120000,
  use: {
    baseURL: process.env.APP_ORIGIN || 'http://localhost:3300',
    viewport: { width: 1440, height: 940 },
    actionTimeout: 8000,
  },
})
