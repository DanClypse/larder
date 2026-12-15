import { defineConfig, devices } from '@playwright/test';

const inCi = Boolean(process.env.CI);

// End-to-end tests against the built client, in the three browser engines and on phone profiles
// (AC-67). Run `npm run build` first; `npm run test:e2e` starts the preview server.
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
    command: 'npm run preview --workspace @larder/web -- --port 4173 --strictPort',
    cwd: '..',
    url: 'http://localhost:4173',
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
