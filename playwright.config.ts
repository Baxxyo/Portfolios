import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against a production build in local demo mode with an isolated data folder,
 * so they never touch Supabase or your own demo data. Set E2E_BASE_URL to test an already running server.
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: /mobile\.spec/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /mobile\.spec/ },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `rm -rf .demo-data-e2e && npx next build && npx next start -p ${PORT}`,
        url: `${baseURL}/en`,
        timeout: 600_000,
        reuseExistingServer: !process.env.CI,
        env: {
          DEMO_MODE: "true",
          DEMO_ADMIN_PASSWORD: "e2e-demo-password",
          DEMO_SESSION_SECRET: "e2e-session-secret-not-for-production",
          DEMO_DATA_DIR: ".demo-data-e2e",
          DEMO_SHOWCASE: "false",
          NEXT_PUBLIC_SITE_URL: baseURL,
          NEXT_PUBLIC_SUPABASE_URL: "",
          NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
        },
      },
});
