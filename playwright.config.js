import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173/', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/',
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    { name: 'iPhone SE (WebKit)', use: { ...devices['iPhone SE'] } },
    { name: 'iPhone 14 (WebKit)', use: { ...devices['iPhone 14'] } },
    { name: 'Pixel 7 (Chromium)', use: { ...devices['Pixel 7'] } },
    { name: 'Galaxy S9+ (Chromium)', use: { ...devices['Galaxy S9+'] } },
  ],
});
