import { defineConfig, devices } from "@playwright/test";

const isCI = Boolean(process.env.CI);

/**
 * End-to-end tests run against the real site and API.
 * Start both first: Django on :8010 and Next.js on :3010 (see README).
 * In CI they run against the production build (`pnpm build && pnpm start`).
 */
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  fullyParallel: false,
  workers: 1,
  // Shared CI machines are slower than a laptop: allow more time before calling something broken.
  timeout: isCI ? 45_000 : 30_000,
  expect: { timeout: isCI ? 10_000 : 5_000 },
  forbidOnly: isCI, // a stray test.only must never silently skip the rest of the suite
  retries: isCI ? 1 : 0, // one retry in CI absorbs a rare slow-machine hiccup without hiding real failures
  reporter: isCI ? [["list"], ["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3010",
    // A stuck click or fill fails after 15s naming itself, instead of silently using up the whole test timeout.
    actionTimeout: isCI ? 15_000 : 10_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop",
      // Uses the Chrome installed on the machine, so no browser download is needed.
      use: { ...devices["Desktop Chrome"], channel: "chrome" },
    },
    {
      name: "phone",
      use: { ...devices["Pixel 7"], channel: "chrome" },
    },
  ],
});
