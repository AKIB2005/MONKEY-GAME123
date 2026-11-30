import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './e2e',
  testMatch: process.env.PRODUCTION_TEST ? 'production.spec.ts' : ['core.spec.ts', 'parity.spec.ts', 'menu.spec.ts'],
  use: { baseURL: 'http://127.0.0.1:5174', browserName: 'chromium', launchOptions: { channel: 'chrome' } },
  globalSetup: './e2e/server.ts',
});
