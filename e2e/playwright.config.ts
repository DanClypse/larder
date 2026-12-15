import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const inCi = Boolean(process.env.CI);

// End-to-end tests against the Larder server and the built client, in the three browser engines
// and on phone profiles (AC-67). Run `npm run build` first; `npm run test:e2e` starts the server.
export default defineConfig({
  testDir: './tests',
  forbidOnly: inCi,
  retries: inCi ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
  },
  webServer: {
    // The server starts on an empty data directory outside Playwright's output folder.
    command:
      'node -e "require(\'node:fs\').rmSync(process.env.LARDER_DATA_DIR, { recursive: true, force: true })" && node apps/server/dist/main.js',
    cwd: '..',
    env: {
      LARDER_PORT: '4173',
      LARDER_DATA_DIR: path.join(tmpdir(), 'larder-e2e'),
      LARDER_LOG_LEVEL: 'warn',
    },
    url: 'http://localhost:4173/api/v1/health',
    reuseExistingServer: !inCi,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'phone-chromium', use: { ...devices['Pixel 7'] } },
    { name: 'phone-webkit', use: { ...devices['iPhone 15'] } },
  ],
});
