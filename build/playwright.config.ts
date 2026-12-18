import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

/**
 * Browser tests run against their own dev server, never the one on :3000.
 * DATABASE_URL is blanked for it, which switches the app to the in-memory
 * dataset seeded from src/lib/db/seed-db.json (see lib/db/index.ts): tests
 * can add records freely and nothing reaches the real database. The data
 * resets every time this server starts.
 */
export default defineConfig({
  testDir: "./e2e",
  // One shared in-memory dataset, so tests run one at a time
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `pnpm exec next dev -p ${PORT}`,
    url: baseURL,
    // Never adopt a server that might be pointed at the real database
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATABASE_URL: "",
      NEXT_DIST_DIR: ".next-e2e",
      NEXT_PUBLIC_SITE_URL: baseURL,
      BETTER_AUTH_URL: `${baseURL}/api/auth`,
    },
  },
});
