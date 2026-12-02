import { defineConfig } from '@playwright/test';
import { accessSync, constants } from 'node:fs';

// Prefer an explicit override, otherwise use the Chromium installed on the system.
// Playwright's own browser downloads are intentionally not used.
const systemChromiumCandidates = [
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  // macOS
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  // Linux
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/google-chrome',
  '/snap/bin/chromium',
].filter(Boolean);

function resolveSystemChromium() {
  for (const candidate of systemChromiumCandidates) {
    try {
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch {
      // Try the next candidate.
    }
  }

  throw new Error(
    'System Chromium not found. Install Chromium/Chrome, or set PLAYWRIGHT_CHROMIUM_EXECUTABLE to its path.'
  );
}

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:1996',
    launchOptions: {
      executablePath: resolveSystemChromium(),
    },
    permissions: ['clipboard-read', 'clipboard-write'],
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'system-chromium',
      use: { browserName: 'chromium' },
    },
  ],
  webServer: {
    // Run Astro directly (not through a package-manager wrapper) so Playwright
    // can shut the dev server down cleanly when the run finishes.
    command: 'exec node node_modules/astro/bin/astro.mjs dev --port 1996',
    url: 'http://localhost:1996',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
