import { defineConfig, devices } from '@playwright/test';

const port = process.env['WEB_PORT'] || '4201';
const baseURL = process.env['PLAYWRIGHT_BASE_URL'] || `http://localhost:${port}`;
const channel = process.env['PLAYWRIGHT_CHANNEL'] || (process.env['CI'] ? undefined : 'chrome');

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  reporter: [['list']],
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(channel ? { channel } : {}),
      },
    },
  ],
});
