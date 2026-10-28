import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright config for the Swara web app.
 * LOOP 0 wires it up; the real load→type→play→settings smoke arrives in LOOP 3.
 * Run browsers first with: pnpm exec playwright install
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  // Audio rendering and canvas screenshots are CPU-heavy. Unbounded parallelism made the
  // default local run spawn one worker per logical core and time out otherwise healthy tests.
  workers: 2,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // Build a fresh bundle, then serve it — so e2e always tests current source.
    command: 'pnpm build && pnpm preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
