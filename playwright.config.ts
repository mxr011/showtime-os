import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against the production build: run `npm run build` first.
 * Chromium is the pre-installed browser (PLAYWRIGHT_BROWSERS_PATH); keep @playwright/test
 * pinned to the same version. Traces off by default (pass --trace on to debug a failure).
 */
const PORT = 3200;
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "off", viewport: { width: 1440, height: 900 } },
  webServer: { command: `npx next start -p ${PORT}`, port: PORT, reuseExistingServer: false, timeout: 60_000 }, // always serve the build just made: a stale server serves old CSS chunks
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
});
