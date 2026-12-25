import { defineConfig, devices } from '@playwright/test'
import { existsSync } from 'node:fs'
const chromium = '/opt/pw-browsers/chromium'
export default defineConfig({
  testDir: './e2e', fullyParallel: true, workers: 4, reporter: 'list',
  use: { baseURL: 'http://localhost:4173', launchOptions: existsSync(chromium) ? { executablePath: chromium } : {} },
  projects: [{ name: 'iphone', use: { ...devices['iPhone 15'], defaultBrowserType: 'chromium' } }, { name: 'desktop', use: { viewport: { width: 1280, height: 900 } } }],
  webServer: [
    { command: 'npx vite build --outDir dist-test && npx vite preview --outDir dist-test --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: false },
    { command: 'npx vite build --outDir dist-test-shared && npx vite preview --outDir dist-test-shared --port 4174 --strictPort', url: 'http://localhost:4174', reuseExistingServer: false, env: { VITE_SUPABASE_URL: 'https://test.supabase.co', VITE_SUPABASE_KEY: 'test-key' } },
  ],
})
